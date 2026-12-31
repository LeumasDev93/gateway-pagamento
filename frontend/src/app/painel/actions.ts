"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/ActionForm";
import { send } from "@/lib/backend";

const pick = (d: FormData, ...keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(d.get(k) ?? "").trim()]));
const id = encodeURIComponent;

async function run(method: "POST" | "PUT", path: string, body?: unknown) {
  const result = await send(method, `/empresa/admin${path}`, body);
  revalidatePath("/painel", "layout");
  return result;
}

export async function createClient(_: ActionState, d: FormData) {
  return run("POST", "/integracoes", pick(d, "nome", "ambiente", "returnUrl", "webhookUrl"));
}
export async function updateClient(client: string, _: ActionState, d: FormData) {
  return run("PUT", `/integracoes/${id(client)}`, pick(d, "returnUrl", "webhookUrl"));
}
export async function toggleClient(client: string, active: boolean, _p: ActionState, _d: FormData) {
  return run("PUT", `/integracoes/${id(client)}/estado`, { active });
}
export async function rotateSecret(client: string, _p: ActionState, _d: FormData) {
  return run("POST", `/integracoes/${id(client)}/segredo`);
}
export async function saveSisp(environment: string, _: ActionState, d: FormData) {
  return run("PUT", `/sisp/${id(environment)}`, pick(d, "posId", "posAutCode", "merchantId", "initUrl", "language"));
}
export async function addUser(_: ActionState, d: FormData) {
  return run("POST", "/utilizadores", pick(d, "nome", "email", "perfil"));
}
export async function toggleUser(user: string, active: boolean, _p: ActionState, _d: FormData) {
  return run("PUT", `/utilizadores/${id(user)}/estado`, { active });
}
export async function resendWebhook(delivery: string, _p: ActionState, _d: FormData) {
  return run("POST", `/avisos/${id(delivery)}/reenviar`);
}
