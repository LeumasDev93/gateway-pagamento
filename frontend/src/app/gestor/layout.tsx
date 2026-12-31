import { Shell } from "@/components/ui";
import { requireManager } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Shell user={await requireManager()} title="Gateway SISP" links={[["/gestor", "Resumo"], ["/gestor/empresas", "Empresas"], ["/gestor/pagamentos", "Movimentos"], ["/docs", "API"]]}>
      {children}
    </Shell>
  );
}
