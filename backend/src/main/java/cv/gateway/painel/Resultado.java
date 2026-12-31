package cv.gateway.painel;

import java.util.ArrayList;
import java.util.List;

/** Resposta às ações do painel. secrets só aparece uma vez. */
public record Resultado(String ok, List<Segredo> secrets) {
    public record Segredo(String label, String value) {}

    public static Resultado of(String message, String... pairs) {
        var secrets = new ArrayList<Segredo>();
        for (int i = 0; i < pairs.length; i += 2) secrets.add(new Segredo(pairs[i], pairs[i + 1]));
        return new Resultado(message, secrets.isEmpty() ? null : secrets);
    }
}
