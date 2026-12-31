package cv.gateway.painel;

import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import cv.gateway.seguranca.Tokens;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

/** Contas de utilizador, palavras-passe e registo de ações. */
@Component
public class Contas {
    private final JdbcClient db;
    private final Tokens tokens;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(12);
    // Usado quando o email não existe, para o tempo de resposta não revelar que contas existem
    private final String dummy = encoder.encode("conta-inexistente");

    public Contas(JdbcClient db, Tokens tokens) {
        this.db = db;
        this.tokens = tokens;
    }

    /** O BCrypt só usa os primeiros 72 bytes. */
    private static void checkPassword(String p) {
        if (p == null || p.length() < 12) throw new GatewayException(400, "A palavra-passe deve ter pelo menos 12 caracteres.");
        if (p.getBytes(StandardCharsets.UTF_8).length > 72) throw new GatewayException(400, "A palavra-passe é demasiado longa.");
    }

    private boolean matches(String password, String hash) {
        return password != null && password.getBytes(StandardCharsets.UTF_8).length <= 72 && encoder.matches(password, hash);
    }

    public String login(String email, String password) {
        record Row(UUID id, String passwordHash) {}
        var row = db.sql("SELECT u.id, u.password_hash FROM users u LEFT JOIN companies c ON c.id = u.company_id WHERE u.email = :e AND u.active AND (u.company_id IS NULL OR c.active)")
                .param("e", email).query(Row.class).optional();
        if (!matches(password, row.map(Row::passwordHash).orElse(dummy)) || row.isEmpty()) throw new GatewayException(400, "Email ou palavra-passe incorretos.");
        return newSession(row.get().id());
    }

    private String newSession(UUID userId) {
        return tokens.issue(Tokens.Kind.PAINEL, userId, 12 * 3600);
    }

    /**
     * Sessão de gestor para quem o Portal 360 já autenticou e autorizou. Nunca entra numa conta de empresa.
     * A conta criada aqui não tem palavra-passe utilizável: só entra pelo portal, ou depois do comando criar-gestor.
     */
    public String loginSso(String email, String name, int seconds) {
        record Row(UUID id, String role, boolean active) {}
        String unusable = encoder.encode(Cripto.token(32));
        boolean created = db.sql("INSERT INTO users (role, name, email, password_hash) VALUES ('GESTOR', :n, :e, :p) ON CONFLICT (email) DO NOTHING")
                .param("n", name).param("e", email).param("p", unusable).update() > 0;
        var row = db.sql("SELECT id, role, active FROM users WHERE email = :e").param("e", email).query(Row.class).single();
        if (!row.role().equals("GESTOR")) throw new GatewayException(409, "Este email já pertence a um utilizador de uma empresa.");
        if (!row.active()) throw new GatewayException(403, "Conta desativada.");
        if (created) audit(row.id(), null, "gestor.criado", "Portal 360");
        audit(row.id(), null, "gestor.entrada", "Portal 360");
        return tokens.issue(Tokens.Kind.PAINEL, row.id(), Math.min(seconds, 12 * 3600), true);
    }

    /** Termina todas as outras sessões e devolve uma nova. */
    public String changePassword(UUID userId, String current, String next) {
        checkPassword(next);
        String hash = db.sql("SELECT password_hash FROM users WHERE id = :id").param("id", userId).query(String.class).single();
        if (!matches(current, hash)) throw new GatewayException(400, "A palavra-passe atual está incorreta.");
        db.sql("UPDATE users SET password_hash = :p, must_change = false WHERE id = :id").param("p", encoder.encode(next)).param("id", userId).update();
        tokens.revoke(userId);
        return newSession(userId);
    }

    /** Cria o utilizador com palavra-passe provisória, que tem de mudar na primeira entrada. */
    public Resultado create(UUID companyId, String role, String name, String email, String message) {
        String password = Cripto.token(12);
        email = email.strip().toLowerCase();
        int rows = db.sql("INSERT INTO users (company_id, role, name, email, password_hash, must_change) VALUES (:c, :r, :n, :e, :p, true) ON CONFLICT (email) DO NOTHING")
                .param("c", companyId).param("r", role).param("n", name.strip()).param("e", email).param("p", encoder.encode(password)).update();
        if (rows == 0) throw new GatewayException(400, "Já existe uma conta com este email.");
        return Resultado.of(message, "Email", email, "Palavra-passe provisória", password);
    }

    public Resultado reset(UUID companyId, UUID userId) {
        String password = Cripto.token(12);
        String email = db.sql("UPDATE users SET password_hash = :p, must_change = true WHERE id = :id AND company_id = :c RETURNING email")
                .param("p", encoder.encode(password)).param("id", userId).param("c", companyId).query(String.class).optional()
                .orElseThrow(() -> new GatewayException(404, "Utilizador não encontrado."));
        tokens.revoke(userId);
        return Resultado.of("Palavra-passe reposta.", "Email", email, "Palavra-passe provisória", password);
    }

    public record Utilizador(UUID id, String name, String email, String role, boolean active) {}

    public List<Utilizador> list(UUID companyId) {
        return db.sql("SELECT id, name, email, role, active FROM users WHERE company_id = :c ORDER BY name").param("c", companyId).query(Utilizador.class).list();
    }

    public void audit(UUID userId, UUID companyId, String action, String detail) {
        db.sql("INSERT INTO audit_log (user_id, company_id, action, detail) VALUES (:u, :c, :a, :d)")
                .param("u", userId).param("c", companyId).param("a", action).param("d", detail).update();
    }
}
