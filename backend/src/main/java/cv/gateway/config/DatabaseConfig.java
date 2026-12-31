package cv.gateway.config;

import com.zaxxer.hikari.HikariDataSource;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Aceita o DATABASE_URL completo, tal como o Coolify o mostra: postgres://utilizador:palavra-passe@servidor:5432/base */
@Configuration
public class DatabaseConfig {
    private static final Pattern URL = Pattern.compile("postgres(?:ql)?://([^:/@]+):(.*)@([^@/?]+)/(.+)");

    public record Ligacao(String jdbcUrl, String user, String password) {
        public Connection connect() throws SQLException {
            return user == null ? DriverManager.getConnection(jdbcUrl) : DriverManager.getConnection(jdbcUrl, user, password);
        }

        /** Não mostrar a palavra-passe nos registos. */
        @Override
        public String toString() {
            return jdbcUrl;
        }
    }

    @Bean
    HikariDataSource dataSource(@Value("${spring.datasource.url}") String url) {
        Ligacao l = ler(url);
        var ds = new HikariDataSource();
        ds.setJdbcUrl(l.jdbcUrl());
        if (l.user() != null) {
            ds.setUsername(l.user());
            ds.setPassword(l.password());
        }
        return ds;
    }

    public static Ligacao ler(String value) {
        String url = value.strip();
        if (url.startsWith("jdbc:postgresql:")) return new Ligacao(url, null, null);
        var m = URL.matcher(url);
        if (!m.matches()) throw new IllegalStateException("DATABASE_URL inválido. Formato: postgres://utilizador:palavra-passe@servidor:5432/base");
        return new Ligacao("jdbc:postgresql://" + m.group(3) + "/" + m.group(4), decode(m.group(1)), decode(m.group(2)));
    }

    private static String decode(String s) {
        try {
            return URLDecoder.decode(s.replace("+", "%2B"), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return s; // tem um "%" que não é codificação
        }
    }
}
