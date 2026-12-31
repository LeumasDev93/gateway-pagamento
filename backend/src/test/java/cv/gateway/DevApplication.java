package cv.gateway;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.boot.SpringApplication;

/** Desenvolvimento: mvn spring-boot:test-run. Usa um PostgreSQL embutido, guardado em .postgres/. */
public class DevApplication {
    public static void main(String[] args) throws Exception {
        if (System.getenv("DATABASE_URL") == null) System.setProperty("DATABASE_URL", database(Path.of(".postgres").toAbsolutePath()));
        SpringApplication.run(GatewayApplication.class, args);
    }

    /** Se a aplicação foi fechada à força, o PostgreSQL ficou a correr: volta a usá-lo. */
    static String database(Path dir) throws IOException {
        Path pidFile = dir.resolve("postmaster.pid");
        if (Files.exists(pidFile)) {
            var lines = Files.readAllLines(pidFile);
            boolean running = ProcessHandle.of(Long.parseLong(lines.get(0).strip())).flatMap(p -> p.info().command()).filter(c -> c.contains("postgres")).isPresent();
            if (running) return "jdbc:postgresql://localhost:" + lines.get(3).strip() + "/postgres?user=postgres";
        }
        return EmbeddedPostgres.builder().setDataDirectory(dir).setCleanDataDirectory(false).start().getJdbcUrl("postgres", "postgres");
    }
}
