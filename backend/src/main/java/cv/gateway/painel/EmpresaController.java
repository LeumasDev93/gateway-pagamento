package cv.gateway.painel;

import cv.gateway.config.GatewayException;
import cv.gateway.pagamentos.Payment;
import cv.gateway.pagamentos.PaymentService;
import cv.gateway.pagamentos.Reembolsos;
import cv.gateway.seguranca.*;
import cv.gateway.webhooks.UrlGuard;
import cv.gateway.webhooks.WebhookService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/** Área da empresa. Todas as consultas usam a empresa da sessão, nunca uma recebida no pedido. */
@RestController
@RequestMapping("/interno/empresa")
public class EmpresaController {
    private final Integracoes integracoes;
    private final CredenciaisSisp sispConfigs;
    private final JdbcClient db;
    private final PaymentService payments;
    private final Movimentos movimentos;
    private final Contas contas;
    private final Cripto cripto;
    private final Tokens tokens;
    private final UrlGuard guard;
    private final WebhookService webhooks;
    private final Reembolsos reembolsos;

    public EmpresaController(JdbcClient db, PaymentService payments, Movimentos movimentos, Contas contas, Cripto cripto, Tokens tokens, UrlGuard guard, WebhookService webhooks, CredenciaisSisp sispConfigs, Integracoes integracoes, Reembolsos reembolsos) {
        this.reembolsos = reembolsos;
        this.integracoes = integracoes;
        this.sispConfigs = sispConfigs;
        this.db = db;
        this.payments = payments;
        this.movimentos = movimentos;
        this.contas = contas;
        this.cripto = cripto;
        this.tokens = tokens;
        this.guard = guard;
        this.webhooks = webhooks;
    }

    record AvisoRow(UUID id, String event, String status, int attempts, String lastError, OffsetDateTime createdAt) {}

    public record Aviso(UUID id, String event, String status, int attempts, String lastError, Instant createdAt) {}

    public record Detalhe(Payment.Painel payment, List<Aviso> webhooks, List<Reembolsos.Vista> refunds) {}

    record IntegracaoRow(UUID id, String name, String environment, String clientId, String returnUrl, String webhookUrl, boolean active, OffsetDateTime lastUsedAt) {}

    public record Integracao(UUID id, String name, String environment, String clientId, String returnUrl, String webhookUrl, boolean active, Instant lastUsedAt) {}

    public record NovaIntegracao(@NotBlank(message = "obrigatório") @Size(max = 80) String nome, @NotNull @Pattern(regexp = "teste|producao", message = "inválido") String ambiente,
            @NotBlank(message = "obrigatório") @Size(max = 500) String returnUrl, @Size(max = 500) String webhookUrl) {}

    public record Enderecos(@NotBlank(message = "obrigatório") @Size(max = 500) String returnUrl, @Size(max = 500) String webhookUrl) {}

    public record Estado(boolean active) {}

    public record NovoUtilizador(@NotBlank(message = "obrigatório") @Size(max = 80) String nome,
            @NotNull(message = "obrigatório") @Pattern(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "inválido") @Size(max = 200) String email,
            @NotNull @Pattern(regexp = "ADMIN|LEITURA", message = "inválido") String perfil) {}

    @GetMapping("/pagamentos")
    Movimentos.Pagina payments(@RequestAttribute PainelUser painelUser, @ModelAttribute Movimentos.Pesquisa pesquisa) {
        return movimentos.search(painelUser.companyId(), pesquisa);
    }

    @GetMapping("/pagamentos/{reference}")
    Detalhe payment(@RequestAttribute PainelUser painelUser, @PathVariable UUID reference) {
        Payment p = payments.findForCompany(reference, painelUser.companyId()).orElseThrow(() -> new GatewayException(404, "Pagamento não encontrado."));
        var hooks = db.sql("SELECT id, event, status, attempts, last_error, created_at FROM webhook_deliveries WHERE payment_ref = :r AND company_id = :c ORDER BY created_at DESC")
                .param("r", reference).param("c", painelUser.companyId()).query(AvisoRow.class).list().stream()
                .map(a -> new Aviso(a.id(), a.event(), a.status(), a.attempts(), a.lastError(), a.createdAt().toInstant())).toList();
        return new Detalhe(p.toPainel(), hooks, reembolsos.list(reference));
    }

    @PostMapping("/admin/avisos/{id}/reenviar")
    Resultado resend(@RequestAttribute PainelUser painelUser, @PathVariable UUID id) {
        UUID ref = db.sql("UPDATE webhook_deliveries SET status = 'PENDENTE', attempts = 0, next_attempt_at = now() WHERE id = :id AND company_id = :c AND status <> 'ENTREGUE' RETURNING payment_ref")
                .param("id", id).param("c", painelUser.companyId()).query(UUID.class).optional()
                .orElseThrow(() -> new GatewayException(404, "Aviso não encontrado ou já entregue."));
        webhooks.deliverDue(ref);
        return Resultado.of("Reenvio feito: veja o resultado na lista.");
    }

