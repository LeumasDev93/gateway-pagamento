package cv.gateway.pagamentos;

import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/** API pública usada pelas plataformas das empresas. */
@RestController
@RequestMapping("/api/v1")
public class ApiController {
    private static final int TOKEN_SECONDS = 3600;
    private final PaymentService payments;
    private final Tokens tokens;
    private final Limites limites;
    private final JdbcClient db;

    public ApiController(PaymentService payments, Tokens tokens, Limites limites, JdbcClient db) {
        this.payments = payments;
        this.tokens = tokens;
        this.limites = limites;
        this.db = db;
    }

    public record Credentials(@NotBlank(message = "obrigatório") String clientId, @NotBlank(message = "obrigatório") String clientSecret) {}

    public record HmacRequest(@NotBlank(message = "obrigatório") String reference, @NotBlank(message = "obrigatório") String hmacFingerprint) {}

    @PostMapping("/authorize")
    Map<String, Object> authorize(@Valid @RequestBody Credentials c, HttpServletRequest req) {
        limites.check("authorize:" + req.getRemoteAddr(), 60, 60);
        ApiClient client = db.sql("SELECT a.* FROM api_clients a JOIN companies c ON c.id = a.company_id WHERE a.client_id = :id AND a.active AND c.active")
                .param("id", c.clientId()).query(ApiClient.class).optional()
                .filter(a -> Cripto.equal(Cripto.sha256(c.clientSecret()), a.secretHash()))
                .orElseThrow(() -> new GatewayException(401, "Credenciais inválidas."));
        db.sql("UPDATE api_clients SET last_used_at = now() WHERE id = :id").param("id", client.id()).update();
        var out = new LinkedHashMap<String, Object>();
        out.put("accessToken", tokens.issue(Tokens.Kind.API, client.id(), TOKEN_SECONDS));
        out.put("expiresIn", TOKEN_SECONDS);
        out.put("error", null);
        return out;
    }

    @PostMapping("/pagamentos/intencao/compras")
    @ResponseStatus(HttpStatus.CREATED)
    PaymentService.Intent create(@RequestAttribute ApiClient apiClient, @Valid @RequestBody IntentRequest body) {
        return payments.create(apiClient, body);
    }

    @PostMapping({"/pagamentos/intencao/servico", "/pagamentos/intencao/recarga"})
    void notAvailable() {
        throw new GatewayException(501, "Tipo de pagamento ainda não disponível.");
    }

    @GetMapping("/pagamentos/intencao/{reference}")
    Payment.Public get(@RequestAttribute ApiClient apiClient, @PathVariable UUID reference) {
        return payments.getForClient(reference, apiClient).toPublic();
    }

    @GetMapping("/pagamentos/intencao/referencia/{merchantRef}")
    Payment.Public getByRef(@RequestAttribute ApiClient apiClient, @PathVariable String merchantRef) {
        return payments.getByMerchantRef(merchantRef, apiClient).toPublic();
    }

    @GetMapping("/pagamentos")
    Map<String, Object> list(@RequestAttribute ApiClient apiClient, @RequestParam(required = false) String status, @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to, @RequestParam(defaultValue = "50") int limit, @RequestParam(defaultValue = "0") int offset) {
        var f = PaymentFilter.of(apiClient.companyId(), apiClient.environment(), status, from, to, null, Math.min(100, limit), offset);
        return Map.of("limit", f.limit(), "offset", f.offset(), "pagamentos", payments.list(f).stream().map(Payment::toPublic).toList());
    }

    @PostMapping("/pagamentos/validar-hmac")
    Map<String, Object> validate(@RequestAttribute ApiClient apiClient, @Valid @RequestBody HmacRequest body) {
        UUID reference;
        try {
            reference = UUID.fromString(body.reference());
        } catch (IllegalArgumentException e) {
            throw new GatewayException(400, "reference inválida.");
        }
        Payment p = payments.getForClient(reference, apiClient);
        if (!p.apiClientId().equals(apiClient.id())) throw new GatewayException(404, "Pagamento não encontrado.");
        boolean valid = !p.status().equals("PENDENTE") && Cripto.equal(body.hmacFingerprint(), payments.returnFingerprint(p, apiClient.signingKeyEnc()));
        return Map.of("valido", valid, "status", p.status(), "mensagem", valid ? "HMAC válido" : "HMAC inválido");
    }
}
