package cv.gateway.config;

import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Configuração do gateway, definida no portal. */
@Component
public class Definicoes {
    private final JdbcClient db;

    public Definicoes(JdbcClient db) {
        this.db = db;
    }

    public Optional<String> publicUrl() {
        return db.sql("SELECT public_url FROM settings").query(String.class).optional();
    }

    /** Endereço público da API: links de checkout e retorno do SISP. */
    public String requirePublicUrl() {
        return publicUrl().orElseThrow(() -> new GatewayException(503, "O gestor ainda não definiu o endereço público da API no portal."));
    }

    public void savePublicUrl(String url) {
        db.sql("INSERT INTO settings (public_url) VALUES (:u) ON CONFLICT (id) DO UPDATE SET public_url = EXCLUDED.public_url, updated_at = now()").param("u", url).update();
    }
}
