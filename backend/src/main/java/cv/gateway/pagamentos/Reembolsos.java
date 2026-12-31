package cv.gateway.pagamentos;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import cv.gateway.seguranca.PainelUser;
import cv.gateway.sisp.Fingerprint;
import cv.gateway.sisp.SispConfigs;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.json.JsonMapper;

/**
 * Reembolso total (anulação, transactionCode 4 do SISP) de um pagamento PAGO. Tal como o pagamento, o pedido
 * segue pelo browser de quem o faz e só o retorno assinado pelo SISP muda o estado.
 */
@Service
public class Reembolsos {
    private static final Logger log = LoggerFactory.getLogger(Reembolsos.class);
    static final String REVERSAL = "4";
    static final String REVERSAL_OK = "10";
    private static final int EXPIRES_MINUTES = 15;
    private static final ZoneId ZONE = ZoneId.of("Atlantic/Cape_Verde");
    private static final DateTimeFormatter SISP_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    /** Endereço das operações sobre transações já feitas. O do pagamento (3DS) não aceita anulações. */
    private static final Map<String, String> URLS = Map.of(
            "teste", "https://mc.vinti4net.cv/BizMPIOnUsSispTeste/CardPayment",
            "producao", "https://mc.vinti4net.cv/BizMPIOnUsSisp/CardPayment");

    record Row(UUID id, String status, String sispSession, String tokenHash, OffsetDateTime expiresAt) {}

    record VistaRow(UUID id, String status, BigDecimal amount, String message, String userName, OffsetDateTime createdAt, OffsetDateTime finishedAt) {}

    public record Vista(UUID id, String status, BigDecimal amount, String message, String userName, Instant createdAt, Instant finishedAt) {}

    /** Resultado mostrado a quem pediu o reembolso. */
    public record Fim(boolean ok, String title, String text) {}

    private final JdbcClient db;
    private final PaymentService payments;
    private final SispConfigs configs;
    private final Definicoes definicoes;
    private final JsonMapper json;

    public Reembolsos(JdbcClient db, PaymentService payments, SispConfigs configs, Definicoes definicoes, JsonMapper json) {
        this.db = db;
        this.payments = payments;
        this.configs = configs;
        this.definicoes = definicoes;
        this.json = json;
    }

    public List<Vista> list(UUID reference) {
        return db.sql("""
                SELECT r.id, r.status, r.amount, r.message, u.name AS user_name, r.created_at, r.finished_at
                FROM refunds r LEFT JOIN users u ON u.id = r.user_id WHERE r.payment_ref = :ref ORDER BY r.created_at DESC""")
                .param("ref", reference).query(VistaRow.class).list().stream()
                .map(r -> new Vista(r.id(), r.status(), r.amount(), r.message(), r.userName(), r.createdAt().toInstant(),
                        r.finishedAt() == null ? null : r.finishedAt().toInstant())).toList();
    }

    /** Regista o pedido e devolve o endereço, de uso curto, que o leva ao SISP. Um pedido anterior por concluir é anulado. */
    @Transactional
    public String start(Payment p, PainelUser user) {
        if (!p.status().equals("PAGO")) throw new GatewayException(409, "Só se pode reembolsar um pagamento pago.");
        if (p.sispTransactionId() == null || p.clearingPeriod() == null) {
            throw new GatewayException(409, "Este pagamento não tem os dados do SISP necessários ao reembolso. Faça-o no portal do SISP.");
        }
        String publicUrl = definicoes.requirePublicUrl();
        configs.forPayment(p.companyId(), p.environment(), p.simulator()).orElseThrow(() -> new GatewayException(503, "Credenciais SISP em falta."));
        db.sql("UPDATE refunds SET status = 'CANCELADO', message = 'Substituído por um novo pedido', finished_at = now() WHERE payment_ref = :ref AND status = 'PENDENTE'")
                .param("ref", p.reference()).update();
        String token = Cripto.hex(24);
        db.sql("""
                INSERT INTO refunds (payment_ref, company_id, user_id, amount, sisp_session, token_hash, expires_at)
                VALUES (:ref, :company, :user, :amount, :session, :hash, now() + make_interval(mins => :minutes))""")
                .param("ref", p.reference()).param("company", p.companyId()).param("user", user.id()).param("amount", p.amount())
                .param("session", "S" + Cripto.hex(7)).param("hash", Cripto.sha256(token)).param("minutes", EXPIRES_MINUTES).update();
        return publicUrl + "/pagamento/reembolso/" + p.reference() + "?t=" + token;
    }

