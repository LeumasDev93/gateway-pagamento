package cv.gateway.config;

/** Erro com código HTTP e mensagem que pode ser mostrada a quem fez o pedido. */
public class GatewayException extends RuntimeException {
    private final int status;

    public GatewayException(int status, String message) {
        super(message);
        this.status = status;
    }

    public int status() {
        return status;
    }
}
