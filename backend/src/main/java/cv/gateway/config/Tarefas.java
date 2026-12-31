package cv.gateway.config;

import cv.gateway.pagamentos.PaymentService;
import cv.gateway.seguranca.Limites;
import cv.gateway.seguranca.Tokens;
import cv.gateway.webhooks.WebhookService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Trabalho periódico. Pode correr em várias instâncias ao mesmo tempo. */
@Component
public class Tarefas {
    private final PaymentService payments;
    private final WebhookService webhooks;
    private final Tokens tokens;
    private final Limites limites;

    public Tarefas(PaymentService payments, WebhookService webhooks, Tokens tokens, Limites limites) {
        this.payments = payments;
        this.webhooks = webhooks;
        this.tokens = tokens;
        this.limites = limites;
    }

    @Scheduled(fixedDelay = 30_000, initialDelay = 10_000)
    void payments() {
        payments.expirePending();
        webhooks.deliverDue(null);
    }

    @Scheduled(fixedDelay = 3_600_000, initialDelay = 60_000)
    void cleanup() {
        tokens.deleteExpired();
        limites.deleteOld();
    }
}
