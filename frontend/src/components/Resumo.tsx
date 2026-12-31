import Link from "next/link";
import { Estados, PagamentosPorDia, Ranking, RecebidoPorDia } from "./Graficos";
import { PaymentsTable, Topo } from "./ui";
import { get } from "@/lib/backend";
import { inicio, periodo, PERIODOS, resumir } from "@/lib/resumo";
import type { Payment, PaymentsPage } from "@/lib/types";
import { amount, envLabel, money, type Environment } from "@/lib/util";

const LIMITE = 5000;

function Cartao({ titulo, intro, children, className = "" }: { titulo: string; intro?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <h2>{titulo}</h2>
      {intro && <p className="mt-1 text-sm text-suave">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Numero({ rotulo, valor, unidade, nota, destaque }: { rotulo: string; valor: string; unidade?: string; nota: string; destaque?: boolean }) {
  return (
    <div className={`rounded-xl p-5 sm:p-6 ${destaque ? "bg-marca text-white" : "border border-linha bg-white"}`}>
      <p className={`text-sm font-medium ${destaque ? "text-white/85" : "text-suave"}`}>{rotulo}</p>
      <p className="mt-2 leading-none font-extrabold whitespace-nowrap tabular-nums"><span className="text-[clamp(1.75rem,2.6vw,2.5rem)]">{valor}</span>{unidade && <span className={`ml-1.5 text-base font-bold ${destaque ? "text-white/85" : "text-suave"}`}>{unidade}</span>}</p>
      <p className={`mt-3 text-sm ${destaque ? "text-white/85" : "text-suave"}`}>{nota}</p>
    </div>
  );
}

/** Resumo com gráficos, igual para o gestor (todas as empresas) e para a empresa (as suas plataformas). */
export async function Resumo({ base, api, search, gestor }: { base: "/gestor" | "/painel"; api: string; search: Record<string, string | string[] | undefined>; gestor?: boolean }) {
  const env: Environment = search.ambiente === "teste" ? "teste" : "producao";
  const dias = periodo(typeof search.periodo === "string" ? search.periodo : undefined);
  const data = await get<PaymentsPage>(`${api}?${new URLSearchParams({ ambiente: env, de: inicio(dias), limit: String(LIMITE), offset: "0" })}`);
  const r = resumir(data.rows, data.totals, dias, (p: Payment) => (gestor ? p.companyName : p.clientName));
  const link = (e: Environment, d: number) => `${base}?ambiente=${e}&periodo=${d}`;
  const aba = "rounded-md px-3.5 py-2 text-sm font-semibold text-suave hover:text-tinta aria-[current=page]:bg-marca aria-[current=page]:text-white";
  return (
    <>
      <Topo title={gestor ? "Resumo de todas as empresas" : "Resumo"}>
        <div className="flex flex-wrap gap-3">
          <nav aria-label="Período" className="flex rounded-lg border border-linha bg-white p-1">
            {PERIODOS.map((d) => <Link key={d} href={link(env, d)} aria-current={d === dias ? "page" : undefined} className={aba}>{d} dias</Link>)}
          </nav>
          <nav aria-label="Ambiente" className="flex rounded-lg border border-linha bg-white p-1">
            {(["producao", "teste"] as const).map((e) => <Link key={e} href={link(e, dias)} aria-current={e === env ? "page" : undefined} className={aba}>{envLabel(e)}</Link>)}
          </nav>
        </div>
      </Topo>
      {env === "teste" && <p className="rounded-lg bg-ouro/25 px-4 py-2.5 text-sm font-semibold text-[#5c3d00]">Ambiente de teste: estes valores não são dinheiro real.</p>}
      {data.more && <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-medium text-[#5c3d00]">Há mais de {LIMITE} pagamentos neste período: os gráficos mostram só os mais recentes. Os totais estão completos.</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Numero destaque rotulo={`Recebido em ${dias} dias`} valor={amount(r.recebido)} unidade="CVE" nota={r.pagos === 1 ? "1 pagamento pago" : `${r.pagos} pagamentos pagos`} />
        <Numero rotulo="Pagamentos criados" valor={String(r.todos)} nota={r.pendente.count ? `${r.pendente.count} à espera, ${money(r.pendente.total)}` : "Nenhum à espera de pagamento"} />
        <Numero rotulo="Taxa de sucesso" valor={r.sucesso === null ? "—" : String(r.sucesso)} unidade={r.sucesso === null ? undefined : "%"} nota="Pagos entre os que já terminaram" />
        <Numero rotulo="Valor médio pago" valor={r.medio === null ? "—" : amount(Math.round(r.medio))} unidade={r.medio === null ? undefined : "CVE"} nota="Por pagamento pago" />
      </div>
      <div className="grid grid-flow-dense gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Cartao className="lg:col-span-2" titulo="Recebido por dia" intro="Passe por cima de uma barra para ver esse dia."><RecebidoPorDia dias={r.dias} /></Cartao>
        <Cartao titulo="Pagamentos por estado" intro={`Criados nos últimos ${dias} dias.`}><Estados estados={r.estados} /></Cartao>
        <Cartao className="lg:col-span-2" titulo="Pagamentos por dia" intro="Quantos foram criados e quantos foram pagos."><PagamentosPorDia dias={r.dias} /></Cartao>
        <Cartao titulo={gestor ? "Empresas que mais receberam" : "Plataformas que mais receberam"} intro={`Pagamentos pagos nos últimos ${dias} dias.`}>
          <Ranking linhas={r.topo} vazio="Ainda não há pagamentos pagos neste período." />
        </Cartao>
      </div>
      <div className="flex items-baseline justify-between gap-4 pt-2"><h2>Últimos movimentos</h2>{data.rows.length > 0 && <Link className="ligacao" href={`${base}/pagamentos?ambiente=${env}`}>Ver todos</Link>}</div>
      <PaymentsTable rows={data.rows.slice(0, 8)} showCompany={gestor} href={gestor ? undefined : "/painel/pagamentos"} empty={`Ainda não há pagamentos ${env === "teste" ? "de teste" : "em produção"} nos últimos ${dias} dias.`} />
    </>
  );
}
