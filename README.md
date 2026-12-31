# Gateway SISP

Gateway de pagamentos SISP / Vinti4 para várias empresas. Cada empresa tem as suas credenciais SISP, contas, chaves de API e movimentos.

| Pasta | O que é | Porta |
|---|---|---|
| `backend/` | Spring Boot 4 (Java 17+), PostgreSQL. API pública, checkout, retorno do SISP, webhooks | 8080 |
| `frontend/` | Next.js. Painel do gestor, painel da empresa, recibo e documentação da API | 3200 |

O browser fala com o Next.js, e o Next.js fala com o backend em `/interno`, protegido pela `PAINEL_KEY`. As plataformas das empresas usam diretamente `/api/v1` do backend.

## Desenvolvimento

Num terminal (usa um PostgreSQL embutido, guardado em `backend/.postgres/`):

```
cd backend
mvn spring-boot:test-run
```

Noutro terminal:

```
cd frontend
npm install
npm run dev
```

Abrir http://localhost:3200. Com a API a correr, criar o primeiro gestor noutro terminal, dentro de `backend/`:

```
mvn spring-boot:test-run "-Dspring-boot.run.arguments=criar-gestor gestor@exemplo.cv"
```

O comando mostra uma palavra-passe provisória. Depois de entrar, definir em **Definições** o endereço da API: `http://localhost:8080`.
(Para aceitar `http://localhost`, `backend/.env.local` tem de ter `PERMITIR_URL_LOCAL=true`.)

Em teste, uma empresa sem credenciais SISP usa o simulador. Em produção não há simulador.

## Portal 360

O gestor entra pelo Portal 360 e o portal monitoriza os painéis e a API como duas aplicações. Não há variáveis de ambiente novas:
o endereço do portal, os códigos das aplicações e as chaves de monitorização ficam em **Definições → Portal 360**
(as chaves são cifradas com a `ENCRYPTION_KEY` e nunca voltam a ser mostradas).

1. **Registar no portal** (Registo de aplicações → Registar aplicação). Os valores exatos aparecem em **Definições → Portal 360**:

   | | Painéis | API |
   |---|---|---|
   | Código (à escolha) | `gateway-painel` | `gateway-api` |
   | Endereço da aplicação | o domínio dos painéis | o domínio da API |
   | URL de callback | `<painéis>/api/auth/sso/callback` | o domínio da API (não é usado) |
   | Papéis | `admin` | `admin` |
   | Aplicação ativa | sim | não, para não aparecer como cartão |

   Em **Utilizadores**, dar o papel `admin` nos painéis a quem gere o gateway. Os super administradores do portal entram sempre.
   Em **Monitorização → (aplicação) → Configuração**, escrever o URL base e o caminho de saúde (`/api/saude` nos painéis,
   `/actuator/health` na API), **Guardar e verificar**, e **Gerar chave**. Copiar as duas chaves: só aparecem uma vez.
2. **Configurar no gateway**, em **Definições → Portal 360**: o endereço do portal (igual ao `PORTAL_URL` do portal), os dois códigos e as duas chaves.
3. **Confirmar**: as duas linhas «Monitorização» passam a **Ligada**; depois de sair, o ecrã de entrada mostra **Entrar com o Portal 360**;
   no portal, a Monitorização mostra as duas aplicações no ar e, passado um minuto, os pedidos de cada uma.

Como funciona:

- O browser só leva o código de uso único do portal até ao backend. É o backend que o troca pelo token e valida a assinatura (chaves
  públicas do portal), o emissor, a aplicação a que se destina, a validade e o papel, antes de abrir a sessão de gestor.
- As empresas continuam a entrar com email e palavra-passe. Um email que já pertence a uma empresa nunca entra como gestor pelo portal.
- A primeira entrada pelo portal cria a conta de gestor, sem palavra-passe. O comando `criar-gestor` continua a ser a entrada de emergência
  (por exemplo, com o portal em baixo) e também serve para dar uma palavra-passe a uma conta criada pelo portal.
