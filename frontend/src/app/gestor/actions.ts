"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/ActionForm";
import { send } from "@/lib/backend";

const pick = (d: FormData, ...keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(d.get(k) ?? "").trim()]));
const COMPANY = ["nome", "nif", "email", "telefone", "website"];

export async function saveSettings(_: ActionState, d: FormData) {
  const result = await send("PUT", "/gestor/definicoes", pick(d, "url"));
  revalidatePath("/gestor", "layout");
  return result;
}

export async function savePortal(_: ActionState, d: FormData) {
  const result = await send("PUT", "/gestor/portal", pick(d, "url", "appPainel", "appApi", "chavePainel", "chaveApi"));
  revalidatePath("/gestor", "layout");
  return result;
}

async function run(method: "POST" | "PUT", path: string, body?: unknown) {
  const result = await send(method, `/gestor/empresas${path}`, body);
  revalidatePath("/gestor", "layout");
  return result;
}
const id = encodeURIComponent;

export async function createCompany(_: ActionState, d: FormData) {
  return run("POST", "", { empresa: pick(d, ...COMPANY), ...pick(d, "adminNome", "adminEmail") });
}
export async function updateCompany(company: string, _: ActionState, d: FormData) {
  return run("PUT", `/${id(company)}`, pick(d, ...COMPANY));
}
export async function toggleCompany(company: string, active: boolean, _p: ActionState, _d: FormData) {
  return run("PUT", `/${id(company)}/estado`, { active });
}
export async function saveSisp(company: string, environment: string, _: ActionState, d: FormData) {
  return run("PUT", `/${id(company)}/sisp/${id(environment)}`, pick(d, "posId", "posAutCode", "merchantId", "initUrl", "language"));
}
export async function createClientFor(company: string, _: ActionState, d: FormData) {
  return run("POST", `/${id(company)}/integracoes`, pick(d, "nome", "ambiente", "returnUrl", "webhookUrl"));
}
export async function updateClientFor(company: string, client: string, _: ActionState, d: FormData) {
  return run("PUT", `/${id(company)}/integracoes/${id(client)}`, pick(d, "returnUrl", "webhookUrl"));
}
export async function toggleClientFor(company: string, client: string, active: boolean, _p: ActionState, _d: FormData) {
  return run("PUT", `/${id(company)}/integracoes/${id(client)}/estado`, { active });
}
export async function rotateSecretFor(company: string, client: string, _p: ActionState, _d: FormData) {
  return run("POST", `/${id(company)}/integracoes/${id(client)}/segredo`);
}
export async function resetPassword(company: string, user: string, _p: ActionState, _d: FormData) {
  return run("POST", `/${id(company)}/utilizadores/${id(user)}/senha`);
}
