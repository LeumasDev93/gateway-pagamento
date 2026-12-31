package cv.gateway.portal360;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import cv.gateway.config.Definicoes;
import cv.gateway.seguranca.Cripto;
import jakarta.annotation.PreDestroy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import tools.jackson.databind.json.JsonMapper;

/**
 * Agente de monitorização do Portal 360, para a API e para os painéis (que falam com o portal através daqui, para
 * as chaves não saírem do backend). Os pedidos só escrevem numa fila em memória e leem a última configuração
 * conhecida: toda a rede corre numa thread própria. Se o portal falhar, os dados perdem-se e nada mais acontece.
 */
@Component
public class Monitor360 {
    public enum App { API, PAINEIS }

    /** Só isto sai para o portal: nunca caminhos reais, parâmetros, corpos nem mensagens de erro. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Pedido(String metodo, String rota, int codigo, long ms, long em, String erro) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Bloqueio(String metodo, String caminho) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Config(boolean manutencao, String mensagem, List<Bloqueio> bloqueados) {
        static final Config LIVRE = new Config(false, null, List.of());

        public Config {
            bloqueados = bloqueados == null ? List.of() : bloqueados.stream().filter(b -> b != null && b.metodo() != null && b.caminho() != null).toList();
        }
    }

    private static final Logger log = LoggerFactory.getLogger(Monitor360.class);
    private static final String ERRO = "monitor360.erro";
    private static final int LOTE = 1000;
    private static final int FILA = 5000;
    private static final long CONFIG_MS = 30_000;

    private static class Canal {
        final BlockingQueue<Pedido> fila = new ArrayBlockingQueue<>(FILA);
        volatile Config config = Config.LIVRE;
        volatile boolean ativo;
        volatile String estado = "Desligada";
        long configEm;
    }

    private final Map<App, Canal> canais = Map.of(App.API, new Canal(), App.PAINEIS, new Canal());
    private final Definicoes definicoes;
    private final Cripto cripto;
    private final JsonMapper json;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(3)).build();
    private final ScheduledExecutorService thread = Executors.newSingleThreadScheduledExecutor(r -> {
        var t = new Thread(r, "portal360");
        t.setDaemon(true);
        return t;
    });

    public Monitor360(Definicoes definicoes, Cripto cripto, JsonMapper json) {
        this.definicoes = definicoes;
        this.cripto = cripto;
        this.json = json;
    }

    @EventListener(ApplicationReadyEvent.class)
    void start() {
        thread.scheduleWithFixedDelay(() -> ciclo(false), 0, 15, TimeUnit.SECONDS);
    }

    @PreDestroy
    void stop() {
        thread.shutdownNow();
    }

    /** Se o portal não acompanhar, a fila enche e os pedidos novos não são contados. */
    public void registar(App app, Pedido p) {
        Canal c = canais.get(app);
        if (c.ativo) c.fila.offer(p);
    }

    public Config config(App app) {
        return canais.get(app).config;
    }

    public boolean ativo(App app) {
        return canais.get(app).ativo;
    }

    public String estado(App app) {
        return canais.get(app).estado;
    }

