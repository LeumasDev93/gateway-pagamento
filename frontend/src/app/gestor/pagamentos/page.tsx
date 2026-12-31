import { ActionForm } from "@/components/ActionForm";
import { Pager, PaymentFilters, PaymentsTable, Topo } from "@/components/ui";
import { Aneis, Cartao, Saldo } from "@/components/Resumo";
import { get } from "@/lib/backend";
import { resumir } from "@/lib/resumo";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";
import { refundPayment } from "../actions";

const CONFIRM = "O valor total é devolvido ao cartão do cliente. Não pode ser desfeito. Continuar?";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { raw, page, environment, pageQuery } = parseFilters(await searchParams);
  const [companies, data] = await Promise.all([get<{ id: string; name: string }[]>("/gestor/empresas"), get<PaymentsPage>(`/gestor/pagamentos?${pageQuery(true)}`)]);
  const r = resumir([], data.totals, 1, () => "");
  const filtrado = Boolean(raw.estado || raw.de || raw.ate || raw.q || raw.empresa);
  return (
    <>
      <Topo title="Movimentos" />
      <PaymentFilters f={raw} env={environment} companies={companies} />
      <div className="grid items-start gap-5 min-[1180px]:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
        <Saldo r={r} env={environment} titulo={filtrado ? "Recebido com estes filtros" : "Recebido no total"} />
        <Cartao titulo="Estatísticas dos pagamentos"><Aneis r={r} className="md:grid-cols-3" /></Cartao>
      </div>
      <PaymentsTable
        rows={data.rows}
        showCompany
        action={(p) => p.status === "PAGO" && <ActionForm action={refundPayment.bind(null, p.reference)} submit="Reembolsar" pendingLabel="A abrir…" confirm={CONFIRM} secondary className="" />}
      />
      <Pager params={raw} page={page} more={data.more} />
    </>
  );
}
