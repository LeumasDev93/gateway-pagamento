import type { NextRequest } from "next/server";
import { call, setSession } from "@/lib/backend";
import { ESTADO, irPara } from "@/lib/sso";

/** Regresso do Portal 360. O código segue para o backend, que valida a identidade e abre a sessão. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code) return irPara("/entrar?erro=invalida");
  // Entrada pelo cartão do portal: vem sem estado, e um link malicioso podia trazer a conta de outra pessoa.
  // Esse código não se usa; começa-se aqui uma entrada normal, que o portal completa sem perguntar nada.
  if (!state) return irPara("/api/auth/portal");

  const esperado = req.cookies.get(ESTADO)?.value ?? "";
  const res = await call("/sso/entrar", "POST", { code, state, esperado }).catch(() => null);
  const erro = !res || res.status >= 500 ? "indisponivel" : ({ 403: "permissao", 409: "empresa", 429: "limite" }[res.status] ?? "invalida");
  if (res?.ok) await setSession((await res.json()).token);
  const r = irPara(res?.ok ? "/gestor" : `/entrar?erro=${erro}`);
  r.cookies.set(ESTADO, "", { path: "/api/auth", maxAge: 0 });
  return r;
}
