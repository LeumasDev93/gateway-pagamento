package cv.gateway.painel;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import cv.gateway.seguranca.PainelUser;
import cv.gateway.webhooks.UrlGuard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.net.URI;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** Gestor do gateway: empresas e credenciais SISP de cada uma. */
@RestController
@RequestMapping("/interno/gestor")
public class GestorController {
    private final Integracoes integracoes;
    private final CredenciaisSisp sispConfigs;
    private final JdbcClient db;
    private final Contas contas;
    private final Cripto cripto;
    private final Movimentos movimentos;
    private final Logotipos logotipos;
    private final Definicoes definicoes;
    private final UrlGuard urls;

    public GestorController(JdbcClient db, Contas contas, Cripto cripto, Movimentos movimentos, Definicoes definicoes, UrlGuard urls, CredenciaisSisp sispConfigs, Integracoes integracoes, Logotipos logotipos) {
        this.integracoes = integracoes;
        this.logotipos = logotipos;
        this.sispConfigs = sispConfigs;
        this.db = db;
        this.contas = contas;
        this.cripto = cripto;
        this.movimentos = movimentos;
        this.definicoes = definicoes;
        this.urls = urls;
    }

    private static final String EMAIL = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+";

    public record Empresa(@NotBlank(message = "obrigatório") @Size(max = 200) String nome, @Size(max = 20) String nif,
            @NotNull(message = "obrigatório") @Pattern(regexp = EMAIL, message = "inválido") @Size(max = 200) String email, @Size(max = 30) String telefone,
            @Pattern(regexp = "(https?://.*)?", message = "deve começar por https://") @Size(max = 200) String website) {}

    public record NovaEmpresa(@NotNull @Valid Empresa empresa, @NotBlank(message = "obrigatório") @Size(max = 80) String adminNome,
            @NotNull(message = "obrigatório") @Pattern(regexp = EMAIL, message = "inválido") @Size(max = 200) String adminEmail, String logo) {}

    /** Imagem em base64. */
    public record Logo(String dados) {}

    public record Sisp(@NotNull(message = "obrigatório") @Pattern(regexp = "\\d{1,20}", message = "só pode ter algarismos") String posId, @Size(max = 200) String posAutCode,
            @Size(max = 30) String merchantId, @Size(max = 300) String initUrl, @Size(max = 2) String language) {}

    public record Estado(boolean active) {}

    public record Linha(UUID id, String name, boolean active, boolean teste, boolean producao, BigDecimal total, boolean logo) {}

    public record Dados(UUID id, String name, String nif, String email, String phone, String website, boolean active, boolean logo) {}

    public record SispVista(String environment, String posId, String merchantId, String initUrl, String language) {}

    record AcaoRow(String name, String action, String detail, OffsetDateTime createdAt) {}

    public record Acao(String name, String action, String detail, Instant createdAt) {}

    public record Detalhe(Dados company, List<SispVista> sisp, List<EmpresaController.Integracao> clients, List<Contas.Utilizador> users, List<Acao> log) {}

    private static String clean(String v) {
        return v == null || v.isBlank() ? null : v.strip();
    }

    @GetMapping("/pagamentos")
    Movimentos.Pagina payments(@RequestParam(required = false) UUID empresa, @ModelAttribute Movimentos.Pesquisa pesquisa) {
        return movimentos.search(empresa, pesquisa);
    }

    public record NovoEndereco(@NotBlank(message = "obrigatório") @Size(max = 200) String url) {}

    @PutMapping("/definicoes")
    Resultado settings(@RequestAttribute PainelUser painelUser, @Valid @RequestBody NovoEndereco body) {
        URI u = urls.check(body.url().strip().replaceAll("/+$", ""));
        if (!u.getRawPath().isEmpty() || u.getRawQuery() != null || u.getRawFragment() != null)
            throw new GatewayException(400, "Escreva só o domínio, por exemplo https://api.exemplo.cv");
        definicoes.savePublicUrl(u.toString());
        contas.audit(painelUser.id(), null, "definicoes.endereco", u.toString());
        return Resultado.of("Endereço guardado.");
    }

    @GetMapping("/empresas")
    List<Linha> companies() {
        return db.sql("""
                SELECT c.id, c.name, c.active,
                  EXISTS (SELECT 1 FROM sisp_configs s WHERE s.company_id = c.id AND s.environment = 'teste') AS teste,
                  EXISTS (SELECT 1 FROM sisp_configs s WHERE s.company_id = c.id AND s.environment = 'producao') AS producao,
                  COALESCE((SELECT sum(amount) FROM payments p WHERE p.company_id = c.id AND p.environment = 'producao' AND p.status = 'PAGO'), 0) AS total,
                  c.logo IS NOT NULL AS logo
                FROM companies c ORDER BY c.name""").query(Linha.class).list();
    }

    @PostMapping("/empresas")
    @Transactional
    public Resultado create(@RequestAttribute PainelUser painelUser, @Valid @RequestBody NovaEmpresa body) {
        Empresa e = body.empresa();
        UUID id = db.sql("INSERT INTO companies (name, nif, email, phone, website) VALUES (:n, :nif, :e, :p, :w) RETURNING id")
                .param("n", e.nome().strip()).param("nif", clean(e.nif())).param("e", e.email().strip()).param("p", clean(e.telefone())).param("w", clean(e.website()))
                .query(UUID.class).single();
        logotipos.guardar(id, body.logo());
        Resultado result = contas.create(id, "ADMIN", body.adminNome(), body.adminEmail(), "Empresa criada.");
        contas.audit(painelUser.id(), id, "empresa.criada", e.nome().strip());
        return result;
    }

