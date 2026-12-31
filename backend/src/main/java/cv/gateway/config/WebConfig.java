package cv.gateway.config;

import cv.gateway.portal360.ManutencaoInterceptor;
import cv.gateway.seguranca.ApiInterceptor;
import cv.gateway.seguranca.PainelInterceptor;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Tudo em /api/v1 e /interno exige autenticação, exceto os dois pontos de entrada. */
@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final ApiInterceptor api;
    private final PainelInterceptor painel;
    private final ManutencaoInterceptor manutencao;

    public WebConfig(ApiInterceptor api, PainelInterceptor painel, ManutencaoInterceptor manutencao) {
        this.api = api;
        this.painel = painel;
        this.manutencao = manutencao;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(painel).addPathPatterns("/interno/**");
        registry.addInterceptor(manutencao);
        registry.addInterceptor(api).addPathPatterns("/api/v1/**").excludePathPatterns("/api/v1/authorize");
    }

    @Bean
    OncePerRequestFilter securityHeaders() {
        return new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain) throws ServletException, IOException {
                res.setHeader("X-Frame-Options", "DENY");
                res.setHeader("X-Content-Type-Options", "nosniff");
                res.setHeader("Referrer-Policy", "strict-origin");
                res.setHeader("Cache-Control", "no-store");
                chain.doFilter(req, res);
            }
        };
    }
}
