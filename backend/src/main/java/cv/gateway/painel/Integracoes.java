package cv.gateway.painel;

import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import cv.gateway.seguranca.Tokens;
import cv.gateway.webhooks.UrlGuard;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Chaves de API de uma empresa. Usadas pelo painel da empresa e pelo gestor. */
@Component
public class Integracoes {
    private final JdbcClient db;
    private final Cripto cripto;
    private final Contas contas;
    private final UrlGuard guard;
    private final Tokens tokens;

    public Integracoes(JdbcClient db, Cripto cripto, Contas contas, UrlGuard guard, Tokens tokens) {
        this.db = db;
        this.cripto = cripto;
        this.contas = contas;
        this.guard = guard;
        this.tokens = tokens;
    }

    public List<EmpresaController.Integracao> list(UUID company) {
        return db.sql("SELECT id, name, environment, client_id, return_url, webhook_url, active, last_used_at FROM api_clients WHERE company_id = :c AND deleted_at IS NULL ORDER BY created_at DESC")
                .param("c", company).query(EmpresaController.IntegracaoRow.class).list().stream()
                .map(r -> new EmpresaController.Integracao(r.id(), r.name(), r.environment(), r.clientId(), r.returnUrl(), r.webhookUrl(), r.active(), r.lastUsedAt() == null ? null : r.lastUsedAt().toInstant())).toList();
    }

    /** O segredo e a chave de assinatura só são devolvidos aqui, uma vez. */
    public Resultado create(UUID actor, UUID company, EmpresaController.NovaIntegracao body) {
        String returnUrl = guard.check(body.returnUrl()).toString();
        String webhookUrl = optionalUrl(body.webhookUrl());
        if (body.ambiente().equals("producao") && db.sql("SELECT count(*) FROM sisp_configs WHERE company_id = :c AND environment = 'producao'")
                .param("c", company).query(Integer.class).single() == 0)
            throw new GatewayException(400, "Configure primeiro as credenciais SISP de produção.");
        // Para mudar endereços edita-se a integração: duas com o mesmo nome e ambiente não se distinguem
        if (db.sql("SELECT count(*) FROM api_clients WHERE company_id = :c AND environment = :e AND lower(name) = lower(:n) AND deleted_at IS NULL")
                .param("c", company).param("e", body.ambiente()).param("n", body.nome().strip()).query(Integer.class).single() > 0)
            throw new GatewayException(409, "Já existe uma integração com este nome neste ambiente. Edite essa, ou escolha outro nome.");
        String clientId = Cripto.hex(16);
        String secret = Cripto.token(32);
        String signingKey = Cripto.token(32);
        db.sql("INSERT INTO api_clients (company_id, name, environment, client_id, secret_hash, signing_key_enc, return_url, webhook_url) VALUES (:c, :n, :e, :id, :h, :k, :r, :w)")
                .param("c", company).param("n", body.nome().strip()).param("e", body.ambiente()).param("id", clientId).param("h", Cripto.sha256(secret))
                .param("k", cripto.encrypt(signingKey)).param("r", returnUrl).param("w", webhookUrl).update();
        contas.audit(actor, company, "integracao.criada", body.nome().strip() + ", " + body.ambiente());
        return Resultado.of("Integração criada.", "clientId", clientId, "clientSecret", secret, "Chave de assinatura", signingKey);
    }

    private String optionalUrl(String v) {
        return v == null || v.isBlank() ? null : guard.check(v).toString();
    }

    private void changed(UUID actor, UUID company, UUID id, int rows, String action) {
        if (rows == 0) throw new GatewayException(404, "Integração não encontrada.");
        contas.audit(actor, company, action, id.toString());
    }

    public Resultado update(UUID actor, UUID company, UUID id, EmpresaController.Enderecos body) {
        changed(actor, company, id, db.sql("UPDATE api_clients SET return_url = :r, webhook_url = :w WHERE id = :id AND company_id = :c AND deleted_at IS NULL")
                .param("r", guard.check(body.returnUrl()).toString()).param("w", optionalUrl(body.webhookUrl())).param("id", id).param("c", company).update(), "integracao.editada");
        return Resultado.of("Endereços guardados.");
    }

    public Resultado toggle(UUID actor, UUID company, UUID id, boolean active) {
        changed(actor, company, id, db.sql("UPDATE api_clients SET active = :a WHERE id = :id AND company_id = :c AND deleted_at IS NULL").param("a", active).param("id", id).param("c", company).update(),
                active ? "integracao.ativada" : "integracao.desativada");
        return Resultado.of(active ? "Integração ativada." : "Integração desativada.");
    }

    /** Não apaga a linha: os pagamentos já criados continuam a precisar dela para o retorno e os avisos. */
    public Resultado delete(UUID actor, UUID company, UUID id) {
        String name = db.sql("UPDATE api_clients SET deleted_at = now(), active = false WHERE id = :id AND company_id = :c AND deleted_at IS NULL RETURNING name || ', ' || environment")
                .param("id", id).param("c", company).query(String.class).optional().orElseThrow(() -> new GatewayException(404, "Integração não encontrada."));
        contas.audit(actor, company, "integracao.eliminada", name);
        tokens.revoke(id);
        return Resultado.of("Integração eliminada.");
    }

    public Resultado rotate(UUID actor, UUID company, UUID id) {
        String secret = Cripto.token(32);
        if (db.sql("UPDATE api_clients SET secret_hash = :h WHERE id = :id AND company_id = :c AND deleted_at IS NULL").param("h", Cripto.sha256(secret)).param("id", id).param("c", company).update() == 0)
            throw new GatewayException(404, "Integração não encontrada.");
        contas.audit(actor, company, "integracao.segredo_trocado", id.toString());
        tokens.revoke(id);
        return Resultado.of("O segredo anterior deixou de funcionar.", "clientSecret", secret);
    }
}
