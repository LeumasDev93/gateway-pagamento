package cv.gateway.painel;

import cv.gateway.config.DatabaseConfig;
import cv.gateway.seguranca.Cripto;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.UUID;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/**
 * Comando "criar-gestor email": cria a conta com uma palavra-passe provisória, que tem de mudar na primeira entrada.
 * Se o gestor já existir, repõe-lhe a palavra-passe e termina as sessões.
 */
public final class CriarGestor {
    private CriarGestor() {}

    /** Devolve o código de saída do processo. */
    public static int run(String databaseUrl, String... args) {
        if (args.length != 1 || !args[0].strip().matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) {
            System.err.println("Uso: criar-gestor email@exemplo.cv");
            return 2;
        }
        if (databaseUrl == null || databaseUrl.isBlank()) {
            System.err.println("DATABASE_URL não está definido.");
            return 2;
        }
        String email = args[0].strip().toLowerCase();
        String password = Cripto.token(12);
        try (Connection c = DatabaseConfig.ler(databaseUrl).connect()) {
            c.setAutoCommit(false);
            UUID id;
            boolean created;
            try (var st = c.prepareStatement("""
                    INSERT INTO users (role, name, email, password_hash, must_change) VALUES ('GESTOR', 'Gestor', ?, ?, true)
                    ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, must_change = true, active = true WHERE users.role = 'GESTOR'
                    RETURNING id, (xmax = 0) AS created""")) {
                st.setString(1, email);
                st.setString(2, new BCryptPasswordEncoder(12).encode(password));
                var rs = st.executeQuery();
                if (!rs.next()) {
                    System.err.println("Este email já pertence a um utilizador de uma empresa.");
                    return 1;
                }
                id = rs.getObject(1, UUID.class);
                created = rs.getBoolean(2);
            }
            try (var st = c.prepareStatement("DELETE FROM tokens WHERE subject = ?")) {
                st.setObject(1, id);
                st.executeUpdate();
            }
            try (var st = c.prepareStatement("INSERT INTO audit_log (user_id, action, detail) VALUES (?, ?, 'linha de comandos')")) {
                st.setObject(1, id);
                st.setString(2, created ? "gestor.criado" : "gestor.senha_reposta");
                st.executeUpdate();
            }
            c.commit();
            System.out.println(created ? "Gestor criado." : "O gestor já existia: palavra-passe reposta.");
            System.out.println("Email: " + email);
            System.out.println("Palavra-passe provisória: " + password);
            System.out.println("Vai ter de a mudar na primeira entrada.");
            return 0;
        } catch (SQLException e) {
            System.err.println("42P01".equals(e.getSQLState()) ? "As tabelas ainda não existem: arranque primeiro a API." : "Erro na base de dados: " + e.getMessage());
            return 1;
        } catch (IllegalStateException e) {
            System.err.println(e.getMessage());
            return 2;
        }
    }
}
