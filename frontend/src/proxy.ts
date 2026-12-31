import { NextResponse, type NextRequest } from "next/server";
import { recusar } from "@/lib/monitor360";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Manutenção e endpoints bloqueados no Portal 360. Lê só a memória: não faz pedidos. */
export function proxy(req: NextRequest) {
  const mensagem = recusar(req.method, req.nextUrl.pathname);
  if (!mensagem) return NextResponse.next();
  return new NextResponse(
    `<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Serviço indisponível</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#eff4f4;color:#14212b}main{max-width:380px;margin:16px;padding:28px;background:#fff;border:1px solid #d3dcdf;border-top:4px solid #0b5c73;border-radius:12px}h1{font-size:22px;font-weight:800;margin:0 0 8px}p{margin:0;line-height:1.5}</style></head>
<body><main><h1>Serviço indisponível</h1><p>${esc(mensagem)}</p></main></body></html>`,
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "120", "Cache-Control": "no-store" } },
  );
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|apple-icon\\.png).*)"] };
