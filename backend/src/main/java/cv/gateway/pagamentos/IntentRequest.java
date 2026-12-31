package cv.gateway.pagamentos;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

@Schema(name = "NovoPagamento")
public record IntentRequest(
        @Schema(description = "Montante em escudos, até 2 casas decimais", example = "1500") @NotNull(message = "obrigatório") @Positive(message = "deve ser positivo") @Digits(integer = 7, fraction = 2, message = "máximo de 2 casas decimais e 7 algarismos") BigDecimal amount,
        @Schema(description = "Moeda. Só é aceite CVE", example = "CVE") @NotNull(message = "obrigatório") @Pattern(regexp = "CVE", message = "só é aceite CVE") String currency,
        @Schema(description = "Email do titular do cartão (exigido pelo 3D Secure)", example = "cliente@exemplo.cv") @NotBlank(message = "obrigatório") @Email(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "email inválido") @Size(max = 200) String email,
        @Schema(description = "Cidade da morada de faturação", example = "Praia") @NotBlank(message = "obrigatório") @Size(max = 50) String billAddrCity,
        @Schema(description = "Código numérico ISO 3166 do país. Cabo Verde é 132", example = "132") @NotNull(message = "obrigatório") @Pattern(regexp = "\\d{3}", message = "código numérico do país, ex.: 132") String billAddrCountry,
        @Schema(description = "Morada de faturação", example = "Avenida Cidade de Lisboa") @NotBlank(message = "obrigatório") @Size(max = 50) String billAddrLine1,
        @Schema(description = "Código postal", example = "7600") @NotBlank(message = "obrigatório") @Size(max = 16) String billAddrPostCode,
        @Schema(description = "A sua referência. Única por empresa e ambiente", example = "ENCOMENDA-1024") @NotBlank(message = "obrigatório") @Size(max = 64) String merchantRef,
        @Schema(description = "Valor livre, devolvido tal como o enviou", example = "sessao-abc") @Size(max = 64) String merchantSession,
        @Schema(description = "Texto que aparece nos movimentos e no recibo", example = "Encomenda 1024") @Size(max = 200) String description,
        @Schema(description = "Indicativo, sem +", example = "238") @Pattern(regexp = "\\d{1,3}", message = "indicativo inválido") String phoneCode,
        @Schema(description = "Telefone, só algarismos", example = "9912345") @Pattern(regexp = "\\d{5,15}", message = "número inválido") String phoneNumber) {}
