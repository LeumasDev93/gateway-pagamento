package cv.gateway.pagamentos;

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
        String message, String sispTransactionId, String messageId, String panMasked, String resultTimestamp,
        OffsetDateTime paidAt, OffsetDateTime expiresAt, OffsetDateTime createdAt,
        String companyName, boolean companyActive, String clientName) {

    static String instant(OffsetDateTime v) {
        return v == null ? null : v.toInstant().toString();
    }

    /** O que a empresa recebe pela API e pelo webhook. */
    public record Public(UUID reference, String status, String message, BigDecimal amount, String currency, String description, String merchantRef,
            String merchantSession, String environment, String panMascarado, String sispTransactionId, String createdAt, String paidAt, String timestamp) {}

    public Public toPublic() {
        return new Public(reference, status, message, amount, currency, description, merchantRef, merchantSession, environment, panMasked,
                sispTransactionId, instant(createdAt), instant(paidAt), resultTimestamp);
    }

    /** O que aparece nos painéis. */
    public record Painel(UUID reference, String status, String message, BigDecimal amount, String currency, String description, String merchantRef,
            String environment, boolean simulator, String sispRef, String sispTransactionId, String panMasked, String email,
            Instant createdAt, Instant paidAt, String companyName, String clientName) {}

    public Painel toPainel() {
        return new Painel(reference, status, message, amount, currency, description, merchantRef, environment, simulator, sispRef, sispTransactionId,
                panMasked, email, createdAt.toInstant(), paidAt == null ? null : paidAt.toInstant(), companyName, clientName);
    }

    /** Montante como o SISP o espera: sem casas decimais quando é inteiro. */
    public String plainAmount() {
        return amount.setScale(2).toPlainString().replaceAll("\\.00$", "");
    }
}
