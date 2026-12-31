package cv.gateway.config;

import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Configuração do gateway, definida no portal. */
@Component
public class Definicoes {
    private final JdbcClient db;

    private final String portalUrlInicial, portalAppInicial;

    public Definicoes(JdbcClient db, @Value("${PORTAL_URL:}") String portalUrl, @Value("${PORTAL_APP_ID:}") String portalApp) {
        this.db = db;
        this.portalUrlInicial = portalUrl;
        this.portalAppInicial = portalApp;
    }

    public Optional<String> publicUrl() {
        return db.sql("SELECT public_url FROM settings WHERE public_url IS NOT NULL").query(String.class).optional();
    }

    /** Endereço público da API: links de checkout e retorno do SISP. */
    public String requirePublicUrl() {
        return publicUrl().orElseThrow(() -> new GatewayException(503, "O gestor ainda não definiu o endereço público da API no portal."));
    }

    public void savePublicUrl(String url) {
        db.sql("INSERT INTO settings (public_url) VALUES (:u) ON CONFLICT (id) DO UPDATE SET public_url = EXCLUDED.public_url, updated_at = now()").param("u", url).update();
    }

    /** Ligação ao Portal 360. As chaves de monitorização vêm cifradas. */
    public record Portal(String portalUrl, String portalAppPainel, String portalAppApi, String chavePainelEnc, String chaveApiEnc) {
        /** Não mostrar as chaves nos registos. */
        @Override
        public String toString() {
            return portalUrl + " " + portalAppPainel + " " + portalAppApi;
        }
    }

    public Portal portal() {
        return comInicial(db.sql("SELECT portal_url, portal_app_painel, portal_app_api, chave_painel_enc, chave_api_enc FROM settings").query(Portal.class).optional()
                .orElse(new Portal(null, null, null, null, null)), portalUrlInicial, portalAppInicial);
    }

    /**
     * Enquanto o gestor não guardar a ligação nas Definições, vale a de PORTAL_URL e PORTAL_APP_ID.
     * É o que permite a primeira entrada pelo Portal 360, sem criar um utilizador à mão.
     */
    static Portal comInicial(Portal guardado, String url, String app) {
        if (guardado.portalUrl() != null || url == null || app == null) return guardado;
        String u = url.strip().replaceAll("/+$", ""), a = app.strip();
        if (!u.matches("https://[^/\\s?#@]+|http://localhost(:\\d+)?") || !a.matches("[A-Za-z0-9][A-Za-z0-9._-]{2,79}")) return guardado;
        return new Portal(u, a, null, null, null);
    }

    /** Envio de emails pelo Resend. A chave vem cifrada. */
    public record Email(String remetente, String chaveEnc) {
        @Override
        public String toString() {
            return String.valueOf(remetente);
        }
    }

    public Email email() {
        return db.sql("SELECT email_from AS remetente, resend_key_enc AS chave_enc FROM settings").query(Email.class).optional().orElse(new Email(null, null));
    }

    public void saveEmail(Email e) {
        db.sql("""
                INSERT INTO settings (email_from, resend_key_enc) VALUES (:f, :k)
                ON CONFLICT (id) DO UPDATE SET email_from = EXCLUDED.email_from, resend_key_enc = EXCLUDED.resend_key_enc, updated_at = now()""")
                .param("f", e.remetente()).param("k", e.chaveEnc()).update();
    }

    public void savePortal(Portal p) {
        db.sql("""
                INSERT INTO settings (portal_url, portal_app_painel, portal_app_api, chave_painel_enc, chave_api_enc) VALUES (:url, :painel, :api, :cp, :ca)
                ON CONFLICT (id) DO UPDATE SET portal_url = EXCLUDED.portal_url, portal_app_painel = EXCLUDED.portal_app_painel, portal_app_api = EXCLUDED.portal_app_api,
                  chave_painel_enc = EXCLUDED.chave_painel_enc, chave_api_enc = EXCLUDED.chave_api_enc, updated_at = now()""")
                .param("url", p.portalUrl()).param("painel", p.portalAppPainel()).param("api", p.portalAppApi()).param("cp", p.chavePainelEnc()).param("ca", p.chaveApiEnc()).update();
    }
}