    @GetMapping("/empresas/{id}")
    Detalhe company(@PathVariable UUID id) {
        Dados c = db.sql("SELECT id, name, nif, email, phone, website, active, logo IS NOT NULL AS logo FROM companies WHERE id = :id").param("id", id).query(Dados.class).optional().orElseThrow(() -> new GatewayException(404, "Empresa não encontrada."));
        var sisp = db.sql("SELECT environment, pos_id, merchant_id, init_url, language FROM sisp_configs WHERE company_id = :id").param("id", id).query(SispVista.class).list();
        var log = db.sql("SELECT u.name, l.action, l.detail, l.created_at FROM audit_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.company_id = :id ORDER BY l.created_at DESC LIMIT 20")
                .param("id", id).query(AcaoRow.class).list().stream().map(a -> new Acao(a.name(), a.action(), a.detail(), a.createdAt().toInstant())).toList();
        return new Detalhe(c, sisp, integracoes.list(id), contas.list(id), log);
    }

    private static void found(int rows) {
        if (rows == 0) throw new GatewayException(404, "Empresa não encontrada.");
    }

    @PutMapping("/empresas/{id}")
    Resultado update(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @Valid @RequestBody Empresa e) {
        found(db.sql("UPDATE companies SET name = :n, nif = :nif, email = :e, phone = :p, website = :w WHERE id = :id")
                .param("n", e.nome().strip()).param("nif", clean(e.nif())).param("e", e.email().strip()).param("p", clean(e.telefone())).param("w", clean(e.website())).param("id", id).update());
        contas.audit(painelUser.id(), id, "empresa.editada", null);
        return Resultado.of("Dados guardados.");
    }

    @PutMapping("/empresas/{id}/logo")
    Resultado logo(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @RequestBody Logo body) {
        if (!logotipos.guardar(id, body.dados())) throw new GatewayException(400, "Escolha uma imagem.");
        contas.audit(painelUser.id(), id, "empresa.logotipo", "alterado");
        return Resultado.of("Logótipo guardado.");
    }

    @PostMapping("/empresas/{id}/logo/remover")
    Resultado removeLogo(@RequestAttribute PainelUser painelUser, @PathVariable UUID id) {
        logotipos.remover(id);
        contas.audit(painelUser.id(), id, "empresa.logotipo", "removido");
        return Resultado.of("Logótipo removido.");
    }

    @PutMapping("/empresas/{id}/estado")
    Resultado toggle(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @RequestBody Estado body) {
        found(db.sql("UPDATE companies SET active = :a WHERE id = :id").param("a", body.active()).param("id", id).update());
        contas.audit(painelUser.id(), id, body.active() ? "empresa.ativada" : "empresa.suspensa", null);
        return Resultado.of(body.active() ? "Empresa ativada." : "Empresa suspensa.");
    }

    @PutMapping("/empresas/{id}/sisp/{environment}")
    Resultado sisp(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable String environment, @Valid @RequestBody Sisp body) {
        sispConfigs.save(painelUser.id(), id, environment, body.posId(), body.posAutCode(), body.merchantId(), body.initUrl(), body.language());
        return Resultado.of("Credenciais guardadas.");
    }

    /** O gestor cria as chaves de API de uma empresa, por exemplo para testar um pagamento. */
    @PostMapping("/empresas/{id}/integracoes")
    Resultado createClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @Valid @RequestBody EmpresaController.NovaIntegracao body) {
        found(db.sql("SELECT count(*) FROM companies WHERE id = :id").param("id", id).query(Integer.class).single());
        return integracoes.create(painelUser.id(), id, body);
    }

    @PutMapping("/empresas/{id}/integracoes/{clientId}")
    Resultado updateClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable UUID clientId, @Valid @RequestBody EmpresaController.Enderecos body) {
        return integracoes.update(painelUser.id(), id, clientId, body);
    }

    @PutMapping("/empresas/{id}/integracoes/{clientId}/estado")
    Resultado toggleClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable UUID clientId, @RequestBody EmpresaController.Estado body) {
        return integracoes.toggle(painelUser.id(), id, clientId, body.active());
    }

    @PostMapping("/empresas/{id}/integracoes/{clientId}/eliminar")
    Resultado deleteClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable UUID clientId) {
        return integracoes.delete(painelUser.id(), id, clientId);
    }

    @PostMapping("/empresas/{id}/integracoes/{clientId}/segredo")
    Resultado rotateClient(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable UUID clientId) {
        return integracoes.rotate(painelUser.id(), id, clientId);
    }

    @PostMapping("/empresas/{id}/utilizadores/{userId}/senha")
    Resultado reset(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable UUID userId) {
        Resultado result = contas.reset(id, userId);
        contas.audit(painelUser.id(), id, "utilizador.senha_reposta", userId.toString());
        return result;
    }
}
