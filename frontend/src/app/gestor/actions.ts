"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/ActionForm";
import { send } from "@/lib/backend";

const pick = (d: FormData, ...keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(d.get(k) ?? "").trim()]));
const COMPANY = ["nome", "nif", "email", "telefone", "website"];
const id = encodeURIComponent;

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

export async function saveEmail(_: ActionState, d: FormData) {
  const result = await send("PUT", "/gestor/email", pick(d, "remetente", "chave"));
  revalidatePath("/gestor", "layout");
  return result;
}

export async function testEmail(_p: ActionState, _d: FormData) {
  return send("POST", "/gestor/email/teste");
}

async function run(method: "POST" | "PUT", path: string, body?: unknown) {
  const result = await send(method, `/gestor/empresas${path}`, body);
  revalidatePath("/gestor", "layout");
  return result;
}

/** Lê a imagem escolhida e devolve-a em base64, ou um erro para mostrar. Sem ficheiro devolve vazio. */
async function imagem(d: FormData): Promise<{ dados: string } | { error: string }> {
  const f = d.get("logo");
  if (!(f instanceof File) || !f.size) return { dados: "" };
  if (f.size > 300 * 1024) return { error: "O logótipo não pode ter mais de 300 KB." };
  return { dados: Buffer.from(await f.arrayBuffer()).toString("base64") };
}

export async function createCompany(_: ActionState, d: FormData) {
  const logo = await imagem(d);
  if ("error" in logo) return logo;
  return run("POST", "", { empresa: pick(d, ...COMPANY), ...pick(d, "adminNome", "adminEmail"), logo: logo.dados });
}
export async function saveLogo(company: string, _: ActionState, d: FormData) {
  const logo = await imagem(d);
  if ("error" in logo) return logo;
  if (!logo.dados) return { error: "Escolha primeiro uma imagem." };
  return run("PUT", `/${id(company)}/logo`, logo);
}
export async function removeLogo(company: string, _p: ActionState, _d: FormData) {
  return run("POST", `/${id(company)}/logo/remover`);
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
export async function deleteClientFor(company: string, client: string, _p: ActionState, _d: FormData) {
  return run("POST", `/${id(company)}/integracoes/${id(client)}/eliminar`);
}
export async function rotateSecretFor(company: string, client: string, _p: ActionState, _d: FormData) {
  return run("POST", `/${id(company)}/integracoes/${id(client)}/segredo`);
}
export async function resetPassword(company: string, user: string, _p: ActionState, _d: FormData) {
  return run("POST", `/${id(company)}/utilizadores/${id(user)}/senha`);
}

/** Pede o reembolso e leva o browser à página do gateway que abre o SISP. */
async function refundAt(path: string): Promise<ActionState> {
  const result = (await send("POST", path)) as ActionState & { url?: string };
  if (result?.url) redirect(result.url);
  return result?.error ? result : { error: "Não foi possível pedir o reembolso." };
}
export async function refundPayment(ref: string, _p: ActionState, _d: FormData) {
  return refundAt(`/gestor/pagamentos/${encodeURIComponent(ref)}/reembolso`);
}
