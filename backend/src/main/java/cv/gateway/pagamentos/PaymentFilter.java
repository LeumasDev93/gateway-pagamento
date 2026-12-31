package cv.gateway.pagamentos;

import cv.gateway.config.GatewayException;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

/** Filtros das listagens. Construir com of(), que valida. companyId null só para o gestor. */
public record PaymentFilter(UUID companyId, String environment, String status, LocalDate from, LocalDate to, String q, int limit, int offset) {
    private static final Set<String> STATUSES = Set.of("PENDENTE", "PAGO", "CANCELADO", "EXPIRADO", "FALHA", "REEMBOLSADO");

    public static PaymentFilter of(UUID companyId, String environment, String status, LocalDate from, LocalDate to, String q, int limit, int offset) {
        status = blankToNull(status);
        if (status != null && !STATUSES.contains(status)) throw new GatewayException(400, "Estado inválido.");
        if (!Set.of("teste", "producao").contains(environment)) throw new GatewayException(400, "Ambiente inválido.");
        q = blankToNull(q);
        return new PaymentFilter(companyId, environment, status, from, to, q == null ? null : q.strip(), Math.max(1, limit), Math.max(0, offset));
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v;
    }
}
