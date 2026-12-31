package cv.gateway.pagamentos;

import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/** API pública usada pelas plataformas das empresas. */
@RestController
@RequestMapping("/api/v1")
public class ApiController {
    private static final int TOKEN_SECONDS = 3600;
    private final PaymentService payments;
    private final Tokens tokens;
    private final Limites limites;
    private final JdbcClient db;

    public ApiController(PaymentService payments, Tokens tokens, Limites limites, JdbcClient db) {
        this.payments = payments;
        this.tokens = tokens;
        this.limites = limites;
        this.db = db;
    }

    @Schema(name = "Credenciais")
    public record Credentials(
            @Schema(description = "Client ID da integração, criado no painel", example = "SEU_CLIENT_ID") @NotBlank(message = "obrigatório") String clientId,
            @Schema(description = "Client Secret, mostrado uma única vez quando a integração é criada", example = "SEU_CLIENT_SECRET") @NotBlank(message = "obrigatório") String clientSecret) {}

    @Schema(name = "Token")
    public record Token(
            @Schema(description = "Enviar em Authorization: Bearer") String accessToken,
            @Schema(description = "Validade em segundos", example = "3600") int expiresIn,
            @Schema(description = "Sempre null em caso de sucesso", nullable = true) String error) {}

    @Schema(name = "Erro")
    public record Erro(@Schema(description = "Motivo, em português", example = "Pagamento não encontrado.") String error) {}

    @Schema(name = "ListaPagamentos")
    public record Lista(@Schema(example = "50") int limit, @Schema(example = "0") int offset, List<Payment.Public> pagamentos) {}

    @Schema(name = "ResultadoHmac")
    public record Validacao(
            @Schema(description = "true só se a assinatura for a deste pagamento, no estado atual", example = "true") boolean valido,
            @Schema(description = "Estado atual do pagamento", example = "PAGO") String status,
            @Schema(example = "HMAC válido") String mensagem) {}

    @Schema(name = "ValidarHmac")
    public record HmacRequest(
            @Schema(description = "Parâmetro reference recebido no retorno", example = "3bd7c1f0-6a52-4c0e-9d1f-2f6b8f0c9a11") @NotBlank(message = "obrigatório") String reference,
            @Schema(description = "Parâmetro fingerprint recebido no retorno", example = "FINGERPRINT_RECEBIDO") @NotBlank(message = "obrigatório") String hmacFingerprint) {}

    @Tag(name = "1. Autenticação")
    @Operation(summary = "Obter o token", description = """
            Troca o Client ID e o Client Secret por um token válido durante 1 hora.
            Reutilize o token até expirar, em vez de pedir um por pagamento. Limite: 60 pedidos por minuto e por IP.""")
    @SecurityRequirements
    @ApiResponse(responseCode = "200", description = "Token criado")
    @ApiResponse(responseCode = "400", description = "Falta um campo ou o JSON é inválido", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "401", description = "Credenciais inválidas, ou integração ou empresa desativada", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "429", description = "Demasiados pedidos", content = @Content(schema = @Schema(implementation = Erro.class)))
    @PostMapping("/authorize")
    Token authorize(@Valid @RequestBody Credentials c, HttpServletRequest req) {
        limites.check("authorize:" + req.getRemoteAddr(), 60, 60);
        ApiClient client = db.sql("SELECT a.* FROM api_clients a JOIN companies c ON c.id = a.company_id WHERE a.client_id = :id AND a.active AND c.active")
                .param("id", c.clientId()).query(ApiClient.class).optional()
                .filter(a -> Cripto.equal(Cripto.sha256(c.clientSecret()), a.secretHash()))
                .orElseThrow(() -> new GatewayException(401, "Credenciais inválidas."));
        db.sql("UPDATE api_clients SET last_used_at = now() WHERE id = :id").param("id", client.id()).update();
        return new Token(tokens.issue(Tokens.Kind.API, client.id(), TOKEN_SECONDS), TOKEN_SECONDS, null);
    }

    @Tag(name = "2. Pagamentos")
    @Operation(summary = "Criar um pagamento", description = """
            Cria a intenção de pagamento e devolve o `checkoutUrl`, para onde deve redirecionar o cliente.
            A ligação expira ao fim de 30 minutos. O `merchantRef` é a sua referência e não se pode repetir no mesmo ambiente.
            Com chaves de teste nunca há cobrança.""")
    @ApiResponse(responseCode = "201", description = "Pagamento criado, no estado PENDENTE")
    @ApiResponse(responseCode = "400", description = "Dados inválidos: o erro indica o campo", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "401", description = "Token em falta, inválido ou expirado", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "403", description = "X-Client-Id não corresponde ao token", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "409", description = "Já existe um pagamento com este merchantRef", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "503", description = "A empresa ou o gateway ainda não estão configurados", content = @Content(schema = @Schema(implementation = Erro.class)))
    @PostMapping("/pagamentos/intencao/compras")
    @ResponseStatus(HttpStatus.CREATED)
    PaymentService.Intent create(@Parameter(hidden = true) @RequestAttribute ApiClient apiClient, @Valid @RequestBody IntentRequest body) {
        return payments.create(apiClient, body);
    }

    @Operation(hidden = true)
    @PostMapping({"/pagamentos/intencao/servico", "/pagamentos/intencao/recarga"})
    void notAvailable() {
        throw new GatewayException(501, "Tipo de pagamento ainda não disponível.");
    }

