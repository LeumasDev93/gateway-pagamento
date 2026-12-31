"use client";

import { useState } from "react";
import type { Dia, Fatia } from "@/lib/resumo";
import { amount, money, type PaymentStatus } from "@/lib/util";

const dm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const longo = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
/** Teto redondo para o eixo: 1, 2, 2,5, 5 ou 10 vezes uma potência de dez. */
function teto(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}
const curto = (v: number) => (v >= 1_000_000 ? `${amount(v / 1_000_000)} M` : v >= 10_000 ? `${amount(Math.round(v / 1000))} mil` : amount(v));
/** Mostra só algumas datas no eixo, para não se sobreporem. */
const marca = (i: number, n: number) => i === n - 1 || (n - 1 - i) % Math.ceil(n / 6) === 0;

function Eixo({ max, fmt }: { max: number; fmt: (v: number) => string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {[1, 0.5, 0].map((f) => (
        <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${f * 100}%`, transform: "translateY(50%)" }}>
          <span className="w-14 shrink-0 text-right text-xs text-suave tabular-nums">{fmt(max * f)}</span>
          <span className={`h-px flex-1 ${f ? "bg-linha/70" : "bg-[#9fb0b8]"}`} />
        </div>
      ))}
    </div>
  );
}

function Datas({ dias }: { dias: Dia[] }) {
  return (
    <div aria-hidden="true" className="mt-2 ml-16 flex text-xs text-suave tabular-nums">
      {dias.map((d, i) => <span key={d.dia} className="relative h-4 flex-1">{marca(i, dias.length) && <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{dm(d.dia)}</span>}</span>)}
    </div>
  );
}

/** Recebido por dia: uma barra por dia, com o valor do dia apontado por cima. */
export function RecebidoPorDia({ dias }: { dias: Dia[] }) {
  const [i, setI] = useState<number | null>(null);
  const max = teto(Math.max(...dias.map((d) => d.recebido)));
  const total = dias.reduce((n, d) => n + d.recebido, 0);
  const d = i === null ? null : dias[i];
  return (
    <figure>
      <figcaption className="mb-4 flex min-h-12 flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <span><span className="block text-sm text-suave">{d ? longo(d.dia) : `Total dos ${dias.length} dias`}</span><strong className="text-2xl font-extrabold tabular-nums">{money(d ? d.recebido : total)}</strong></span>
        {d && <span className="text-sm text-suave">{d.pagos === 1 ? "1 pagamento pago" : `${d.pagos} pagamentos pagos`}</span>}
      </figcaption>
      <div className="relative h-56" onMouseLeave={() => setI(null)}>
        <Eixo max={max} fmt={curto} />
        <div className="absolute inset-y-0 right-0 left-16 flex items-end gap-[2px]">
          {dias.map((x, k) => (
            <button key={x.dia} type="button" aria-label={`${longo(x.dia)}: ${money(x.recebido)}`} onMouseEnter={() => setI(k)} onFocus={() => setI(k)} onBlur={() => setI(null)}
              className="flex h-full flex-1 cursor-default items-end rounded-lg hover:bg-fundo focus-visible:outline-offset-0">
              <span className={`mx-auto block w-full max-w-3.5 rounded-full ${i === k ? "bg-ouro" : "bg-tinta"}`} style={{ height: `${(x.recebido / max) * 100}%`, minHeight: x.recebido ? 3 : 0 }} />
            </button>
          ))}
        </div>
      </div>
      <Datas dias={dias} />
    </figure>
  );
}

/** Pagamentos criados e pagos por dia, em duas linhas com a mesma escala. */
export function PagamentosPorDia({ dias }: { dias: Dia[] }) {
  const [i, setI] = useState<number | null>(null);
  const max = teto(Math.max(...dias.map((d) => d.criados), 1));
  const n = dias.length;
  const x = (k: number) => (n === 1 ? 50 : ((k + 0.5) / n) * 100);
  const linha = (v: (d: Dia) => number) => dias.map((d, k) => `${x(k)},${100 - (v(d) / max) * 100}`).join(" ");
  const d = i === null ? null : dias[i];
  const soma = (v: (d: Dia) => number) => dias.reduce((t, e) => t + v(e), 0);
  return (
    <figure>
      <figcaption className="mb-4 flex min-h-12 flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <span className="text-sm text-suave">{d ? longo(d.dia) : `Total dos ${n} dias`}</span>
        <span className="flex gap-5 text-sm">
          <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-[#7d919b]" />Criados <strong className="text-base tabular-nums">{d ? d.criados : soma((e) => e.criados)}</strong></span>
          <span className="inline-flex items-center gap-2"><i className="h-[3px] w-5 bg-marca" />Pagos <strong className="text-base tabular-nums">{d ? d.pagos : soma((e) => e.pagos)}</strong></span>
        </span>
      </figcaption>
      <div className="relative h-56" onMouseLeave={() => setI(null)}>
        <Eixo max={max} fmt={(v) => (Number.isInteger(v) ? String(v) : "")} />
        <div className="absolute inset-y-0 right-0 left-16">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <polyline points={linha((e) => e.criados)} fill="none" stroke="#7d919b" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <polyline points={linha((e) => e.pagos)} fill="none" stroke="#0b5c73" strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {d && i !== null && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-tinta/40" style={{ left: `${x(i)}%` }}>
              <i className="absolute -left-[5px] h-[11px] w-[11px] rounded-full border-2 border-white bg-[#7d919b]" style={{ bottom: `calc(${(d.criados / max) * 100}% - 5px)` }} />
              <i className="absolute -left-[5px] h-[11px] w-[11px] rounded-full border-2 border-white bg-marca" style={{ bottom: `calc(${(d.pagos / max) * 100}% - 5px)` }} />
            </div>
          )}
          <div className="absolute inset-0 flex">
            {dias.map((e, k) => <button key={e.dia} type="button" aria-label={`${longo(e.dia)}: ${e.criados} criados, ${e.pagos} pagos`} onMouseEnter={() => setI(k)} onFocus={() => setI(k)} onBlur={() => setI(null)} className="h-full flex-1 cursor-default focus-visible:outline-offset-0" />)}
          </div>
        </div>
      </div>
      <Datas dias={dias} />
    </figure>
  );
}

const CORES: Record<PaymentStatus, string> = { PAGO: "#16a34a", PENDENTE: "#f3a712", FALHA: "#dc2626", CANCELADO: "#64748b", EXPIRADO: "#94a3b8", REEMBOLSADO: "#7c3aed" };
const NOMES: Record<PaymentStatus, string> = { PAGO: "Pago", PENDENTE: "Pendente", FALHA: "Falhou", CANCELADO: "Cancelado", EXPIRADO: "Expirado", REEMBOLSADO: "Reembolsado" };

/** Repartição por estado: rosca com o total ao centro e a lista com os números ao lado. */
export function Estados({ estados }: { estados: { status: PaymentStatus; count: number; total: number }[] }) {
  const [sel, setSel] = useState<PaymentStatus | null>(null);
  const todos = estados.reduce((n, e) => n + e.count, 0);
  const R = 54, C = 2 * Math.PI * R;
  let antes = 0;
  const foco = estados.find((e) => e.status === sel);
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-5" onMouseLeave={() => setSel(null)}>
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="70" cy="70" r={R} fill="none" stroke="#e4eaec" strokeWidth="20" />
          {todos > 0 && estados.filter((e) => e.count).map((e) => {
            const parte = (e.count / todos) * C;
            const arco = <circle key={e.status} cx="70" cy="70" r={R} fill="none" stroke={CORES[e.status]} strokeWidth={sel === e.status ? 24 : 20}
              strokeDasharray={`${Math.max(parte - 2, 1)} ${C}`} strokeDashoffset={-antes} onMouseEnter={() => setSel(e.status)} />;
            antes += parte;
            return arco;
          })}
        </svg>
        <p className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <strong className="text-3xl leading-none font-extrabold tabular-nums">{foco ? foco.count : todos}</strong>
          <span className="mt-1 text-sm text-suave">{foco ? NOMES[foco.status] : todos === 1 ? "pagamento" : "pagamentos"}</span>
        </p>
      </div>
      <table className="w-full min-w-0 flex-1 text-[15px] sm:w-auto sm:min-w-56">
        <thead className="sr-only"><tr><th>Estado</th><th>Pagamentos</th><th>Percentagem</th><th>Montante</th></tr></thead>
        <tbody>
          {estados.map((e) => (
            <tr key={e.status} onMouseEnter={() => setSel(e.status)} className={`border-b border-linha last:border-0 ${e.count ? "" : "text-suave"} ${sel === e.status ? "bg-fundo" : ""}`}>
              <th scope="row" className="py-2 pr-3 text-left font-medium whitespace-nowrap"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: CORES[e.status] }} />{NOMES[e.status]}</th>
              <td className="py-2 pr-3 text-right font-bold tabular-nums">{e.count}</td>
              <td className="py-2 pr-3 text-right text-suave tabular-nums">{todos ? Math.round((e.count / todos) * 100) : 0}%</td>
              <td className="py-2 text-right whitespace-nowrap tabular-nums">{money(e.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Quem mais recebeu no período: barras horizontais ordenadas. */
export function Ranking({ linhas, vazio }: { linhas: Fatia[]; vazio: string }) {
  if (!linhas.length) return <p className="py-8 text-center text-suave">{vazio}</p>;
  const max = Math.max(...linhas.map((l) => l.valor));
  return (
    <ol className="space-y-4">
      {linhas.map((l) => (
        <li key={l.nome}>
          <div className="flex items-baseline justify-between gap-4 text-[15px]">
            <span className="min-w-0 truncate font-medium" title={l.nome}>{l.nome}</span>
            <span className="shrink-0 whitespace-nowrap tabular-nums"><strong>{money(l.valor)}</strong><span className="text-suave"> · {l.pagos === 1 ? "1 pago" : `${l.pagos} pagos`}</span></span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-fundo"><i className="block h-full rounded-full bg-marca" style={{ width: `${Math.max((l.valor / max) * 100, 1.5)}%` }} /></div>
        </li>
      ))}
    </ol>
  );
}
