import { Pager, PaymentFilters, PaymentsTable, SummaryCards, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { raw, page, environment, query, pageQuery } = parseFilters(await searchParams);
  const data = await get<PaymentsPage>(`/empresa/pagamentos?${pageQuery()}`);
  return (
    <>
      <Topo title="Movimentos"><a className="btn-sec" href={`/painel/exportar?${query(1)}`} download>Exportar CSV</a></Topo>
      <PaymentFilters f={raw} env={environment} />
      <SummaryCards rows={data.totals} env={environment} />
      <PaymentsTable rows={data.rows} href="/painel/pagamentos" />
      <Pager params={raw} page={page} more={data.more} />
    </>
  );
}