    @Tag(name = "2. Pagamentos")
    @Operation(summary = "Consultar pela referência do gateway")
    @ApiResponse(responseCode = "200", description = "Pagamento encontrado")
    @ApiResponse(responseCode = "400", description = "A referência não é um UUID", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "401", description = "Token em falta, inválido ou expirado", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "403", description = "X-Client-Id não corresponde ao token", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "404", description = "Não existe, ou é de outra empresa ou ambiente", content = @Content(schema = @Schema(implementation = Erro.class)))
    @GetMapping("/pagamentos/intencao/{reference}")
    Payment.Public get(@Parameter(hidden = true) @RequestAttribute ApiClient apiClient, @Parameter(description = "Campo reference devolvido ao criar o pagamento") @PathVariable UUID reference) {
        return payments.getForClient(reference, apiClient).toPublic();
    }

    @Tag(name = "2. Pagamentos")
    @Operation(summary = "Consultar pela sua referência", description = """
            Útil quando a criação falhou por tempo esgotado e não sabe se o pagamento chegou a ser criado.""")
    @ApiResponse(responseCode = "200", description = "Pagamento encontrado")
    @ApiResponse(responseCode = "401", description = "Token em falta, inválido ou expirado", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "403", description = "X-Client-Id não corresponde ao token", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "404", description = "Não existe, ou é de outra empresa ou ambiente", content = @Content(schema = @Schema(implementation = Erro.class)))
    @GetMapping("/pagamentos/intencao/referencia/{merchantRef}")
    Payment.Public getByRef(@Parameter(hidden = true) @RequestAttribute ApiClient apiClient, @Parameter(description = "O merchantRef que enviou ao criar", example = "ENCOMENDA-1024") @PathVariable String merchantRef) {
        return payments.getByMerchantRef(merchantRef, apiClient).toPublic();
    }

    @Tag(name = "2. Pagamentos")
    @Operation(summary = "Listar pagamentos", description = """
            Só mostra os pagamentos da sua empresa e do ambiente das chaves, do mais recente para o mais antigo.""")
    @ApiResponse(responseCode = "200", description = "Lista, vazia se não houver resultados")
    @ApiResponse(responseCode = "400", description = "Estado ou data inválidos", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "401", description = "Token em falta, inválido ou expirado", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "403", description = "X-Client-Id não corresponde ao token", content = @Content(schema = @Schema(implementation = Erro.class)))
    @GetMapping("/pagamentos")
    Lista list(@Parameter(hidden = true) @RequestAttribute ApiClient apiClient, 
            @Parameter(description = "Filtrar por estado", schema = @Schema(allowableValues = {"PENDENTE", "PAGO", "CANCELADO", "EXPIRADO", "FALHA", "REEMBOLSADO"})) @RequestParam(required = false) String status,
            @Parameter(description = "Criados a partir deste dia, inclusive", example = "2027-01-01") @RequestParam(required = false) LocalDate from,
            @Parameter(description = "Criados até este dia, inclusive", example = "2027-01-31") @RequestParam(required = false) LocalDate to,
            @Parameter(description = "Resultados por página, no máximo 100") @RequestParam(defaultValue = "50") int limit,
            @Parameter(description = "Quantos resultados saltar") @RequestParam(defaultValue = "0") int offset) {
        var f = PaymentFilter.of(apiClient.companyId(), apiClient.environment(), status, from, to, null, Math.min(100, limit), offset);
        return new Lista(f.limit(), f.offset(), payments.list(f).stream().map(Payment::toPublic).toList());
    }

    @Tag(name = "3. Confirmação")
    @Operation(summary = "Validar o retorno do cliente", description = """
            Confirma que os dados com que o cliente voltou à sua loja vieram do gateway e não foram alterados.
            Só entregue o produto se `valido` for `true` **e** `status` for `PAGO`.""")
    @ApiResponse(responseCode = "200", description = "Resultado da validação. Uma assinatura errada também responde 200, com valido a false")
    @ApiResponse(responseCode = "400", description = "Falta um campo ou a referência é inválida", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "401", description = "Token em falta, inválido ou expirado", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "403", description = "X-Client-Id não corresponde ao token", content = @Content(schema = @Schema(implementation = Erro.class)))
    @ApiResponse(responseCode = "404", description = "Pagamento de outra integração, ou inexistente", content = @Content(schema = @Schema(implementation = Erro.class)))
    @PostMapping("/pagamentos/validar-hmac")
    Validacao validate(@Parameter(hidden = true) @RequestAttribute ApiClient apiClient, @Valid @RequestBody HmacRequest body) {
        UUID reference;
        try {
            reference = UUID.fromString(body.reference());
        } catch (IllegalArgumentException e) {
            throw new GatewayException(400, "reference inválida.");
        }
        Payment p = payments.getForClient(reference, apiClient);
        if (!p.apiClientId().equals(apiClient.id())) throw new GatewayException(404, "Pagamento não encontrado.");
        boolean valid = !p.status().equals("PENDENTE") && Cripto.equal(body.hmacFingerprint(), payments.returnFingerprint(p, apiClient.signingKeyEnc()));
        return new Validacao(valid, p.status(), valid ? "HMAC válido" : "HMAC inválido");
    }
}
