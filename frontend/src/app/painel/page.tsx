import { Resumo } from "@/components/Resumo";
import type { Search } from "@/lib/filters";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return <Resumo base="/painel" api="/empresa/pagamentos" search={await searchParams} />;
}
