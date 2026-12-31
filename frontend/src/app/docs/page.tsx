import Link from "next/link";
import { Codigo } from "@/components/Codigo";
import { Marca } from "@/components/Marca";
import { getUser } from "@/lib/auth";
import { get } from "@/lib/backend";

export const metadata = { title: "Documentação da API · Gateway SISP" };
export const dynamic = "force-dynamic";

const PASSOS: [string, string][] = [["token", "1. Obter o token"], ["criar", "2. Criar o pagamento"], ["checkout", "3. Enviar o cliente para o checkout"], ["resultado", "4. Receber o resultado"], ["endpoints", "Endpoints"], ["estados", "Estados e erros"]];
const ESTADOS: [string, string, string][] = [
  ["PENDENTE", "bg-ouro", "Criado, à espera de que o cliente pague."],
  ["PAGO", "bg-green-600", "Cobrado. Só muda se for reembolsado."],
  ["FALHA", "bg-red-600", "O cartão foi recusado ou houve um erro."],
  ["CANCELADO", "bg-slate-500", "O cliente desistiu na página de pagamento."],
  ["EXPIRADO", "bg-slate-400", "Passaram 30 minutos sem pagamento."],
  ["REEMBOLSADO", "bg-violet-600", "O valor foi devolvido ao cartão do cliente."],
];

const H = ({ id, children }: { id: string; children: React.ReactNode }) => <h2 id={id} className="scroll-mt-6 border-t border-linha pt-8 text-2xl font-bold">{children}</h2>;
const C = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-fundo px-1.5 py-0.5 font-mono text-[0.875em] break-words">{children}</code>;

