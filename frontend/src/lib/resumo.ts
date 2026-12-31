import type { Payment, Total } from "./types";
import type { PaymentStatus } from "./util";

export type Dia = { dia: string; criados: number; pagos: number; recebido: number };
export type Fatia = { nome: string; valor: number; pagos: number };
export const PERIODOS = [7, 30, 90] as const;

/** Cabo Verde está sempre em UTC-1, sem hora de verão. */
const diaCv = (v: string | number) => new Date(new Date(v).getTime() - 3_600_000).toISOString().slice(0, 10);

export const periodo = (v?: string) => PERIODOS.find((p) => String(p) === v) ?? 30;
export const inicio = (dias: number) => diaCv(Date.now() - (dias - 1) * 86_400_000);

/** Prepara os números dos gráficos a partir dos pagamentos do período. */
export function resumir(rows: Payment[], totals: Total[], dias: number, grupo: (p: Payment) => string) {
  const serie = new Map<string, Dia>();
  for (let i = dias - 1; i >= 0; i--) {
    const dia = diaCv(Date.now() - i * 86_400_000);
    serie.set(dia, { dia, criados: 0, pagos: 0, recebido: 0 });
  }
  const grupos = new Map<string, Fatia>();
  for (const p of rows) {
    const criado = serie.get(diaCv(p.createdAt));
    if (criado) criado.criados++;
    if (p.status !== "PAGO") continue;
    const pago = serie.get(diaCv(p.paidAt ?? p.createdAt));
    if (pago) { pago.pagos++; pago.recebido += p.amount; }
    const nome = grupo(p) || "Sem nome";
    const g = grupos.get(nome) ?? { nome, valor: 0, pagos: 0 };
    g.valor += p.amount; g.pagos++;
    grupos.set(nome, g);
  }
  const ordenados = [...grupos.values()].sort((a, b) => b.valor - a.valor);
  const topo = ordenados.slice(0, 5);
  const resto = ordenados.slice(5);
  if (resto.length) topo.push({ nome: `Outras (${resto.length})`, valor: resto.reduce((n, g) => n + g.valor, 0), pagos: resto.reduce((n, g) => n + g.pagos, 0) });

  const get = (s: PaymentStatus) => totals.find((t) => t.status === s) ?? { status: s, count: 0, total: 0 };
  const todos = totals.reduce((n, t) => n + t.count, 0);
  const pago = get("PAGO");
  const fechados = todos - get("PENDENTE").count;
  return {
    dias: [...serie.values()],
    topo,
    todos,
    recebido: pago.total,
    pagos: pago.count,
    pendente: get("PENDENTE"),
    sucesso: fechados ? Math.round(((pago.count + get("REEMBOLSADO").count) / fechados) * 100) : null,
    medio: pago.count ? pago.total / pago.count : null,
    estados: (["PAGO", "PENDENTE", "FALHA", "CANCELADO", "EXPIRADO", "REEMBOLSADO"] as const).map(get),
  };
}
