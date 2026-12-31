package cv.gateway;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import cv.gateway.pagamentos.PaymentService;
import cv.gateway.painel.CriarGestor;
import cv.gateway.seguranca.Cripto;
import cv.gateway.webhooks.WebhookService;
import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BooleanSupplier;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.util.HtmlUtils;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Fluxo completo por HTTP, com PostgreSQL real, e isolamento entre empresas. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT)
class GatewayTest {
    static final int PORT = 18080;
    static final String BASE = "http://localhost:" + PORT;
    static final String PAINEL_KEY = Cripto.token(32);
    static String databaseUrl;
    static final List<String[]> hooks = new CopyOnWriteArrayList<>();
    static final AtomicInteger hookStatus = new AtomicInteger(200);
    static HttpServer receiver;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry r) throws Exception {
        // O PostgreSQL fica em target/ porque criá-lo demora; a base começa sempre vazia
        String url = DevApplication.database(Path.of("target/postgres-test").toAbsolutePath());
        try (var c = DriverManager.getConnection(url); var st = c.createStatement()) {
            st.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
        }
        // No formato do Coolify, para testar a ligação real com esse URL
        String server = url.replaceFirst("jdbc:postgresql://([^/]+)/.*", "$1");
        databaseUrl = "postgres://postgres:qualquer@" + server + "/postgres";
        r.add("spring.datasource.url", () -> databaseUrl);
        r.add("spring.config.import", () -> "");
        r.add("server.port", () -> PORT);
        r.add("gateway.encryption-key", () -> Base64.getEncoder().encodeToString(Cripto.bytes(32)));
        r.add("gateway.painel-key", () -> PAINEL_KEY);
        r.add("gateway.permitir-url-local", () -> true);
    }

    @AfterAll
    static void stop() {
        receiver.stop(0);
    }

    record Res(int status, String body, String location) {}

    static class Company {
        String id, session, clientId, secret, signing, token;
    }

    @Autowired JdbcClient db;
    @Autowired PaymentService payments;
    @Autowired WebhookService webhooks;
    @Autowired cv.gateway.painel.Correio correio;
    final JsonMapper json = new JsonMapper();
    final HttpClient http = HttpClient.newHttpClient();
    static String manager;
    static Company a, b;
    static int n;

    Res send(String method, String url, Object body, String... headers) {
        try {
            var r = HttpRequest.newBuilder(URI.create(url.startsWith("http") ? url : BASE + url));
            if (headers.length > 0) r.headers(headers);
            if (body instanceof String s) r.header("Content-Type", "application/x-www-form-urlencoded").method(method, HttpRequest.BodyPublishers.ofString(s));
            else if (body != null) r.header("Content-Type", "application/json").method(method, HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            else r.method(method, HttpRequest.BodyPublishers.noBody());
            var res = http.send(r.build(), HttpResponse.BodyHandlers.ofString());
            return new Res(res.statusCode(), res.body(), res.headers().firstValue("Location").orElse(null));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    Res painel(String session, String method, String path, Object body) {
        return send(method, "/interno" + path, body, "X-Painel-Key", PAINEL_KEY, "X-Cliente-IP", "1.2.3.4", "Authorization", "Bearer " + session);
    }

    JsonNode ok(Res r) {
        assertTrue(r.status() < 300, r.status() + " " + r.body());
        return json.readTree(r.body());
    }

    String login(String email, String password) {
        return ok(painel("", "POST", "/entrar", Map.of("email", email, "password", password))).get("token").asString();
    }

    static String secret(JsonNode result, int i) {
        return result.get("secrets").get(i).get("value").asString();
    }

    Company company(String name) {
        var c = new Company();
        var created = ok(painel(manager, "POST", "/gestor/empresas", Map.of("empresa", Map.of("nome", name, "email", "apoio@" + name + ".test"), "adminNome", "Admin", "adminEmail", "admin@" + name + ".test")));
        String first = login(secret(created, 0), secret(created, 1));
        assertEquals(403, painel(first, "GET", "/empresa/pagamentos", null).status(), "tem de mudar a palavra-passe primeiro");
        c.session = ok(painel(first, "POST", "/conta/senha", Map.of("atual", secret(created, 1), "nova", Cripto.token(16)))).get("token").asString();
        assertEquals(401, painel(first, "GET", "/conta", null).status(), "a sessão antiga termina");
        c.id = db.sql("SELECT id::text FROM companies WHERE name = :n").param("n", name).query(String.class).single();
        client(c, "teste");
        return c;
    }

    void client(Company c, String environment) {
        var r = ok(painel(c.session, "POST", "/empresa/admin/integracoes", Map.of("nome", "Loja", "ambiente", environment, "returnUrl", "http://localhost:9/retorno?loja=1",
                "webhookUrl", "http://127.0.0.1:" + receiver.getAddress().getPort() + "/hook")));
        c.clientId = secret(r, 0);
        c.secret = secret(r, 1);
        c.signing = secret(r, 2);
        c.token = ok(send("POST", "/api/v1/authorize", Map.of("clientId", c.clientId, "clientSecret", c.secret))).get("accessToken").asString();
    }

    /** Corre o comando e devolve a palavra-passe provisória que ele mostra. */
    static String command(int exit, String... args) {
        var out = new ByteArrayOutputStream();
        PrintStream original = System.out;
        System.setOut(new PrintStream(out, true, StandardCharsets.UTF_8));
        try {
            assertEquals(exit, CriarGestor.run(databaseUrl, args));
        } finally {
            System.setOut(original);
        }
        var m = Pattern.compile("provisória: (\\S+)").matcher(out.toString(StandardCharsets.UTF_8));
        return m.find() ? m.group(1) : null;
    }

    String newManager(String email) {
        String temporary = command(0, email);
        String session = login(email, temporary);
        assertEquals(403, painel(session, "GET", "/gestor/empresas", null).status(), "tem de mudar a palavra-passe");
        return ok(painel(session, "POST", "/conta/senha", Map.of("atual", temporary, "nova", Cripto.token(16)))).get("token").asString();
    }

    @Test
    void swagger() {
        var doc = ok(send("GET", "/openapi", null));
        assertEquals(Set.of("/api/v1/authorize", "/api/v1/pagamentos", "/api/v1/pagamentos/intencao/compras", "/api/v1/pagamentos/intencao/{reference}",
                "/api/v1/pagamentos/intencao/referencia/{merchantRef}", "/api/v1/pagamentos/validar-hmac"), Set.copyOf(doc.get("paths").propertyNames()), "nunca mostra /interno");
        for (var path : doc.get("paths")) for (var op : path) {
            assertFalse(op.path("summary").asString("").isEmpty());
            for (var p : op.path("parameters")) assertNotEquals("apiClient", p.get("name").asString());
        }
        assertEquals(0, doc.at("/paths/~1api~1v1~1authorize/post/security").size());
        assertEquals(8, doc.at("/components/schemas/NovoPagamento/required").size());
        assertEquals("pagamento.pago", doc.at("/webhooks/Pagamento atualizado/post/requestBody/content/application~1json/schema/properties/event/example").asString());
        assertEquals(302, send("GET", "/swagger", null).status());
        assertEquals(200, send("GET", "/swagger-ui/index.html", null).status());
    }

    @Test
    void comandoCriarGestor() {
        command(2);
        command(2, "sem-arroba");
        command(1, "admin@" + ok(painel(a.session, "GET", "/conta", null)).get("companyName").asString() + ".test");
        String session = newManager("outro@gateway.test");
        assertEquals(200, painel(session, "GET", "/gestor/empresas", null).status());
        assertNotNull(command(0, " OUTRO@gateway.test "));
        assertEquals(401, painel(session, "GET", "/gestor/empresas", null).status(), "repor a palavra-passe termina as sessões");
        assertEquals(200, painel(manager, "GET", "/gestor/empresas", null).status());
        assertEquals(403, painel(a.session, "PUT", "/gestor/definicoes", Map.of("url", BASE)).status());
    }

    @BeforeEach
    void setup() throws Exception {
        if (manager != null) return;
        receiver = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        receiver.createContext("/", x -> {
            hooks.add(new String[] {new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8), x.getRequestHeaders().getFirst("X-Gateway-Signature")});
            x.sendResponseHeaders(hookStatus.get(), -1);
            x.close();
        });
        receiver.start();
        manager = newManager("gestor@gateway.test");
        assertTrue(ok(painel("", "GET", "/endereco", null)).get("url").isNull());
        for (String url : List.of("http://gateway.test", "https://gateway.test/api", "https://gateway.test?x=1", "gateway.test", ""))
            assertEquals(400, painel(manager, "PUT", "/gestor/definicoes", Map.of("url", url)).status(), url);
        ok(painel(manager, "PUT", "/gestor/definicoes", Map.of("url", BASE + "/")));
        assertEquals(BASE, ok(painel("", "GET", "/endereco", null)).get("url").asString());
        a = company("alfa");
        b = company("beta");
    }

    Res api(Company c, String method, String path, Object body) {
        return send(method, "/api/v1/pagamentos" + path, body, "Authorization", "Bearer " + c.token, "X-Client-Id", c.clientId);
    }

    Res intent(Company c, Object... changes) {
        var m = new HashMap<String, Object>(Map.of("amount", 1500.5, "currency", "CVE", "email", "cliente@exemplo.test", "billAddrCity", "Praia", "billAddrCountry", "132",
                "billAddrLine1", "Rua \"A\" & B", "billAddrPostCode", "7600", "merchantRef", "ENC-" + ++n));
        for (int i = 0; i < changes.length; i += 2) m.put((String) changes[i], changes[i + 1]);
        return api(c, "POST", "/intencao/compras", m);
    }

    record Form(String action, Map<String, String> fields) {
        String encode(String... changes) {
            var m = new LinkedHashMap<>(fields);
            for (int i = 0; i < changes.length; i += 2) m.put(changes[i], changes[i + 1]);
            return m.entrySet().stream().map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8) + "=" + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8)).collect(Collectors.joining("&"));
        }
    }

    static List<Form> forms(String html) {
        return Pattern.compile("<form[^>]*action=\"([^\"]+)\".*?</form>", Pattern.DOTALL).matcher(html).results().map(m -> {
            var f = new LinkedHashMap<String, String>();
            Pattern.compile("name=\"([^\"]+)\" value=\"([^\"]*)\"").matcher(m.group()).results().forEach(x -> f.put(x.group(1), HtmlUtils.htmlUnescape(x.group(2))));
            return new Form(HtmlUtils.htmlUnescape(m.group(1)), f);
        }).toList();
    }

    /** Abre o checkout e o simulador: devolve pagar, recusar e cancelar. */
    List<Form> open(JsonNode intent) {
        Form sisp = forms(send("GET", intent.get("checkoutUrl").asString(), null).body()).get(0);
        return forms(send("POST", sisp.action(), sisp.encode()).body());
    }

    Res post(Form f, String... changes) {
        return send("POST", f.action(), f.encode(changes));
    }

    static void await(BooleanSupplier done, String what) throws InterruptedException {
        for (int i = 0; i < 100; i++) {
            if (done.getAsBoolean()) return;
            Thread.sleep(50);
        }
        fail("Tempo esgotado: " + what);
    }

    static List<String[]> hooksFor(String ref) {
        return hooks.stream().filter(h -> h[0].contains(ref)).toList();
    }

    String status(Company c, String ref) {
        return ok(api(c, "GET", "/intencao/" + ref, null)).get("status").asString();
    }

    String pay(Company c) {
        var i = ok(intent(c));
        assertEquals(303, post(open(i).get(0)).status());
        return i.get("reference").asString();
    }

    @Test
    void autenticacaoDaApi() {
        assertEquals(401, send("POST", "/api/v1/authorize", Map.of("clientId", a.clientId, "clientSecret", "errado")).status());
        assertEquals(400, send("POST", "/api/v1/authorize", Map.of("clientId", a.clientId)).status());
        assertEquals(401, send("GET", "/api/v1/pagamentos", null).status());
        assertEquals(403, send("GET", "/api/v1/pagamentos", null, "Authorization", "Bearer " + a.token, "X-Client-Id", b.clientId).status());
        assertEquals(401, send("GET", "/api/v1/pagamentos", null, "Authorization", "Bearer " + a.session, "X-Client-Id", a.clientId).status(), "sessão do painel não serve na API");
        assertEquals(401, painel(a.token, "GET", "/conta", null).status(), "token da API não serve no painel");
    }

    @Test
    void validacaoDaIntencao() {
        Object[][] bad = {{"amount", -1}, {"amount", 1.234}, {"amount", "10"}, {"currency", "EUR"}, {"email", "x"}, {"merchantRef", ""}, {"billAddrCountry", "CV"}};
        for (Object[] c : bad) assertEquals(400, intent(a, c).status(), Arrays.toString(c));
        assertEquals(201, intent(a, "merchantRef", "DUP").status());
        assertEquals(409, intent(a, "merchantRef", "DUP").status());
        assertEquals(201, intent(b, "merchantRef", "DUP").status(), "outra empresa pode usar a mesma referência");
        assertEquals(501, api(a, "POST", "/intencao/recarga", Map.of()).status());
    }

    @Test
    void pagamentoComSucesso() throws Exception {
        var i = ok(intent(a, "merchantRef", "Enc & ção/1"));
        String ref = i.get("reference").asString();
        assertEquals("PENDENTE", i.get("status").asString());
        assertEquals(404, send("GET", "/pagamento/checkout/" + ref + "?sessionId=errada", null).status());
        assertEquals(404, painel("", "GET", "/recibo/" + ref, null).status(), "sem recibo antes de pagar");
        var f = open(i);

        assertEquals(400, post(f.get(0), "merchantRespPurchaseAmount", "1").status());
        assertEquals(400, post(f.get(0), "resultFingerPrint", "falso").status());
        assertEquals(400, post(f.get(2), "merchantRespMerchantSession", "Sxxxxxxxxxxxxxx").status());
        assertEquals("PENDENTE", status(a, ref));

        var res = post(f.get(0));
        assertEquals(303, res.status());
        var q = UriComponentsBuilder.fromUriString(res.location()).build().getQueryParams().toSingleValueMap();
        assertEquals("PAGO", q.get("status"));
        assertEquals("1", q.get("loja"));
        assertEquals("Enc & ção/1", URLDecoder.decode(q.get("merchantRef"), StandardCharsets.UTF_8));
        var v = Map.of("reference", ref, "hmacFingerprint", q.get("fingerprint"));
        assertTrue(ok(api(a, "POST", "/validar-hmac", v)).get("valido").asBoolean());
        assertFalse(ok(api(a, "POST", "/validar-hmac", Map.of("reference", ref, "hmacFingerprint", "0"))).get("valido").asBoolean());
        assertEquals(404, api(b, "POST", "/validar-hmac", v).status());

        await(() -> !hooksFor(ref).isEmpty(), "webhook");
        String[] hook = hooksFor(ref).get(0);
        String t = hook[1].split(",")[0].substring(2);
        assertEquals("t=" + t + ",v1=" + Cripto.hmac(a.signing, t + "." + hook[0]), hook[1]);
        assertFalse(hook[0].contains("4242424242424242"));
        assertFalse(db.sql("SELECT raw_callback::text FROM payments WHERE reference = CAST(:r AS uuid)").param("r", ref).query(String.class).single().contains("4242424242424242"));

        post(f.get(2));
        post(f.get(0));
        assertEquals("PAGO", status(a, ref), "um cancelamento posterior não desfaz o pagamento");
        Thread.sleep(300);
        assertEquals(1, hooksFor(ref).size(), "a repetição não duplica o aviso");
        assertEquals(200, painel("", "GET", "/recibo/" + ref, null).status());
    }

    @Test
    void canceladoRecusadoExpiradoESucessoTardio() {
        var f = open(ok(intent(a)));
        assertTrue(post(f.get(2)).location().contains("status=CANCELADO"));
        assertTrue(post(f.get(0)).location().contains("status=PAGO"), "cobrança confirmada prevalece");
        assertTrue(post(open(ok(intent(a))).get(1)).location().contains("status=FALHA"));

        var i = ok(intent(a));
        String ref = i.get("reference").asString();
        db.sql("UPDATE payments SET expires_at = now() - interval '1 minute' WHERE reference = CAST(:r AS uuid)").param("r", ref).update();
        assertEquals(410, send("GET", i.get("checkoutUrl").asString(), null).status());
        payments.expirePending();
        assertEquals("EXPIRADO", status(a, ref));
    }

    @Test
    void reembolso() throws Exception {
        var i = ok(intent(a));
        String ref = i.get("reference").asString();
        String path = "/empresa/admin/pagamentos/" + ref + "/reembolso";
        assertEquals(409, painel(a.session, "POST", path, null).status(), "só depois de pago");
        Form pago = open(i).get(0);
        assertEquals(303, post(pago).status());
        assertEquals(404, painel(b.session, "POST", path, null).status(), "outra empresa não reembolsa");
        assertEquals(401, painel("", "POST", path, null).status());

        String first = ok(painel(a.session, "POST", path, null)).get("url").asString();
        String url = ok(painel(manager, "POST", "/gestor/pagamentos/" + ref + "/reembolso", null)).get("url").asString();
        assertEquals(404, send("GET", first, null).status(), "o pedido anterior foi substituído");
        assertEquals(404, send("GET", url + "x", null).status());
        Form sisp = forms(send("GET", url, null).body()).get(0);
        assertEquals("4", sisp.fields().get("transactionCode"));
        assertEquals("R", sisp.fields().get("reversal"));
        assertEquals(400, send("POST", sisp.action(), sisp.encode("transactionID", "1")).status(), "tem de ser a transação deste pagamento");
        assertEquals(400, send("POST", sisp.action(), sisp.encode("amount", "1")).status());
        var f = forms(send("POST", sisp.action(), sisp.encode()).body());
        assertEquals(400, post(f.get(0), "resultFingerPrint", "falso").status());
        assertEquals(400, post(f.get(0), "merchantRespMerchantSession", "Sxxxxxxxxxxxxxx").status());
        assertEquals(400, send("POST", f.get(0).action().replace("/reembolso", ""), f.get(0).encode()).status(), "não serve como retorno de pagamento");
        assertEquals("PAGO", status(a, ref));
        assertEquals(200, post(f.get(1)).status());
        assertEquals("PAGO", status(a, ref), "uma recusa não muda o pagamento");
        assertEquals(400, post(f.get(0)).status(), "o pedido recusado já terminou");

        sisp = forms(send("GET", ok(painel(a.session, "POST", path, null)).get("url").asString(), null).body()).get(0);
        f = forms(send("POST", sisp.action(), sisp.encode()).body());
        assertTrue(post(f.get(0)).body().contains("Reembolso concluído"));
        var pub = ok(api(a, "GET", "/intencao/" + ref, null));
        assertEquals("REEMBOLSADO", pub.get("status").asString());
        assertFalse(pub.get("refundedAt").isNull());
        await(() -> hooksFor(ref).stream().anyMatch(h -> h[0].contains("pagamento.reembolsado")), "webhook do reembolso");
        post(pago);
        assertEquals("REEMBOLSADO", status(a, ref), "repetir o retorno do pagamento não desfaz o reembolso");
        assertEquals(409, painel(a.session, "POST", path, null).status());
        var detail = ok(painel(a.session, "GET", "/empresa/pagamentos/" + ref, null));
        assertEquals(3, detail.get("refunds").size());
        assertEquals("CONCLUIDO", detail.get("refunds").get(0).get("status").asString());
        assertTrue(ok(painel(a.session, "GET", "/empresa/pagamentos?ambiente=teste&estado=REEMBOLSADO", null)).get("rows").size() >= 1);
    }

    @Test
    void isolamentoEntreEmpresas() {
        String ref = pay(a);
        assertEquals(404, api(b, "GET", "/intencao/" + ref, null).status());
        assertFalse(api(b, "GET", "?limit=100", null).body().contains(ref));
        assertTrue(api(a, "GET", "?limit=100&status=PAGO", null).body().contains(ref));
        assertEquals(200, painel(a.session, "GET", "/empresa/pagamentos/" + ref, null).status());
        assertEquals(404, painel(b.session, "GET", "/empresa/pagamentos/" + ref, null).status());
        assertFalse(painel(b.session, "GET", "/empresa/pagamentos?ambiente=teste&empresa=" + a.id + "&companyId=" + a.id, null).body().contains(ref));

        String clientA = db.sql("SELECT id::text FROM api_clients WHERE client_id = :c").param("c", a.clientId).query(String.class).single();
        String userA = db.sql("SELECT id::text FROM users WHERE company_id = CAST(:c AS uuid)").param("c", a.id).query(String.class).single();
        assertEquals(404, painel(b.session, "POST", "/empresa/admin/integracoes/" + clientA + "/segredo", null).status());
        assertEquals(404, painel(b.session, "PUT", "/empresa/admin/integracoes/" + clientA + "/estado", Map.of("active", false)).status());
        assertEquals(404, painel(b.session, "PUT", "/empresa/admin/integracoes/" + clientA, Map.of("returnUrl", "https://mau.test")).status());
        assertEquals(404, painel(b.session, "PUT", "/empresa/admin/utilizadores/" + userA + "/estado", Map.of("active", false)).status());
        assertEquals("PAGO", status(a, ref), "as chaves da empresa A continuam a funcionar");
    }

    @Test
    void permissoesDoPainel() {
        for (String p : List.of("/gestor/empresas", "/gestor/empresas/" + a.id, "/gestor/pagamentos")) {
            assertEquals(403, painel(b.session, "GET", p, null).status(), p);
            assertEquals(401, painel("", "GET", p, null).status(), p);
            assertEquals(200, painel(manager, "GET", p, null).status(), p);
        }
        assertEquals(404, send("GET", "/interno/gestor/empresas", null, "Authorization", "Bearer " + manager).status(), "sem a chave do frontend");
        assertEquals(403, painel(manager, "GET", "/empresa/pagamentos", null).status());

        var r = ok(painel(b.session, "POST", "/empresa/admin/utilizadores", Map.of("nome", "Leitor", "email", "leitor@beta.test", "perfil", "LEITURA")));
        String reader = login("leitor@beta.test", secret(r, 1));
        reader = ok(painel(reader, "POST", "/conta/senha", Map.of("atual", secret(r, 1), "nova", Cripto.token(16)))).get("token").asString();
        assertEquals(200, painel(reader, "GET", "/empresa/pagamentos", null).status());
        assertEquals(403, painel(reader, "GET", "/empresa/admin/integracoes", null).status());
        assertEquals(403, painel(reader, "GET", "/empresa/admin/sisp", null).status());
        assertEquals(403, painel(reader, "PUT", "/empresa/admin/sisp/teste", Map.of("posId", "1", "posAutCode", "x")).status());
        assertEquals(403, painel(reader, "POST", "/empresa/admin/utilizadores", Map.of()).status());
        assertEquals(400, painel(b.session, "POST", "/empresa/admin/utilizadores", Map.of("nome", "X", "email", "x@beta.test", "perfil", "GESTOR")).status());
    }

    @Test
    void palavraPasseProvisoriaVaiPorEmail() throws Exception {
        var recebidos = new java.util.concurrent.CopyOnWriteArrayList<String>();
        var server = com.sun.net.httpserver.HttpServer.create(new java.net.InetSocketAddress("localhost", 0), 0);
        var estado = new int[] {200};
        server.createContext("/emails", ex -> {
            recebidos.add(ex.getRequestHeaders().getFirst("Authorization") + " " + new String(ex.getRequestBody().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8));
            byte[] b = "{\"message\":\"dominio por verificar\"}".getBytes(java.nio.charset.StandardCharsets.UTF_8);
            ex.sendResponseHeaders(estado[0], b.length);
            ex.getResponseBody().write(b);
            ex.close();
        });
        server.start();
        correio.enderecoParaTestes("http://localhost:" + server.getAddress().getPort() + "/emails");
        try {
            assertEquals(403, painel(b.session, "PUT", "/gestor/email", Map.of("remetente", "x@gateway.test", "chave", "re_x")).status(), "só o gestor");
            assertEquals(400, painel(manager, "PUT", "/gestor/email", Map.of("remetente", "sem-arroba", "chave", "re_x")).status());
            assertEquals(400, painel(manager, "PUT", "/gestor/email", Map.of("remetente", "x@gateway.test", "chave", "")).status(), "sem chave guardada");
            ok(painel(manager, "PUT", "/gestor/email", Map.of("remetente", "Gateway <nao-responder@gateway.test>", "chave", "re_teste_123")));
            var vista = ok(painel(manager, "GET", "/gestor/email", null));
            assertTrue(vista.get("chave").asBoolean() && !vista.toString().contains("re_teste_123"), "a chave nunca é devolvida");
            ok(painel(manager, "POST", "/gestor/email/teste", null));

            var nova = Map.of("empresa", Map.of("nome", "Por Email", "nif", "", "email", "geral@poremail.test", "telefone", "", "website", ""), "adminNome", "Rita", "adminEmail", "rita@poremail.test");
            var criada = ok(painel(manager, "POST", "/gestor/empresas", nova));
            assertTrue(criada.get("secrets") == null || criada.get("secrets").isNull(), "a palavra-passe não aparece no painel");
            String email = recebidos.get(recebidos.size() - 1);
            assertTrue(email.startsWith("Bearer re_teste_123 ") && email.contains("rita@poremail.test") && email.contains("nao-responder@gateway.test"), email);
            var m = java.util.regex.Pattern.compile("letter-spacing:1px\\\\\">([^<]+)</p>").matcher(email);
            assertTrue(m.find(), email);
            login("rita@poremail.test", m.group(1));

            estado[0] = 403;
            String id = db.sql("SELECT company_id::text FROM users WHERE email = 'rita@poremail.test'").query(String.class).single();
            String user = db.sql("SELECT id::text FROM users WHERE email = 'rita@poremail.test'").query(String.class).single();
            var reposta = ok(painel(manager, "POST", "/gestor/empresas/" + id + "/utilizadores/" + user + "/senha", null));
            assertTrue(reposta.get("ok").asString().contains("dominio por verificar"), "diz porque falhou");
            login("rita@poremail.test", secret(reposta, 1));
            assertEquals(400, painel(manager, "POST", "/gestor/email/teste", null).status());
        } finally {
            ok(painel(manager, "PUT", "/gestor/email", Map.of("remetente", "", "chave", "")));
            server.stop(0);
        }
    }

    @Test
    void cadaEmpresaTemOSeuLogotipo() {
        // PNG de 1x1
        String png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
        String base = "/gestor/empresas/" + a.id + "/logo";
        assertEquals(404, send("GET", "/logos/" + a.id, null).status(), "ainda sem logótipo");
        assertEquals(403, painel(b.session, "PUT", base, Map.of("dados", png)).status(), "só o gestor");
        assertEquals(400, painel(manager, "PUT", base, Map.of("dados", java.util.Base64.getEncoder().encodeToString("<svg onload=alert(1)>".getBytes()))).status(), "só imagens verdadeiras");
        assertEquals(400, painel(manager, "PUT", base, Map.of("dados", "")).status());
        ok(painel(manager, "PUT", base, Map.of("dados", png)));
        assertEquals(200, send("GET", "/logos/" + a.id, null).status(), "público: aparece no checkout");
        assertTrue(ok(painel(manager, "GET", "/gestor/empresas/" + a.id, null)).get("company").get("logo").asBoolean());
        ok(painel(manager, "POST", base + "/remover", null));
        assertEquals(404, send("GET", "/logos/" + a.id, null).status());
    }

    @Test
    void gestorCriaChavesDeApi() {
        String base = "/gestor/empresas/" + a.id + "/integracoes";
        assertEquals(403, painel(b.session, "POST", base, Map.of("nome", "X", "ambiente", "teste", "returnUrl", "https://loja.test")).status(), "só o gestor");
        assertEquals(404, painel(manager, "POST", "/gestor/empresas/" + java.util.UUID.randomUUID() + "/integracoes", Map.of("nome", "X", "ambiente", "teste", "returnUrl", "https://loja.test")).status());
        var r = ok(painel(manager, "POST", base, Map.of("nome", "Teste do gestor", "ambiente", "teste", "returnUrl", "https://loja.test/retorno")));
        var login = Map.of("clientId", secret(r, 0), "clientSecret", secret(r, 1));
        ok(send("POST", "/api/v1/authorize", login));
        var detail = ok(painel(manager, "GET", "/gestor/empresas/" + a.id, null));
        assertTrue(detail.toString().contains(secret(r, 0)) && !detail.toString().contains(secret(r, 1)), "a ficha mostra o Client ID, nunca o segredo");
        String clientId = db.sql("SELECT id::text FROM api_clients WHERE client_id = :c").param("c", secret(r, 0)).query(String.class).single();
        assertEquals(404, painel(manager, "POST", "/gestor/empresas/" + b.id + "/integracoes/" + clientId + "/segredo", null).status(), "a integração é de outra empresa");
        var rotated = ok(painel(manager, "POST", base + "/" + clientId + "/segredo", null));
        assertEquals(401, send("POST", "/api/v1/authorize", login).status(), "o segredo antigo deixa de funcionar");
        ok(send("POST", "/api/v1/authorize", Map.of("clientId", secret(r, 0), "clientSecret", secret(rotated, 0))));

        assertEquals(409, painel(manager, "POST", base, Map.of("nome", "teste do GESTOR", "ambiente", "teste", "returnUrl", "https://loja.test/outro")).status(), "não cria a mesma duas vezes");
        assertEquals(404, painel(manager, "PUT", "/gestor/empresas/" + b.id + "/integracoes/" + clientId, Map.of("returnUrl", "https://mau.test")).status(), "a integração é de outra empresa");
        ok(painel(manager, "PUT", base + "/" + clientId, Map.of("returnUrl", "https://loja.test/novo", "webhookUrl", "https://loja.test/webhook")));
        assertEquals("https://loja.test/novo", db.sql("SELECT return_url FROM api_clients WHERE id = :id::uuid").param("id", clientId).query(String.class).single());
        ok(painel(manager, "PUT", base + "/" + clientId + "/estado", Map.of("active", false)));
        assertEquals(false, db.sql("SELECT active FROM api_clients WHERE id = :id::uuid").param("id", clientId).query(Boolean.class).single());

        assertEquals(404, painel(manager, "POST", "/gestor/empresas/" + b.id + "/integracoes/" + clientId + "/eliminar", null).status(), "a integração é de outra empresa");
        ok(painel(manager, "POST", base + "/" + clientId + "/eliminar", null));
        assertTrue(!ok(painel(manager, "GET", "/gestor/empresas/" + a.id, null)).toString().contains(secret(r, 0)), "a eliminada deixa de aparecer");
        assertEquals(404, painel(manager, "PUT", base + "/" + clientId + "/estado", Map.of("active", true)).status(), "não se reativa uma eliminada");
        assertEquals(401, send("POST", "/api/v1/authorize", Map.of("clientId", secret(r, 0), "clientSecret", secret(rotated, 0))).status(), "a chave eliminada deixa de entrar");
        ok(painel(manager, "POST", base, Map.of("nome", "Teste do gestor", "ambiente", "teste", "returnUrl", "https://loja.test/retorno")));
    }

    @Test
    void empresaConfiguraAsSuasCredenciais() {
        var c = company("credenciais");
        assertEquals(400, painel(c.session, "PUT", "/empresa/admin/sisp/producao", Map.of("posId", "123")).status(), "código obrigatório");
        assertEquals(400, painel(c.session, "PUT", "/empresa/admin/sisp/outro", Map.of("posId", "123", "posAutCode", "x")).status());
        assertEquals(400, painel(c.session, "PUT", "/empresa/admin/sisp/producao", Map.of("posId", "abc", "posAutCode", "x")).status());
        ok(painel(manager, "PUT", "/gestor/empresas/" + c.id + "/sisp/producao", Map.of("posId", "111", "posAutCode", "codigo-gestor", "initUrl", "https://mc.vinti4net.cv/x")));
        ok(painel(c.session, "PUT", "/empresa/admin/sisp/producao", Map.of("posId", "456789", "posAutCode", "codigo-empresa")));
        for (var bad : List.of(Map.of("initUrl", "https://mau.test/x"), Map.of("initUrl", "http://mc.vinti4net.cv/x"), Map.of("language", "fr"))) {
            var body = new java.util.HashMap<String, Object>(Map.of("posId", "456789"));
            body.putAll(bad);
            assertEquals(400, painel(c.session, "PUT", "/empresa/admin/sisp/producao", body).status(), bad.toString());
        }
        ok(painel(c.session, "PUT", "/empresa/admin/sisp/producao", Map.of("posId", "456789", "merchantId", "M1", "initUrl", "https://mc.vinti4net.cv/y", "language", "en")));
        assertEquals("456789 M1 https://mc.vinti4net.cv/y en", db.sql("SELECT pos_id || ' ' || merchant_id || ' ' || init_url || ' ' || language FROM sisp_configs WHERE company_id = CAST(:c AS uuid) AND environment = 'producao'")
                .param("c", c.id).query(String.class).single());
        String seen = ok(painel(c.session, "GET", "/empresa/admin/sisp", null)).toString();
        assertTrue(seen.contains("456789") && !seen.contains("codigo"), seen);
        client(c, "producao");
        assertTrue(send("GET", ok(intent(c)).get("checkoutUrl").asString(), null).body().contains("name=\"languageMessages\" value=\"en\""), "o idioma segue para o SISP");
        assertFalse(painel(a.session, "GET", "/empresa/admin/sisp", null).body().contains("456789"), "outra empresa não vê");
        assertEquals(0, db.sql("SELECT count(*) FROM sisp_configs WHERE company_id = CAST(:c AS uuid)").param("c", a.id).query(Integer.class).single());
    }

    @Test
    void producaoSeparadaESuspensao() {
        var c = company("gama");
        assertEquals(400, painel(c.session, "POST", "/empresa/admin/integracoes", Map.of("nome", "P", "ambiente", "producao", "returnUrl", "https://loja.test")).status());
        String sisp = "/gestor/empresas/" + c.id + "/sisp/producao";
        assertEquals(400, painel(manager, "PUT", sisp, Map.of("posId", "123")).status(), "código obrigatório");
        for (String url : List.of("https://mau.test/x", "http://mc.vinti4net.cv/x", "https://mauvinti4.cv/x", "https://vinti4.cv.mau.test/x"))
            assertEquals(400, painel(manager, "PUT", sisp, Map.of("posId", "123", "posAutCode", "codigo-secreto", "initUrl", url)).status(), url);
        ok(painel(manager, "PUT", sisp, Map.of("posId", "123", "posAutCode", "codigo-secreto")));
        assertFalse(painel(manager, "GET", "/gestor/empresas/" + c.id, null).body().contains("codigo-secreto"));
        assertFalse(db.sql("SELECT pos_aut_code_enc FROM sisp_configs WHERE company_id = CAST(:c AS uuid)").param("c", c.id).query(String.class).single().contains("codigo-secreto"));

        String test = pay(c);
        client(c, "producao");
        assertEquals(404, api(c, "GET", "/intencao/" + test, null).status(), "produção não vê pagamentos de teste");
        Form form = forms(send("GET", ok(intent(c)).get("checkoutUrl").asString(), null).body()).get(0);
        assertTrue(form.action().startsWith("https://mc.vinti4net.cv/"), form.action());
        assertTrue(form.action().contains("FingerPrint=" + URLEncoder.encode(form.fields().get("fingerprint"), StandardCharsets.UTF_8)), form.action());
        assertFalse(form.toString().contains("codigo-secreto"));
        assertEquals(404, send("POST", "/api/simulador", form.encode()).status(), "sem simulador em produção");

        ok(painel(manager, "PUT", "/gestor/empresas/" + c.id + "/estado", Map.of("active", false)));
        assertEquals(401, api(c, "GET", "", null).status());
        assertEquals(401, painel(c.session, "GET", "/conta", null).status());
    }

    @Test
    void segredoTrocadoRevogaTokens() {
        var c = company("delta");
        String id = db.sql("SELECT id::text FROM api_clients WHERE client_id = :c").param("c", c.clientId).query(String.class).single();
        ok(painel(c.session, "POST", "/empresa/admin/integracoes/" + id + "/segredo", null));
        assertEquals(401, api(c, "GET", "", null).status());
        assertEquals(401, send("POST", "/api/v1/authorize", Map.of("clientId", c.clientId, "clientSecret", c.secret)).status());
    }

    @Test
    void webhookComFalhaVoltaATentar() throws Exception {
        var c = company("epsilon");
        hookStatus.set(500);
        try {
            String ref = pay(c);
            BooleanSupplier failed = () -> painel(c.session, "GET", "/empresa/pagamentos/" + ref, null).body().contains("A plataforma respondeu 500");
            await(failed, "registo da falha");
            hookStatus.set(200);
            webhooks.deliverDue(null);
            assertEquals(1, hooksFor(ref).size(), "espera antes de repetir");
            db.sql("UPDATE webhook_deliveries SET next_attempt_at = now() WHERE payment_ref = CAST(:r AS uuid)").param("r", ref).update();
            webhooks.deliverDue(null);
            await(() -> painel(c.session, "GET", "/empresa/pagamentos/" + ref, null).body().contains("ENTREGUE"), "nova entrega");
            assertEquals(2, hooksFor(ref).size());
        } finally {
            hookStatus.set(200);
        }
    }

    @Test
    void limiteDeTentativasDeEntrada() {
        int last = 0;
        for (int i = 0; i < 11; i++)
            last = send("POST", "/interno/entrar", Map.of("email", "alvo@x.test", "password", "x"), "X-Painel-Key", PAINEL_KEY, "X-Cliente-IP", "9.9.9.9").status();
        assertEquals(429, last);
    }
}
