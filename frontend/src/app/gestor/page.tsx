import { Resumo } from "@/components/Resumo";
import type { Search } from "@/lib/filters";

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  return <Resumo base="/gestor" api="/gestor/pagamentos" search={await searchParams} gestor />;
}
