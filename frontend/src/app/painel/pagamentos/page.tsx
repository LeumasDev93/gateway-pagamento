import { Pager, PaymentFilters, PaymentsTable, Topo } from "@/components/ui";
import { Aneis, Cartao, Saldo } from "@/components/Resumo";
import { get } from "@/lib/backend";
import { resumir } from "@/lib/resumo";
import { parseFilters, type Search } from "@/lib/filters";
import type { PaymentsPage } from "@/lib/types";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const { raw, page, environment, query, pageQuery } = parseFilters(await searchParams);
  const data = await get<PaymentsPage>(`/empresa/pagamentos?${pageQuery()}`);
  const r = resumir([], data.totals, 1, () => "");
  const filtrado = Boolean(raw.estado || raw.de || raw.ate || raw.q || raw.empresa);
  return (
    <>
      <Topo title="Movimentos"><a className="btn-sec" href={`/painel/exportar?${query(1)}`} download>Exportar CSV</a></Topo>
      <PaymentFilters f={raw} env={environment} />
      <div className="grid items-start gap-5 min-[1180px]:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
        <Saldo r={r} env={environment} titulo={filtrado ? "Recebido com estes filtros" : "Recebido no total"} />
        <Cartao titulo="Estatísticas dos pagamentos"><Aneis r={r} className="md:grid-cols-3" /></Cartao>
      </div>
      <PaymentsTable rows={data.rows} href="/painel/pagamentos" />
      <Pager params={raw} page={page} more={data.more} />
    </>
  );
}