export default async function Docs() {
  const [{ url }, user] = await Promise.all([get<{ url: string | null }>("/endereco"), getUser().catch(() => null)]);
  const base = url ?? "https://ENDERECO-DA-API";
  return (
    <>
      <header className="escuro bg-marca-escura text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-8">
          <Marca className="h-9 w-9 shrink-0" />
          <strong className="min-w-0 flex-1 truncate text-lg">Gateway SISP</strong>
          <Link href={user ? "/" : "/entrar"} className="rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/10">{user ? <><span aria-hidden="true">← </span>Voltar ao painel</> : "Entrar"}</Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-x-12 px-4 py-8 sm:px-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:py-12">
        <nav aria-label="Nesta página" className="mb-8 text-[15px] lg:sticky lg:top-8 lg:mb-0 lg:self-start">
          <p className="mb-2 text-sm font-bold text-suave">Nesta página</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 lg:block lg:space-y-1 lg:border-l-2 lg:border-linha">
            {PASSOS.map(([id, t]) => <li key={id}><a href={`#${id}`} className="block py-1 font-medium text-marca hover:underline lg:-ml-0.5 lg:border-l-2 lg:border-transparent lg:pl-4 lg:hover:border-marca">{t}</a></li>)}
          </ul>
        </nav>
        <main className="max-w-3xl min-w-0 space-y-5 leading-relaxed">
          <h1 className="text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.05] font-extrabold [font-stretch:112%]">Documentação da API</h1>
          <p className="text-lg text-suave">Aceite pagamentos Vinti4, Visa e Mastercard na sua plataforma, em quatro passos.</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            <li className="rounded-xl bg-fundo p-4"><strong className="block">Chaves</strong>Criam-se no painel, em Integração. Use-as só no servidor, nunca no browser nem numa app.</li>
            <li className="rounded-xl bg-fundo p-4"><strong className="block">Teste e produção</strong>As chaves de teste nunca cobram dinheiro. As de produção cobram sempre.</li>
          </ul>
          <p>Cada chave só vê os pagamentos da sua empresa e do seu ambiente.</p>
          {url
            ? <p><a className="btn-sec" href={`${base}/swagger`}>Abrir o Swagger<span aria-hidden="true">&nbsp;→</span></a><span className="ajuda">Mostra todos os campos e deixa experimentar os pedidos com as chaves de teste.</span></p>
            : <p className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm font-medium text-[#5c3d00]">O endereço da API ainda não foi definido pelo gestor. Nos exemplos aparece como ENDERECO-DA-API.</p>}

          <H id="token">1. Obter o token</H>
          <Codigo label="pedido do token">{`curl -X POST ${base}/api/v1/authorize \\
  -H 'Content-Type: application/json' \\
  -d '{"clientId":"SEU_CLIENT_ID","clientSecret":"SEU_CLIENT_SECRET"}'

{ "accessToken": "eyJ...", "expiresIn": 3600, "error": null }`}</Codigo>
          <p>Envie os cabeçalhos <C>Authorization: Bearer TOKEN</C> e <C>X-Client-Id</C> em todos os pedidos seguintes.</p>

          <H id="criar">2. Criar o pagamento</H>
          <Codigo label="pedido de criação do pagamento">{`curl -X POST ${base}/api/v1/pagamentos/intencao/compras \\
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
  "checkoutUrl": "${base}/pagamento/checkout/3bd7...?sessionId=e343..." }`}</Codigo>
          <p>O <C>merchantRef</C> é a sua referência e não se pode repetir (resposta 409). São opcionais: <C>merchantSession</C>, <C>description</C>, <C>phoneCode</C> e <C>phoneNumber</C>.</p>

          <H id="checkout">3. Enviar o cliente para o checkout</H>
          <p>Redirecione o cliente para <C>checkoutUrl</C>. A ligação expira ao fim de 30 minutos.</p>

          <H id="resultado">4. Receber o resultado</H>
          <h3 className="text-lg font-bold">Retorno</h3>
          <p>O cliente volta ao seu URL de retorno com <C>reference</C>, <C>status</C>, <C>amount</C>, <C>currency</C>, <C>merchantRef</C>, <C>merchantSession</C>, <C>timestamp</C> e <C>fingerprint</C>. Valide sempre antes de entregar o produto:</p>
          <Codigo label="validação do retorno">{`POST ${base}/api/v1/pagamentos/validar-hmac
{ "reference": "3bd7...", "hmacFingerprint": "FINGERPRINT_RECEBIDO" }

{ "valido": true, "status": "PAGO", "mensagem": "HMAC válido" }`}</Codigo>
          <h3 className="pt-2 text-lg font-bold">Webhook</h3>
          <p>O gateway avisa também o seu servidor, mesmo que o cliente feche a página. Responda 2xx em 10 segundos. Se falhar, há até 8 tentativas. O mesmo aviso pode chegar mais do que uma vez: use o <C>id</C> para ignorar repetidos.</p>
          <Codigo label="exemplo de webhook">{`POST https://a-sua-plataforma.cv/webhook
X-Gateway-Signature: t=1767225600,v1=9f86d0...

{ "id": "...", "event": "pagamento.pago", "createdAt": "...",
  "data": { "reference": "3bd7...", "status": "PAGO", "amount": 1500,
            "merchantRef": "ENCOMENDA-1024", ... } }`}</Codigo>
          <p>Verifique a assinatura com a chave de assinatura, sobre o corpo tal como chegou:</p>
          <Codigo label="verificação da assinatura">{`import { createHmac, timingSafeEqual } from "node:crypto";

function assinaturaValida(cabecalho, corpo, chave) {
  const { t, v1 } = Object.fromEntries(cabecalho.split(",").map((p) => p.split("=")));
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const esperado = createHmac("sha256", chave).update(t + "." + corpo).digest("hex");
  return v1.length === esperado.length && timingSafeEqual(Buffer.from(v1), Buffer.from(esperado));
}`}</Codigo>

          <H id="endpoints">Endpoints</H>
          <ul className="divide-y divide-linha border-y border-linha">
            {[
              ["POST", "/api/v1/authorize", "Obter o token"],
              ["POST", "/api/v1/pagamentos/intencao/compras", "Criar um pagamento"],
              ["GET", "/api/v1/pagamentos/intencao/{reference}", "Consultar por referência do gateway"],
              ["GET", "/api/v1/pagamentos/intencao/referencia/{merchantRef}", "Consultar pela sua referência"],
              ["GET", "/api/v1/pagamentos?status=&from=&to=&limit=&offset=", "Listar pagamentos"],
              ["POST", "/api/v1/pagamentos/validar-hmac", "Validar o retorno"],
            ].map(([m, p, d]) => (
              <li key={p} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 gap-y-0.5 py-3">
                <span className={`etiqueta row-span-2 h-fit justify-center font-mono ${m === "GET" ? "bg-marca/10 text-marca-escura" : "bg-ouro/30 text-[#5c3d00]"}`}>{m}</span>
                <code className="font-mono text-[13px] break-all">{p}</code>
                <span className="text-[15px] text-suave">{d}</span>
              </li>
            ))}
          </ul>

          <H id="estados">Estados e erros</H>
          <ul className="space-y-2">
            {ESTADOS.map(([s, cor, d]) => <li key={s} className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-baseline gap-3"><span className="inline-flex items-center gap-2 font-mono text-sm font-semibold"><i className={`h-2.5 w-2.5 rounded-full ${cor}`} />{s}</span><span>{d}</span></li>)}
          </ul>
          <p>Um pagamento cancelado, expirado ou falhado pode ainda passar a <C>PAGO</C>, se o SISP confirmar a cobrança mais tarde. <C>PAGO</C> só muda para <C>REEMBOLSADO</C>, quando a empresa ou o gestor devolvem o valor no painel; nesse caso recebe o aviso <C>pagamento.reembolsado</C>.</p>
          <p>Os erros vêm como <C>{`{ "error": "mensagem" }`}</C> com o código HTTP correspondente.</p>
        </main>
      </div>
    </>
  );
}
