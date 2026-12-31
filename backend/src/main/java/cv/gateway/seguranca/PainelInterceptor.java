package cv.gateway.seguranca;

import cv.gateway.config.GatewayException;
import cv.gateway.config.GatewayProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * API interna dos painéis. Só o frontend (que tem a PAINEL_KEY) lhe chega, e a permissão depende do caminho:
 * /interno/gestor só para o gestor; /interno/empresa só para utilizadores da empresa; alterações e
 * /interno/empresa/admin só para administradores da empresa.
 */
@Component
public class PainelInterceptor implements HandlerInterceptor {
    public static final String USER = "painelUser";
    private final Tokens tokens;
    private final JdbcClient db;
    private final GatewayProperties props;

    public PainelInterceptor(Tokens tokens, JdbcClient db, GatewayProperties props) {
        this.tokens = tokens;
        this.db = db;
        this.props = props;
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        if (!Cripto.equal(req.getHeader("X-Painel-Key"), props.painelKey())) throw new GatewayException(404, "Não encontrado.");
        String path = req.getServletPath();
        if (path.equals("/interno/entrar") || path.equals("/interno/endereco") || path.equals("/interno/monitor") || path.equals("/interno/sso") || path.startsWith("/interno/sso/") || path.startsWith("/interno/recibo/")) return true;

        PainelUser user = tokens.session(Tokens.Kind.PAINEL, req.getHeader("Authorization"))
                .flatMap(s -> db.sql("""
                        SELECT u.id, u.company_id, c.name AS company_name, u.role, u.name, u.email,
                          u.must_change AND NOT CAST(:sso AS boolean) AS must_change, CAST(:sso AS boolean) AS sso
                        FROM users u LEFT JOIN companies c ON c.id = u.company_id
                        WHERE u.id = :id AND u.active AND (u.company_id IS NULL OR c.active)""").param("id", s.subject()).param("sso", s.sso()).query(PainelUser.class).optional())
                .orElseThrow(() -> new GatewayException(401, "Sessão expirada. Entre novamente."));

        boolean allowed;
        if (path.startsWith("/interno/conta")) allowed = true;
        else if (user.mustChange()) allowed = false;
        else if (path.startsWith("/interno/gestor/")) allowed = user.role().equals("GESTOR");
        else if (path.startsWith("/interno/empresa/")) {
            boolean adminOnly = path.startsWith("/interno/empresa/admin/") || !req.getMethod().equals("GET");
            allowed = user.companyId() != null && (!adminOnly || user.role().equals("ADMIN"));
        } else allowed = false;
        if (!allowed) throw new GatewayException(403, "Sem permissão.");
        req.setAttribute(USER, user);
        return true;
    }
}