    /** Aplica já as definições novas, sem esperar pelo próximo ciclo. Para o ecrã de definições. */
    public void atualizar() {
        try {
            thread.submit(() -> ciclo(true)).get(8, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (ExecutionException | TimeoutException | RejectedExecutionException e) {
            log.debug("Portal 360: {}", e.toString());
        }
    }

    private void ciclo(boolean agora) {
        try {
            var p = definicoes.portal();
            // Sem aplicação própria, a API usa a dos painéis: uma só aplicação no portal, como nos outros sistemas
            boolean propria = p.portalAppApi() != null;
            canal(App.API, p.portalUrl(), propria ? p.portalAppApi() : p.portalAppPainel(), propria ? p.chaveApiEnc() : p.chavePainelEnc(), agora);
            canal(App.PAINEIS, p.portalUrl(), p.portalAppPainel(), p.chavePainelEnc(), agora);
        } catch (Exception e) {
            log.debug("Portal 360: {}", e.toString());
        }
    }

    private void canal(App app, String portal, String codigo, String chaveEnc, boolean agora) {
        Canal c = canais.get(app);
        if (portal == null || codigo == null || chaveEnc == null) {
            c.ativo = false;
            c.config = Config.LIVRE;
            c.estado = "Desligada";
            c.fila.clear();
            return;
        }
        c.ativo = true;
        String estado;
        try {
            String chave = cripto.decrypt(chaveEnc);
            if (agora || System.currentTimeMillis() - c.configEm >= CONFIG_MS) {
                c.configEm = System.currentTimeMillis();
                var r = pedir(portal + "/api/monitor/config", codigo, chave, null);
                if (r.statusCode() == 200) c.config = json.readValue(r.body(), Config.class);
                estado = estado(r.statusCode());
            } else estado = c.estado;
            var lote = new ArrayList<Pedido>();
            while (c.fila.drainTo(lote, LOTE) > 0) {
                estado = estado(pedir(portal + "/api/monitor/ingest", codigo, chave, json.writeValueAsString(Map.of("pedidos", lote))).statusCode());
                lote.clear();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return;
        } catch (Exception e) {
            // Fica a última configuração conhecida
            log.debug("Portal 360 ({}): {}", app, e.toString());
            estado = "O portal não respondeu";
        }
        if (!estado.equals(c.estado)) log.info("Monitorização no Portal 360 ({}): {}", app, estado);
        c.estado = estado;
    }

    private static String estado(int status) {
        return status == 200 ? "Ligada" : status == 401 ? "O portal recusou o código ou a chave" : "O portal respondeu " + status;
    }

    private HttpResponse<String> pedir(String url, String codigo, String chave, String body) throws Exception {
        var r = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(5)).header("X-App-Id", codigo).header("Authorization", "Bearer " + chave);
        if (body != null) r.header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body));
        var pending = http.sendAsync(r.build(), HttpResponse.BodyHandlers.ofString());
        try {
            return pending.get(6, TimeUnit.SECONDS); // o limite do pedido não cobre um corpo que nunca acaba
        } finally {
            pending.cancel(true);
        }
    }

    /**
     * Guarda o tipo e o local do erro do pedido em curso. A mensagem fica só nos registos do servidor,
     * porque pode trazer dados de clientes.
     */
    public static void erro(Throwable e) {
        var req = RequestContextHolder.getRequestAttributes();
        if (req == null) return;
        String local = Arrays.stream(e.getStackTrace()).filter(s -> s.getClassName().startsWith("cv.gateway.")).findFirst()
                .map(s -> " em " + s.getFileName() + ":" + s.getLineNumber()).orElse("");
        req.setAttribute(ERRO, e.getClass().getSimpleName() + local, RequestAttributes.SCOPE_REQUEST);
    }

    static String erroDoPedido(jakarta.servlet.http.HttpServletRequest req) {
        return (String) req.getAttribute(ERRO);
    }

    /** Aceita "/a/:id", "/a/{id}" e "/a/*" (tudo o que está por baixo), com "*" para qualquer método. */
    static boolean corresponde(Bloqueio b, String metodo, String caminho) {
        String m = metodo.equals("HEAD") ? "GET" : metodo;
        if (!b.metodo().equals("*") && !b.metodo().equalsIgnoreCase(m)) return false;
        String[] padrao = b.caminho().split("/", -1), real = caminho.split("/", -1);
        boolean resto = padrao[padrao.length - 1].equals("*");
        int n = resto ? padrao.length - 1 : padrao.length;
        if (resto ? real.length < n : real.length != n) return false;
        for (int i = 0; i < n; i++)
            if (!padrao[i].equals(real[i]) && !padrao[i].startsWith(":") && !(padrao[i].startsWith("{") && padrao[i].endsWith("}"))) return false;
        return true;
    }
}
