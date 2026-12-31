package cv.gateway.webhooks;

import static org.junit.jupiter.api.Assertions.*;

import cv.gateway.config.GatewayException;
import cv.gateway.config.GatewayProperties;
import java.net.InetAddress;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class UrlGuardTest {
    private final UrlGuard guard = new UrlGuard(new GatewayProperties("https://g.test", "x", "x", null, null, false));

    @ParameterizedTest
    @ValueSource(strings = {"127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "64:ff9b::a00:1"})
    void internal(String ip) throws Exception {
        assertTrue(UrlGuard.isInternal(InetAddress.getByName(ip)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"8.8.8.8", "2606:4700::1111"})
    void external(String ip) throws Exception {
        assertFalse(UrlGuard.isInternal(InetAddress.getByName(ip)));
    }

    @ParameterizedTest
    @ValueSource(strings = {"http://loja.cv", "http://localhost:3000", "ftp://loja.cv", "https://a:b@loja.cv", "javascript:alert(1)", "", "loja.cv"})
    void rejected(String url) {
        assertThrows(GatewayException.class, () -> guard.check(url));
    }

    @Test
    void accepted() {
        assertEquals("loja.cv", guard.check("https://loja.cv/retorno").getHost());
    }
}
