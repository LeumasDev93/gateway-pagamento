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
        return db.sql("SELECT id, name, environment, client_id, return_url, webhook_url, active, last_used_at FROM api_clients WHERE company_id = :c ORDER BY created_at DESC")
                .param("c", company).query(EmpresaController.IntegracaoRow.class).list().stream()
                .map(r -> new EmpresaController.Integracao(r.id(), r.name(), r.environment(), r.clientId(), r.returnUrl(), r.webhookUrl(), r.active(), r.lastUsedAt() == null ? null : r.lastUsedAt().toInstant())).toList();
    }

    /** O segredo e a chave de assinatura só são devolvidos aqui, uma vez. */
    public Resultado create(UUID actor, UUID company, EmpresaController.NovaIntegracao body) {
        String returnUrl = guard.check(body.returnUrl()).toString();
        String webhookUrl = body.webhookUrl() == null || body.webhookUrl().isBlank() ? null : guard.check(body.webhookUrl()).toString();
        if (body.ambiente().equals("producao") && db.sql("SELECT count(*) FROM sisp_configs WHERE company_id = :c AND environment = 'producao'")
                .param("c", company).query(Integer.class).single() == 0)
            throw new GatewayException(400, "Configure primeiro as credenciais SISP de produção.");
        String clientId = Cripto.hex(16);
        String secret = Cripto.token(32);
        String signingKey = Cripto.token(32);
        db.sql("INSERT INTO api_clients (company_id, name, environment, client_id, secret_hash, signing_key_enc, return_url, webhook_url) VALUES (:c, :n, :e, :id, :h, :k, :r, :w)")
                .param("c", company).param("n", body.nome().strip()).param("e", body.ambiente()).param("id", clientId).param("h", Cripto.sha256(secret))
                .param("k", cripto.encrypt(signingKey)).param("r", returnUrl).param("w", webhookUrl).update();
        contas.audit(actor, company, "integracao.criada", body.nome().strip() + ", " + body.ambiente());
        return Resultado.of("Integração criada.", "clientId", clientId, "clientSecret", secret, "Chave de assinatura", signingKey);
    }

    public Resultado rotate(UUID actor, UUID company, UUID id) {
        String secret = Cripto.token(32);
        if (db.sql("UPDATE api_clients SET secret_hash = :h WHERE id = :id AND company_id = :c").param("h", Cripto.sha256(secret)).param("id", id).param("c", company).update() == 0)
            throw new GatewayException(404, "Integração não encontrada.");
        contas.audit(actor, company, "integracao.segredo_trocado", id.toString());
        tokens.revoke(id);
        return Resultado.of("O segredo anterior deixou de funcionar.", "clientSecret", secret);
    }
}