    private Optional<Row> pending(UUID reference) {
        return db.sql("SELECT id, status, sisp_session, token_hash, expires_at FROM refunds WHERE payment_ref = :ref AND status = 'PENDENTE'")
                .param("ref", reference).query(Row.class).optional();
    }

    /** Formulário de anulação para o SISP. Vazio se o endereço não é válido ou já passou o prazo. */
    public Optional<PaymentService.SispForm> form(UUID reference, String token) {
        Payment p = payments.find(reference).filter(x -> x.status().equals("PAGO")).orElse(null);
        Row r = p == null ? null : pending(reference).filter(x -> Cripto.equal(Cripto.sha256(token), x.tokenHash()) && x.expiresAt().isAfter(OffsetDateTime.now())).orElse(null);
        if (r == null) return Optional.empty();
        var config = configs.forPayment(p.companyId(), p.environment(), p.simulator()).orElseThrow(() -> new GatewayException(503, "Credenciais SISP em falta."));
        String timeStamp = LocalDateTime.now(ZONE).format(SISP_TIME);
        String fingerprint = Fingerprint.request(config.posAutCode(),
                new Fingerprint.Request(timeStamp, p.plainAmount(), p.sispRef(), r.sispSession(), config.posId(), "132", REVERSAL));
        var f = new LinkedHashMap<String, String>();
        f.put("transactionCode", REVERSAL);
        f.put("posID", config.posId());
        f.put("merchantRef", p.sispRef());
        f.put("merchantSession", r.sispSession());
        f.put("amount", p.plainAmount());
        f.put("currency", "132");
        f.put("is3DSec", "1");
        f.put("urlMerchantResponse", definicoes.requirePublicUrl() + "/webhook/sisp/pagamentos/retorno/" + reference + "/reembolso");
        f.put("languageMessages", config.language());
        f.put("timeStamp", timeStamp);
        f.put("fingerprintversion", "1");
        f.put("entityCode", "");
        f.put("referenceNumber", "");
        f.put("reversal", "R");
        f.put("clearingPeriod", p.clearingPeriod());
        f.put("transactionID", p.sispTransactionId());
        f.put("fingerprint", fingerprint);
        if (config.merchantId() != null) f.put("merchantID", config.merchantId());
        String url = config.simulator() ? config.initUrl()
                : UriComponentsBuilder.fromUriString(URLS.get(p.environment())).queryParam("FingerPrint", "{f}").queryParam("TimeStamp", "{t}")
                        .queryParam("FingerPrintVersion", "1").encode().buildAndExpand(fingerprint, timeStamp).toUriString();
        return Optional.of(new PaymentService.SispForm(url, f));
    }

    private static String pick(Map<String, String> body, String... keys) {
        return Arrays.stream(keys).map(body::get).filter(v -> v != null && !v.isEmpty()).findFirst().orElse("");
    }

    private static String nullIfEmpty(String v) {
        return v.isEmpty() ? null : v;
    }

