import { notFound } from "next/navigation";
import { Imprimir } from "@/components/Imprimir";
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
    ["Data", dateTime(p.paidAt)],
    ["Cartão", p.panMasked],
    ["Transação SISP", p.sispTransactionId],
    ["Autorização", p.messageId],
    ["NIF", p.nif],
    ["Loja", p.website],
    ["Apoio ao cliente", [p.email, p.phone].filter(Boolean).join(" · ")],
  ];
  return (
    <main className="min-h-dvh bg-fundo px-4 py-8 sm:py-14 print:bg-white print:py-0">
      <div className="mx-auto max-w-md">
        <article className="overflow-hidden rounded-xl bg-white shadow-sm print:shadow-none">
          {p.environment === "teste" && <p className="bg-ouro/30 px-6 py-2.5 text-sm font-semibold text-[#5c3d00]">Pagamento de teste, sem valor.</p>}
          <header className="bg-marca px-6 py-7 text-white print:bg-white print:text-tinta">
            <h1 className="text-xl font-bold break-words">{p.companyName}</h1>
            <p className="mt-5 text-sm">Pagamento recebido</p>
            <p className="mt-1 text-5xl leading-none font-extrabold tabular-nums">{money(p.amount)}</p>
          </header>
          <dl className="divide-y divide-linha px-6 text-[15px]">
            {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3"><dt className="text-suave">{k}</dt><dd className="min-w-0 text-right font-medium break-words">{v}</dd></div>)}
          </dl>
          <p className="px-6 pt-2 pb-6 text-sm text-suave">Comprovativo de pagamento por cartão, processado pela rede Vinti4.</p>
        </article>
        <div className="mt-5 text-center"><Imprimir /></div>
      </div>
    </main>
  );
}
