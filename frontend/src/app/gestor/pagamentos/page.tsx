import { ActionForm } from "@/components/ActionForm";
import { Pager, PaymentFilters, PaymentsTable, SummaryCards } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";
import { refundPayment } from "../actions";

const CONFIRM = "O valor total é devolvido ao cartão do cliente. Não pode ser desfeito. Continuar?";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { raw, page, environment, pageQuery } = parseFilters(await searchParams);
  const [companies, data] = await Promise.all([get<{ id: string; name: string }[]>("/gestor/empresas"), get<PaymentsPage>(`/gestor/pagamentos?${pageQuery(true)}`)]);
  return (
    <>
      <h1 className="text-2xl font-semibold">Movimentos</h1>
      <PaymentFilters f={raw} env={environment} companies={companies} />
      <SummaryCards rows={data.totals} />
      <PaymentsTable
        rows={data.rows}
        showCompany
        action={(p) => p.status === "PAGO" && <ActionForm action={refundPayment.bind(null, p.reference)} submit="Reembolsar" pendingLabel="A abrir…" confirm={CONFIRM} secondary className="" />}
      />
      <Pager params={raw} page={page} more={data.more} />
    </>
  );
}
