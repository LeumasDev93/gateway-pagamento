package cv.gateway.portal360;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.painel.Contas;
import cv.gateway.seguranca.Cripto;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Entrada do gestor pelo Portal 360. O portal devolve um código de uso único ao painel; é este serviço que o troca pelo
 * token de acesso e valida o token (assinatura RS256, emissor, audiência e validade) antes de abrir a sessão.
 */
@Component
public class PortalSso {
    private static final Logger log = LoggerFactory.getLogger(PortalSso.class);
    private static final String INVALIDA = "Entrada pelo Portal 360 inválida ou expirada. Tente de novo.";

    private record Validador(String url, String app, JwtDecoder decoder) {}

    public record Inicio(String url, String estado) {}

    private final Definicoes definicoes;
    private final Contas contas;
    private final JsonMapper json;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).build();
    private volatile Validador validador;

    public PortalSso(Definicoes definicoes, Contas contas, JsonMapper json) {
        this.definicoes = definicoes;
        this.contas = contas;
        this.json = json;
    }

    public boolean ativo() {
        var p = definicoes.portal();
        return p.portalUrl() != null && p.portalAppPainel() != null;
    }

    private Definicoes.Portal portal() {
        var p = definicoes.portal();
        if (p.portalUrl() == null || p.portalAppPainel() == null) throw new GatewayException(503, "A entrada pelo Portal 360 não está configurada.");
        return p;
    }

    /** O painel guarda o estado num cookie do browser que iniciou a entrada. */
    public Inicio iniciar() {
        var p = portal();
        String estado = Cripto.token(24);
        return new Inicio(p.portalUrl() + "/entrar/" + URLEncoder.encode(p.portalAppPainel(), StandardCharsets.UTF_8) + "?state=" + estado, estado);
    }

    /** state veio no endereço de retorno; esperado é o do cookie. Têm de ser iguais, para ninguém entrar com a conta de outra pessoa. */
    public String entrar(String code, String state, String esperado) {
        var p = portal();
        if (state.isBlank() || !Cripto.equal(state, esperado)) throw new GatewayException(400, INVALIDA);
        Jwt jwt;
        try {
            jwt = validador(p).decoder().decode(trocar(p, code));
        } catch (BadJwtException e) {
            log.warn("Token do Portal 360 recusado: {}", e.getMessage());
            throw new GatewayException(401, INVALIDA);
        } catch (JwtException e) {
            log.warn("Chaves do Portal 360 indisponíveis: {}", e.getMessage());
            throw new GatewayException(502, "O Portal 360 não respondeu. Tente mais tarde.");
        }
        // Contrato do portal: "role" é o papel nesta aplicação e "super_admin" tem acesso total
        if (!(jwt.getClaims().get("role") instanceof String r && r.equalsIgnoreCase("admin")) && !Boolean.TRUE.equals(jwt.getClaims().get("super_admin")))
            throw new GatewayException(403, "A sua conta do Portal 360 não tem o papel admin nesta aplicação.");
        if (!(jwt.getClaims().get("email") instanceof String email) || !email.strip().matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) throw new GatewayException(401, INVALIDA);
        String name = jwt.getClaims().get("name") instanceof String n && !n.isBlank() ? n.strip() : "Gestor";
        int seconds = (int) Math.min(12 * 3600, Math.max(1, Duration.between(Instant.now(), jwt.getExpiresAt()).toSeconds()));
        return contas.loginSso(email.strip().toLowerCase(), name, seconds);
    }

    private String trocar(Definicoes.Portal p, String code) {
        HttpResponse<String> r;
        try {
            r = http.send(HttpRequest.newBuilder(URI.create(p.portalUrl() + "/api/sso/exchange")).timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("app_id", p.portalAppPainel(), "code", code)))).build(), HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new GatewayException(502, "O Portal 360 não respondeu. Tente mais tarde.");
        } catch (java.io.IOException e) {
            log.warn("Portal 360 sem resposta: {}", e.toString());
            throw new GatewayException(502, "O Portal 360 não respondeu. Tente mais tarde.");
        }
        if (r.statusCode() == 403) throw new GatewayException(403, "O Portal 360 recusou o acesso a esta aplicação.");
        if (r.statusCode() == 429 || r.statusCode() >= 500) throw new GatewayException(502, "O Portal 360 não respondeu. Tente mais tarde.");
        try {
            String token = r.statusCode() == 200 ? json.readTree(r.body()).path("access_token").asString("") : "";
            if (!token.isEmpty()) return token;
        } catch (RuntimeException e) {
            log.warn("Resposta inesperada do Portal 360: {}", e.getClass().getSimpleName());
        }
        throw new GatewayException(401, INVALIDA);
    }

    /** Guarda as chaves públicas em memória; volta a pedi-las quando aparece uma chave nova. */
    private Validador validador(Definicoes.Portal p) {
        Validador v = validador;
        if (v != null && v.url().equals(p.portalUrl()) && v.app().equals(p.portalAppPainel())) return v;
        var requests = new JdkClientHttpRequestFactory(http);
        requests.setReadTimeout(Duration.ofSeconds(10));
        var decoder = NimbusJwtDecoder.withJwkSetUri(p.portalUrl() + "/.well-known/jwks.json").jwsAlgorithm(SignatureAlgorithm.RS256).restOperations(new RestTemplate(requests)).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                new JwtTimestampValidator(Duration.ofSeconds(30)),
                new JwtClaimValidator<Object>(JwtClaimNames.EXP, exp -> exp != null),
                new JwtClaimValidator<Object>(JwtClaimNames.ISS, iss -> iss != null && iss.toString().equals(p.portalUrl())),
                new JwtClaimValidator<java.util.List<String>>(JwtClaimNames.AUD, aud -> aud != null && aud.equals(java.util.List.of(p.portalAppPainel())))));
        return validador = new Validador(p.portalUrl(), p.portalAppPainel(), decoder);
    }

    /** Confirma que o endereço é o de um Portal 360 a funcionar. */
    public boolean responde(String url) {
        try {
            var r = http.send(HttpRequest.newBuilder(URI.create(url + "/.well-known/jwks.json")).timeout(Duration.ofSeconds(5)).build(), HttpResponse.BodyHandlers.ofString());
            return r.statusCode() == 200 && !json.readTree(r.body()).path("keys").isEmpty();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        } catch (java.io.IOException | RuntimeException e) {
            return false;
        }
    }
}
