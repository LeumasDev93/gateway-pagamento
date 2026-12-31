package cv.gateway.seguranca;

import cv.gateway.config.GatewayException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Limite de pedidos por janela fixa, partilhado por todas as instâncias. */
@Component
public class Limites {
    private final JdbcClient db;

    public Limites(JdbcClient db) {
        this.db = db;
    }

    public void check(String key, int max, int seconds) {
        int count = db.sql("""
                INSERT INTO rate_limits (key, count, window_start) VALUES (:key, 1, now())
                ON CONFLICT (key) DO UPDATE SET
                  count = CASE WHEN rate_limits.window_start < now() - make_interval(secs => :s) THEN 1 ELSE rate_limits.count + 1 END,
                  window_start = CASE WHEN rate_limits.window_start < now() - make_interval(secs => :s) THEN now() ELSE rate_limits.window_start END
                RETURNING count""").param("key", key).param("s", seconds).query(Integer.class).single();
        if (count > max) throw new GatewayException(429, "Demasiadas tentativas. Tente mais tarde.");
    }

    public void deleteOld() {
        db.sql("DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'").update();
    }
}
