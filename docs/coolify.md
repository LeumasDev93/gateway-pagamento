# Publicar no Coolify

Três recursos no mesmo projeto e ambiente, por esta ordem: base de dados, API e painéis.
Precisa de dois domínios apontados para o servidor (registos `A`), por exemplo `api-pagamentos.exemplo.cv` e `pagamentos.exemplo.cv`.

## 1. Base de dados

1. **New → PostgreSQL** (17 ou 18). Deixar o utilizador, a palavra-passe e a base que o Coolify propõe.
2. **Make it publicly available** desligado. **Save** e **Start**.
3. Copiar o **Postgres URL (internal)**.

As tabelas são criadas pela API no primeiro arranque.

## 2. API

**New → Public Repository**: `https://github.com/LeumasDev93/gateway-pagamento`, ramo `main`.

| Campo | Valor |
| --- | --- |
| Build Pack | `Dockerfile` |
| Base Directory | `/backend` |
| Dockerfile Location | `/Dockerfile` |
| Ports Exposes | `8080` |
| Domains | `https://api-pagamentos.exemplo.cv` |

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | o **Postgres URL (internal)** completo, colado sem alterações |
| `ENCRYPTION_KEY` | 32 bytes em base64 (comando abaixo) |
| `PAINEL_KEY` | texto aleatório com 32 caracteres ou mais (comando abaixo) |

Gerar as chaves no PowerShell:

```powershell
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)   # ENCRYPTION_KEY
$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | % { $_.ToString('x2') })   # PAINEL_KEY
```

**Guardar uma cópia da `ENCRYPTION_KEY` fora do servidor.** Se se perder ou mudar, as credenciais SISP guardadas ficam ilegíveis.

**Deploy** e confirmar que `https://api-pagamentos.exemplo.cv/actuator/health` responde `"status":"UP"`.

O Swagger fica em `https://api-pagamentos.exemplo.cv/swagger`. É público, para as empresas poderem integrar.

> Basta **uma** aplicação no portal: com o campo da API em branco em **Definições → Portal 360**, os painéis e a API usam o mesmo código e a mesma chave.
> Registar a API como segunda aplicação é opcional, para ver os pedidos de cada lado em separado.

### Entrar pelo Portal 360 sem criar utilizador

Opcional. Com estas duas variáveis na API, o ecrã de entrada mostra logo **Entrar com o Portal 360** e a primeira entrada cria a conta de gestor:

| Variável | Valor |
| --- | --- |
| `PORTAL_URL` | endereço do Portal 360, com `https://` e sem caminho |
| `PORTAL_APP_ID` | código da aplicação dos painéis registada no portal |

Depois de a ligação ser guardada em **Definições → Portal 360**, vale a guardada.

### Criar o primeiro gestor

No recurso da API, separador **Terminal**:

```
criar-gestor email@exemplo.cv
```

O comando mostra uma palavra-passe provisória, que tem de ser mudada na primeira entrada. Se o gestor perder a palavra-passe,
correr o mesmo comando com o mesmo email: cria outra e termina as sessões abertas.

## 3. Painéis

**New → Public Repository**, com o mesmo repositório e ramo.

| Campo | Valor |
| --- | --- |
| Build Pack | `Dockerfile` |
| Base Directory | `/frontend` |
| Dockerfile Location | `/Dockerfile` |
| Ports Exposes | `3200` |
| Domains | `https://pagamentos.exemplo.cv` |

| Variável | Valor |
| --- | --- |
| `BACKEND_URL` | `https://api-pagamentos.exemplo.cv` |
| `PAINEL_KEY` | igual à da API |

**Deploy**, abrir `https://pagamentos.exemplo.cv` e entrar com o gestor.

## 4. Configurar no portal

Em **Definições**, escrever o endereço público da API (`https://api-pagamentos.exemplo.cv`). Sem ele não se criam pagamentos.
As empresas e as credenciais SISP de cada uma configuram-se em **Empresas**.

## 5. Portal 360 (entrada do gestor e monitorização)

Não há variáveis novas no Coolify: tudo se configura no portal e em **Definições**.

### 5.1 Registar no Portal 360

Com um super administrador do portal:

