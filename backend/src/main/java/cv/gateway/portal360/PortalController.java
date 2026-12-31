package cv.gateway.portal360;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.painel.Contas;
import cv.gateway.painel.Resultado;
import cv.gateway.seguranca.*;
import cv.gateway.webhooks.UrlGuard;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

/** Portal 360: entrada do gestor, ponte de monitorização dos painéis e definições. */
@RestController
@RequestMapping("/interno")
public class PortalController {
    private static final String CODIGO = "([A-Za-z0-9][A-Za-z0-9._-]{2,79})?";
    private final PortalSso sso;
    private final Monitor360 monitor;
    private final Definicoes definicoes;
    private final Cripto cripto;
    private final Contas contas;
    private final Limites limites;
    private final UrlGuard urls;

    public PortalController(PortalSso sso, Monitor360 monitor, Definicoes definicoes, Cripto cripto, Contas contas, Limites limites, UrlGuard urls) {
        this.sso = sso;
        this.monitor = monitor;
        this.definicoes = definicoes;
        this.cripto = cripto;
        this.contas = contas;
        this.limites = limites;
        this.urls = urls;
    }

    @GetMapping("/sso")
    Map<String, Boolean> available() {
        return Map.of("ativo", sso.ativo());
    }

    @PostMapping("/sso/iniciar")
    PortalSso.Inicio begin() {
        return sso.iniciar();
    }

    public record Retorno(@NotBlank @Size(max = 500) String code, @NotBlank @Size(max = 500) String state, @NotBlank @Size(max = 500) String esperado) {}

    @PostMapping("/sso/entrar")
    Map<String, String> enter(@Valid @RequestBody Retorno body, @RequestHeader(value = "X-Cliente-IP", defaultValue = "desconhecido") String ip) {
        limites.check("sso:ip:" + ip, 30, 900);
        return Map.of("token", sso.entrar(body.code(), body.state(), body.esperado()));
    }

    public record Lote(@NotNull @Size(max = 1000) List<Monitor360.Pedido> pedidos) {}

    public record Controlo(boolean ativo, boolean manutencao, String mensagem, List<Monitor360.Bloqueio> bloqueados) {}

    /** Os painéis entregam aqui os seus pedidos e recebem a configuração. Não espera pelo portal. */
    @PostMapping("/monitor")
    Controlo panels(@Valid @RequestBody Lote body) {
        for (var p : body.pedidos()) {
            if (p == null || p.metodo() == null || p.rota() == null || !p.rota().startsWith("/") || p.rota().length() > 200 || p.rota().contains("?")
                    || p.codigo() < 100 || p.codigo() > 599 || p.ms() < 0 || p.ms() > 600_000) continue;
            String erro = p.erro() == null || p.erro().length() <= 200 ? p.erro() : p.erro().substring(0, 200);
            monitor.registar(Monitor360.App.PAINEIS, new Monitor360.Pedido(MonitorFilter.METODOS.contains(p.metodo()) ? p.metodo() : "OUTRO", p.rota(), p.codigo(), p.ms(), p.em(), erro));
        }
        var c = monitor.config(Monitor360.App.PAINEIS);
        return new Controlo(monitor.ativo(Monitor360.App.PAINEIS), c.manutencao(), c.mensagem(), c.bloqueados());
    }

    /** As chaves nunca são devolvidas: só se sabe se existem. */
    public record Vista(String url, String appPainel, String appApi, boolean chavePainel, boolean chaveApi, String estadoPainel, String estadoApi) {}

    @GetMapping("/gestor/portal")
    Vista view() {
        var p = definicoes.portal();
        return new Vista(p.portalUrl(), p.portalAppPainel(), p.portalAppApi(), p.chavePainelEnc() != null, p.chaveApiEnc() != null,
                monitor.estado(Monitor360.App.PAINEIS), monitor.estado(Monitor360.App.API));
    }

    public record Ligacao(@Size(max = 200) String url, @Pattern(regexp = CODIGO, message = "inválido") String appPainel, @Pattern(regexp = CODIGO, message = "inválido") String appApi,
            @Size(max = 200) String chavePainel, @Size(max = 200) String chaveApi) {}

    private static String clean(String v) {
        return v == null || v.isBlank() ? null : v.strip();
    }

    /** Chave em branco mantém a guardada; sem código da aplicação, a chave é apagada. */
    private String key(String app, String typed, String current) {
        if (app == null) return null;
        String v = clean(typed);
        if (v == null) return current;
        if (!v.matches("[\\x21-\\x7e]+")) throw new GatewayException(400, "A chave de monitorização tem caracteres inválidos.");
        return cripto.encrypt(v);
    }

    @PutMapping("/gestor/portal")
    Resultado save(@RequestAttribute PainelUser painelUser, @Valid @RequestBody Ligacao body) {
        String typed = clean(body.url());
        if (typed == null) {
            definicoes.savePortal(new Definicoes.Portal(null, null, null, null, null));
            contas.audit(painelUser.id(), null, "definicoes.portal360", "desligado");
            monitor.atualizar();
            return Resultado.of("Ligação ao Portal 360 desligada.");
        }
        URI u = urls.check(typed.replaceAll("/+$", ""));
        if (!u.getRawPath().isEmpty() || u.getRawQuery() != null || u.getRawFragment() != null) throw new GatewayException(400, "Escreva só o domínio do portal, por exemplo https://portal.exemplo.cv");
        String painel = clean(body.appPainel()), api = clean(body.appApi());
        if (painel == null) throw new GatewayException(400, "Indique o código da aplicação dos painéis.");
        if (painel.equals(api)) throw new GatewayException(400, "Os painéis e a API têm de ter códigos diferentes no portal.");
        var old = definicoes.portal();
        // Uma chave só vai para o portal onde foi criada
        boolean same = u.toString().equals(old.portalUrl());
        definicoes.savePortal(new Definicoes.Portal(u.toString(), painel, api, key(painel, body.chavePainel(), same ? old.chavePainelEnc() : null), key(api, body.chaveApi(), same ? old.chaveApiEnc() : null)));
        contas.audit(painelUser.id(), null, "definicoes.portal360", u + ", painéis " + painel + (api == null ? "" : ", API " + api));
        monitor.atualizar();
        return Resultado.of("Definições guardadas. " + (sso.responde(u.toString()) ? "O portal respondeu." : "Atenção: o portal não respondeu nesse endereço."));
    }
}
