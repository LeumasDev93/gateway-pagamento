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
