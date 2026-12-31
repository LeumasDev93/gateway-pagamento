import Link from "next/link";
import { EnvTabs, PaymentsTable, SummaryCards, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { ambiente } = await searchParams;
  const { environment, query } = parseFilters({ ambiente });
  const data = await get<PaymentsPage>(`/empresa/pagamentos?${query(10)}`);
  return (
    <>
      <Topo title="Resumo"><EnvTabs base="/painel" env={environment} /></Topo>
      <SummaryCards rows={data.totals} env={environment} />
      <div className="flex items-baseline justify-between gap-4 pt-2"><h2>Últimos movimentos</h2>{data.rows.length > 0 && <Link className="ligacao" href={`/painel/pagamentos?ambiente=${environment}`}>Ver todos</Link>}</div>
      <PaymentsTable rows={data.rows} href="/painel/pagamentos" empty={environment === "teste" ? "Ainda não há pagamentos de teste." : "Ainda não há pagamentos em produção."} />
    </>
  );
}
