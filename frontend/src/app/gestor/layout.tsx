import Link from "next/link";
import { Aviso } from "@/components/Aviso";
import { Shell } from "@/components/ui";
import { requireManager } from "@/lib/auth";
import { get } from "@/lib/backend";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireManager();
  const { url } = await get<{ url: string | null }>("/endereco");
  return (
    <Shell user={user} title="Gateway SISP" links={[["/gestor", "Resumo"], ["/gestor/empresas", "Empresas"], ["/gestor/pagamentos", "Movimentos"], ["/gestor/definicoes", "Definições"], ["/docs", "Documentação da API"]]}>
      {!url && (
        <Aviso tom="atencao">
          Falta definir o endereço público da API. Até lá, não é possível criar pagamentos. <Link href="/gestor/definicoes" className="ligacao">Definir agora</Link>
        </Aviso>
      )}
      {children}
    </Shell>
  );
}
