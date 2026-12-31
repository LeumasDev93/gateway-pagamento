import "server-only";
import { NextResponse } from "next/server";

export const ESTADO = "gateway_sso";

/** Endereço relativo: atrás do proxy, o Next não sabe o domínio público. */
export function irPara(caminho: string) {
  return new NextResponse(null, { status: 302, headers: { Location: caminho, "Cache-Control": "no-store" } });
}
