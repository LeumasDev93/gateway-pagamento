package cv.gateway.sisp;

import cv.gateway.seguranca.Cripto;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.util.Base64;

/** Assinaturas SHA-512 (Base64) da especificação SISP MOP021. */
public final class Fingerprint {
    private Fingerprint() {}

    public record Request(String timeStamp, String amount, String merchantRef, String merchantSession, String posId, String currency, String transactionCode) {}

    public record Response(String messageType, String clearingPeriod, String transactionId, String merchantRef, String merchantSession, String amount,
            String messageId, String pan, String merchantResponse, String timestamp, String reference, String entity, String clientReceipt,
            String additionalErrorMessage, String reloadCode) {}

    private static String sha512(String v) {
        return Base64.getEncoder().encodeToString(Cripto.digest("SHA-512", v));
    }

    /** Montante × 1000, sem casas decimais. */
    static String thousandths(String amount) {
        try {
            return new BigDecimal(amount.strip().replace(',', '.')).movePointRight(3).setScale(0, RoundingMode.HALF_UP).toPlainString();
        } catch (NumberFormatException e) {
            return "0";
        }
    }

    /** Campos numéricos entram sem zeros à esquerda. */
    private static String numeric(String v) {
        String t = v.strip();
        return t.matches("\\d+") ? new BigInteger(t).toString() : t;
    }

    public static String request(String posAutCode, Request r) {
        return sha512(sha512(posAutCode) + r.timeStamp() + thousandths(r.amount()) + r.merchantRef() + r.merchantSession() + r.posId() + r.currency() + r.transactionCode());
    }

    public static String response(String posAutCode, Response r) {
        return sha512(sha512(posAutCode) + r.messageType() + r.clearingPeriod() + r.transactionId() + r.merchantRef() + r.merchantSession()
                + thousandths(r.amount()) + r.messageId() + r.pan() + r.merchantResponse() + r.timestamp() + numeric(r.reference()) + numeric(r.entity())
                + r.clientReceipt() + r.additionalErrorMessage().strip() + r.reloadCode());
    }

    /** 6 primeiros e 4 últimos algarismos. Um valor curto só chega aqui já mascarado pelo SISP. */
    public static String maskPan(String pan) {
        if (pan == null || pan.isBlank()) return null;
        String digits = pan.replaceAll("\\D", "");
        return digits.length() < 11 ? pan.strip() : digits.substring(0, 6) + "••••" + digits.substring(digits.length() - 4);
    }
}
