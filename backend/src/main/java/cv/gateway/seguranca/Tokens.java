package cv.gateway.seguranca;

import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Tokens opacos guardados por hash: podem ser revogados a qualquer momento. */
@Component
public class Tokens {
    public enum Kind { API, PAINEL }

    private final JdbcClient db;

    public Tokens(JdbcClient db) {
        this.db = db;
    }

    public String issue(Kind kind, UUID subject, int seconds) {
        String token = Cripto.token(32);
        db.sql("INSERT INTO tokens (hash, kind, subject, expires_at) VALUES (:hash, :kind, :subject, now() + make_interval(secs => :seconds))")
                .param("hash", Cripto.sha256(token)).param("kind", kind.name()).param("subject", subject).param("seconds", seconds).update();
        return token;
    }

    public Optional<UUID> resolve(Kind kind, String authorization) {
        if (authorization == null || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)) return Optional.empty();
        return db.sql("SELECT subject FROM tokens WHERE hash = :hash AND kind = :kind AND expires_at > now()")
                .param("hash", Cripto.sha256(authorization.substring(7).strip())).param("kind", kind.name()).query(UUID.class).optional();
    }

    public void revoke(UUID subject) {
        db.sql("DELETE FROM tokens WHERE subject = :s").param("s", subject).update();
    }

    public void deleteExpired() {
        db.sql("DELETE FROM tokens WHERE expires_at < now()").update();
    }
}
