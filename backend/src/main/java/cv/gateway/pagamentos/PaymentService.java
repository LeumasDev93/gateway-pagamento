package cv.gateway.pagamentos;

import cv.gateway.config.GatewayException;
import cv.gateway.config.Definicoes;
import cv.gateway.seguranca.ApiClient;
import cv.gateway.seguranca.Cripto;
import cv.gateway.sisp.Fingerprint;
import cv.gateway.sisp.SispConfigs;
import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.json.JsonMapper;

@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private static final int EXPIRES_MINUTES = 30;
    private static final Set<String> SUCCESS_TYPES = Set.of("8", "10", "M", "P");
    private static final String CVE = "132";
    private static final String PURCHASE = "1";
    private static final ZoneId ZONE = ZoneId.of("Atlantic/Cape_Verde");
    private static final DateTimeFormatter SISP_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final String SELECT = """
            SELECT p.*, c.name AS company_name, c.active AS company_active, a.name AS client_name
            FROM payments p JOIN companies c ON c.id = p.company_id JOIN api_clients a ON a.id = p.api_client_id
            """;

    private final JdbcClient db;
    private final SispConfigs configs;
    private final Cripto cripto;
    private final Definicoes definicoes;
    private final JsonMapper json;

    public PaymentService(JdbcClient db, SispConfigs configs, Cripto cripto, Definicoes definicoes, JsonMapper json) {
        this.db = db;
        this.configs = configs;
        this.cripto = cripto;
        this.definicoes = definicoes;
        this.json = json;
    }

    @Schema(name = "PagamentoCriado")
    public record Intent(
            @Schema(example = "1500.00") BigDecimal amount,
            @Schema(example = "CVE") String currency,
            @Schema(description = "Referência do gateway. Guarde-a com a encomenda", example = "3bd7c1f0-6a52-4c0e-9d1f-2f6b8f0c9a11") UUID reference,
            @Schema(example = "PENDENTE") String status,
            @Schema(description = "Data em UTC", format = "date-time", example = "2027-01-15T10:30:00Z") String createdAt,
            @Schema(description = "Já incluída no checkoutUrl", example = "f7fc5ec6-ad86-49b5-96a1-7bb886db665f") String sessionId,
            @Schema(description = "Redirecione o cliente para aqui", example = "https://api.exemplo.cv/pagamento/checkout/3bd7c1f0-6a52-4c0e-9d1f-2f6b8f0c9a11?sessionId=f7fc5ec6-ad86-49b5-96a1-7bb886db665f") String checkoutUrl) {}

    public record SispForm(String url, Map<String, String> fields) {}

    public record Total(String status, int count, BigDecimal total) {}

    public Intent create(ApiClient client, IntentRequest r) {
        String publicUrl = definicoes.requirePublicUrl();
        var config = configs.find(client.companyId(), client.environment())
                .orElseThrow(() -> new GatewayException(503, "A empresa ainda não tem credenciais SISP de produção."));
        String session = UUID.randomUUID().toString();
        UUID reference = db.sql("""
                INSERT INTO payments (company_id, api_client_id, environment, simulator, amount, currency, description, merchant_ref, merchant_session,
                  session_hash, sisp_ref, sisp_session, email, bill_addr_country, bill_addr_city, bill_addr_line1, bill_addr_post_code,
                  phone_code, phone_number, expires_at)
                VALUES (:company, :client, :env, :simulator, :amount, :currency, :description, :merchantRef, :merchantSession,
                  :sessionHash, :sispRef, :sispSession, :email, :country, :city, :line1, :postCode, :phoneCode, :phoneNumber, now() + make_interval(mins => :minutes))
                ON CONFLICT (company_id, environment, merchant_ref) DO NOTHING RETURNING reference""")
                .param("company", client.companyId()).param("client", client.id()).param("env", client.environment()).param("simulator", config.simulator())
                .param("amount", r.amount()).param("currency", r.currency()).param("description", r.description())
                .param("merchantRef", r.merchantRef().strip()).param("merchantSession", r.merchantSession())
                .param("sessionHash", Cripto.sha256(session)).param("sispRef", "R" + Cripto.hex(7)).param("sispSession", "S" + Cripto.hex(7))
                .param("email", r.email().strip()).param("country", r.billAddrCountry()).param("city", r.billAddrCity().strip())
                .param("line1", r.billAddrLine1().strip()).param("postCode", r.billAddrPostCode().strip())
                .param("phoneCode", r.phoneCode()).param("phoneNumber", r.phoneNumber()).param("minutes", EXPIRES_MINUTES)
                .query(UUID.class).optional().orElseThrow(() -> new GatewayException(409, "Já existe um pagamento com este merchantRef."));
        Payment p = find(reference).orElseThrow();
        return new Intent(p.amount(), p.currency(), reference, p.status(), Payment.instant(p.createdAt()), session,
                publicUrl + "/pagamento/checkout/" + reference + "?sessionId=" + session);
    }

    /** Sem restrição de empresa: só para o checkout, o retorno do SISP e o envio de webhooks. */
    public Optional<Payment> find(UUID reference) {
        return db.sql(SELECT + "WHERE p.reference = :ref").param("ref", reference).query(Payment.class).optional();
    }

    public Optional<Payment> findForCompany(UUID reference, UUID companyId) {
        return find(reference).filter(p -> p.companyId().equals(companyId));
    }

    public Payment getForClient(UUID reference, ApiClient client) {
        return findForCompany(reference, client.companyId()).filter(p -> p.environment().equals(client.environment()))
                .orElseThrow(() -> new GatewayException(404, "Pagamento não encontrado."));
    }

    public Payment getByMerchantRef(String merchantRef, ApiClient client) {
        return db.sql(SELECT + "WHERE p.company_id = :c AND p.environment = :e AND p.merchant_ref = :r")
                .param("c", client.companyId()).param("e", client.environment()).param("r", merchantRef).query(Payment.class).optional()
                .orElseThrow(() -> new GatewayException(404, "Pagamento não encontrado."));
    }

    private static String where(PaymentFilter f, Map<String, Object> params) {
        var sql = new StringBuilder(" WHERE p.environment = :env");
        params.put("env", f.environment());
        if (f.companyId() != null) {
            sql.append(" AND p.company_id = :company");
            params.put("company", f.companyId());
        }
        if (f.status() != null) {
            sql.append(" AND p.status = :status");
            params.put("status", f.status());
        }
        if (f.from() != null) {
            sql.append(" AND p.created_at >= :from");
            params.put("from", f.from().atStartOfDay(ZONE).toOffsetDateTime());
        }
        if (f.to() != null) {
            sql.append(" AND p.created_at < :to");
            params.put("to", f.to().plusDays(1).atStartOfDay(ZONE).toOffsetDateTime());
        }
        if (f.q() != null) {
            sql.append(" AND (p.merchant_ref ILIKE :q OR p.email ILIKE :q OR p.sisp_ref ILIKE :q OR CAST(p.reference AS text) ILIKE :q)");
            params.put("q", "%" + f.q().replaceAll("([\\\\%_])", "\\\\$1") + "%");
        }
        return sql.toString();
    }

    public List<Payment> list(PaymentFilter f) {
        var params = new HashMap<String, Object>();
        String sql = SELECT + where(f, params) + " ORDER BY p.created_at DESC, p.reference LIMIT :limit OFFSET :offset";
        params.put("limit", f.limit());
        params.put("offset", f.offset());
        return db.sql(sql).params(params).query(Payment.class).list();
    }

    public List<Total> totals(PaymentFilter f) {
        var params = new HashMap<String, Object>();
        String sql = "SELECT p.status, CAST(count(*) AS int) AS count, sum(p.amount) AS total FROM payments p" + where(f, params) + " GROUP BY p.status";
        return db.sql(sql).params(params).query(Total.class).list();
    }

    /** HMAC dos dados do retorno, com a chave de assinatura da integração. */
    public String returnFingerprint(Payment p, String signingKeyEnc) {
        return Cripto.hmac(cripto.decrypt(signingKeyEnc), String.join("|", p.reference().toString(), p.status(), p.plainAmount(), p.currency(),
                p.merchantRef(), Objects.requireNonNullElse(p.resultTimestamp(), "")));
    }

    /** URL de retorno da empresa com o resultado assinado. */
    public String merchantReturnUrl(Payment p) {
        record Client(String returnUrl, String signingKeyEnc) {}
        Client client = db.sql("SELECT return_url, signing_key_enc FROM api_clients WHERE id = :id").param("id", p.apiClientId()).query(Client.class).single();
        var values = new LinkedHashMap<String, String>();
        values.put("reference", p.reference().toString());
        values.put("status", p.status());
        values.put("amount", p.plainAmount());
        values.put("currency", p.currency());
        values.put("merchantRef", p.merchantRef());
        values.put("merchantSession", p.merchantSession());
        values.put("timestamp", p.resultTimestamp());
        values.put("fingerprint", returnFingerprint(p, client.signingKeyEnc()));
        var url = UriComponentsBuilder.fromUriString(client.returnUrl());
        values.forEach((k, v) -> {
            if (v != null && !v.isEmpty()) url.queryParam(k, java.net.URLEncoder.encode(v, StandardCharsets.UTF_8));
        });
        return url.build(true).toUriString();
    }

    /** Formulário que leva o cliente para a página segura do SISP. */
    public SispForm sispForm(Payment p) {
        var config = configs.forPayment(p.companyId(), p.environment(), p.simulator())
                .orElseThrow(() -> new GatewayException(503, "Credenciais SISP em falta."));
        String timeStamp = LocalDateTime.now(ZONE).format(SISP_TIME);
        String fingerprint = Fingerprint.request(config.posAutCode(),
                new Fingerprint.Request(timeStamp, p.plainAmount(), p.sispRef(), p.sispSession(), config.posId(), CVE, PURCHASE));
        var f = new LinkedHashMap<String, String>();
        f.put("transactionCode", PURCHASE);
        f.put("posID", config.posId());
        f.put("merchantRef", p.sispRef());
        f.put("merchantSession", p.sispSession());
        f.put("amount", p.plainAmount());
        f.put("currency", CVE);
        f.put("is3DSec", "1");
        f.put("urlMerchantResponse", definicoes.requirePublicUrl() + "/webhook/sisp/pagamentos/retorno/" + p.reference());
        f.put("languageMessages", config.language());
        f.put("timeStamp", timeStamp);
        f.put("fingerprintversion", "1");
        f.put("fingerprint", fingerprint);
        f.put("email", p.email());
        f.put("billAddrCountry", p.billAddrCountry());
        f.put("billAddrCity", p.billAddrCity());
        f.put("billAddrLine1", p.billAddrLine1());
        f.put("billAddrPostCode", p.billAddrPostCode());
        f.put("purchaseRequest", purchaseRequest(p));
        if (config.merchantId() != null) f.put("merchantID", config.merchantId());

        String url = config.initUrl();
        // O endereço antigo (Client_VbV) recebe o FingerPrint na query; o middleware 3DS só no formulário
        if (!config.simulator() && !url.contains("3ds_init") && !url.contains("3ds_middleware")) {
            url = UriComponentsBuilder.fromUriString(url).queryParam("FingerPrint", "{f}").queryParam("TimeStamp", "{t}").queryParam("FingerPrintVersion", "1")
                    .encode().buildAndExpand(fingerprint, timeStamp).toUriString();
        }
        return new SispForm(url, f);
    }

    /** JSON 3DS 2.2 em Base64, obrigatório no middleware 3ds_init.php. */
    private String purchaseRequest(Payment p) {
        String day = p.createdAt().atZoneSameInstant(ZONE).format(DateTimeFormatter.BASIC_ISO_DATE).substring(0, 8);
        String cc = Objects.requireNonNullElse(p.phoneCode(), "238");
        String subscriber = Objects.requireNonNullElse(p.phoneNumber(), "0000000");
        if (subscriber.length() > 7 && subscriber.startsWith(cc)) subscriber = subscriber.substring(cc.length());
        var phone = Map.of("cc", cc, "subscriber", subscriber);
        var m = new LinkedHashMap<String, Object>();
        m.put("email", p.email());
        m.put("addrMatch", "Y");
        for (String prefix : List.of("billAddr", "shipAddr")) {
            m.put(prefix + "City", p.billAddrCity());
            m.put(prefix + "Country", p.billAddrCountry());
            m.put(prefix + "Line1", p.billAddrLine1());
            m.put(prefix + "PostCode", p.billAddrPostCode());
            m.put(prefix + "State", "");
        }
        m.put("billAddrLine2", "");
        m.put("billAddrLine3", "");
        m.put("workPhone", phone);
        m.put("mobilePhone", phone);
        m.put("acctInfo", Map.of("chAccAgeInd", "05", "chAccChange", day, "chAccDate", day, "chAccPwChange", day, "chAccPwChangeInd", "05", "suspiciousAccActivity", "01"));
        return Base64.getEncoder().encodeToString(json.writeValueAsBytes(m));
    }

    private static String pick(Map<String, String> body, String... keys) {
        return Arrays.stream(keys).map(body::get).filter(v -> v != null && !v.isEmpty()).findFirst().orElse("");
    }

    /**
     * Processa o retorno do SISP. PAGO só muda por reembolso; um sucesso com assinatura válida prevalece sobre
     * CANCELADO, EXPIRADO ou FALHA, porque o cartão foi mesmo cobrado. Vazio quando o retorno não é autêntico.
     */
    public Optional<Payment> processReturn(UUID reference, Map<String, String> body) {
        Payment p = find(reference).orElse(null);
        if (p == null) return Optional.empty();
        String session = pick(body, "merchantRespMerchantSession", "merchantSession");
        String ref = pick(body, "merchantRespMerchantRef", "merchantRef");
        // Só o SISP e o browser de quem paga conhecem a sessão
        if (!Cripto.equal(session, p.sispSession()) || !ref.equals(p.sispRef())) {
            log.warn("Retorno SISP ignorado (sessão ou referência inválida): {}", reference);
            return Optional.empty();
        }
        if (p.status().equals("PAGO") || p.status().equals("REEMBOLSADO")) return Optional.of(p);
        var config = configs.forPayment(p.companyId(), p.environment(), p.simulator())
                .orElseThrow(() -> new IllegalStateException("Credenciais SISP em falta para validar o retorno " + reference));

        String messageType = pick(body, "messageType");
        String pan = pick(body, "merchantRespPan", "pan");
        String amount = pick(body, "merchantRespPurchaseAmount", "amount");
        var r = new Fingerprint.Response(messageType, pick(body, "merchantRespCP", "clearingPeriod"), pick(body, "merchantRespTid", "transactionID"), ref, session,
                amount, pick(body, "merchantRespMessageID", "messageID"), pan, pick(body, "merchantResp", "merchantResponse"),
                pick(body, "merchantRespTimeStamp", "timeStamp"), pick(body, "merchantRespReferenceNumber"), pick(body, "merchantRespEntityCode"),
                pick(body, "merchantRespClientReceipt", "clientReceipt"), pick(body, "merchantRespAdditionalErrorMessage"), pick(body, "merchantRespReloadCode"));

        String status;
        String message;
        if (pick(body, "UserCancelled", "userCancelled").equalsIgnoreCase("true")) {
            status = "CANCELADO";
            message = "Pagamento cancelado pelo cliente";
        } else if (SUCCESS_TYPES.contains(messageType)) {
            if (!Cripto.equal(pick(body, "resultFingerPrint", "resultFingerprint"), Fingerprint.response(config.posAutCode(), r))) {
                // Não muda o estado: pode ser uma falsificação, e o retorno verdadeiro ainda pode chegar
                log.error("Assinatura do retorno SISP inválida: {}", reference);
                return Optional.empty();
            }
            if (new BigDecimal(amount.replace(',', '.')).compareTo(p.amount()) == 0) {
                status = "PAGO";
                message = "Pagamento processado com sucesso";
            } else {
                status = "FALHA";
                message = "O montante cobrado não corresponde ao pedido: verificar no portal SISP";
            }
        } else {
            status = "FALHA";
            String description = pick(body, "merchantRespErrorDescription", "errorDescription");
            message = description.isEmpty() ? "Pagamento sem sucesso" : description.substring(0, Math.min(300, description.length()));
        }

        var raw = new TreeMap<>(body);
        raw.replaceAll((k, v) -> k.toLowerCase().contains("pan") ? Objects.requireNonNullElse(Fingerprint.maskPan(v), "") : v);
        finish(reference, status, message, r, json.writeValueAsString(raw));
        return find(reference);
    }

    private static String nullIfEmpty(String v) {
        return v == null || v.isEmpty() ? null : v;
    }

    /** O estado e o aviso à empresa ficam gravados no mesmo comando SQL. */
    private void finish(UUID reference, String status, String message, Fingerprint.Response r, String raw) {
        db.sql("""
                WITH upd AS (
                  UPDATE payments SET status = :status, message = :message, result_timestamp = :ts, message_type = :type, sisp_transaction_id = :tid,
                    clearing_period = :cp, message_id = :mid, pan_masked = :pan, client_receipt = :receipt, raw_callback = CAST(:raw AS jsonb),
                    paid_at = CASE WHEN CAST(:status AS text) = 'PAGO' THEN now() END, updated_at = now()
                  WHERE reference = :ref AND status NOT IN ('PAGO', 'REEMBOLSADO') AND (CAST(:status AS text) = 'PAGO' OR status = 'PENDENTE')
                  RETURNING reference, company_id, api_client_id
                )
                INSERT INTO webhook_deliveries (company_id, payment_ref, event)
                SELECT upd.company_id, upd.reference, :event FROM upd JOIN api_clients a ON a.id = upd.api_client_id WHERE a.webhook_url IS NOT NULL""")
                .param("ref", reference).param("status", status).param("message", message).param("ts", Instant.now().toString())
                .param("type", r == null ? null : nullIfEmpty(r.messageType())).param("tid", r == null ? null : nullIfEmpty(r.transactionId()))
                .param("cp", r == null ? null : nullIfEmpty(r.clearingPeriod())).param("mid", r == null ? null : nullIfEmpty(r.messageId()))
                .param("pan", r == null ? null : Fingerprint.maskPan(r.pan())).param("receipt", r == null ? null : nullIfEmpty(r.clientReceipt()))
                .param("raw", raw).param("event", "pagamento." + status.toLowerCase()).update();
    }

    public void expirePending() {
        db.sql("SELECT reference FROM payments WHERE status = 'PENDENTE' AND expires_at < now() ORDER BY expires_at LIMIT 200").query(UUID.class).list()
                .forEach(ref -> finish(ref, "EXPIRADO", "O tempo para pagar terminou", null, null));
    }
}
