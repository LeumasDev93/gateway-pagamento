package cv.gateway.painel;

import cv.gateway.pagamentos.Payment;
import cv.gateway.pagamentos.PaymentFilter;
import cv.gateway.pagamentos.PaymentService;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Listagem com totais, igual para o gestor e para a empresa. */
@Component
public class Movimentos {
    /** Filtros recebidos no endereço. */
    public record Pesquisa(String ambiente, String estado, LocalDate de, LocalDate ate, String q, Integer limit, Integer offset) {}

    public record Pagina(List<PaymentService.Total> totals, List<Payment.Painel> rows, boolean more) {}

    private final PaymentService payments;

    public Movimentos(PaymentService payments) {
        this.payments = payments;
    }

    public Pagina search(UUID companyId, Pesquisa s) {
        int limit = s.limit() == null ? 50 : Math.min(10_000, Math.max(1, s.limit()));
        var f = PaymentFilter.of(companyId, s.ambiente() == null ? "producao" : s.ambiente(), s.estado(), s.de(), s.ate(), s.q(), limit + 1, s.offset() == null ? 0 : s.offset());
        var rows = payments.list(f);
        return new Pagina(payments.totals(f), rows.stream().limit(limit).map(Payment::toPainel).toList(), rows.size() > limit);
    }
}
