import Link from "next/link";
import { Estados, PagamentosPorDia, Ranking, RecebidoPorDia } from "./Graficos";
import { LABELS, Topo } from "./ui";
import { get } from "@/lib/backend";
import { inicio, periodo, PERIODOS, resumir } from "@/lib/resumo";
import type { Payment, PaymentsPage } from "@/lib/types";
import { amount, dateTime, envLabel, money, type Environment, type PaymentStatus } from "@/lib/util";

const LIMITE = 5000;
const COR: Record<PaymentStatus, string> = { PAGO: "#16a34a", PENDENTE: "#f3a712", FALHA: "#dc2626", CANCELADO: "#64748b", EXPIRADO: "#94a3b8", REEMBOLSADO: "#7c3aed" };

export function Cartao({ titulo, aside, children, className = "" }: { titulo: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h2 className="!text-[13px] font-bold tracking-wider text-suave uppercase">{titulo}</h2>{aside}</div>
      {children}
    </section>
  );
}

/** Um número com a sua parte do total num anel. */
function Anel({ rotulo, valor, parte, total, cor, nota }: { rotulo: string; valor: string; parte: number; total: number; cor: string; nota: string }) {
  const pct = total ? Math.round((parte / total) * 100) : 0;
  const C = 2 * Math.PI * 26;
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-fundo p-4 sm:p-5">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: cor }} />{rotulo}</p>
        <p className="mt-2 text-[1.75rem] leading-none font-extrabold tabular-nums">{valor}</p>
        <p className="mt-2 text-sm leading-snug text-suave">{nota}</p>
      </div>
      <div className="relative h-[4.5rem] w-[4.5rem] shrink-0" role="img" aria-label={`${pct}% dos pagamentos criados`}>
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="32" cy="32" r="26" fill="none" stroke="#dfe6e5" strokeWidth="7" />
          {pct > 0 && <circle cx="32" cy="32" r="26" fill="none" stroke={cor} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(pct / 100) * C} ${C}`} />}
        </svg>
        <span className="absolute inset-0 grid place-content-center text-sm font-extrabold tabular-nums" aria-hidden="true">{pct}%</span>
      </div>
    </div>
  );
}

type Numeros = ReturnType<typeof resumir>;

/** Cartão escuro com o total recebido, a taxa de sucesso e o valor médio. */
export function Saldo({ r, env, titulo }: { r: Numeros; env: Environment; titulo: string }) {
  return (
    <section aria-label="Recebido" className="relative overflow-hidden rounded-3xl bg-tinta p-6 text-white sm:p-7">
      <span aria-hidden="true" className="absolute -right-16 -bottom-10 h-44 w-44 rounded-full bg-ouro/70 blur-3xl" />
      <span aria-hidden="true" className="absolute -top-20 -left-10 h-48 w-48 rounded-full bg-marca/60 blur-2xl" />
      <div className="relative">
        <p className="flex flex-wrap items-center gap-2 text-sm text-white/80">{titulo}{env === "teste" && <span className="etiqueta bg-ouro text-tinta">Teste, sem valor real</span>}</p>
        <p className="mt-3 leading-none font-extrabold whitespace-nowrap tabular-nums"><span className="text-[clamp(2rem,3vw,2.5rem)]">{amount(r.recebido)}</span> <span className="text-lg font-bold text-white/80">CVE</span></p>
        <p className="mt-2 text-sm text-white/80">{r.pagos === 1 ? "1 pagamento pago" : `${r.pagos} pagamentos pagos`}, de {r.todos} {r.todos === 1 ? "criado" : "criados"}</p>
        <dl className="mt-7 grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-white/70">Taxa de sucesso</dt><dd className="mt-0.5 text-lg font-bold tabular-nums">{r.sucesso === null ? "—" : `${r.sucesso}%`}</dd></div>
          <div><dt className="text-white/70">Valor médio pago</dt><dd className="mt-0.5 text-lg font-bold whitespace-nowrap tabular-nums">{r.medio === null ? "—" : money(Math.round(r.medio))}</dd></div>
        </dl>
      </div>
    </section>
  );
}

/** Pagos, à espera e sem sucesso, cada um com a sua parte dos pagamentos criados. */
export function Aneis({ r, className = "md:grid-cols-3 min-[1180px]:grid-cols-1 min-[1500px]:grid-cols-3" }: { r: Numeros; className?: string }) {
  const conta = (s: PaymentStatus) => r.estados.find((e) => e.status === s)!;
  const semSucesso = conta("FALHA").count + conta("CANCELADO").count + conta("EXPIRADO").count;
  return (
    <div className={`grid gap-3 ${className}`}>
      <Anel rotulo="Pagos" valor={String(r.pagos)} parte={r.pagos} total={r.todos} cor="#0b5c73" nota={money(r.recebido)} />
      <Anel rotulo="À espera" valor={String(r.pendente.count)} parte={r.pendente.count} total={r.todos} cor="#f3a712" nota={money(r.pendente.total)} />
      <Anel rotulo="Sem sucesso" valor={String(semSucesso)} parte={semSucesso} total={r.todos} cor="#64748b" nota="Não pagos" />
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
  const aba = "rounded-lg px-3.5 py-2 text-sm font-semibold text-suave hover:text-tinta aria-[current=page]:bg-tinta aria-[current=page]:text-white";
  return (
    <>
      <Topo title={gestor ? "Resumo de todas as empresas" : "Resumo"}>
        <div className="flex flex-wrap gap-3">
          <nav aria-label="Período" className="flex rounded-xl bg-fundo p-1">
            {PERIODOS.map((d) => <Link key={d} href={link(env, d)} aria-current={d === dias ? "page" : undefined} className={aba}>{d} dias</Link>)}
          </nav>
          <nav aria-label="Ambiente" className="flex rounded-xl bg-fundo p-1">
            {(["producao", "teste"] as const).map((e) => <Link key={e} href={link(e, dias)} aria-current={e === env ? "page" : undefined} className={aba}>{envLabel(e)}</Link>)}
          </nav>
        </div>
      </Topo>
      {data.more && <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-medium text-[#5c3d00]">Há mais de {LIMITE} pagamentos neste período: os gráficos mostram só os mais recentes. Os totais estão completos.</p>}
      <div className="grid items-start gap-5 min-[1180px]:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
        <div className="min-w-0 overflow-hidden rounded-3xl border border-linha">
          <Saldo r={r} env={env} titulo={`Recebido em ${dias} dias`} />
          <section className="p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between gap-3"><h2 className="!text-[13px] font-bold tracking-wider text-suave uppercase">Últimos movimentos</h2>{data.rows.length > 0 && <Link className="text-sm font-bold text-marca hover:underline" href={`${base}/pagamentos?ambiente=${env}`}>Ver todos</Link>}</div>
            {!data.rows.length && <p className="py-8 text-center text-suave">Ainda não há pagamentos {env === "teste" ? "de teste" : "em produção"} nos últimos {dias} dias.</p>}
            <ul className="divide-y divide-linha">
              {data.rows.slice(0, 6).map((p) => (
                <li key={p.reference} className="flex items-center gap-3 py-3.5">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-fundo"><i className="h-3 w-3 rounded-full" style={{ background: COR[p.status] }} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{gestor ? p.merchantRef : <Link className="hover:underline" href={`/painel/pagamentos/${p.reference}`}>{p.merchantRef}</Link>}</span>
                    <span className="block truncate text-sm text-suave">{gestor ? p.companyName : p.email} · {dateTime(p.createdAt)}</span>
                  </span>
                  <span className="shrink-0 text-right"><strong className="block whitespace-nowrap tabular-nums">{money(p.amount)}</strong><span className="text-sm text-suave">{LABELS[p.status]}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="min-w-0 space-y-5">
          <Cartao titulo="Estatísticas dos pagamentos" aside={<span className="rounded-lg bg-fundo px-3 py-1.5 text-sm font-semibold">{dias} dias</span>}>
            <Aneis r={r} />
          </Cartao>
          <Cartao titulo="Recebido por dia"><RecebidoPorDia dias={r.dias} /></Cartao>
        </div>
      </div>
      <div className="grid grid-flow-dense gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Cartao className="lg:col-span-2" titulo="Pagamentos por dia"><PagamentosPorDia dias={r.dias} /></Cartao>
        <Cartao titulo={gestor ? "Empresas que mais receberam" : "Plataformas que mais receberam"}><Ranking linhas={r.topo} vazio="Ainda não há pagamentos pagos neste período." /></Cartao>
        <Cartao className="lg:col-span-2 xl:col-span-3" titulo="Pagamentos por estado"><Estados estados={r.estados} /></Cartao>
      </div>
    </>
  );
}
