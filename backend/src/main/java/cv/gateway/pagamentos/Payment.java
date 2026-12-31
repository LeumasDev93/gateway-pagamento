package cv.gateway.pagamentos;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.UUID;

/** Pagamento completo. Uso interno: contém dados que nunca saem do servidor. */
public record Payment(
        UUID reference, UUID companyId, UUID apiClientId, String environment, boolean simulator, String status,
        BigDecimal amount, String currency, String description, String merchantRef, String merchantSession,
        String sessionHash, String sispRef, String sispSession,
        String email, String billAddrCountry, String billAddrCity, String billAddrLine1, String billAddrPostCode, String phoneCode, String phoneNumber,
        String message, String sispTransactionId, String clearingPeriod, String messageId, String panMasked, String resultTimestamp,
        OffsetDateTime paidAt, OffsetDateTime refundedAt, OffsetDateTime expiresAt, OffsetDateTime createdAt,
        String companyName, boolean companyActive, String clientName) {

    static String instant(OffsetDateTime v) {
        return v == null ? null : v.toInstant().toString();
    }

    /** O que a empresa recebe pela API e pelo webhook. */
    @Schema(name = "Pagamento")
    public record Public(
            @Schema(description = "Referência do gateway", example = "3bd7c1f0-6a52-4c0e-9d1f-2f6b8f0c9a11") UUID reference,
            @Schema(description = "Estado atual. PAGO só muda para REEMBOLSADO", allowableValues = {"PENDENTE", "PAGO", "CANCELADO", "EXPIRADO", "FALHA", "REEMBOLSADO"}, example = "PAGO") String status,
            @Schema(description = "Explicação do estado", nullable = true, example = "Pagamento processado com sucesso") String message,
            @Schema(example = "1500.00") BigDecimal amount,
            @Schema(example = "CVE") String currency,
            @Schema(nullable = true, example = "Encomenda 1024") String description,
            @Schema(description = "A sua referência", example = "ENCOMENDA-1024") String merchantRef,
            @Schema(nullable = true, example = "sessao-abc") String merchantSession,
            @Schema(allowableValues = {"teste", "producao"}, example = "teste") String environment,
            @Schema(description = "Cartão mascarado, só depois de pago", nullable = true, example = "424242••••4242") String panMascarado,
            @Schema(description = "Número da transação no SISP", nullable = true, example = "37212913") String sispTransactionId,
            @Schema(description = "Data em UTC", format = "date-time", example = "2027-01-15T10:30:00Z") String createdAt,
            @Schema(description = "Data em UTC", format = "date-time", nullable = true, example = "2027-01-15T10:32:10Z") String paidAt,
            @Schema(description = "Data do reembolso, em UTC", format = "date-time", nullable = true, example = "2027-01-16T09:00:00Z") String refundedAt,
            @Schema(description = "Data do resultado, usada na assinatura do retorno", nullable = true, example = "2027-01-15T10:32:10Z") String timestamp) {}

    public Public toPublic() {
        return new Public(reference, status, message, amount, currency, description, merchantRef, merchantSession, environment, panMasked,
                sispTransactionId, instant(createdAt), instant(paidAt), instant(refundedAt), resultTimestamp);
    }

    /** O que aparece nos painéis. */
    public record Painel(UUID reference, String status, String message, BigDecimal amount, String currency, String description, String merchantRef,
            String environment, boolean simulator, String sispRef, String sispTransactionId, String panMasked, String email,
            Instant createdAt, Instant paidAt, Instant refundedAt, String companyName, String clientName) {}

    public Painel toPainel() {
        return new Painel(reference, status, message, amount, currency, description, merchantRef, environment, simulator, sispRef, sispTransactionId,
                panMasked, email, createdAt.toInstant(), paidAt == null ? null : paidAt.toInstant(), refundedAt == null ? null : refundedAt.toInstant(), companyName, clientName);
    }

    /** Montante como o SISP o espera: sem casas decimais quando é inteiro. */
    public String plainAmount() {
        return amount.setScale(2).toPlainString().replaceAll("\\.00$", "");
    }
}
