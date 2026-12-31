/*
 * Agente de monitorização dos painéis no Portal 360. Fala só com o backend (/interno/monitor), que tem a chave e
 * entrega os dados ao portal. Não importar "next/headers" aqui: corre também no proxy e no arranque do servidor.
 */
type Bloqueio = { metodo: string; caminho: string };
type Pedido = { metodo: string; rota: string; codigo: number; ms: number; em: number; erro?: string };
type Controlo = { ativo: boolean; manutencao: boolean; mensagem: string | null; bloqueados: Bloqueio[] };
type Estado = { controlo: Controlo; lote: Pedido[]; erros: Map<string, string>; ligado: boolean };

const LOTE_MS = 15_000;
const LOTE_MAX = 1000;
/** Só saem daqui estes padrões. Uma página nova que falte na lista aparece como desconhecida. */
const ROTAS = [
  "/", "/entrar", "/senha", "/docs", "/indisponivel", "/api/auth/portal", "/api/auth/sso/callback", "/sso/callback", "/pagamento/recibo/{reference}",
  "/gestor", "/gestor/empresas", "/gestor/empresas/{id}", "/gestor/pagamentos", "/gestor/definicoes",
  "/painel", "/painel/pagamentos", "/painel/pagamentos/{ref}", "/painel/sisp", "/painel/integracao", "/painel/utilizadores", "/painel/exportar",
];
/** Continuam a funcionar em manutenção: a saúde e tudo o que o gestor precisa para entrar e trabalhar. */
const ISENTOS = ["/api/saude", "/api/auth", "/sso", "/entrar", "/senha", "/gestor", "/indisponivel"];

// O proxy e o arranque são pacotes separados do mesmo processo: o estado tem de ser global
const global360 = globalThis as unknown as { __monitor360?: Estado };
const estado: Estado = (global360.__monitor360 ??= { controlo: { ativo: false, manutencao: false, mensagem: null, bloqueados: [] }, lote: [], erros: new Map(), ligado: false });

function corresponde(padrao: string, caminho: string) {
  const p = padrao.split("/");
  const r = caminho.split("/");
  const resto = p.at(-1) === "*";
  if (resto) p.pop();
  if (resto ? r.length < p.length : r.length !== p.length) return false;
  return p.every((s, i) => s === r[i] || s.startsWith(":") || /^\{.+\}$/.test(s));
}

const caminhoDe = (url = "/") => url.split(/[?#]/)[0]!.replace(/(.)\/+$/, "$1");
const rotaDe = (caminho: string) => ROTAS.find((r) => corresponde(r, caminho)) ?? "/(desconhecida)";

/** Mensagem a mostrar quando o pedido está em manutenção ou bloqueado; null para continuar. */
export function recusar(metodo: string, url: string): string | null {
  const { controlo } = estado;
  const caminho = caminhoDe(url);
  if (caminho === "/" || ISENTOS.some((i) => caminho === i || caminho.startsWith(`${i}/`))) return null;
  if (controlo.manutencao) return controlo.mensagem || "Estamos em manutenção. Voltamos dentro de momentos.";
  const m = metodo === "HEAD" ? "GET" : metodo;
  return controlo.bloqueados.some((b) => (b.metodo === "*" || b.metodo.toUpperCase() === m) && corresponde(b.caminho, caminho)) ? "Este serviço está temporariamente indisponível." : null;
}

export function registar(metodo: string, url: string, codigo: number, ms: number) {
  const caminho = caminhoDe(url);
  if (caminho.startsWith("/_next/") || caminho === "/api/saude" || caminho === "/favicon.ico") return;
  const chave = `${metodo} ${caminho}`;
  const erro = estado.erros.get(chave);
  estado.erros.delete(chave);
  if (!estado.controlo.ativo || estado.lote.length >= LOTE_MAX) return;
  // Uma página que falha a meio já respondeu 200: conta como erro
  estado.lote.push({ metodo, rota: rotaDe(caminho), codigo: erro ? 500 : codigo, ms: Math.round(ms), em: Date.now(), ...(erro && { erro }) });
}

/** Só o tipo e o código do erro: a mensagem pode ter dados de clientes e fica nos registos do servidor. */
export function registarErro(metodo: string, url: string, e: unknown) {
  const { name, digest } = (e ?? {}) as { name?: string; digest?: string };
  if (estado.erros.size < 200) estado.erros.set(`${metodo} ${caminhoDe(url)}`, `${name ?? "Error"}${digest ? ` (digest ${digest})` : ""}`.slice(0, 200));
}

async function sincronizar() {
  const pedidos = estado.lote.splice(0);
  try {
    const res = await fetch(`${process.env.BACKEND_URL || "http://localhost:8080"}/interno/monitor`, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { "X-Painel-Key": process.env.PAINEL_KEY ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ pedidos }),
    });
    if (res.ok) estado.controlo = await res.json();
  } catch {
    // Sem backend perde-se este lote e fica a última configuração
  }
}

export function iniciar() {
  if (estado.ligado) return;
  estado.ligado = true;
  void sincronizar();
  setInterval(sincronizar, LOTE_MS).unref();
}
