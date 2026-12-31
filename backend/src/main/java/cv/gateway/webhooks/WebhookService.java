package cv.gateway.webhooks;

import cv.gateway.pagamentos.PaymentService;
import cv.gateway.seguranca.Cripto;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

/** Avisa as plataformas das empresas, com novas tentativas ao fim de 1, 2, 4, 8… minutos. */
@Service
public class WebhookService {
    private static final int MAX_ATTEMPTS = 8;

    record Due(UUID id, UUID paymentRef, String event, int attempts, OffsetDateTime createdAt, String webhookUrl, String signingKeyEnc) {}

    private final JdbcClient db;
    private final PaymentService payments;
    private final Cripto cripto;
    private final UrlGuard guard;
    private final JsonMapper json;
    private final TaskExecutor executor;
    // HTTP/1.1: a tentativa de passar a HTTP/2 faz alguns servidores fecharem a ligação
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();

    public WebhookService(JdbcClient db, PaymentService payments, Cripto cripto, UrlGuard guard, JsonMapper json, @Qualifier("applicationTaskExecutor") TaskExecutor executor) {
        this.db = db;
        this.payments = payments;
        this.cripto = cripto;
        this.guard = guard;
        this.json = json;
        this.executor = executor;
    }

    public void deliverSoon(UUID paymentRef) {
        executor.execute(() -> deliverDue(paymentRef));
    }

    /** Cada aviso é reservado por 2 minutos, para duas instâncias não o enviarem ao mesmo tempo. */
    public void deliverDue(UUID paymentRef) {
        var due = db.sql("""
                WITH claimed AS (
                  UPDATE webhook_deliveries SET attempts = attempts + 1, next_attempt_at = now() + interval '2 minutes'
                  WHERE id IN (SELECT id FROM webhook_deliveries WHERE status = 'PENDENTE' AND next_attempt_at <= now()
                                 AND (CAST(:ref AS uuid) IS NULL OR payment_ref = CAST(:ref AS uuid))
                               ORDER BY next_attempt_at LIMIT 25 FOR UPDATE SKIP LOCKED)
                  RETURNING id, payment_ref, event, attempts, created_at
                )
                SELECT d.*, a.webhook_url, a.signing_key_enc FROM claimed d
                JOIN payments p ON p.reference = d.payment_ref JOIN api_clients a ON a.id = p.api_client_id""")
                .param("ref", paymentRef).query(Due.class).list();
        if (due.size() == 1) deliver(due.get(0));
        else due.forEach(d -> executor.execute(() -> deliver(d)));
    }

    private void deliver(Due d) {
        Integer status = null;
        String error = null;
        try {
            if (d.webhookUrl() == null) throw new IllegalStateException("A integração já não tem webhook configurado.");
            var body = new LinkedHashMap<String, Object>();
            body.put("id", d.id());
            body.put("event", d.event());
            body.put("createdAt", d.createdAt().toInstant().toString());
            body.put("data", payments.find(d.paymentRef()).orElseThrow().toPublic());
            String text = json.writeValueAsString(body);
            long t = Instant.now().getEpochSecond();
            var req = HttpRequest.newBuilder(guard.checkPublic(d.webhookUrl())).timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json")
                    .header("X-Gateway-Signature", "t=" + t + ",v1=" + Cripto.hmac(cripto.decrypt(d.signingKeyEnc()), t + "." + text))
                    .POST(HttpRequest.BodyPublishers.ofString(text)).build();
            status = http.send(req, HttpResponse.BodyHandlers.discarding()).statusCode();
            if (status < 200 || status > 299) error = "A plataforma respondeu " + status;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            error = "Envio interrompido";
        } catch (Exception e) {
            error = e.getMessage() == null ? "Não foi possível ligar à plataforma" : e.getMessage().substring(0, Math.min(300, e.getMessage().length()));
        }
        String next = error == null ? "ENTREGUE" : d.attempts() >= MAX_ATTEMPTS ? "FALHOU" : "PENDENTE";
        db.sql("""
                UPDATE webhook_deliveries SET last_http_status = :http, last_error = :error, status = :next,
                  delivered_at = CASE WHEN CAST(:next AS text) = 'ENTREGUE' THEN now() END, next_attempt_at = now() + make_interval(mins => :wait) WHERE id = :id""")
                .param("http", status).param("error", error).param("next", next).param("wait", 1 << Math.min(d.attempts() - 1, 10)).param("id", d.id()).update();
    }
}
