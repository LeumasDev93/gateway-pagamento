import { get } from "@/lib/backend";
import { parseFilters } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";
import { dateTime } from "@/lib/util";

const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // impede que o Excel execute fórmulas
  return `"${s.replaceAll('"', '""')}"`;
};

export async function GET(req: Request) {
  const { query } = parseFilters(Object.fromEntries(new URL(req.url).searchParams));
  const { rows } = await get<PaymentsPage>(`/empresa/pagamentos?${query(10_000)}`);
  const lines = [
    ["Data", "Referência", "Referência gateway", "Email", "Integração", "Estado", "Montante", "Moeda", "Transação SISP", "Cartão", "Pago em"],
    ...rows.map((p) => [dateTime(p.createdAt), p.merchantRef, p.reference, p.email, p.clientName, p.status, p.amount.toFixed(2).replace(".", ","), p.currency, p.sispTransactionId, p.panMasked, p.paidAt ? dateTime(p.paidAt) : ""]),
  ];
  return new Response("\ufeff" + lines.map((l) => l.map(cell).join(";")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="movimentos.csv"', "Cache-Control": "no-store" },
  });
}