1. **Registo de aplicações → Registar aplicação**, duas vezes:

   | Campo | Painéis | API |
   | --- | --- | --- |
   | Código | `gateway-painel` | `gateway-api` |
   | Endereço da aplicação | `https://pagamentos.exemplo.cv` | `https://api-pagamentos.exemplo.cv` |
   | URL de callback | `https://pagamentos.exemplo.cv/api/auth/sso/callback` | `https://api-pagamentos.exemplo.cv` (não é usado) |
   | Papéis | `admin` | `admin` |
   | Aplicação ativa | ligada | desligada (ninguém entra pela API; continua a ser monitorizada) |

2. **Utilizadores → (pessoa)**: papel `admin` em `gateway-painel` para quem gere o gateway. Os super administradores entram sempre.
3. **Monitorização → (aplicação) → Configuração**, nas duas:

   | Campo | Painéis | API |
   | --- | --- | --- |
   | URL base | `https://pagamentos.exemplo.cv` | `https://api-pagamentos.exemplo.cv` |
   | Caminho de saúde | `/api/saude` | `/actuator/health` |

   **Guardar e verificar** e depois **Gerar chave**. Copiar cada chave (`m360_…`) nesse momento: não volta a ser mostrada.

Valores a trazer do portal: o endereço do portal (o seu `PORTAL_URL`), os dois códigos e as duas chaves.

### 5.2 Configurar no gateway

Entrar no gateway com o gestor criado no passo 2 e, em **Definições → Portal 360**, preencher o endereço do portal, o código e a chave
dos painéis, e o código e a chave da API. **Guardar**. Os endereços a registar no portal aparecem nesse mesmo ecrã.

### 5.3 Confirmar

1. Em **Definições**, as linhas «Monitorização dos painéis» e «Monitorização da API» mostram **Ligada**.
2. **Sair**. O ecrã de entrada mostra **Entrar com o Portal 360**; entrar por aí, e também pelo cartão da aplicação no portal.
3. No portal, **Monitorização**: as duas aplicações no ar e, passado um minuto, os pedidos por endpoint.
4. Ligar a manutenção da API no portal: `https://api-pagamentos.exemplo.cv/api/v1/pagamentos` responde 503 em menos de um minuto e
   `/actuator/health` continua a responder. Desligar no fim.

Para o portal verificar a saúde sem o ecrã aberto, o cron do próprio portal (`POST <portal>/api/monitor/verificar`) tem de estar configurado.

O comando `criar-gestor` do passo 2 continua a funcionar e é a entrada de emergência quando o portal não está disponível.

## Cópias de segurança

No recurso PostgreSQL, separador **Backups**: agendar uma cópia diária, de preferência para um armazenamento S3 externo.

## Alternativa

O `docker-compose.yml` cria os três serviços num só recurso (Build Pack `Docker Compose`). As variáveis são todas geradas
pelo Coolify. É preciso pôr a porta interna nos domínios: `gatewayapi` com `:8080` e `gatewaypainel` com `:3200`.

## Problemas frequentes

| Sintoma | Causa provável |
| --- | --- |
| «DATABASE_URL inválido» | O URL não foi colado inteiro |
| `UnknownHostException` | A API e a base não estão no mesmo servidor/rede do Coolify, ou foi usado o URL errado |
| «Bad Gateway» | **Ports Exposes** errado, ou o serviço ainda está a arrancar |
| O painel não consegue entrar | `PAINEL_KEY` diferente nos dois recursos |
| O cliente paga e não volta à loja | O endereço em **Definições** não é o domínio público da API |
| «A entrada pelo Portal 360 não é válida» | O endereço em **Definições** não é igual ao `PORTAL_URL` do portal, o código dos painéis é diferente do registado, ou o URL de callback no portal não é `<painéis>/api/auth/sso/callback` |
| «não tem acesso ao gateway» | Falta o papel `admin` na aplicação dos painéis, em **Utilizadores** do portal |
| Monitorização «O portal recusou o código ou a chave» | Código ou chave trocados entre painéis e API, ou foi gerada uma chave nova no portal |
| A entrada pelo portal deixou de funcionar | Entrar com email e palavra-passe; se não houver, `criar-gestor` no terminal da API |
