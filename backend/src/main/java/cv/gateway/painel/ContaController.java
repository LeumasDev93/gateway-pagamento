package cv.gateway.painel;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.pagamentos.PaymentService;
import cv.gateway.seguranca.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/interno")
public class ContaController {
    private final Contas contas;
    private final Tokens tokens;
    private final Limites limites;
    private final PaymentService payments;
    private final JdbcClient db;
    private final Definicoes definicoes;

    public ContaController(Contas contas, Tokens tokens, Limites limites, PaymentService payments, JdbcClient db, Definicoes definicoes) {
        this.contas = contas;
        this.tokens = tokens;
        this.limites = limites;
        this.payments = payments;
        this.db = db;
        this.definicoes = definicoes;
    }

    public record Entrada(@NotBlank String email, @NotBlank String password) {}

    public record Senha(@NotBlank String atual, @NotBlank String nova) {}

    @PostMapping("/entrar")
    Map<String, String> login(@Valid @RequestBody Entrada body, @RequestHeader(value = "X-Cliente-IP", defaultValue = "desconhecido") String ip) {
        String email = body.email().strip().toLowerCase();
        limites.check("login:ip:" + ip, 30, 900);
        limites.check("login:email:" + Cripto.sha256(email), 10, 900);
        return Map.of("token", contas.login(email, body.password()));
    }

    public record Endereco(String url) {}

    /** Não é secreto: aparece na documentação da API. */
    @GetMapping("/endereco")
    Endereco publicUrl() {
        return new Endereco(definicoes.publicUrl().orElse(null));
    }

    @GetMapping("/conta")
    PainelUser me(@RequestAttribute PainelUser painelUser) {
        return painelUser;
    }

    @PostMapping("/conta/senha")
    Map<String, String> password(@RequestAttribute PainelUser painelUser, @Valid @RequestBody Senha body) {
        limites.check("senha:" + painelUser.id(), 10, 900);
        return Map.of("token", contas.changePassword(painelUser.id(), body.atual(), body.nova()));
    }

    @PostMapping("/conta/sair")
    void logout(@RequestAttribute PainelUser painelUser) {
        tokens.revoke(painelUser.id());
    }

    public record Recibo(String companyName, String nif, String email, String phone, String website, BigDecimal amount, String description, String merchantRef,
            String sispTransactionId, String messageId, String panMasked, Instant paidAt, String environment) {}

    /** Comprovativo do titular do cartão. A referência é um UUID que só o cliente e a empresa conhecem. */
    @GetMapping("/recibo/{reference}")
    Recibo receipt(@PathVariable UUID reference) {
        record Company(String nif, String email, String phone, String website) {}
        var p = payments.find(reference).filter(x -> x.status().equals("PAGO")).orElseThrow(() -> new GatewayException(404, "Recibo não encontrado."));
        var c = db.sql("SELECT nif, email, phone, website FROM companies WHERE id = :id").param("id", p.companyId()).query(Company.class).single();
        return new Recibo(p.companyName(), c.nif(), c.email(), c.phone(), c.website(), p.amount(), p.description(), p.merchantRef(), p.sispTransactionId(),
                p.messageId(), p.panMasked(), p.paidAt().toInstant(), p.environment());
    }
}
