"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/ActionForm";
import { call, clearSession, setSession } from "@/lib/backend";

async function enter(path: string, body: unknown): Promise<ActionState> {
  let res: Response;
  try {
    res = await call(path, "POST", body);
  } catch {
    return { error: "O servidor não está disponível. Tente de novo." };
  }
  if (res.status === 401) redirect("/entrar");
  const data = await res.json();
  if (!res.ok) return { error: data.error };
  await setSession(data.token);
  redirect("/");
}

export async function login(_: ActionState, d: FormData): Promise<ActionState> {
  return enter("/entrar", { email: d.get("email"), password: d.get("password") });
}

export async function changePassword(_: ActionState, d: FormData): Promise<ActionState> {
  if (d.get("nova") !== d.get("repetir")) return { error: "As palavras-passe não coincidem." };
  return enter("/conta/senha", { atual: d.get("atual"), nova: d.get("nova") });
}

export async function logout() {
  await call("/conta/sair", "POST").catch(() => null);
  await clearSession();
  redirect("/entrar");
}
