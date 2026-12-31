import { EnvTabs, PaymentsTable, SummaryCards } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { ambiente } = await searchParams;
  const { environment, query } = parseFilters({ ambiente });
  const data = await get<PaymentsPage>(`/gestor/pagamentos?${query(10)}`);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Resumo de todas as empresas</h1><EnvTabs base="/gestor" env={environment} /></div>
      <SummaryCards rows={data.totals} />
      <h2 className="text-lg font-semibold">Últimos movimentos</h2>
      <PaymentsTable rows={data.rows} showCompany />
    </>
  );
}
