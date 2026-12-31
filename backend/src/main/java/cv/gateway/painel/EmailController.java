package cv.gateway.painel;

import cv.gateway.config.Definicoes;
import cv.gateway.config.GatewayException;
import cv.gateway.seguranca.Cripto;
import cv.gateway.seguranca.PainelUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;

/** Configuração do envio de emails pelo Resend, feita pelo gestor em Definições. */
@RestController
@RequestMapping("/interno/gestor/email")
public class EmailController {
    private final Definicoes definicoes;
    private final Cripto cripto;
    private final Correio correio;
    private final Contas contas;

    public EmailController(Definicoes definicoes, Cripto cripto, Correio correio, Contas contas) {
        this.definicoes = definicoes;
        this.cripto = cripto;
        this.correio = correio;
        this.contas = contas;
    }

    /** A chave nunca é devolvida: só se sabe se existe. */
    public record Vista(String remetente, boolean chave) {}

    @GetMapping
    Vista view() {
        var e = definicoes.email();
        return new Vista(e.remetente(), e.chaveEnc() != null);
    }

    public record Config(@Size(max = 200) String remetente, @Size(max = 200) String chave) {}

    /** Remetente em branco desliga o envio e apaga a chave. Chave em branco mantém a guardada. */
    @PutMapping
    Resultado save(@RequestAttribute PainelUser painelUser, @Valid @RequestBody Config body) {
        String remetente = body.remetente() == null || body.remetente().isBlank() ? null : body.remetente().strip();
        if (remetente == null) {
            definicoes.saveEmail(new Definicoes.Email(null, null));
            contas.audit(painelUser.id(), null, "definicoes.email", "desligado");
            return Resultado.of("Envio de emails desligado. As palavras-passe provisórias voltam a aparecer no painel.");
        }
        // "nome@dominio" ou "Nome <nome@dominio>", como o Resend aceita
        if (!remetente.matches("[^\\s<>@]+@[^\\s<>@]+\\.[^\\s<>@]+|[^<>\\r\\n]{1,100} <[^\\s<>@]+@[^\\s<>@]+\\.[^\\s<>@]+>"))
            throw new GatewayException(400, "Escreva o remetente como nome@dominio.cv ou Nome <nome@dominio.cv>.");
        String chave = body.chave() == null || body.chave().isBlank() ? null : body.chave().strip();
        if (chave != null && !chave.matches("[\\x21-\\x7e]+")) throw new GatewayException(400, "A chave do Resend tem caracteres inválidos.");
        String guardada = definicoes.email().chaveEnc();
        if (chave == null && guardada == null) throw new GatewayException(400, "Indique a chave de API do Resend.");
        definicoes.saveEmail(new Definicoes.Email(remetente, chave == null ? guardada : cripto.encrypt(chave)));
        contas.audit(painelUser.id(), null, "definicoes.email", remetente);
        return Resultado.of("Envio de emails guardado. Envie um email de teste para confirmar.");
    }

    @PostMapping("/teste")
    Resultado test(@RequestAttribute PainelUser painelUser) {
        String erro = correio.enviar(painelUser.email(), "Email de teste do Gateway SISP",
                Correio.pagina("Está a funcionar", "Este é um email de teste enviado pelas Definições do Gateway SISP.", null, null, null, null, "Pode apagar este email."));
        if (erro != null) throw new GatewayException(400, "O email de teste não foi enviado. " + erro);
        return Resultado.of("Email de teste enviado para " + painelUser.email() + ".");
    }
}
