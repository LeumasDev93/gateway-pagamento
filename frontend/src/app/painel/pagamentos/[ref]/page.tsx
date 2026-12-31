import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Ponto, Seccao, StatusBadge, Topo } from "@/components/ui";
import { requireCompany } from "@/lib/auth";
import { get } from "@/lib/backend";
import type { Payment } from "@/lib/types";
import { amount, dateTime, envLabel, isUuid, money } from "@/lib/util";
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
    ["Ambiente", envLabel(p.environment) + (p.simulator ? " (simulador)" : "")],
    ["Referência do gateway", p.reference],
    ["Referência SISP", p.sispRef],
    ["Transação SISP", p.sispTransactionId],
    ["Cartão", p.panMasked],
    ["Cliente", p.email],
    ["Descrição", p.description],
    ["Plataforma", p.clientName],
    ["Criado em", dateTime(p.createdAt)],
    ["Pago em", p.paidAt ? dateTime(p.paidAt) : null],
    ["Reembolsado em", p.refundedAt ? dateTime(p.refundedAt) : null],
  ];
  return (
    <>
      <Topo title={p.merchantRef} back={[`/painel/pagamentos?ambiente=${p.environment}`, "Movimentos"]}>
        {p.status === "PAGO" && (
          <div className="flex flex-wrap items-start gap-3">
            <a className="btn-sec" href={`/pagamento/recibo/${p.reference}`}>Ver recibo</a>
            {user.role === "ADMIN" && <ActionForm action={refundPayment.bind(null, p.reference)} submit="Reembolsar" pendingLabel="A abrir…" confirm={CONFIRM} secondary danger className="contents" />}
          </div>
        )}
      </Topo>
      <section className="grid overflow-hidden rounded-xl bg-marca text-white sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="p-6 sm:p-8">
          <p className="leading-none font-extrabold whitespace-nowrap tabular-nums"><span className="text-[clamp(2.25rem,4.6vw,3.5rem)]">{amount(p.amount)}</span> <span className="text-[clamp(1.125rem,2vw,1.5rem)] font-bold text-white/85">CVE</span></p>
          <p className="mt-4 text-white/85">{p.message || "À espera do pagamento do cliente."}</p>
        </div>
        <div className="flex items-center bg-marca-escura px-6 py-4 text-lg sm:px-10"><StatusBadge status={p.status} /></div>
      </section>
      <dl className="card grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">{details.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-suave">{k}</dt><dd className={`font-medium break-words ${v ? "" : "text-suave"}`}>{v || "—"}</dd></div>)}</dl>
      {refunds.length > 0 && (
        <Seccao title="Reembolsos">
          <ul className="divide-y divide-linha border-y border-linha text-[15px]">
            {refunds.map((r) => (
              <li key={r.id} className="py-3">{dateTime(r.createdAt)} · <strong>{money(r.amount)}</strong> · {REFUND[r.status] ?? r.status}{r.userName && ` · pedido por ${r.userName}`}{r.message && ` · ${r.message}`}</li>
            ))}
          </ul>
        </Seccao>
      )}
      <Seccao title="Avisos enviados à sua plataforma" intro="Os webhooks deste pagamento. Um aviso que falhou pode ser reenviado.">
        {!hooks.length && <p className="text-suave">Nenhum aviso para este pagamento.</p>}
        <ul className={`divide-y divide-linha text-[15px] ${hooks.length ? "border-y border-linha" : ""}`}>
          {hooks.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <span className="min-w-0"><Ponto ok={h.status === "ENTREGUE"}>{h.status === "ENTREGUE" ? "Entregue" : h.status === "FALHOU" ? "Falhou" : "Em espera"}</Ponto> · {h.event}<br /><span className="break-words text-suave">{dateTime(h.createdAt)} · {h.attempts === 1 ? "1 tentativa" : `${h.attempts} tentativas`}{h.lastError && ` · ${h.lastError}`}</span></span>
              {h.status !== "ENTREGUE" && user.role === "ADMIN" && <ActionForm action={resendWebhook.bind(null, h.id)} submit="Reenviar" secondary className="flex flex-wrap items-center justify-end gap-3" />}
            </li>
          ))}
        </ul>
      </Seccao>
    </>
  );
}
