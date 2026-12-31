package cv.gateway.webhooks;

import cv.gateway.config.GatewayException;
import cv.gateway.config.GatewayProperties;
import java.net.*;
import java.util.Set;
import org.springframework.stereotype.Component;

/** Impede que uma empresa use o webhook para chegar à rede interna do servidor. */
@Component
public class UrlGuard {
    private final boolean allowLocal;

    public UrlGuard(GatewayProperties props) {
        allowLocal = props.permitirUrlLocal();
    }

    private boolean isAllowedLocal(URI u) {
        return allowLocal && Set.of("localhost", "127.0.0.1").contains(u.getHost());
    }

    /** Valida o formato: só HTTPS, sem credenciais. */
    public URI check(String value) {
        URI u;
        try {
            u = new URI(value == null ? "" : value.strip());
        } catch (URISyntaxException e) {
            throw new GatewayException(400, "Endereço inválido.");
        }
        if (u.getHost() == null || u.getUserInfo() != null) throw new GatewayException(400, "Endereço inválido.");
        if (!"https".equalsIgnoreCase(u.getScheme()) && !("http".equalsIgnoreCase(u.getScheme()) && isAllowedLocal(u)))
            throw new GatewayException(400, "O endereço tem de começar por https://");
        return u;
    }

    /** Valida também para onde o nome aponta. Chamar imediatamente antes de enviar. */
    public URI checkPublic(String value) throws UnknownHostException {
        URI u = check(value);
        if (!isAllowedLocal(u))
            for (InetAddress a : InetAddress.getAllByName(u.getHost()))
                if (isInternal(a)) throw new GatewayException(400, "O endereço aponta para uma rede interna.");
        return u;
    }

    static boolean isInternal(InetAddress a) {
        if (a.isAnyLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress()) return true;
        byte[] b = a.getAddress();
        int b0 = b[0] & 0xff, b1 = b[1] & 0xff;
        if (b.length == 4) return b0 == 0 || b0 >= 224 || (b0 == 100 && b1 >= 64 && b1 < 128) || (b0 == 192 && b1 == 0) || (b0 == 198 && (b1 == 18 || b1 == 19));
        return (b0 & 0xfe) == 0xfc || (b0 == 0 && b1 == 0) || (b0 == 0x00 && b1 == 0x64) || (b0 == 0x20 && b1 == 0x02);
    }
}
