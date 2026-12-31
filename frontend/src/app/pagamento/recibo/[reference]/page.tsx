import { notFound } from "next/navigation";
import { get } from "@/lib/backend";
import type { Payment } from "@/lib/types";
import { dateTime, isUuid, money } from "@/lib/util";

export const metadata = { title: "Recibo", robots: { index: false } };

/** Comprovativo do titular, com os dados exigidos na lista de validação do SISP. */
export default async function Recibo({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  if (!isUuid(reference)) notFound();
  const p = await get<Payment & { nif: string | null; phone: string | null; website: string | null; messageId: string | null }>(`/recibo/${reference}`);
  const rows: [string, string | null][] = [
    ["Descrição", p.description],
    ["Referência", p.merchantRef],
    ["Transação SISP", p.sispTransactionId],
    ["Autorização", p.messageId],
    ["Cartão", p.panMasked],
    ["Data", dateTime(p.paidAt)],
    ["NIF", p.nif],
    ["Loja", p.website],
    ["Apoio ao cliente", [p.email, p.phone].filter(Boolean).join(" · ")],
  ];
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <div className="card">
        {p.environment === "teste" && <p className="mb-3 rounded bg-amber-100 px-3 py-2 text-sm text-amber-900">Pagamento de teste, sem valor.</p>}
        <h1 className="text-xl font-semibold">{p.companyName}</h1>
        <p className="text-sm text-suave">Comprovativo de pagamento</p>
        <p className="my-4 text-3xl font-semibold tabular-nums">{money(p.amount)}</p>
        <dl className="space-y-2 text-sm">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-suave">{k}</dt><dd className="text-right break-words">{v}</dd></div>)}</dl>
      </div>
    </main>
  );
}
