# Publicar no Coolify

O `docker-compose.yml` cria três serviços: `gatewaydb` (PostgreSQL), `gatewayapi` (Spring Boot) e `gatewaypainel` (Next.js).
Só a API e os painéis têm domínio. A base de dados não fica exposta à Internet.

## 1. Domínios

No DNS, criar dois registos `A` para o IP do servidor do Coolify, por exemplo:

- `api-pagamentos.exemplo.cv`: API e página de pagamento
- `pagamentos.exemplo.cv`: painéis do gestor e das empresas

## 2. Criar o recurso

1. **Projects → (projeto) → New → Public Repository** (se o repositório for privado: **Private Repository (with GitHub App)**).
2. Repositório `https://github.com/LeumasDev93/gateway-pagamento`, ramo `main`.
3. **Build Pack**: `Docker Compose`. **Base Directory**: `/`. **Docker Compose Location**: `/docker-compose.yml`.

## 3. Domínios dos serviços

| Serviço | Domínio a escrever |
| --- | --- |
| `gatewayapi` | `https://api-pagamentos.exemplo.cv:8080` |
| `gatewaypainel` | `https://pagamentos.exemplo.cv:3200` |

O número no fim indica a porta interna. Os clientes usam o endereço sem porta.

## 4. Variáveis de ambiente

Preencher só estas duas:

| Variável | Valor |
| --- | --- |
| `APP_URL` | `https://api-pagamentos.exemplo.cv` (com https, sem porta nem barra final) |
| `GESTOR_EMAIL` | email da conta do gestor |

As variáveis `SERVICE_PASSWORD_*` e `SERVICE_REALBASE64_32_CIFRA` são geradas pelo Coolify.

**Guardar uma cópia de `SERVICE_REALBASE64_32_CIFRA` fora do servidor.** Se se perder ou mudar, as credenciais SISP e as chaves
de assinatura guardadas ficam ilegíveis.

## 5. Deploy

1. Carregar em **Deploy**. A primeira construção demora alguns minutos.
2. Confirmar que `https://api-pagamentos.exemplo.cv/actuator/health` responde `"status":"UP"`.
3. Abrir `https://pagamentos.exemplo.cv` e entrar com o `GESTOR_EMAIL` e a palavra-passe que está em `SERVICE_PASSWORD_GESTOR`.
   Esta só serve para criar a conta no primeiro arranque: mudá-la depois no Coolify não altera a conta.

## Cópias de segurança

Os dados estão no volume `gateway-dados`. Agendar uma cópia diária da base `gateway` (utilizador `gateway`) para fora do servidor.
Não apagar os volumes ao recriar o recurso.

## Problemas frequentes

| Sintoma | Causa provável |
| --- | --- |
| O deploy pede uma variável | Falta `APP_URL` ou `GESTOR_EMAIL` |
| «No available server» ou «Bad Gateway» | Falta a porta interna no domínio do serviço, ou o serviço ainda está a arrancar |
| A API falha com erro de palavra-passe da base | `SERVICE_PASSWORD_BASEDADOS` mudou depois de o volume ter sido criado |
| O cliente paga e não volta à loja | `APP_URL` não é o domínio público da API |
