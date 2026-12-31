package cv.gateway.portal360;

import static org.junit.jupiter.api.Assertions.*;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import cv.gateway.DevDatabase;
import cv.gateway.painel.CriarGestor;
import cv.gateway.seguranca.Cripto;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import java.util.regex.Pattern;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Entrada do gestor e monitorização, contra um Portal 360 simulado com o mesmo contrato. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class Portal360Test {
    static final String PAINEL_KEY = Cripto.token(32), PAINEL_APP = "gateway-painel", API_APP = "gateway-api";
    static final String CHAVE_PAINEL = "m360_" + Cripto.token(24), CHAVE_API = "m360_" + Cripto.token(24);
    static final JsonMapper json = new JsonMapper();
    static final Map<String, String> codes = new ConcurrentHashMap<>();
    static final List<String[]> lotes = new CopyOnWriteArrayList<>();
    static final Map<String, String> configs = new ConcurrentHashMap<>();
    static volatile boolean parado;
    static HttpServer portal;
    static String portalUrl, databaseUrl;
    static RSAKey key;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) throws Exception {
        databaseUrl = DevDatabase.novaBase("portal360");
        r.add("spring.datasource.url", () -> databaseUrl);
        r.add("spring.config.import", () -> "");
        r.add("gateway.encryption-key", () -> Base64.getEncoder().encodeToString(Cripto.bytes(32)));
        r.add("gateway.painel-key", () -> PAINEL_KEY);
        r.add("gateway.permitir-url-local", () -> true);

        key = new RSAKeyGenerator(2048).keyID("k1").generate();
        portal = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        portal.setExecutor(Executors.newCachedThreadPool(t -> {
            var d = new Thread(t);
            d.setDaemon(true);
            return d;
        }));
        portalUrl = "http://127.0.0.1:" + portal.getAddress().getPort();
        portal.createContext("/.well-known/jwks.json", x -> reply(x, 200, new JWKSet(key.toPublicJWK()).toString()));
        portal.createContext("/api/sso/exchange", x -> {
            JsonNode b = json.readTree(x.getRequestBody().readAllBytes());
            String code = b.get("code").asString(), token = codes.remove(code);
            if (code.equals("proibido")) reply(x, 403, "{\"error\":\"Utilizador desativado\"}");
            else if (code.equals("avaria")) reply(x, 500, "erro");
            else if (token == null || !b.get("app_id").asString().equals(PAINEL_APP)) reply(x, 401, "{\"error\":\"Código inválido\"}");
            else reply(x, 200, json.writeValueAsString(Map.of("access_token", token, "token_type", "Bearer", "expires_in", 28800)));
        });
        portal.createContext("/api/monitor/", x -> {
            if (parado) {
                try {
                    Thread.sleep(60_000);
                } catch (InterruptedException e) {
                    return;
                }
            }
            String app = x.getRequestHeaders().getFirst("X-App-Id"), auth = x.getRequestHeaders().getFirst("Authorization");
            String body = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (!("Bearer " + (API_APP.equals(app) ? CHAVE_API : CHAVE_PAINEL)).equals(auth)) reply(x, 401, "{}");
            else if (x.getRequestURI().getPath().endsWith("/config")) reply(x, 200, configs.getOrDefault(app, livre()));
            else {
                lotes.add(new String[] {app, body});
                reply(x, 200, "{}");
            }
        });
        portal.start();
    }

    @AfterAll
    static void stop() {
        portal.stop(0);
    }

    static void reply(HttpExchange x, int status, String body) throws IOException {
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        x.getResponseHeaders().set("Content-Type", "application/json");
        x.sendResponseHeaders(status, b.length);
        x.getResponseBody().write(b);
        x.close();
    }

    static String livre() {
        return "{\"manutencao\":false,\"mensagem\":\"x\",\"bloqueados\":[]}";
    }

    record Res(int status, String body, HttpHeaders headers) {}

    @LocalServerPort int port;
    @Autowired JdbcClient db;
    @Autowired Monitor360 monitor;
    final HttpClient http = HttpClient.newHttpClient();
    static String manager, company, companyId;

    Res send(String method, String path, Object body, String... headers) {
        try {
            var r = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
            if (headers.length > 0) r.headers(headers);
            if (body instanceof String s) r.header("Content-Type", "application/x-www-form-urlencoded").method(method, HttpRequest.BodyPublishers.ofString(s));
            else if (body != null) r.header("Content-Type", "application/json").method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            else r.method(method, HttpRequest.BodyPublishers.noBody());
            var res = http.send(r.build(), HttpResponse.BodyHandlers.ofString());
            return new Res(res.statusCode(), res.body(), res.headers());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    Res painel(String session, String method, String path, Object body) {
        return send(method, "/interno" + path, body, "X-Painel-Key", PAINEL_KEY, "X-Cliente-IP", UUID.randomUUID().toString(), "Authorization", "Bearer " + session);
    }

    JsonNode ok(Res r) {
        assertTrue(r.status() < 300, r.status() + " " + r.body());
        return json.readTree(r.body());
    }

    static JWTClaimsSet.Builder claims(String email) {
        return new JWTClaimsSet.Builder().issuer(portalUrl).audience(PAINEL_APP).subject(UUID.randomUUID().toString()).claim("email", email).claim("name", "Ana Gestora")
                .claim("role", "admin").claim("super_admin", false).claim("app_id", PAINEL_APP).issueTime(new Date()).expirationTime(new Date(System.currentTimeMillis() + 8 * 3600_000));
    }

    static String sign(JWTClaimsSet c, RSAKey with) {
        try {
            var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).type(JOSEObjectType.JWT).keyID("k1").build(), c);
            jwt.sign(new RSASSASigner(with));
            return jwt.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException(e);
        }
    }

    Res sso(String token) {
        String code = Cripto.token(32);
        codes.put(code, token);
        return code(code);
    }

    Res code(String code) {
        return painel("", "POST", "/sso/entrar", Map.of("code", code, "state", "s1", "esperado", "s1"));
    }

    Res sso(String email, Consumer<JWTClaimsSet.Builder> change) {
        var c = claims(email);
        change.accept(c);
        return sso(sign(c.build(), key));
    }

    static String command(String email) {
        var out = new ByteArrayOutputStream();
        PrintStream original = System.out;
        System.setOut(new PrintStream(out, true, StandardCharsets.UTF_8));
        try {
            assertEquals(0, CriarGestor.run(databaseUrl, email));
        } finally {
            System.setOut(original);
        }
        var m = Pattern.compile("provisória: (\\S+)").matcher(out.toString(StandardCharsets.UTF_8));
        assertTrue(m.find());
        return m.group(1);
    }

    String firstLogin(String email, String temporary) {
        String s = ok(painel("", "POST", "/entrar", Map.of("email", email, "password", temporary))).get("token").asString();
        return ok(painel(s, "POST", "/conta/senha", Map.of("atual", temporary, "nova", Cripto.token(16)))).get("token").asString();
    }

    Map<String, String> settings() {
        return Map.of("url", portalUrl, "appPainel", PAINEL_APP, "appApi", API_APP, "chavePainel", CHAVE_PAINEL, "chaveApi", CHAVE_API);
    }

    @BeforeEach
    void setup() {
        parado = false;
        configs.clear();
        if (manager == null) {
            assertFalse(ok(painel("", "GET", "/sso", null)).get("ativo").asBoolean());
            assertEquals(503, painel("", "POST", "/sso/iniciar", null).status());
            assertEquals(503, code("x").status(), "sem configuração ninguém entra pelo portal");
            manager = firstLogin("gestor@gateway.test", command("gestor@gateway.test"));
            var created = ok(painel(manager, "POST", "/gestor/empresas", Map.of("empresa", Map.of("nome", "alfa", "email", "a@alfa.test"), "adminNome", "Admin", "adminEmail", "admin@alfa.test"))).get("secrets");
            company = firstLogin(created.get(0).get("value").asString(), created.get(1).get("value").asString());
            companyId = db.sql("SELECT id::text FROM companies").query(String.class).single();
        }
        ok(painel(manager, "PUT", "/gestor/portal", settings()));
        lotes.clear();
    }

    @Test
    void entradaValida() {
        assertTrue(ok(painel("", "GET", "/sso", null)).get("ativo").asBoolean());
        var begin = ok(painel("", "POST", "/sso/iniciar", null));
        assertEquals(portalUrl + "/entrar/" + PAINEL_APP + "?state=" + begin.get("estado").asString(), begin.get("url").asString());

        String s = ok(sso("Ana@Portal.test", c -> {})).get("token").asString();
        var me = ok(painel(s, "GET", "/conta", null));
        assertEquals("GESTOR", me.get("role").asString());
        assertEquals("ana@portal.test", me.get("email").asString());
        assertTrue(me.get("companyId").isNull());
        assertTrue(me.get("sso").asBoolean());
        assertEquals(200, painel(s, "GET", "/gestor/empresas", null).status());
        assertEquals(403, painel(s, "GET", "/empresa/pagamentos", null).status());
        ok(sso("ana@portal.test", c -> {}));
        assertEquals(1, db.sql("SELECT count(*) FROM users WHERE email = 'ana@portal.test'").query(Integer.class).single());
        assertEquals(400, painel("", "POST", "/entrar", Map.of("email", "ana@portal.test", "password", "conta-inexistente")).status());
        assertEquals(200, sso("super@portal.test", c -> c.claim("role", "leitor").claim("super_admin", true)).status(), "super administrador do portal tem acesso total");
    }

    @Test
    void aSessaoNaoDuraMaisDoQueOToken() {
        ok(sso("curta@portal.test", c -> c.expirationTime(new Date(System.currentTimeMillis() + 600_000))));
        assertTrue(db.sql("SELECT max(expires_at) < now() + interval '11 minutes' FROM tokens t JOIN users u ON u.id = t.subject WHERE u.email = 'curta@portal.test'").query(Boolean.class).single());
    }

    @Test
    void entradaInvalida() throws Exception {
        String email = "intruso@portal.test";
        assertEquals(401, code("desconhecido").status());
        assertEquals(401, sso("lixo").status());
        assertEquals(401, sso(sign(claims(email).build(), new RSAKeyGenerator(2048).keyID("k1").generate())).status(), "assinada com outra chave");
        assertEquals(401, sso(new PlainJWT(claims(email).build()).serialize()).status(), "sem assinatura");
        var hmac = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.HS256).keyID("k1").build(), claims(email).build());
        hmac.sign(new MACSigner(key.toRSAPublicKey().getEncoded()));
        assertEquals(401, sso(hmac.serialize()).status(), "chave pública usada como segredo");
        assertEquals(401, sso(email, c -> c.issuer("https://outro-portal.test")).status(), "outro emissor");
        assertEquals(401, sso(email, c -> c.issuer(null)).status());
        assertEquals(401, sso(email, c -> c.claim("email", null)).status());
        assertEquals(403, code("proibido").status());
        assertEquals(502, code("avaria").status());

        String code = Cripto.token(32);
        codes.put(code, sign(claims(email).build(), key));
        assertEquals(400, painel("", "POST", "/sso/entrar", Map.of("code", code, "state", "s1", "esperado", "s2")).status(), "entrada iniciada noutro browser");
        assertEquals(400, painel("", "POST", "/sso/entrar", Map.of("code", code, "state", "s1")).status());
        assertTrue(codes.containsKey(code), "nem chega a trocar o código");
        assertEquals(404, send("POST", "/interno/sso/entrar", Map.of("code", code, "state", "s1", "esperado", "s1")).status(), "sem a chave dos painéis");
        assertEquals(0, db.sql("SELECT count(*) FROM users WHERE email = :e").param("e", email).query(Integer.class).single());
    }

    @Test
    void entradaExpirada() {
        assertEquals(401, sso("intruso@portal.test", c -> c.expirationTime(new Date(System.currentTimeMillis() - 120_000))).status());
        assertEquals(401, sso("intruso@portal.test", c -> c.expirationTime(null)).status());
    }

    @Test
    void tokenDeOutraAplicacao() {
        assertEquals(401, sso("intruso@portal.test", c -> c.audience("convites-admin")).status());
        assertEquals(401, sso("intruso@portal.test", c -> c.audience(API_APP)).status(), "nem o da aplicação que monitoriza a API");
        assertEquals(401, sso("intruso@portal.test", c -> c.audience((String) null)).status());
    }

    @Test
    void semPermissao() {
        assertEquals(403, sso("leitor@portal.test", c -> c.claim("role", "leitor")).status());
        assertEquals(403, sso("leitor@portal.test", c -> c.claim("role", null)).status());
        assertEquals(403, sso("leitor@portal.test", c -> c.claim("role", null).claim("super_admin", "true")).status());
        assertEquals(0, db.sql("SELECT count(*) FROM users WHERE email = 'leitor@portal.test'").query(Integer.class).single());
    }

    @Test
    void contaDeEmpresaNuncaPassaAGestor() {
        assertEquals(409, sso("admin@alfa.test", c -> {}).status());
        assertEquals(409, sso(" ADMIN@alfa.test ", c -> c.claim("super_admin", true)).status());
        assertEquals("ADMIN", db.sql("SELECT role FROM users WHERE email = 'admin@alfa.test'").query(String.class).single());
        assertEquals(0, db.sql("SELECT count(*) FROM tokens t JOIN users u ON u.id = t.subject WHERE u.email = 'admin@alfa.test' AND t.sso").query(Integer.class).single());
        assertEquals(200, painel(company, "GET", "/empresa/pagamentos", null).status(), "a empresa continua a entrar com palavra-passe");
        assertFalse(ok(painel(company, "GET", "/conta", null)).get("sso").asBoolean());
        assertEquals(403, painel(company, "GET", "/gestor/portal", null).status());
        assertEquals(403, painel(company, "PUT", "/gestor/portal", settings()).status());
    }

    @Test
    void gestorDeEmergenciaTambemEntraPeloPortal() {
        String temporary = command("emergencia@gateway.test");
        String s = ok(sso("emergencia@gateway.test", c -> {})).get("token").asString();
        assertEquals(200, painel(s, "GET", "/gestor/empresas", null).status(), "o portal não pede a palavra-passe provisória");
        String p = ok(painel("", "POST", "/entrar", Map.of("email", "emergencia@gateway.test", "password", temporary))).get("token").asString();
        assertEquals(403, painel(p, "GET", "/gestor/empresas", null).status(), "com palavra-passe continua a ter de a mudar");
        db.sql("UPDATE users SET active = false WHERE email = 'emergencia@gateway.test'").update();
        assertEquals(403, sso("emergencia@gateway.test", c -> {}).status());
        assertEquals(401, painel(s, "GET", "/gestor/empresas", null).status());
    }

    @Test
    void definicoes() {
        var view = painel(manager, "GET", "/gestor/portal", null).body();
        assertFalse(view.contains("m360_"), view);
        assertEquals("Ligada", ok(painel(manager, "GET", "/gestor/portal", null)).get("estadoApi").asString());
        String stored = db.sql("SELECT chave_painel_enc || ' ' || chave_api_enc FROM settings").query(String.class).single();
        assertFalse(stored.contains("m360_"));
        assertFalse(db.sql("SELECT string_agg(detail, ' ') FROM audit_log").query(String.class).single().contains("m360_"));

        ok(painel(manager, "PUT", "/gestor/portal", Map.of("url", portalUrl + "/", "appPainel", PAINEL_APP, "appApi", API_APP, "chavePainel", "", "chaveApi", "")));
        assertEquals(stored, db.sql("SELECT chave_painel_enc || ' ' || chave_api_enc FROM settings").query(String.class).single(), "em branco mantém as chaves");
        for (var bad : List.of(Map.of("url", "http://portal.test", "appPainel", PAINEL_APP), Map.of("url", portalUrl + "/admin", "appPainel", PAINEL_APP), Map.of("url", portalUrl),
                Map.of("url", portalUrl, "appPainel", "a b")))
            assertEquals(400, painel(manager, "PUT", "/gestor/portal", bad).status(), bad.toString());

        // Uma só aplicação no portal: a API usa o código e a chave dos painéis
        ok(painel(manager, "PUT", "/gestor/portal", Map.of("url", portalUrl, "appPainel", PAINEL_APP, "appApi", PAINEL_APP, "chaveApi", "ignorada")));
        var uma = ok(painel(manager, "GET", "/gestor/portal", null));
        assertTrue(uma.get("appApi").isNull());
        assertEquals(uma.get("estadoPainel").asString(), uma.get("estadoApi").asString());
        assertEquals("Ligada", uma.get("estadoApi").asString());

        ok(painel(manager, "PUT", "/gestor/portal", Map.of("url", portalUrl, "appPainel", PAINEL_APP, "appApi", API_APP, "chaveApi", "errada")));
        assertTrue(ok(painel(manager, "GET", "/gestor/portal", null)).get("estadoApi").asString().contains("recusou"));

        ok(painel(manager, "PUT", "/gestor/portal", Map.of("url", portalUrl.replace("127.0.0.1", "localhost"), "appPainel", PAINEL_APP, "appApi", API_APP)));
        var other = ok(painel(manager, "GET", "/gestor/portal", null));
        assertFalse(other.get("chavePainel").asBoolean() || other.get("chaveApi").asBoolean(), "as chaves não seguem para outro portal");

        ok(painel(manager, "PUT", "/gestor/portal", Map.of("url", "")));
        assertFalse(ok(painel("", "GET", "/sso", null)).get("ativo").asBoolean());
        assertFalse(monitor.ativo(Monitor360.App.API));
    }

    @Test
    void metricasSemDadosPessoais() {
        String ref = UUID.randomUUID().toString();
        send("GET", "/pagamento/checkout/" + ref + "?sessionId=segredo-da-sessao", null);
        send("GET", "/api/v1/pagamentos/intencao/referencia/ana@cliente.test", null, "Authorization", "Bearer segredo-do-token");
        send("GET", "/caminho/ana@cliente.test/4242424242424242", null);
        send("GET", "/actuator/health", null);
        send("POST", "/webhook/sisp/pagamentos/retorno/" + ref, "merchantRespPan=4242424242424242&email=ana@cliente.test");
        ok(painel("", "POST", "/monitor", Map.of("pedidos", List.of(Map.of("metodo", "GET", "rota", "/gestor/empresas/{id}", "codigo", 200, "ms", 12, "em", System.currentTimeMillis()),
                Map.of("metodo", "GET", "rota", "/entrar?email=ana@cliente.test", "codigo", 200, "ms", 1, "em", 1)))));
        monitor.atualizar();

        String api = String.join("\n", lotes.stream().filter(l -> l[0].equals(API_APP)).map(l -> l[1]).toList());
        String paineis = String.join("\n", lotes.stream().filter(l -> l[0].equals(PAINEL_APP)).map(l -> l[1]).toList());
        for (String rota : List.of("/pagamento/checkout/{reference}", "/api/v1/pagamentos/intencao/referencia/{merchantRef}", "/webhook/sisp/pagamentos/retorno/{reference}", MonitorFilter.DESCONHECIDA))
            assertTrue(api.contains("\"rota\":\"" + rota + "\""), rota + " em " + api);
        assertTrue(paineis.contains("/gestor/empresas/{id}"), paineis);
        for (String secret : List.of(ref, "segredo", "cliente.test", "4242", "actuator", "?", "m360_")) assertFalse((api + paineis).contains(secret), secret);
        for (var p : json.readTree(lotes.get(0)[1]).get("pedidos")) assertTrue(Set.of("metodo", "rota", "codigo", "ms", "em", "erro").containsAll(p.propertyNames()), p.toString());
    }

    @Test
    void manutencaoDaApi() {
        configs.put(API_APP, "{\"manutencao\":true,\"mensagem\":\"Voltamos às <10h>\",\"bloqueados\":[]}");
        monitor.atualizar();
        var r = send("POST", "/api/v1/authorize", Map.of("clientId", "x", "clientSecret", "y"));
        assertEquals(503, r.status());
        assertEquals("Voltamos às <10h>", json.readTree(r.body()).get("error").asString());
        assertEquals("120", r.headers().firstValue("Retry-After").orElse(null));
        r = send("GET", "/pagamento/checkout/" + UUID.randomUUID(), null);
        assertEquals(503, r.status());
        assertTrue(r.body().contains("Voltamos às &lt;10h&gt;"), r.body());
        assertEquals(503, painel(company, "GET", "/empresa/pagamentos", null).status());

        assertEquals(400, send("POST", "/webhook/sisp/pagamentos/retorno/" + UUID.randomUUID(), "messageType=8").status(), "o retorno do SISP é processado");
        assertEquals(200, send("GET", "/actuator/health", null).status());
        String s = ok(sso("ana@portal.test", c -> {})).get("token").asString();
        assertEquals(200, painel(s, "GET", "/gestor/empresas", null).status());
        assertEquals(200, painel(manager, "GET", "/conta", null).status());
    }

    @Test
    void endpointsBloqueados() {
        configs.put(API_APP, """
                {"manutencao":false,"mensagem":null,"bloqueados":[{"metodo":"POST","caminho":"/api/v1/authorize"},{"metodo":"GET","caminho":"/pagamento/checkout/{reference}"},
                 {"metodo":"*","caminho":"/webhook/*"},{"metodo":"*","caminho":"/interno/*"}]}""");
        monitor.atualizar();
        assertEquals(503, send("POST", "/api/v1/authorize", Map.of()).status());
        assertEquals(503, send("GET", "/pagamento/checkout/" + UUID.randomUUID(), null).status());
        assertEquals(401, send("GET", "/api/v1/pagamentos", null).status(), "os outros continuam");
        assertEquals(400, send("POST", "/webhook/sisp/pagamentos/retorno/" + UUID.randomUUID(), "messageType=8").status(), "o retorno do SISP não se bloqueia");
        assertEquals(200, painel(manager, "GET", "/gestor/empresas", null).status());
        assertEquals(503, painel(company, "GET", "/empresa/pagamentos", null).status());
    }

    @Test
    void portalLentoNaoAtrasaPedidos() throws Exception {
        configs.put(API_APP, "{\"manutencao\":false,\"mensagem\":null,\"bloqueados\":[{\"metodo\":\"POST\",\"caminho\":\"/api/v1/authorize\"}]}");
        monitor.atualizar();
        parado = true;
        var t = new Thread(monitor::atualizar);
        t.start();
        Thread.sleep(200);
        long start = System.nanoTime();
        for (int i = 0; i < 20; i++) assertEquals(404, send("GET", "/pagamento/checkout/" + UUID.randomUUID(), null).status());
        assertTrue(System.nanoTime() - start < 3_000_000_000L, "20 pedidos com o portal parado");
        assertTrue(t.isAlive(), "o agente ainda está à espera do portal");
        t.join();
        assertEquals("O portal não respondeu", monitor.estado(Monitor360.App.API));
        assertEquals(503, send("POST", "/api/v1/authorize", Map.of()).status(), "fica a última configuração");
    }

    @Test
    void padroesDeBloqueio() {
        assertTrue(Monitor360.corresponde(new Monitor360.Bloqueio("get", "/a/:id"), "HEAD", "/a/1"));
        assertTrue(Monitor360.corresponde(new Monitor360.Bloqueio("*", "/a/{id}/*"), "POST", "/a/1/b/c"));
        assertFalse(Monitor360.corresponde(new Monitor360.Bloqueio("*", "/a/*"), "POST", "/ab/1"));
        assertFalse(Monitor360.corresponde(new Monitor360.Bloqueio("GET", "/a/:id"), "GET", "/a/1/b"));
        assertFalse(Monitor360.corresponde(new Monitor360.Bloqueio("POST", "/a"), "GET", "/a"));
    }
}
