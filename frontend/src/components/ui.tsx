import Link from "next/link";
import { logout } from "@/app/actions";
import type { User } from "@/lib/auth";
import type { Payment } from "@/lib/types";
import { dateTime, envLabel, money, STATUSES, type Environment, type PaymentStatus } from "@/lib/util";

export function Shell({ user, title, links, children }: { user: User; title: string; links: [string, string][]; children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-linha bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <strong>{title}</strong>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {links.map(([href, label]) => (
              <Link key={href} href={href} className="ligacao">{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {user.sso ? <span className="text-suave">{user.name}</span> : <Link href="/senha" className="text-suave hover:underline">{user.name}</Link>}
            <form action={logout}><button className="btn-sec">Sair</button></form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">{children}</main>
    </>
  );
}

export function Field({ label, name, hint, ...props }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="rotulo">
      {label}
      <input name={name} className="campo font-normal" {...props} />
      {hint && <span className="mt-1 block text-xs font-normal text-suave">{hint}</span>}
    </label>
  );
}

const COLORS: Record<PaymentStatus, string> = {
  PAGO: "bg-green-100 text-green-900",
  PENDENTE: "bg-amber-100 text-amber-900",
  FALHA: "bg-red-100 text-red-900",
  CANCELADO: "bg-slate-200 text-slate-800",
  EXPIRADO: "bg-slate-200 text-slate-800",
  REEMBOLSADO: "bg-violet-100 text-violet-900",
};
export const LABELS: Record<PaymentStatus, string> = { PAGO: "Pago", PENDENTE: "Pendente", FALHA: "Falhou", CANCELADO: "Cancelado", EXPIRADO: "Expirado", REEMBOLSADO: "Reembolsado" };

export const StatusBadge = ({ status }: { status: PaymentStatus }) => <span className={`rounded px-2 py-0.5 text-xs font-medium ${COLORS[status]}`}>{LABELS[status]}</span>;

export function EnvTabs({ base, env }: { base: string; env: Environment }) {
  return (
    <div className="flex gap-2">
      {(["producao", "teste"] as const).map((e) => (
        <Link key={e} href={`${base}?ambiente=${e}`} aria-current={env === e ? "page" : undefined} className={env === e ? "btn" : "btn-sec"}>{envLabel(e)}</Link>
      ))}
    </div>
  );
}

export function SummaryCards({ rows }: { rows: { status: PaymentStatus; count: number; total: number }[] }) {
  const get = (s: PaymentStatus) => rows.find((r) => r.status === s) ?? { count: 0, total: 0 };
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {(["PAGO", "PENDENTE", "FALHA", "CANCELADO"] as const).map((s) => (
        <div key={s} className="card">
          <p className="text-sm text-suave">{LABELS[s]}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{money(get(s).total)}</p>
          <p className="text-sm text-suave">{get(s).count} pagamentos</p>
        </div>
      ))}
    </div>
  );
}

export function PaymentFilters({ f, env, companies }: { f: Record<string, string | undefined>; env: Environment; companies?: { id: string; name: string }[] }) {
  return (
    <form className="card grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <label className="rotulo">Ambiente
        <select name="ambiente" defaultValue={env} className="campo font-normal"><option value="producao">Produção</option><option value="teste">Teste</option></select>
      </label>
      {companies && (
        <label className="rotulo">Empresa
          <select name="empresa" defaultValue={f.empresa ?? ""} className="campo font-normal"><option value="">Todas</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
      )}
      <label className="rotulo">Estado
        <select name="estado" defaultValue={f.estado ?? ""} className="campo font-normal"><option value="">Todos</option>{STATUSES.map((s) => <option key={s} value={s}>{LABELS[s]}</option>)}</select>
      </label>
      <Field label="De" name="de" type="date" defaultValue={f.de} />
      <Field label="Até" name="ate" type="date" defaultValue={f.ate} />
      <Field label="Procurar" name="q" defaultValue={f.q} placeholder="Referência ou email" />
      <div className="flex items-end"><button className="btn">Filtrar</button></div>
    </form>
  );
}

export function PaymentsTable({ rows, href, showCompany, action }: { rows: Payment[]; href?: string; showCompany?: boolean; action?: (p: Payment) => React.ReactNode }) {
  if (!rows.length) return <p className="card text-sm text-suave">Ainda não há pagamentos com estes critérios.</p>;
  return (
    <div className="card overflow-x-auto p-0">
      <table className="tabela">
        <thead><tr><th>Data</th>{showCompany && <th>Empresa</th>}<th>Referência</th><th>Cliente</th><th>Integração</th><th>Estado</th><th className="text-right">Montante</th>{action && <th />}</tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.reference}>
              <td className="whitespace-nowrap">{dateTime(p.createdAt)}</td>
              {showCompany && <td>{p.companyName}</td>}
              <td>{href ? <Link className="ligacao" href={`${href}/${p.reference}`}>{p.merchantRef}</Link> : p.merchantRef}</td>
              <td>{p.email}</td>
              <td>{p.clientName}</td>
              <td><StatusBadge status={p.status} /></td>
              <td className="text-right whitespace-nowrap tabular-nums">{money(p.amount)}</td>
              {action && <td className="text-right">{action(p)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ params, page, more }: { params: Record<string, string | undefined>; page: number; more: boolean }) {
  const link = (n: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1]))), pagina: String(n) })}`;
  return (
    <div className="flex gap-2">
      {page > 1 && <Link className="btn-sec" href={link(page - 1)}>Anteriores</Link>}
      {more && <Link className="btn-sec" href={link(page + 1)}>Seguintes</Link>}
    </div>
  );
}