    /** Processa o retorno do SISP a um pedido de anulação. Vazio quando o retorno não é autêntico. */
    public Optional<Fim> processReturn(UUID reference, Map<String, String> body) {
        Payment p = payments.find(reference).orElse(null);
        if (p == null) return Optional.empty();
        if (p.status().equals("REEMBOLSADO")) return Optional.of(new Fim(true, "Reembolso concluído", "Este pagamento já foi reembolsado."));
        Row r = pending(reference).orElse(null);
        String session = pick(body, "merchantRespMerchantSession", "merchantSession");
        String ref = pick(body, "merchantRespMerchantRef", "merchantRef");
        if (r == null || !p.status().equals("PAGO") || !Cripto.equal(session, r.sispSession()) || !ref.equals(p.sispRef())) {
            log.warn("Retorno de reembolso ignorado (sem pedido, sessão ou referência inválida): {}", reference);
            return Optional.empty();
        }
        var config = configs.forPayment(p.companyId(), p.environment(), p.simulator())
                .orElseThrow(() -> new IllegalStateException("Credenciais SISP em falta para validar o reembolso " + reference));

        String messageType = pick(body, "messageType");
        String amount = pick(body, "merchantRespPurchaseAmount", "amount");
        String tid = pick(body, "merchantRespTid", "transactionID");
        String cp = pick(body, "merchantRespCP", "clearingPeriod");
        String status;
        String message;
        if (pick(body, "UserCancelled", "userCancelled").equalsIgnoreCase("true")) {
            status = "CANCELADO";
            message = "Reembolso cancelado";
        } else if (messageType.equals(REVERSAL_OK)) {
            var signed = new Fingerprint.Response(messageType, cp, tid, ref, session, amount, pick(body, "merchantRespMessageID", "messageID"),
                    pick(body, "merchantRespPan", "pan"), pick(body, "merchantResp", "merchantResponse"), pick(body, "merchantRespTimeStamp", "timeStamp"),
                    pick(body, "merchantRespReferenceNumber"), pick(body, "merchantRespEntityCode"), pick(body, "merchantRespClientReceipt", "clientReceipt"),
                    pick(body, "merchantRespAdditionalErrorMessage"), pick(body, "merchantRespReloadCode"));
            if (!Cripto.equal(pick(body, "resultFingerPrint", "resultFingerprint"), Fingerprint.response(config.posAutCode(), signed))) {
                log.error("Assinatura do retorno de reembolso inválida: {}", reference);
                return Optional.empty();
            }
            if (amount.isEmpty() || sameAmount(amount, p.amount())) {
                status = "CONCLUIDO";
                message = "Reembolso confirmado pelo SISP";
            } else {
                status = "FALHA";
                message = "O montante devolvido não corresponde ao pagamento: verificar no portal SISP";
            }
        } else {
            status = "FALHA";
            String description = pick(body, "merchantRespErrorDescription", "errorDescription");
            message = description.isEmpty() ? "O SISP recusou o reembolso" : description.substring(0, Math.min(300, description.length()));
        }

        var raw = new TreeMap<>(body);
        raw.replaceAll((k, v) -> k.toLowerCase().contains("pan") ? Objects.requireNonNullElse(Fingerprint.maskPan(v), "") : v);
        // O pedido, o pagamento e o aviso à empresa mudam no mesmo comando SQL
        db.sql("""
                WITH done AS (
                  UPDATE refunds SET status = :status, message = :message, message_type = :type, sisp_transaction_id = :tid, clearing_period = :cp,
                    raw_callback = CAST(:raw AS jsonb), finished_at = now()
                  WHERE id = :id AND status = 'PENDENTE' RETURNING payment_ref
                ), upd AS (
                  UPDATE payments SET status = 'REEMBOLSADO', message = 'Pagamento reembolsado', refunded_at = now(), updated_at = now()
                  WHERE reference IN (SELECT payment_ref FROM done) AND CAST(:status AS text) = 'CONCLUIDO' AND status = 'PAGO'
                  RETURNING reference, company_id, api_client_id
                )
                INSERT INTO webhook_deliveries (company_id, payment_ref, event)
                SELECT upd.company_id, upd.reference, 'pagamento.reembolsado' FROM upd JOIN api_clients a ON a.id = upd.api_client_id WHERE a.webhook_url IS NOT NULL""")
                .param("id", r.id()).param("status", status).param("message", message).param("type", nullIfEmpty(messageType))
                .param("tid", nullIfEmpty(tid)).param("cp", nullIfEmpty(cp)).param("raw", json.writeValueAsString(raw)).update();
        return Optional.of(switch (status) {
            case "CONCLUIDO" -> new Fim(true, "Reembolso concluído", "O valor foi devolvido ao cartão do cliente. Pode fechar esta página e voltar ao painel.");
            case "CANCELADO" -> new Fim(false, "Reembolso cancelado", "Nada foi devolvido. Pode fechar esta página.");
            default -> new Fim(false, "Reembolso sem sucesso", message + ". Nada mudou no pagamento.");
        });
    }

    private static boolean sameAmount(String amount, BigDecimal expected) {
        try {
            return new BigDecimal(amount.strip().replace(',', '.')).compareTo(expected) == 0;
        } catch (NumberFormatException e) {
            return false;
        }
    }
}
