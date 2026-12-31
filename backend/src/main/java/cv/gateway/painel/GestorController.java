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
    private final JdbcClient db;
    private final Contas contas;
    private final Cripto cripto;
    private final Movimentos movimentos;
    private final Definicoes definicoes;
    private final UrlGuard urls;

    public GestorController(JdbcClient db, Contas contas, Cripto cripto, Movimentos movimentos, Definicoes definicoes, UrlGuard urls) {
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
            @NotNull(message = "obrigatório") @Pattern(regexp = EMAIL, message = "inválido") @Size(max = 200) String adminEmail) {}

    public record Sisp(@NotNull(message = "obrigatório") @Pattern(regexp = "\\d{1,20}", message = "só pode ter algarismos") String posId, @Size(max = 200) String posAutCode,
            @Size(max = 30) String merchantId, @Size(max = 300) String initUrl) {}

    public record Estado(boolean active) {}

    public record Linha(UUID id, String name, boolean active, boolean teste, boolean producao, BigDecimal total) {}

    public record Dados(UUID id, String name, String nif, String email, String phone, String website, boolean active) {}

    public record SispVista(String environment, String posId, String merchantId, String initUrl) {}

    record AcaoRow(String name, String action, String detail, OffsetDateTime createdAt) {}

    public record Acao(String name, String action, String detail, Instant createdAt) {}

    public record Detalhe(Dados company, List<SispVista> sisp, List<Contas.Utilizador> users, List<Acao> log) {}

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
                  COALESCE((SELECT sum(amount) FROM payments p WHERE p.company_id = c.id AND p.environment = 'producao' AND p.status = 'PAGO'), 0) AS total
                FROM companies c ORDER BY c.name""").query(Linha.class).list();
    }

    @PostMapping("/empresas")
    @Transactional
    public Resultado create(@RequestAttribute PainelUser painelUser, @Valid @RequestBody NovaEmpresa body) {
        Empresa e = body.empresa();
        UUID id = db.sql("INSERT INTO companies (name, nif, email, phone, website) VALUES (:n, :nif, :e, :p, :w) RETURNING id")
                .param("n", e.nome().strip()).param("nif", clean(e.nif())).param("e", e.email().strip()).param("p", clean(e.telefone())).param("w", clean(e.website()))
                .query(UUID.class).single();
        Resultado result = contas.create(id, "ADMIN", body.adminNome(), body.adminEmail(), "Empresa criada. Envie estes dados ao responsável.");
        contas.audit(painelUser.id(), id, "empresa.criada", e.nome().strip());
        return result;
    }

    @GetMapping("/empresas/{id}")
    Detalhe company(@PathVariable UUID id) {
        Dados c = db.sql("SELECT * FROM companies WHERE id = :id").param("id", id).query(Dados.class).optional().orElseThrow(() -> new GatewayException(404, "Empresa não encontrada."));
        var sisp = db.sql("SELECT environment, pos_id, merchant_id, init_url FROM sisp_configs WHERE company_id = :id").param("id", id).query(SispVista.class).list();
        var log = db.sql("SELECT u.name, l.action, l.detail, l.created_at FROM audit_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.company_id = :id ORDER BY l.created_at DESC LIMIT 20")
                .param("id", id).query(AcaoRow.class).list().stream().map(a -> new Acao(a.name(), a.action(), a.detail(), a.createdAt().toInstant())).toList();
        return new Detalhe(c, sisp, contas.list(id), log);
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

    @PutMapping("/empresas/{id}/estado")
    Resultado toggle(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @RequestBody Estado body) {
        found(db.sql("UPDATE companies SET active = :a WHERE id = :id").param("a", body.active()).param("id", id).update());
        contas.audit(painelUser.id(), id, body.active() ? "empresa.ativada" : "empresa.suspensa", null);
        return Resultado.of(body.active() ? "Empresa ativada." : "Empresa suspensa.");
    }

    @PutMapping("/empresas/{id}/sisp/{environment}")
    Resultado sisp(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable String environment, @Valid @RequestBody Sisp body) {
        if (!Set.of("teste", "producao").contains(environment)) throw new GatewayException(400, "Ambiente inválido.");
        String url = clean(body.initUrl());
        if (url != null) checkVinti4(url);
        String code = clean(body.posAutCode());
        String current = db.sql("SELECT pos_aut_code_enc FROM sisp_configs WHERE company_id = :c AND environment = :e").param("c", id).param("e", environment)
                .query(String.class).optional().orElse(null);
        if (code == null && current == null) throw new GatewayException(400, "Indique o código de autorização (posAutCode).");
        found(db.sql("SELECT count(*) FROM companies WHERE id = :id").param("id", id).query(Integer.class).single());
        db.sql("""
                INSERT INTO sisp_configs (company_id, environment, pos_id, pos_aut_code_enc, merchant_id, init_url) VALUES (:c, :e, :pos, :code, :mid, :url)
                ON CONFLICT (company_id, environment) DO UPDATE SET pos_id = EXCLUDED.pos_id, pos_aut_code_enc = EXCLUDED.pos_aut_code_enc,
                  merchant_id = EXCLUDED.merchant_id, init_url = EXCLUDED.init_url, updated_at = now()""")
                .param("c", id).param("e", environment).param("pos", body.posId()).param("code", code == null ? current : cripto.encrypt(code))
                .param("mid", clean(body.merchantId())).param("url", url).update();
        contas.audit(painelUser.id(), id, "sisp.configurado", environment + ", POS " + body.posId() + (code == null ? "" : ", código alterado"));
        return Resultado.of("Credenciais guardadas.");
    }

    /** O formulário leva dados do cliente: só pode ir para a Vinti4. */
    private static void checkVinti4(String url) {
        try {
            URI u = URI.create(url);
            if ("https".equals(u.getScheme()) && u.getUserInfo() == null && u.getHost() != null && u.getHost().matches("(.+\\.)?vinti4(net)?\\.cv")) return;
        } catch (IllegalArgumentException ignored) {
            // tratado abaixo
        }
        throw new GatewayException(400, "O endereço tem de ser https e do domínio vinti4net.cv ou vinti4.cv.");
    }

    @PostMapping("/empresas/{id}/utilizadores/{userId}/senha")
    Resultado reset(@RequestAttribute PainelUser painelUser, @PathVariable UUID id, @PathVariable UUID userId) {
        Resultado result = contas.reset(id, userId);
        contas.audit(painelUser.id(), id, "utilizador.senha_reposta", userId.toString());
        return result;
    }
}
