import "server-only";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { ActionState } from "@/components/ActionForm";

const COOKIE = "gateway_sessao";

/** Pedido ao backend. A sessão e a PAINEL_KEY nunca chegam ao browser. */
export async function call(path: string, method = "GET", body?: unknown): Promise<Response> {
  const key = process.env.PAINEL_KEY;
  if (!key) throw new Error("PAINEL_KEY não está definida.");
  const h = await headers();
  const token = (await cookies()).get(COOKIE)?.value;
  // Endereço do painel, para o botão dos emails enviados pelo backend
  const host = h.get("host");
  const painel = host && /^[A-Za-z0-9.-]+(:\d+)?$/.test(host) ? `${h.get("x-forwarded-proto")?.split(",")[0] ?? (host.startsWith("localhost") ? "http" : "https")}://${host}` : null;
  return fetch(`${process.env.BACKEND_URL || "http://localhost:8080"}/interno${path}`, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
    headers: {
      "X-Painel-Key": key,
      "X-Cliente-IP": h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(painel && { "X-Painel-Url": painel }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/** Leitura para páginas: sem sessão vai para a entrada; inexistente mostra 404. */
export async function get<T>(path: string): Promise<T> {
  const res = await call(path);
  if (res.status === 401) redirect("/entrar");
  if (res.status === 403) redirect("/");
  if (res.status === 404 || res.status === 400) notFound();
  if (res.status === 503) redirect("/indisponivel");
  if (!res.ok) throw new Error(`O backend respondeu ${res.status}`);
  return res.json();
}

/** Alteração para server actions: devolve o resultado ou o erro para mostrar no formulário. */
export async function send(method: "POST" | "PUT", path: string, body: unknown = {}): Promise<ActionState> {
  let res: Response;
  try {
    res = await call(path, method, body);
  } catch {
    return { error: "O servidor não está disponível. Tente de novo." };
  }
  if (res.status === 401) redirect("/entrar");
  return res.json().catch(() => ({ error: "Resposta inesperada do servidor." }));
}

export async function setSession(token: string) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 12 * 3600 });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}
