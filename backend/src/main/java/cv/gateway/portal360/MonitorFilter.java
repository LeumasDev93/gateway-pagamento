package cv.gateway.portal360;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

/** Conta e mede os pedidos à API. Do endereço só regista o padrão da rota, por exemplo /pagamento/checkout/{reference}. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class MonitorFilter extends OncePerRequestFilter {
    static final Set<String> METODOS = Set.of("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
    static final String DESCONHECIDA = "/(desconhecida)";
    private final Monitor360 monitor;

    public MonitorFilter(Monitor360 monitor) {
        this.monitor = monitor;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        String path = req.getRequestURI();
        return !monitor.ativo(Monitor360.App.API) || path.startsWith("/actuator") || path.equals("/interno/monitor");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
        long start = System.nanoTime();
        boolean done = false;
        try {
            chain.doFilter(req, res);
            done = true;
        } finally {
            Object pattern = req.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
            String rota = pattern == null || pattern.toString().equals("/**") ? DESCONHECIDA : pattern.toString();
            monitor.registar(Monitor360.App.API, new Monitor360.Pedido(METODOS.contains(req.getMethod()) ? req.getMethod() : "OUTRO", rota,
                    done ? res.getStatus() : 500, (System.nanoTime() - start) / 1_000_000, System.currentTimeMillis(), Monitor360.erroDoPedido(req)));
        }
    }
}
