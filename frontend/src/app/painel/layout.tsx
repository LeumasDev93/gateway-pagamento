import { Shell } from "@/components/ui";
import { requireCompany } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireCompany();
  const links: [string, string][] = [["/painel", "Resumo"], ["/painel/pagamentos", "Movimentos"]];
  if (user.role === "ADMIN") links.push(["/painel/sisp", "Credenciais SISP"], ["/painel/integracao", "Integração"], ["/painel/utilizadores", "Utilizadores"]);
  return <Shell user={user} title={user.companyName!} links={[...links, ["/docs", "Documentação da API"]]}>{children}</Shell>;
}
