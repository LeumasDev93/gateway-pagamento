import Link from "next/link";
import { EnvTabs, PaymentsTable, SummaryCards, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { ambiente } = await searchParams;
  const { environment, query } = parseFilters({ ambiente });
  const data = await get<PaymentsPage>(`/gestor/pagamentos?${query(10)}`);
  return (
    <>
      <Topo title="Resumo de todas as empresas"><EnvTabs base="/gestor" env={environment} /></Topo>
      <SummaryCards rows={data.totals} env={environment} />
      <div className="flex items-baseline justify-between gap-4 pt-2"><h2>Últimos movimentos</h2>{data.rows.length > 0 && <Link className="ligacao" href={`/gestor/pagamentos?ambiente=${environment}`}>Ver todos</Link>}</div>
      <PaymentsTable rows={data.rows} showCompany empty={environment === "teste" ? "Ainda não há pagamentos de teste." : "Ainda não há pagamentos em produção."} />
    </>
  );
}
