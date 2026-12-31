package cv.gateway.portal360;

import cv.gateway.pagamentos.Html;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import tools.jackson.databind.json.JsonMapper;

/** Aplica a manutenção e os endpoints bloqueados no Portal 360. */
@Component
public class ManutencaoInterceptor implements HandlerInterceptor {
    private final Monitor360 monitor;
    private final JsonMapper json;

    public ManutencaoInterceptor(Monitor360 monitor, JsonMapper json) {
        this.monitor = monitor;
        this.json = json;
    }

    /** O resultado de um pagamento já feito, a saúde e o gestor nunca param. */
    private static boolean isento(String path) {
        if (path.startsWith("/webhook/sisp/pagamentos/retorno/") || path.startsWith("/actuator")) return true;
        if (path.startsWith("/swagger") || path.startsWith("/openapi")) return true; // documentação pública
        return path.startsWith("/interno/") && !path.startsWith("/interno/empresa/") && !path.startsWith("/interno/recibo/");
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) throws IOException {
        String path = req.getServletPath();
        if (req.getDispatcherType() != DispatcherType.REQUEST || isento(path)) return true;
        var config = monitor.config(Monitor360.App.API);
        String message;
        if (config.manutencao()) message = config.mensagem() == null || config.mensagem().isBlank() ? "Estamos em manutenção. Voltamos dentro de momentos." : config.mensagem();
        else if (config.bloqueados().stream().anyMatch(b -> Monitor360.corresponde(b, req.getMethod(), path))) message = "Este serviço está temporariamente indisponível.";
        else return true;

        res.setStatus(503);
        res.setHeader("Retry-After", "120");
        boolean page = path.startsWith("/pagamento/") || path.equals("/api/simulador");
        res.setContentType(page ? "text/html;charset=UTF-8" : "application/json");
        String body = page ? Html.message(503, "Pagamento indisponível", message).getBody() : json.writeValueAsString(Map.of("error", message, "manutencao", config.manutencao()));
        res.getOutputStream().write(body.getBytes(StandardCharsets.UTF_8));
        return false;
    }
}
