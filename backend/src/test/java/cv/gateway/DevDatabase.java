package cv.gateway;

import java.nio.file.Path;
import java.sql.DriverManager;

/** Base vazia no PostgreSQL dos testes, para cada classe de testes ter a sua. */
public final class DevDatabase {
    private DevDatabase() {}

    public static String novaBase(String name) throws Exception {
        String url = DevApplication.database(Path.of("target/postgres-test").toAbsolutePath());
        try (var c = DriverManager.getConnection(url); var st = c.createStatement()) {
            st.execute("DROP DATABASE IF EXISTS " + name + " WITH (FORCE)");
            st.execute("CREATE DATABASE " + name);
        }
        return "postgres://postgres:qualquer@" + url.replaceFirst("jdbc:postgresql://([^/]+)/.*", "$1") + "/" + name;
    }
}
