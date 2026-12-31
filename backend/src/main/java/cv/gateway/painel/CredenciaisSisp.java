package cv.gateway.painel;

import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Credenciais SISP de uma empresa, por ambiente. O código de autorização fica cifrado e nunca é devolvido. */
@Component
public class CredenciaisSisp {
    public record Vista(String environment, String posId, String merchantId, String initUrl) {}

    private final JdbcClient db;
    private final Cripto cripto;
    private final Contas contas;

    public CredenciaisSisp(JdbcClient db, Cripto cripto, Contas contas) {
        this.db = db;
        this.cripto = cripto;
        this.contas = contas;
    }

    private static String clean(String v) {
        return v == null || v.isBlank() ? null : v.strip();
    }

    public List<Vista> list(UUID company) {
        return db.sql("SELECT environment, pos_id, merchant_id, init_url FROM sisp_configs WHERE company_id = :id").param("id", company).query(Vista.class).list();
    }

    /** O endereço do SISP só o gestor altera: com keepUrl fica o que estava guardado. Código em branco mantém o atual. */
    public void save(UUID actor, UUID company, String environment, String posId, String posAutCode, String merchantId, String initUrl, boolean keepUrl) {
        if (!Set.of("teste", "producao").contains(environment)) throw new GatewayException(400, "Ambiente inválido.");
        String code = clean(posAutCode);
        String current = db.sql("SELECT pos_aut_code_enc FROM sisp_configs WHERE company_id = :c AND environment = :e").param("c", company).param("e", environment)
                .query(String.class).optional().orElse(null);
        if (code == null && current == null) throw new GatewayException(400, "Indique o código de autorização (posAutCode).");
        if (db.sql("SELECT count(*) FROM companies WHERE id = :id").param("id", company).query(Integer.class).single() == 0) throw new GatewayException(404, "Empresa não encontrada.");
        db.sql("""
                INSERT INTO sisp_configs (company_id, environment, pos_id, pos_aut_code_enc, merchant_id, init_url) VALUES (:c, :e, :pos, :code, :mid, :url)
                ON CONFLICT (company_id, environment) DO UPDATE SET pos_id = EXCLUDED.pos_id, pos_aut_code_enc = EXCLUDED.pos_aut_code_enc, merchant_id = EXCLUDED.merchant_id,
                  init_url = CASE WHEN CAST(:keep AS boolean) THEN sisp_configs.init_url ELSE EXCLUDED.init_url END, updated_at = now()""")
                .param("c", company).param("e", environment).param("pos", posId).param("code", code == null ? current : cripto.encrypt(code))
                .param("mid", clean(merchantId)).param("url", keepUrl ? null : clean(initUrl)).param("keep", keepUrl).update();
        contas.audit(actor, company, "sisp.configurado", environment + ", POS " + posId + (code == null ? "" : ", código alterado"));
    }
}
