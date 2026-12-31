package cv.gateway.seguranca;

import cv.gateway.config.GatewayException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/** Autentica as plataformas das empresas. Integração ou empresa desativada deixa logo de ter acesso. */
@Component
public class ApiInterceptor implements HandlerInterceptor {
    public static final String CLIENT = "apiClient";
    private final Tokens tokens;
    private final JdbcClient db;

    public ApiInterceptor(Tokens tokens, JdbcClient db) {
        this.tokens = tokens;
        this.db = db;
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        ApiClient client = tokens.resolve(Tokens.Kind.API, req.getHeader("Authorization"))
                .flatMap(id -> db.sql("SELECT a.* FROM api_clients a JOIN companies c ON c.id = a.company_id WHERE a.id = :id AND a.active AND c.active")
                        .param("id", id).query(ApiClient.class).optional())
                .orElseThrow(() -> new GatewayException(401, "Token em falta, inválido ou expirado."));
        if (!client.clientId().equals(req.getHeader("X-Client-Id"))) throw new GatewayException(403, "X-Client-Id não corresponde ao token.");
        req.setAttribute(CLIENT, client);
        return true;
    }
}
