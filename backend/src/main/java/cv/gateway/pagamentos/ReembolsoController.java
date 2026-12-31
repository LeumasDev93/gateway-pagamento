package cv.gateway.pagamentos;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.painel.Contas;
import cv.gateway.portal360.Monitor360;
import cv.gateway.seguranca.Cripto;
import cv.gateway.seguranca.PainelUser;
import cv.gateway.sisp.Fingerprint;
import cv.gateway.sisp.SispConfigs;
import cv.gateway.webhooks.WebhookService;
import io.swagger.v3.oas.annotations.Hidden;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/** Reembolsos: pedido nos painéis, ida ao SISP (ou simulador) e retorno. */
@Hidden
@RestController
public class ReembolsoController {
    private static final Logger log = LoggerFactory.getLogger(ReembolsoController.class);

    public record Pedido(String url) {}

    private final Reembolsos reembolsos;
    private final PaymentService payments;
    private final WebhookService webhooks;
    private final Contas contas;
    private final Definicoes definicoes;
    private final JdbcClient db;

    public ReembolsoController(Reembolsos reembolsos, PaymentService payments, WebhookService webhooks, Contas contas, Definicoes definicoes, JdbcClient db) {
        this.reembolsos = reembolsos;
        this.payments = payments;
        this.webhooks = webhooks;
        this.contas = contas;
        this.definicoes = definicoes;
        this.db = db;
    }

    private Pedido start(Payment p, PainelUser user) {
        String url = reembolsos.start(p, user);
        contas.audit(user.id(), p.companyId(), "reembolso.pedido", p.merchantRef() + ", " + p.plainAmount() + " CVE");
        return new Pedido(url);
    }

    /** Administrador da empresa: só pagamentos da sua empresa. */
    @PostMapping("/interno/empresa/admin/pagamentos/{reference}/reembolso")
    Pedido company(@RequestAttribute PainelUser painelUser, @PathVariable UUID reference) {
        return start(payments.findForCompany(reference, painelUser.companyId()).orElseThrow(() -> new GatewayException(404, "Pagamento não encontrado.")), painelUser);
    }

    @PostMapping("/interno/gestor/pagamentos/{reference}/reembolso")
    Pedido manager(@RequestAttribute PainelUser painelUser, @PathVariable UUID reference) {
        return start(payments.find(reference).orElseThrow(() -> new GatewayException(404, "Pagamento não encontrado.")), painelUser);
    }

    @GetMapping("/pagamento/reembolso/{reference}")
    ResponseEntity<String> open(@PathVariable UUID reference, @RequestParam(name = "t", defaultValue = "") String token) {
        try {
            var form = reembolsos.form(reference, token).orElse(null);
            if (form == null) return Html.message(404, "Reembolso indisponível", "Esta ligação já não é válida. Volte ao painel e peça o reembolso de novo.");
            return Html.page(200, "Reembolso", "<h1>Reembolso</h1><p>" + Html.esc(form.fields().get("amount")) + " CVE</p><p>A abrir o SISP…</p>"
                    + Html.form("f", form.url(), form.fields(), "<button class=\"primary\">Continuar</button>") + "<script>document.getElementById('f').submit()</script>");
        } catch (GatewayException e) {
            log.error("Reembolso {}: {}", reference, e.getMessage());
            Monitor360.erro(e);
            return Html.message(503, "Reembolso indisponível", "Não foi possível abrir o reembolso. Tente mais tarde.");
        }
    }

