package cv.gateway.config;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class DatabaseConfigTest {
    @ParameterizedTest
    @CsvSource({
        "postgres://postgres:Abc123@uuid0abc:5432/postgres, jdbc:postgresql://uuid0abc:5432/postgres, postgres, Abc123",
        "postgresql://u:a%40b+c%2F@db_1/gw?sslmode=require, jdbc:postgresql://db_1/gw?sslmode=require, u, a@b+c/",
        "postgres://u:100%@db:5432/gw, jdbc:postgresql://db:5432/gw, u, 100%",
        "postgres://u:p@ss/1@db:5432/gw, jdbc:postgresql://db:5432/gw, u, p@ss/1",
        "jdbc:postgresql://localhost:5432/gw?user=x, jdbc:postgresql://localhost:5432/gw?user=x, ,",
    })
    void le(String url, String jdbc, String user, String password) {
        var l = DatabaseConfig.ler(" " + url + "\n");
        assertEquals(jdbc, l.jdbcUrl());
        assertEquals(user, l.user());
        assertEquals(password, l.password());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "postgres://segredo@db", "mysql://u:segredo@db/x"})
    void recusaSemMostrarOValor(String url) {
        assertFalse(assertThrows(IllegalStateException.class, () -> DatabaseConfig.ler(url)).getMessage().contains("segredo"));
    }
}
