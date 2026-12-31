import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { StatusBadge } from "@/components/ui";
import { requireCompany } from "@/lib/auth";
import { get } from "@/lib/backend";
import type { Payment } from "@/lib/types";
import { dateTime, envLabel, isUuid, money } from "@/lib/util";
import { refundPayment, resendWebhook } from "../../actions";

const CONFIRM = "O valor total é devolvido ao cartão do cliente. Não pode ser desfeito. Continuar?";
const REFUND: Record<string, string> = { PENDENTE: "Por concluir", CONCLUIDO: "Concluído", FALHA: "Sem sucesso", CANCELADO: "Cancelado" };

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const user = await requireCompany();
  const { ref } = await params;
  if (!isUuid(ref)) notFound();
  const { payment: p, webhooks: hooks, refunds } = await get<{
    payment: Payment;
    refunds: { id: string; status: string; amount: number; message: string | null; userName: string | null; createdAt: string }[];
    webhooks: { id: string; event: string; status: string; attempts: number; lastError: string | null; createdAt: string }[];
  }>(`/empresa/pagamentos/${ref}`);
  const details: [string, React.ReactNode][] = [
    ["Mensagem", p.message],
    ["Ambiente", envLabel(p.environment) + (p.simulator ? " (simulador)" : "")],
    ["Referência do gateway", p.reference],
    ["Referência SISP", p.sispRef],
    ["Transação SISP", p.sispTransactionId],
    ["Cartão", p.panMasked],
    ["Cliente", p.email],
    ["Descrição", p.description],
    ["Integração", p.clientName],
    ["Criado em", dateTime(p.createdAt)],
    ["Pago em", p.paidAt ? dateTime(p.paidAt) : null],
    ["Reembolsado em", p.refundedAt ? dateTime(p.refundedAt) : null],
  ];
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">{p.merchantRef}</h1><StatusBadge status={p.status} />
        <span className="text-xl tabular-nums">{money(p.amount)}</span>
        {p.status === "PAGO" && <a className="btn-sec ml-auto" href={`/pagamento/recibo/${p.reference}`}>Ver recibo</a>}
        {p.status === "PAGO" && user.role === "ADMIN" && (
          <ActionForm action={refundPayment.bind(null, p.reference)} submit="Reembolsar" pendingLabel="A abrir…" confirm={CONFIRM} secondary className="" />
        )}
      </div>
      <dl className="card grid gap-4 text-sm sm:grid-cols-2">{details.map(([k, v]) => <div key={k}><dt className="text-suave">{k}</dt><dd className="break-words">{v || "—"}</dd></div>)}</dl>
      {refunds.length > 0 && (
        <section className="card">
          <h2 className="mb-3 text-lg font-semibold">Reembolsos</h2>
          <ul className="divide-y divide-linha text-sm">
            {refunds.map((r) => (
              <li key={r.id} className="py-2">{dateTime(r.createdAt)} · {money(r.amount)} · {REFUND[r.status] ?? r.status}{r.userName && ` · pedido por ${r.userName}`}{r.message && ` · ${r.message}`}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Avisos enviados à sua plataforma</h2>
        {!hooks.length && <p className="text-sm text-suave">Nenhum aviso para este pagamento.</p>}
        <ul className="divide-y divide-linha text-sm">
          {hooks.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{dateTime(h.createdAt)} · {h.event} · {h.status === "ENTREGUE" ? "Entregue" : h.status === "FALHOU" ? "Falhou" : "Em espera"} · {h.attempts} tentativa(s){h.lastError && ` · ${h.lastError}`}</span>
              {h.status !== "ENTREGUE" && user.role === "ADMIN" && <ActionForm action={resendWebhook.bind(null, h.id)} submit="Reenviar" secondary />}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
