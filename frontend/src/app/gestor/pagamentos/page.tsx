import { Pager, PaymentFilters, PaymentsTable, SummaryCards } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { raw, page, environment, pageQuery } = parseFilters(await searchParams);
  const [companies, data] = await Promise.all([get<{ id: string; name: string }[]>("/gestor/empresas"), get<PaymentsPage>(`/gestor/pagamentos?${pageQuery(true)}`)]);
  return (
    <>
      <h1 className="text-2xl font-semibold">Movimentos</h1>
      <PaymentFilters f={raw} env={environment} companies={companies} />
      <SummaryCards rows={data.totals} />
      <PaymentsTable rows={data.rows} showCompany />
      <Pager params={raw} page={page} more={data.more} />
    </>
  );
}
