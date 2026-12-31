package cv.gateway.painel;

import com.fasterxml.jackson.databind.ObjectMapper;
import cv.gateway.config.Definicoes;
import cv.gateway.seguranca.Cripto;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/** Envio de emails pelo Resend. A chave e o remetente definem-se no portal, em Definições. */
@Component
public class Correio {
    private static final Logger log = LoggerFactory.getLogger(Correio.class);
    private final Definicoes definicoes;
    private final Cripto cripto;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private String endereco = "https://api.resend.com/emails";

    /** Só para os testes, que apontam o envio para um servidor local. */
    public void enderecoParaTestes(String url) {
        this.endereco = url;
    }

    public Correio(Definicoes definicoes, Cripto cripto) {
        this.definicoes = definicoes;
        this.cripto = cripto;
    }

    public boolean ativo() {
        var e = definicoes.email();
        return e.remetente() != null && e.chaveEnc() != null;
    }

    /** Devolve null se o Resend aceitou o email, ou a razão da falha. Nunca lança erro: quem chama decide o que fazer. */
    public String enviar(String para, String assunto, String html) {
        var e = definicoes.email();
        if (e.remetente() == null || e.chaveEnc() == null) return "O envio de emails não está configurado.";
        try {
            var pedido = HttpRequest.newBuilder(URI.create(endereco)).timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + cripto.decrypt(e.chaveEnc())).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("from", e.remetente(), "to", List.of(para), "subject", assunto, "html", html)))).build();
            HttpResponse<String> r = http.send(pedido, HttpResponse.BodyHandlers.ofString());
            if (r.statusCode() / 100 == 2) return null;
            String motivo = motivo(r.body());
            log.warn("O Resend recusou o email ({}): {}", r.statusCode(), motivo);
            return "O Resend respondeu " + r.statusCode() + (motivo.isEmpty() ? "." : ": " + motivo);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            return "O envio foi interrompido.";
        } catch (Exception ex) {
            log.warn("Não foi possível falar com o Resend: {}", ex.toString());
            return "Não foi possível falar com o Resend.";
        }
    }

    private String motivo(String corpo) {
        try {
            String m = json.readTree(corpo).path("message").asText("");
            return m.length() > 200 ? m.substring(0, 200) : m;
        } catch (Exception ex) {
            return "";
        }
    }

    private static String esc(String v) {
        return HtmlUtils.htmlEscape(v == null ? "" : v, "UTF-8");
    }

    /** Email com o desenho do gateway: título, texto, um valor em destaque e um botão opcional. */
    static String pagina(String titulo, String texto, String rotulo, String valor, String botao, String link, String nota) {
        return "<div style=\"background:#eff4f4;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#14212b\">"
                + "<div style=\"max-width:480px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden\">"
                + "<div style=\"background:#14212b;padding:24px 28px;color:#fff;font-size:18px;font-weight:bold\">Gateway SISP</div>"
                + "<div style=\"padding:28px\"><h1 style=\"margin:0 0 12px;font-size:22px\">" + esc(titulo) + "</h1>"
                + "<p style=\"margin:0 0 20px;line-height:1.5;color:#55656f\">" + esc(texto) + "</p>"
                + (valor == null ? "" : "<p style=\"margin:0 0 6px;font-size:13px;color:#55656f\">" + esc(rotulo) + "</p>"
                + "<p style=\"margin:0 0 22px;padding:14px 16px;background:#eff4f4;border-radius:10px;font-family:Consolas,Menlo,monospace;font-size:18px;font-weight:bold;letter-spacing:1px\">" + esc(valor) + "</p>")
                + (link == null ? "" : "<p style=\"margin:0 0 22px\"><a href=\"" + esc(link) + "\" style=\"display:inline-block;background:#0b5c73;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:10px\">" + esc(botao) + "</a></p>")
                + "<p style=\"margin:0;font-size:13px;line-height:1.5;color:#55656f\">" + esc(nota) + "</p></div></div></div>";
    }
}
