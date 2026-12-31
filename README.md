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

## Documentação da API

Swagger em `/swagger` no backend (OpenAPI em `/openapi`), só com a API das empresas. O guia com exemplos está em `/docs`, nos painéis.
Os textos estão nas anotações do `ApiController` e em `OpenApiConfig`.

## Testes

`mvn test` na pasta `backend/`: fluxo completo por HTTP com PostgreSQL real, assinaturas SISP e isolamento entre empresas.

## Produção

No Coolify: seguir [docs/coolify.md](docs/coolify.md). Sem Docker:

1. Backend: definir as variáveis de `backend/.env.example`, `mvn package` e `java -jar target/gateway-sisp.jar`. As tabelas são criadas no arranque (Flyway). Primeiro gestor: `java -jar target/gateway-sisp.jar criar-gestor email@exemplo.cv`.
2. Frontend: definir as variáveis de `frontend/.env.example`, `npm run build` e `npm start`.
3. Os dois atrás de HTTPS. No proxy, bloquear `/interno` para o exterior e definir `X-Real-IP` e `X-Forwarded-For`.
4. Guardar uma cópia de `ENCRYPTION_KEY`: sem ela, as credenciais SISP guardadas ficam ilegíveis.

O reenvio de webhooks e a expiração de pagamentos correm sozinhos no backend, a cada 30 segundos.

## Ainda não incluído

Estornos, pagamento de serviços, recargas e consulta automática do estado no SISP (`transaction-status`).
Se o cliente fechar a página antes de o SISP devolver o resultado, o pagamento acaba como EXPIRADO: confirmar no portal do SISP.
