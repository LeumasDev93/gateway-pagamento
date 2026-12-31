import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { call } from "./backend";

export type User = { id: string; companyId: string | null; companyName: string | null; role: "GESTOR" | "ADMIN" | "LEITURA"; name: string; email: string; mustChange: boolean; sso: boolean };

/** As permissões são verificadas no backend; aqui só se escolhe que ecrã mostrar. */
export const getUser = cache(async (): Promise<User | null> => {
  const res = await call("/conta");
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`O backend respondeu ${res.status}`);
  return res.json();
});

export async function requireUser(): Promise<User> {
  const user = await getUser();
  if (!user) redirect("/entrar");
  if (user.mustChange) redirect("/senha");
  return user;
}

export async function requireManager() {
  const user = await requireUser();
  if (user.role !== "GESTOR") redirect("/painel");
  return user;
}

export async function requireCompany() {
  const user = await requireUser();
  if (!user.companyId) redirect("/gestor");
  return user;
}

export async function requireCompanyAdmin() {
  const user = await requireCompany();
  if (user.role !== "ADMIN") redirect("/painel");
  return user;
}
