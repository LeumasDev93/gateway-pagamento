import { isUuid } from "@/lib/util";

/** Logótipo de uma empresa, pedido ao backend. É público: é o mesmo que aparece no checkout. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new Response(null, { status: 404 });
  const conhecido = req.headers.get("if-none-match");
  const r = await fetch(`${process.env.BACKEND_URL || "http://localhost:8080"}/logos/${id}`, { cache: "no-store", signal: AbortSignal.timeout(10_000), headers: conhecido ? { "If-None-Match": conhecido } : {} }).catch(() => null);
  if (!r || (r.status !== 200 && r.status !== 304)) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const headers = new Headers({ "Cache-Control": "public, max-age=0, must-revalidate", "X-Content-Type-Options": "nosniff" });
  for (const h of ["content-type", "etag"]) if (r.headers.get(h)) headers.set(h, r.headers.get(h)!);
  return new Response(r.status === 304 ? null : r.body, { status: r.status, headers });
}
