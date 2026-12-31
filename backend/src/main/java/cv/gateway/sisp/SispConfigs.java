package cv.gateway.sisp;

import cv.gateway.config.Definicoes;
import cv.gateway.seguranca.Cripto;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Credenciais SISP de cada empresa, por ambiente. */
@Component
public class SispConfigs {
    public static final String SIMULATOR_CODE = "SIMULADOR";
    private static final Map<String, String> OFFICIAL_URLS = Map.of(
            "teste", "https://3dsteste.vinti4net.cv/3ds_middleware_php/public/3ds_init.php",
            "producao", "https://mc.vinti4net.cv/Client_VbV_v2/biz_vbv_clientdata.jsp");

    public record Config(boolean simulator, String posId, String posAutCode, String merchantId, String initUrl, String language) {}

    record Row(String posId, String posAutCodeEnc, String merchantId, String initUrl, String language) {}

    private final JdbcClient db;
    private final Cripto cripto;
    private final Definicoes definicoes;

    public SispConfigs(JdbcClient db, Cripto cripto, Definicoes definicoes) {
        this.db = db;
        this.cripto = cripto;
        this.definicoes = definicoes;
    }

    /** Em teste, sem credenciais, usa o simulador. Em produção nunca há simulador. */
    public Optional<Config> find(UUID companyId, String environment) {
        Optional<Config> real = real(companyId, environment);
        return real.isEmpty() && environment.equals("teste") ? Optional.of(simulator()) : real;
    }

    /** Um pagamento iniciado no simulador termina no simulador, mesmo que entretanto se configurem credenciais. */
    public Optional<Config> forPayment(UUID companyId, String environment, boolean simulator) {
        if (simulator) return environment.equals("teste") ? Optional.of(simulator()) : Optional.empty();
        return real(companyId, environment);
    }

    private Optional<Config> real(UUID companyId, String environment) {
        return db.sql("SELECT pos_id, pos_aut_code_enc, merchant_id, init_url, language FROM sisp_configs WHERE company_id = :c AND environment = :e")
                .param("c", companyId).param("e", environment).query(Row.class).optional()
                .map(r -> new Config(false, r.posId(), cripto.decrypt(r.posAutCodeEnc()), r.merchantId(), r.initUrl() != null ? r.initUrl() : OFFICIAL_URLS.get(environment), r.language()));
    }

    private Config simulator() {
        return new Config(true, "90000000", SIMULATOR_CODE, null, definicoes.requirePublicUrl() + "/api/simulador", "pt");
    }
}