    /** O SISP devolve o resultado pelo browser de quem pediu o reembolso. */
    @PostMapping(value = "/webhook/sisp/pagamentos/retorno/{reference}/reembolso", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    ResponseEntity<String> sispReturn(@PathVariable UUID reference, @RequestParam Map<String, String> body) {
        try {
            var fim = reembolsos.processReturn(reference, body).orElse(null);
            if (fim == null) return Html.message(400, "Resposta inválida", "Não foi possível confirmar este reembolso. Verifique no portal do SISP antes de tentar de novo.");
            if (fim.ok()) webhooks.deliverSoon(reference);
            return Html.message(200, fim.title(), fim.text());
        } catch (RuntimeException e) {
            log.error("Erro no retorno de reembolso {}", reference, e);
            Monitor360.erro(e);
            return Html.message(500, "Erro ao confirmar", "Não foi possível confirmar o reembolso. Verifique no portal do SISP antes de tentar de novo.");
        }
    }

    /** Parte do simulador (ver CheckoutController) que imita a anulação. Nunca devolve dinheiro. */
    ResponseEntity<String> simulator(Map<String, String> f) {
        String ref = f.getOrDefault("merchantRef", "");
        String session = f.getOrDefault("merchantSession", "");
        record Alvo(UUID reference, String sispTransactionId, String clearingPeriod) {}
        Alvo alvo = db.sql("""
                SELECT p.reference, p.sisp_transaction_id, p.clearing_period FROM refunds r JOIN payments p ON p.reference = r.payment_ref
                WHERE p.sisp_ref = :r AND r.sisp_session = :s AND r.status = 'PENDENTE' AND p.simulator AND p.environment = 'teste'""")
                .param("r", ref).param("s", session).query(Alvo.class).optional().orElse(null);
        if (alvo == null) return Html.message(404, "Simulador", "Reembolso desconhecido.");
        String amount = f.getOrDefault("amount", "");
        String time = f.getOrDefault("timeStamp", "");
        String expected = Fingerprint.request(SispConfigs.SIMULATOR_CODE, new Fingerprint.Request(time, amount, ref, session, f.getOrDefault("posID", ""), f.getOrDefault("currency", ""), Reembolsos.REVERSAL));
        if (!Cripto.equal(expected, f.get("fingerprint"))) return Html.message(400, "Simulador", "Assinatura do pedido inválida.");
        if (!alvo.sispTransactionId().equals(f.get("transactionID")) || !alvo.clearingPeriod().equals(f.get("clearingPeriod"))) {
            return Html.message(400, "Simulador", "A transação indicada não é a deste pagamento.");
        }

        var ids = Map.of("merchantRespMerchantRef", ref, "merchantRespMerchantSession", session);
        String mid = "SIM" + System.currentTimeMillis();
        var done = new LinkedHashMap<>(ids);
        done.putAll(Map.of("messageType", Reembolsos.REVERSAL_OK, "merchantRespCP", alvo.clearingPeriod(), "merchantRespTid", alvo.sispTransactionId(),
                "merchantRespPurchaseAmount", amount, "merchantRespMessageID", mid, "merchantRespTimeStamp", time));
        done.put("resultFingerPrint", Fingerprint.response(SispConfigs.SIMULATOR_CODE, new Fingerprint.Response(Reembolsos.REVERSAL_OK, alvo.clearingPeriod(),
                alvo.sispTransactionId(), ref, session, amount, mid, "", "", time, "", "", "", "", "")));
        var refused = new LinkedHashMap<>(ids);
        refused.putAll(Map.of("messageType", "6", "merchantRespErrorDescription", "Reembolso recusado (simulação)"));
        var cancelled = new LinkedHashMap<>(ids);
        cancelled.put("UserCancelled", "true");

        String action = definicoes.requirePublicUrl() + "/webhook/sisp/pagamentos/retorno/" + alvo.reference() + "/reembolso";
        return Html.page(200, "Simulador SISP", "<p><strong>Simulador: nenhum dinheiro é devolvido</strong></p><h1>Reembolsar " + Html.esc(amount) + " CVE</h1><p>Referência " + Html.esc(ref) + "</p>"
                + Html.form("reembolsar", action, done, "<button class=\"primary\">Confirmar reembolso</button>")
                + Html.form("recusar", action, refused, "<button>Simular recusa</button>")
                + Html.form("cancelar", action, cancelled, "<button>Cancelar</button>"));
    }
}
