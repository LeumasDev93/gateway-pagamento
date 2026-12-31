import Link from "next/link";
import { Shell } from "@/components/ui";
import { requireManager } from "@/lib/auth";
import { get } from "@/lib/backend";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireManager();
  const { url } = await get<{ url: string | null }>("/endereco");
  return (
    <Shell user={user} title="Gateway SISP" links={[["/gestor", "Resumo"], ["/gestor/empresas", "Empresas"], ["/gestor/pagamentos", "Movimentos"], ["/gestor/definicoes", "Definições"], ["/docs", "API"]]}>
      {!url && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          Falta definir o endereço público da API. Até lá, não é possível criar pagamentos. <Link href="/gestor/definicoes" className="ligacao">Definir agora</Link>
        </p>
      )}
      {children}
    </Shell>
  );
}
