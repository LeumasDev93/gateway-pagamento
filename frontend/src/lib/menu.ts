import type { User } from "./auth";

export const PAPEL: Record<User["role"], string> = { GESTOR: "Gestor do gateway", ADMIN: "Administrador", LEITURA: "Só leitura" };

/** O menu de cada utilizador, igual nos painéis e no perfil. */
export function menu(user: User): { title: string; links: [string, string][] } {
  if (user.role === "GESTOR")
    return { title: "Gateway SISP", links: [["/gestor", "Resumo"], ["/gestor/empresas", "Empresas"], ["/gestor/pagamentos", "Movimentos"], ["/gestor/definicoes", "Definições"], ["/docs", "Documentação da API"]] };
  const links: [string, string][] = [["/painel", "Resumo"], ["/painel/pagamentos", "Movimentos"]];
  if (user.role === "ADMIN") links.push(["/painel/sisp", "Credenciais SISP"], ["/painel/integracao", "Integração"], ["/painel/utilizadores", "Utilizadores"]);
  return { title: user.companyName ?? "Gateway SISP", links: [...links, ["/docs", "Documentação da API"]] };
}