- A monitorização nunca fica no caminho de um pagamento: os pedidos só escrevem numa fila em memória, e o envio é feito à parte, de 15 em 15
  segundos, com limite de tempo. Se o portal não responder, os dados desse intervalo perdem-se e fica a última configuração conhecida.
- Ao portal chegam só o método, o padrão da rota (por exemplo `/pagamento/checkout/{reference}`), o código de resposta, o tempo e,
  nos erros, o tipo do erro. Nunca endereços reais, parâmetros, corpos, emails, cartões, tokens ou chaves.
- Em manutenção ou com endpoints bloqueados no portal, continuam a funcionar o retorno do SISP (`/webhook/sisp/pagamentos/retorno/**`),
  a saúde, a entrada e o painel do gestor. A manutenção da aplicação da API para a API pública, o checkout e os dados dos painéis das
  empresas; a dos painéis para os painéis das empresas, o recibo e a documentação.

## Reembolsos

Um pagamento `PAGO` pode ser devolvido por inteiro ao cartão do cliente. Não há reembolsos parciais nem pedido pela API: faz-se no painel.

1. **Quem pode:** o administrador da empresa, no detalhe do pagamento, e o gestor, na lista de movimentos. O utilizador de leitura não.
2. **Como:** o botão **Reembolsar** abre a página do SISP (ou do simulador, em teste). O pagamento só passa a `REEMBOLSADO` quando o SISP devolve a confirmação assinada.
3. **Aviso:** a plataforma da empresa recebe o webhook `pagamento.reembolsado`, e a API passa a responder `status: REEMBOLSADO` com `refundedAt`.

Cada pedido fica registado no detalhe do pagamento e no registo de auditoria. A ligação para o SISP vale 15 minutos e um pedido novo anula o anterior.

Ainda por confirmar com o SISP real (só foi testado com o simulador):

- O terminal (POS) da empresa tem de ter anulações ativadas pelo SISP.
- O pedido segue o formato das bibliotecas públicas do vinti4 (`transactionCode` 4, `reversal` R, com o período de compensação e o número da transação). Se o SISP recusar a assinatura ou o endereço, o ponto a rever é `Reembolsos.form` em `backend/src/main/java/cv/gateway/pagamentos/`.

## Documentação da API

Swagger em `/swagger` no backend (OpenAPI em `/openapi`), só com a API das empresas. O guia com exemplos está em `/docs`, nos painéis.
Os textos estão nas anotações do `ApiController` e em `OpenApiConfig`.

## Testes

`mvn test` na pasta `backend/`: fluxo completo por HTTP com PostgreSQL real, assinaturas SISP e isolamento entre empresas; e a entrada
e a monitorização do Portal 360 contra um portal simulado (token válido, inválido, expirado, de outra aplicação, sem permissão e contas de empresa).

## Produção

No Coolify: seguir [docs/coolify.md](docs/coolify.md). Sem Docker:

1. Backend: definir as variáveis de `backend/.env.example`, `mvn package` e `java -jar target/gateway-sisp.jar`. As tabelas são criadas no arranque (Flyway). Primeiro gestor: `java -jar target/gateway-sisp.jar criar-gestor email@exemplo.cv`.
2. Frontend: definir as variáveis de `frontend/.env.example`, `npm run build` e `npm start`.
3. Os dois atrás de HTTPS. No proxy, bloquear `/interno` para o exterior e definir `X-Real-IP` e `X-Forwarded-For`.
4. Guardar uma cópia de `ENCRYPTION_KEY`: sem ela, as credenciais SISP guardadas ficam ilegíveis.

O reenvio de webhooks e a expiração de pagamentos correm sozinhos no backend, a cada 30 segundos.

## Ainda não incluído

Reembolsos parciais, pagamento de serviços, recargas e consulta automática do estado no SISP (`transaction-status`).
Se o cliente fechar a página antes de o SISP devolver o resultado, o pagamento acaba como EXPIRADO: confirmar no portal do SISP.
