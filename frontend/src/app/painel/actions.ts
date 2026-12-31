"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
export async function deleteClient(client: string, _p: ActionState, _d: FormData) {
  return run("POST", `/integracoes/${id(client)}/eliminar`);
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

/** Pede o reembolso e leva o browser à página do gateway que abre o SISP. */
async function refundAt(path: string): Promise<ActionState> {
  const result = (await send("POST", path)) as ActionState & { url?: string };
  if (result?.url) redirect(result.url);
  return result?.error ? result : { error: "Não foi possível pedir o reembolso." };
}
export async function refundPayment(ref: string, _p: ActionState, _d: FormData) {
  return refundAt(`/empresa/admin/pagamentos/${id(ref)}/reembolso`);
}
