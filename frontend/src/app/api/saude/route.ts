import { call } from "@/lib/backend";

/** Verificada pelo Portal 360. Sem a API e a base de dados, os painéis não servem para nada. */
export async function GET() {
  const ok = await call("/endereco").then((r) => r.ok, () => false);
  return Response.json({ estado: ok ? "ok" : "com problemas" }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