    public record Credenciais(@NotNull(message = "obrigatório") @Pattern(regexp = "\\d{1,20}", message = "só pode ter algarismos") String posId, @Size(max = 200) String posAutCode,
            @Size(max = 30) String merchantId, @Size(max = 300) String initUrl, @Size(max = 2) String language) {}

    @GetMapping("/admin/sisp")
    List<CredenciaisSisp.Vista> sisp(@RequestAttribute PainelUser painelUser) {
        return sispConfigs.list(painelUser.companyId());
    }

    @PutMapping("/admin/sisp/{environment}")
    Resultado saveSisp(@RequestAttribute PainelUser painelUser, @PathVariable String environment, @Valid @RequestBody Credenciais body) {
        sispConfigs.save(painelUser.id(), painelUser.companyId(), environment, body.posId(), body.posAutCode(), body.merchantId(), body.initUrl(), body.language());
        return Resultado.of("Credenciais guardadas.");
    }

    @GetMapping("/admin/integracoes")
    List<Integracao> clients(@RequestAttribute PainelUser painelUser) {
        return integracoes.list(painelUser.companyId());
    }

    private String optionalUrl(String v) {
        return v == null || v.isBlank() ? null : guard.check(v).toString();
    }

    @PostMapping("/admin/integracoes")
    Resultado createClient(@RequestAttribute PainelUser painelUser, @Valid @RequestBody NovaIntegracao body) {
        return integracoes.create(painelUser.id(), painelUser.companyId(), body);
    }

    private void change(PainelUser user, UUID id, int rows, String action) {
        if (rows == 0) throw new GatewayException(404, "Integração não encontrada.");
        contas.audit(user.id(), user.companyId(), action, id.toString());
    }

    @PutMapping("/admin/integracoes/{id}")
    Resultado updateClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @Valid @RequestBody Enderecos body) {
        change(painelUser, id, db.sql("UPDATE api_clients SET return_url = :r, webhook_url = :w WHERE id = :id AND company_id = :c")
                .param("r", guard.check(body.returnUrl()).toString()).param("w", optionalUrl(body.webhookUrl())).param("id", id).param("c", painelUser.companyId()).update(), "integracao.editada");
        return Resultado.of("Endereços guardados.");
    }

    @PutMapping("/admin/integracoes/{id}/estado")
    Resultado toggleClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @RequestBody Estado body) {
        change(painelUser, id, db.sql("UPDATE api_clients SET active = :a WHERE id = :id AND company_id = :c").param("a", body.active()).param("id", id).param("c", painelUser.companyId()).update(),
                body.active() ? "integracao.ativada" : "integracao.desativada");
        return Resultado.of(body.active() ? "Integração ativada." : "Integração desativada.");
    }

    @PostMapping("/admin/integracoes/{id}/segredo")
    Resultado rotate(@RequestAttribute PainelUser painelUser, @PathVariable UUID id) {
        return integracoes.rotate(painelUser.id(), painelUser.companyId(), id);
    }

    @GetMapping("/admin/utilizadores")
    List<Contas.Utilizador> users(@RequestAttribute PainelUser painelUser) {
        return contas.list(painelUser.companyId());
    }

    @PostMapping("/admin/utilizadores")
    Resultado addUser(@RequestAttribute PainelUser painelUser, @Valid @RequestBody NovoUtilizador body) {
        Resultado result = contas.create(painelUser.companyId(), body.perfil(), body.nome(), body.email(), "Utilizador criado.");
        contas.audit(painelUser.id(), painelUser.companyId(), "utilizador.criado", body.email());
        return result;
    }

    @PutMapping("/admin/utilizadores/{id}/estado")
    Resultado toggleUser(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @RequestBody Estado body) {
        if (id.equals(painelUser.id())) throw new GatewayException(400, "Não pode desativar a sua própria conta.");
        if (db.sql("UPDATE users SET active = :a WHERE id = :id AND company_id = :c").param("a", body.active()).param("id", id).param("c", painelUser.companyId()).update() == 0)
            throw new GatewayException(404, "Utilizador não encontrado.");
        tokens.revoke(id);
        contas.audit(painelUser.id(), painelUser.companyId(), body.active() ? "utilizador.ativado" : "utilizador.desativado", id.toString());
        return Resultado.of(body.active() ? "Utilizador ativado." : "Utilizador desativado.");
    }
}
