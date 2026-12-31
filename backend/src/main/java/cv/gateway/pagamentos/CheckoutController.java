package cv.gateway.pagamentos;

import cv.gateway.config.GatewayException;
import cv.gateway.config.Definicoes;
import cv.gateway.portal360.Monitor360;
import cv.gateway.seguranca.Cripto;
import cv.gateway.sisp.Fingerprint;
import cv.gateway.sisp.SispConfigs;
import cv.gateway.webhooks.WebhookService;
import java.net.URI;
import java.time.OffsetDateTime;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/** Percurso do cliente final: checkout, página do SISP (ou simulador) e retorno à loja. */
@RestController
public class CheckoutController {
    private static final Logger log = LoggerFactory.getLogger(CheckoutController.class);
    private final PaymentService payments;
    private final WebhookService webhooks;
    private final Definicoes definicoes;
    private final JdbcClient db;
    private final ReembolsoController reembolsos;

    public CheckoutController(PaymentService payments, WebhookService webhooks, Definicoes definicoes, JdbcClient db, ReembolsoController reembolsos) {
        this.reembolsos = reembolsos;
        this.payments = payments;
        this.webhooks = webhooks;
        this.definicoes = definicoes;
        this.db = db;
    }

    private static ResponseEntity<String> redirect(String url) {
        return ResponseEntity.status(303).location(URI.create(url)).build();
    }

    private static Optional<UUID> uuid(String v) {
        try {
            return Optional.of(UUID.fromString(v));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    @GetMapping("/pagamento/checkout/{reference}")
    ResponseEntity<String> checkout(@PathVariable String reference, @RequestParam(defaultValue = "") String sessionId) {
        Payment p = uuid(reference).flatMap(payments::find).filter(x -> Cripto.equal(Cripto.sha256(sessionId), x.sessionHash())).orElse(null);
        if (p == null) return Html.message(404, "Pagamento não encontrado", "A ligação de pagamento não é válida.");
        if (!p.status().equals("PENDENTE")) return redirect(payments.merchantReturnUrl(p));
        if (!p.companyActive()) return Html.message(403, "Pagamento indisponível", "Esta empresa não está a aceitar pagamentos.");
        if (p.expiresAt().isBefore(OffsetDateTime.now())) return Html.message(410, "Pagamento expirado", "O tempo para pagar terminou. Volte à loja e inicie um novo pagamento.");
        try {
            var form = payments.sispForm(p);
            return Html.page(200, "Pagamento seguro", Html.topo(p.companyName(), p.plainAmount(), "/logos/" + p.companyId())
                    + (p.environment().equals("teste") ? "<p class=\"faixa\">Pagamento de teste: não há cobrança real</p>" : "")
                    + Html.corpo(Html.linhas("Descrição", p.description(), "Referência", p.merchantRef())
                    + "<p class=\"espera\"><span class=\"roda\"></span>A abrir a página de pagamento seguro…</p>"
                    + "<p class=\"suave\">Vai introduzir os dados do cartão na página da SISP. Se não avançar sozinho, use o botão.</p>"
                    + Html.form("f", form.url(), form.fields(), "<button class=\"primary\">Continuar para o pagamento</button>")) + "<script>document.getElementById('f').submit()</script>");
        } catch (GatewayException e) {
            log.error("Checkout {}: {}", reference, e.getMessage());
            Monitor360.erro(e);
            return Html.message(503, "Pagamento indisponível", "Não foi possível abrir o pagamento. Tente mais tarde.");
        }
    }

    /** O SISP devolve o resultado pelo browser do cliente. */
    @PostMapping(value = "/webhook/sisp/pagamentos/retorno/{reference}", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    ResponseEntity<String> sispReturn(@PathVariable String reference, @RequestParam Map<String, String> body) {
        try {
            Payment p = uuid(reference).flatMap(id -> payments.processReturn(id, body)).orElse(null);
            if (p == null) return Html.message(400, "Resposta inválida", "Não foi possível confirmar este pagamento. Se o cartão foi debitado, contacte a loja.");
            webhooks.deliverSoon(p.reference());
            return redirect(payments.merchantReturnUrl(p));
        } catch (RuntimeException e) {
            log.error("Erro no retorno SISP {}", reference, e);
            Monitor360.erro(e);
            return Html.message(500, "Erro ao confirmar", "Não foi possível confirmar o pagamento. Contacte a loja antes de tentar de novo.");
        }
    }

    /** Imita a página do SISP para pagamentos de TESTE de empresas sem credenciais. Nunca cobra. */
    @PostMapping(value = "/api/simulador", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    ResponseEntity<String> simulator(@RequestParam Map<String, String> f) {
        if ("4".equals(f.get("transactionCode"))) return reembolsos.simulator(f);
        String ref = f.getOrDefault("merchantRef", "");
        String session = f.getOrDefault("merchantSession", "");
        UUID reference = db.sql("SELECT reference FROM payments WHERE sisp_ref = :r AND sisp_session = :s AND simulator AND environment = 'teste'")
                .param("r", ref).param("s", session).query(UUID.class).optional().orElse(null);
        if (reference == null) return Html.message(404, "Simulador", "Pagamento desconhecido.");
        String amount = f.getOrDefault("amount", "");
        String time = f.getOrDefault("timeStamp", "");
        String expected = Fingerprint.request(SispConfigs.SIMULATOR_CODE, new Fingerprint.Request(time, amount, ref, session, f.getOrDefault("posID", ""), f.getOrDefault("currency", ""), f.getOrDefault("transactionCode", "")));
        if (!Cripto.equal(expected, f.get("fingerprint"))) return Html.message(400, "Simulador", "Assinatura do pedido inválida.");

        var ids = Map.of("merchantRespMerchantRef", ref, "merchantRespMerchantSession", session);
        String tid = String.valueOf(10_000_000 + new Random().nextInt(90_000_000));
        String mid = "SIM" + System.currentTimeMillis();
        String pan = "4242424242424242";
        String receipt = "SIMULADOR - SEM VALOR";
        var paid = new LinkedHashMap<>(ids);
        paid.putAll(Map.of("messageType", "8", "merchantRespCP", "0001", "merchantRespTid", tid, "merchantRespPurchaseAmount", amount, "merchantRespMessageID", mid,
                "merchantRespPan", pan, "merchantResp", "C", "merchantRespTimeStamp", time, "merchantRespClientReceipt", receipt));
        paid.put("resultFingerPrint", Fingerprint.response(SispConfigs.SIMULATOR_CODE, new Fingerprint.Response("8", "0001", tid, ref, session, amount, mid, pan, "C", time, "", "", receipt, "", "")));
        var declined = new LinkedHashMap<>(ids);
        declined.putAll(Map.of("messageType", "6", "merchantRespErrorDescription", "Cartão recusado (simulação)"));
        var cancelled = new LinkedHashMap<>(ids);
        cancelled.put("UserCancelled", "true");

        String action = definicoes.requirePublicUrl() + "/webhook/sisp/pagamentos/retorno/" + reference;
        return Html.page(200, "Simulador SISP", Html.topo(null, amount) + "<p class=\"faixa\">Simulador: não há cobrança real</p>"
                + Html.corpo("<h1>Escolha o resultado</h1><p class=\"suave\">Esta página substitui a da SISP nos pagamentos de teste.</p>" + Html.linhas("Referência SISP", ref)
                + Html.form("pagar", action, paid, "<button class=\"primary\">Pagar com cartão de teste</button>")
                + Html.form("recusar", action, declined, "<button>Simular cartão recusado</button>")
                + Html.form("cancelar", action, cancelled, "<button>Cancelar</button>")));
    }
}
