import { isUuid, STATUSES, type Environment } from "./util";

export type Search = Record<string, string | string[] | undefined>;
export const PAGE_SIZE = 50;
const date = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);

/** Valida os filtros do endereço e prepara o pedido ao backend. */
export function parseFilters(search: Search) {
  const raw: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(search)) raw[k] = Array.isArray(v) ? v[0] : v;
  const environment: Environment = raw.ambiente === "teste" ? "teste" : "producao";
  const page = Math.min(100_000, Math.max(1, Math.trunc(Number(raw.pagina)) || 1));
  const query = (limit: number, offset = 0, withCompany = false) => {
    const q = new URLSearchParams({ ambiente: environment, limit: String(limit), offset: String(offset) });
    const values = { estado: STATUSES.find((s) => s === raw.estado), de: date(raw.de), ate: date(raw.ate), q: raw.q?.trim().slice(0, 100), empresa: withCompany && raw.empresa && isUuid(raw.empresa) ? raw.empresa : undefined };
    for (const [k, v] of Object.entries(values)) if (v) q.set(k, v);
    return q.toString();
  };
  return { raw, page, environment, query, pageQuery: (withCompany = false) => query(PAGE_SIZE, (page - 1) * PAGE_SIZE, withCompany) };
}
