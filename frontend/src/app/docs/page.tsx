import { get } from "@/lib/backend";

export const metadata = { title: "Documentação da API" };
export const dynamic = "force-dynamic";

const Code = ({ children }: { children: string }) => <pre className="codigo">{children}</pre>;
const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-4 text-xl font-semibold">{children}</h2>;

export default async function Docs() {
  const base = (await get<{ url: string | null }>("/endereco")).url ?? "https://ENDERECO-DA-API";
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-10 leading-relaxed">
      <h1 className="text-3xl font-semibold">API do Gateway SISP</h1>
      <p>Aceite pagamentos Vinti4, Visa e Mastercard na sua plataforma. As chaves criam-se no painel, em Integração. Use-as só no servidor, nunca no browser nem numa app.</p>
      <p>As chaves de teste nunca cobram dinheiro. As de produção cobram sempre. Cada chave só vê os pagamentos da sua empresa e do seu ambiente.</p>

      <p><a className="ligacao" href={`${base}/swagger`}>Abrir o Swagger</a>, para ver todos os campos e experimentar os pedidos com as chaves de teste.</p>

      <H>1. Obter o token</H>
      <Code>{`curl -X POST ${base}/api/v1/authorize \\
  -H 'Content-Type: application/json' \\
  -d '{"clientId":"SEU_CLIENT_ID","clientSecret":"SEU_CLIENT_SECRET"}'

{ "accessToken": "eyJ...", "expiresIn": 3600, "error": null }`}</Code>
      <p>Envie os cabeçalhos <code>Authorization: Bearer TOKEN</code> e <code>X-Client-Id</code> em todos os pedidos seguintes.</p>

      <H>2. Criar o pagamento</H>
      <Code>{`curl -X POST ${base}/api/v1/pagamentos/intencao/compras \\
  -H 'Authorization: Bearer TOKEN' -H 'X-Client-Id: SEU_CLIENT_ID' \\
  -H 'Content-Type: application/json' \\
  -d '{
    "amount": 1500, "currency": "CVE",
    "merchantRef": "ENCOMENDA-1024", "description": "Encomenda 1024",
    "email": "cliente@exemplo.cv",
    "billAddrCountry": "132", "billAddrCity": "Praia",
    "billAddrLine1": "Rua Principal, 123", "billAddrPostCode": "7600",
    "phoneCode": "238", "phoneNumber": "9912345"
  }'

{ "reference": "3bd7...", "status": "PENDENTE", "sessionId": "e343...",
  "checkoutUrl": "${base}/pagamento/checkout/3bd7...?sessionId=e343..." }`}</Code>
      <p>O <code>merchantRef</code> é a sua referência e não se pode repetir (resposta 409). São opcionais: <code>merchantSession</code>, <code>description</code>, <code>phoneCode</code> e <code>phoneNumber</code>.</p>

      <H>3. Enviar o cliente para o checkout</H>
      <p>Redirecione o cliente para <code>checkoutUrl</code>. A ligação expira ao fim de 30 minutos.</p>

      <H>4. Receber o resultado</H>
      <p><strong>Retorno.</strong> O cliente volta ao seu URL de retorno com <code>reference</code>, <code>status</code>, <code>amount</code>, <code>currency</code>, <code>merchantRef</code>, <code>merchantSession</code>, <code>timestamp</code> e <code>fingerprint</code>. Valide sempre antes de entregar o produto:</p>
      <Code>{`POST ${base}/api/v1/pagamentos/validar-hmac
{ "reference": "3bd7...", "hmacFingerprint": "FINGERPRINT_RECEBIDO" }

{ "valido": true, "status": "PAGO", "mensagem": "HMAC válido" }`}</Code>
      <p><strong>Webhook.</strong> O gateway avisa também o seu servidor, mesmo que o cliente feche a página. Responda 2xx em 10 segundos. Se falhar, há até 8 tentativas. O mesmo aviso pode chegar mais do que uma vez: use o <code>id</code> para ignorar repetidos.</p>
      <Code>{`POST https://a-sua-plataforma.cv/webhook
X-Gateway-Signature: t=1767225600,v1=9f86d0...

{ "id": "...", "event": "pagamento.pago", "createdAt": "...",
  "data": { "reference": "3bd7...", "status": "PAGO", "amount": 1500,
            "merchantRef": "ENCOMENDA-1024", ... } }`}</Code>
      <p>Verifique a assinatura com a chave de assinatura, sobre o corpo tal como chegou:</p>
      <Code>{`import { createHmac, timingSafeEqual } from "node:crypto";

function assinaturaValida(cabecalho, corpo, chave) {
  const { t, v1 } = Object.fromEntries(cabecalho.split(",").map((p) => p.split("=")));
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const esperado = createHmac("sha256", chave).update(t + "." + corpo).digest("hex");
  return v1.length === esperado.length && timingSafeEqual(Buffer.from(v1), Buffer.from(esperado));
}`}</Code>
      <p>Um pagamento cancelado, expirado ou falhado pode ainda passar a <code>PAGO</code>, se o SISP confirmar a cobrança mais tarde. <code>PAGO</code> só muda para <code>REEMBOLSADO</code>, quando a empresa ou o gestor devolvem o valor no painel; nesse caso recebe o aviso <code>pagamento.reembolsado</code>.</p>

      <H>Endpoints</H>
      <div className="overflow-x-auto">
        <table className="tabela">
          <tbody>
            {[
              ["POST", "/api/v1/authorize", "Obter o token"],
              ["POST", "/api/v1/pagamentos/intencao/compras", "Criar um pagamento"],
              ["GET", "/api/v1/pagamentos/intencao/{reference}", "Consultar por referência do gateway"],
              ["GET", "/api/v1/pagamentos/intencao/referencia/{merchantRef}", "Consultar pela sua referência"],
              ["GET", "/api/v1/pagamentos?status=&from=&to=&limit=&offset=", "Listar pagamentos"],
              ["POST", "/api/v1/pagamentos/validar-hmac", "Validar o retorno"],
            ].map(([m, p, d]) => <tr key={p}><td>{m}</td><td className="font-mono text-xs break-all">{p}</td><td>{d}</td></tr>)}
          </tbody>
        </table>
      </div>
      <H>Estados</H>
      <p>PENDENTE, PAGO, CANCELADO, EXPIRADO, FALHA e REEMBOLSADO. Os erros vêm como <code>{`{ "error": "mensagem" }`}</code> com o código HTTP correspondente.</p>
    </main>
  );
}
