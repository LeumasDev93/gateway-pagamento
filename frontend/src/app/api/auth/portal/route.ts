import { NextResponse } from "next/server";
import { call } from "@/lib/backend";
import { ESTADO, irPara } from "@/lib/sso";

/** Começa a entrada do gestor no Portal 360. O estado liga o regresso a este browser. */
export async function GET() {
  const res = await call("/sso/iniciar", "POST").catch(() => null);
  if (!res?.ok) return irPara("/entrar?erro=indisponivel");
  const { url, estado } = await res.json();
  const r = NextResponse.redirect(url);
  r.headers.set("Cache-Control", "no-store");
  r.cookies.set(ESTADO, estado, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth", maxAge: 600 });
  return r;
}
