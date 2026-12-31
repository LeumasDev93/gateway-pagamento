package cv.gateway.pagamentos;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record IntentRequest(
        @NotNull(message = "obrigatório") @Positive(message = "deve ser positivo") @Digits(integer = 7, fraction = 2, message = "máximo de 2 casas decimais e 7 algarismos") BigDecimal amount,
        @NotNull(message = "obrigatório") @Pattern(regexp = "CVE", message = "só é aceite CVE") String currency,
        @NotBlank(message = "obrigatório") @Email(regexp = "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", message = "email inválido") @Size(max = 200) String email,
        @NotBlank(message = "obrigatório") @Size(max = 50) String billAddrCity,
        @NotNull(message = "obrigatório") @Pattern(regexp = "\\d{3}", message = "código numérico do país, ex.: 132") String billAddrCountry,
        @NotBlank(message = "obrigatório") @Size(max = 50) String billAddrLine1,
        @NotBlank(message = "obrigatório") @Size(max = 16) String billAddrPostCode,
        @NotBlank(message = "obrigatório") @Size(max = 64) String merchantRef,
        @Size(max = 64) String merchantSession,
        @Size(max = 200) String description,
        @Pattern(regexp = "\\d{1,3}", message = "indicativo inválido") String phoneCode,
        @Pattern(regexp = "\\d{5,15}", message = "número inválido") String phoneNumber) {}
