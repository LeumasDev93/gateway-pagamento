export type Environment = "teste" | "producao";
export type PaymentStatus = "PENDENTE" | "PAGO" | "CANCELADO" | "EXPIRADO" | "FALHA" | "REEMBOLSADO";
export const STATUSES: PaymentStatus[] = ["PENDENTE", "PAGO", "CANCELADO", "EXPIRADO", "FALHA", "REEMBOLSADO"];

export const isUuid = (v: string) => /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
export const envLabel = (e: string) => (e === "producao" ? "Produção" : "Teste");
export const amount = (v: number) => new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 2, minimumFractionDigits: Number.isInteger(v) ? 0 : 2, useGrouping: "always" }).format(v);
export const money = (v: number) => `${amount(v)} CVE`;
export const dateTime = (v: Date | string | null) =>
  v ? new Date(v).toLocaleString("pt-PT", { timeZone: "Atlantic/Cape_Verde", dateStyle: "short", timeStyle: "short" }) : "—";