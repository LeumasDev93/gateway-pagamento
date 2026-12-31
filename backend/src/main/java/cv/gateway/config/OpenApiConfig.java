package cv.gateway.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.*;
import io.swagger.v3.oas.models.parameters.HeaderParameter;
import io.swagger.v3.oas.models.parameters.RequestBody;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.tags.Tag;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Textos do Swagger (/swagger). Os endpoints estão documentados no ApiController. */
@Configuration
public class OpenApiConfig {
    private static final String INTRO = """
            Aceite pagamentos Vinti4, Visa e Mastercard na sua plataforma.

            ## Antes de começar
            No painel da sua empresa, em **Integração**, crie as chaves: *Client ID*, *Client Secret* e *chave de assinatura*.
            Use-as só no servidor, nunca no browser nem numa app. As chaves de **teste** nunca cobram; as de **produção** cobram sempre.

            ## Fluxo
            1. **Token:** `POST /api/v1/authorize`.
            2. **Pagamento:** `POST /api/v1/pagamentos/intencao/compras`. Guarde a `reference` com a encomenda.
            3. **Checkout:** redirecione o cliente para o `checkoutUrl`. Expira ao fim de 30 minutos.
            4. **Resultado:** o cliente volta ao seu URL de retorno e o seu servidor recebe um webhook.
            5. **Confirmação:** valide o retorno em `POST /api/v1/pagamentos/validar-hmac` antes de entregar o produto.

            ## Experimentar nesta página
            Execute `authorize` com as chaves de **teste**, carregue em **Authorize** e preencha o `accessToken` e o Client ID.
            Não use aqui chaves de produção.

            ## Retorno do cliente
            O URL de retorno recebe `reference`, `status`, `amount`, `currency`, `merchantRef`, `merchantSession`, `timestamp` e `fingerprint`.
            Estes valores passam pelo browser do cliente: não confie neles sem os validar.

            ## Estados
            | Estado | Significado |
            |---|---|
            | `PENDENTE` | Criado, à espera do cliente |
            | `PAGO` | Cobrado. Só muda se for reembolsado |
            | `CANCELADO` | O cliente desistiu |
            | `FALHA` | O pagamento foi recusado |
            | `EXPIRADO` | O tempo terminou sem resultado |
            | `REEMBOLSADO` | Estava pago e o valor foi devolvido ao cartão |

            Um pagamento `CANCELADO`, `FALHA` ou `EXPIRADO` pode ainda passar a `PAGO`, se o SISP confirmar a cobrança mais tarde.

            ## Erros
            Vêm com o código HTTP correspondente e o corpo `{ "error": "mensagem" }`.
            """;

    private static final String WEBHOOK = """
            Pedido que o gateway faz ao URL de webhook da sua integração quando um pagamento muda de estado, mesmo que o cliente feche a página.

            Responda 2xx em 10 segundos. Se falhar, há até 8 tentativas. O mesmo aviso pode chegar mais do que uma vez: use o `id` para ignorar repetidos.

            Verifique a assinatura sobre o corpo tal como chegou, antes de o interpretar: `v1` é o HMAC-SHA256, em hexadecimal,
            de `t + "." + corpo`, com a chave de assinatura. Recuse avisos com `t` a mais de 5 minutos da hora atual.
            """;

    @Bean
    OpenAPI openApi() {
        return new OpenAPI()
                .info(new Info().title("API do Gateway SISP").version("v1").description(INTRO))
                .tags(List.of(
                        new Tag().name("1. Autenticação").description("Obter o token usado nos restantes pedidos"),
                        new Tag().name("2. Pagamentos").description("Criar, consultar e listar"),
                        new Tag().name("3. Confirmação").description("Confirmar que o resultado é verdadeiro")))
                .components(new Components()
                        .addSecuritySchemes("token", new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").description("O accessToken devolvido por /api/v1/authorize"))
                        .addSecuritySchemes("clientId", new SecurityScheme().type(SecurityScheme.Type.APIKEY).in(SecurityScheme.In.HEADER).name("X-Client-Id").description("O Client ID com que obteve o token")))
                .addSecurityItem(new SecurityRequirement().addList("token").addList("clientId"))
                .addWebhooks("Pagamento atualizado", new PathItem().post(webhook()));
    }

    private static Operation webhook() {
        var body = new JsonSchema().typesItem("object")
                .addProperty("id", new JsonSchema().typesItem("string").format("uuid").description("Identificador do aviso"))
                .addProperty("event", new JsonSchema().typesItem("string").description("pagamento.pago, pagamento.cancelado, pagamento.falha, pagamento.expirado ou pagamento.reembolsado").example("pagamento.pago"))
                .addProperty("createdAt", new JsonSchema().typesItem("string").format("date-time"))
                .addProperty("data", new JsonSchema().$ref("#/components/schemas/Pagamento"));
        return new Operation().summary("Aviso enviado ao seu servidor").description(WEBHOOK).operationId("webhook").security(List.of())
                .addParametersItem(new HeaderParameter().name("X-Gateway-Signature").required(true).description("Assinatura do aviso").schema(new JsonSchema().typesItem("string")).example("t=1767225600,v1=9f86d0..."))
                .requestBody(new RequestBody().required(true).content(new Content().addMediaType("application/json", new MediaType().schema(body))))
                .responses(new ApiResponses().addApiResponse("2XX", new ApiResponse().description("Aviso recebido")));
    }
}
