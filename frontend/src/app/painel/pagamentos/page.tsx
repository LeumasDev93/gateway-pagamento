import { Pager, PaymentFilters, PaymentsTable, SummaryCards } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { raw, page, environment, query, pageQuery } = parseFilters(await searchParams);
  const data = await get<PaymentsPage>(`/empresa/pagamentos?${pageQuery()}`);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Movimentos</h1><a className="btn-sec" href={`/painel/exportar?${query(1)}`}>Exportar CSV</a></div>
      <PaymentFilters f={raw} env={environment} />
      <SummaryCards rows={data.totals} />
      <PaymentsTable rows={data.rows} href="/painel/pagamentos" />
      <Pager params={raw} page={page} more={data.more} />
    </>
  );
}
