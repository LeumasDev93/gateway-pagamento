import Link from "next/link";
import { logout } from "@/app/actions";
import { Marca } from "./Marca";
import { NavLinks } from "./NavLinks";
import type { User } from "@/lib/auth";
import type { Payment } from "@/lib/types";
import { dateTime, envLabel, money, STATUSES, type Environment, type PaymentStatus } from "@/lib/util";

export function Shell({ user, title, links, children }: { user: User; title: string; links: [string, string][]; children: React.ReactNode }) {
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <header className="bg-marca-escura text-white print:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:py-6">
        <div className="flex items-center gap-3 px-4 pt-3 lg:px-6 lg:pt-0">
          <Marca className="h-9 w-9 shrink-0" />
          <strong className="min-w-0 text-lg leading-tight break-words">{title}</strong>
        </div>
        <nav className="flex gap-1 overflow-x-auto [scrollbar-width:none] px-2 py-3 lg:mt-6 lg:flex-1 lg:flex-col lg:overflow-visible lg:px-3 lg:py-0"><NavLinks links={links} /></nav>
        <div className="flex items-center justify-between gap-3 border-t border-white/15 px-5 py-2 text-sm lg:px-6 lg:pt-4 lg:pb-0">
          <Link href="/senha" title="Mudar palavra-passe" className="min-w-0 truncate py-2 hover:underline">{user.name}</Link>
          <form action={logout}><button className="cursor-pointer rounded-md px-2 py-2 font-semibold hover:bg-white/10">Sair</button></form>
        </div>
      </header>
      <main className="painel mx-auto w-full max-w-6xl min-w-0 space-y-8 px-4 py-7 sm:px-8 lg:py-10">{children}</main>
    </div>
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

const DOTS: Record<PaymentStatus, string> = { PAGO: "bg-green-600", PENDENTE: "bg-ouro", FALHA: "bg-red-600", CANCELADO: "bg-slate-500", EXPIRADO: "bg-slate-300" };
export const LABELS: Record<PaymentStatus, string> = { PAGO: "Pago", PENDENTE: "Pendente", FALHA: "Falhou", CANCELADO: "Cancelado", EXPIRADO: "Expirado" };

export const StatusBadge = ({ status }: { status: PaymentStatus }) => (
  <span className="inline-flex items-center gap-2 font-medium whitespace-nowrap"><i className={`h-2.5 w-2.5 rounded-full ${DOTS[status]}`} />{LABELS[status]}</span>
);

export const EnvTag = ({ env }: { env: string }) => <span className={`rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${env === "teste" ? "bg-ouro/30 text-[#5c3d00]" : "bg-green-100 text-green-900"}`}>{envLabel(env)}</span>;

/** Título da página com as ações ao lado. */
export function Topo({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"><h1 className="min-w-0 break-words">{title}</h1>{children}</div>;
}

/** Formulário que só abre quando é preciso. */
export function Abrir({ label, open, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="card group">
      <summary className="-m-5 cursor-pointer list-none rounded-xl p-5 text-lg font-bold text-marca outline-offset-[-3px] hover:bg-fundo focus-visible:outline-3 focus-visible:outline-marca [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="mr-2 inline-block w-4 text-center group-open:rotate-45">+</span>{label}
      </summary>
      <div className="mt-7">{children}</div>
    </details>
  );
}

export function EnvTabs({ base, env }: { base: string; env: Environment }) {
  return (
    <div className="flex rounded-lg bg-fundo p-1">
      {(["producao", "teste"] as const).map((e) => (
        <Link key={e} href={`${base}?ambiente=${e}`} aria-current={env === e ? "page" : undefined}
          className="rounded-md px-4 py-2 text-sm font-semibold text-suave hover:text-tinta aria-[current=page]:bg-white aria-[current=page]:text-tinta aria-[current=page]:shadow-sm">{envLabel(e)}</Link>
      ))}
    </div>
  );
}

/** Totais do período: o recebido em destaque e a repartição por estado. */
export function SummaryCards({ rows, env }: { rows: { status: PaymentStatus; count: number; total: number }[]; env: Environment }) {
  const get = (s: PaymentStatus) => rows.find((r) => r.status === s) ?? { count: 0, total: 0 };
  const all = rows.reduce((n, r) => n + r.count, 0);
  const paid = get("PAGO");
  return (
    <section aria-label="Totais" className="grid overflow-hidden rounded-xl bg-marca text-white md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <p className="font-medium">{env === "teste" ? "Recebido em teste, sem valor real" : "Recebido"}</p>
        <p className="mt-2 text-[clamp(2.25rem,5.2vw,3.75rem)] leading-none font-extrabold tabular-nums">{money(paid.total)}</p>
        <p className="mt-4 text-white/85">{paid.count === 1 ? "1 pagamento" : `${paid.count} pagamentos`} de {all} {all === 1 ? "criado" : "criados"}</p>
      </div>
      <dl className="grid content-center gap-3.5 bg-marca-escura p-6 text-[15px] sm:p-8">
        {(["PAGO", "PENDENTE", "FALHA", "CANCELADO", "EXPIRADO"] as const).map((s) => {
          const { count, total } = get(s);
          return (
            <div key={s} className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3">
              <dt>{LABELS[s]}</dt>
              <dd className="h-2.5 rounded-full bg-white/15"><i className={`block h-full rounded-full ${s === "PAGO" ? "bg-ouro" : "bg-white/75"}`} style={{ width: `${all ? (count / all) * 100 : 0}%` }} /></dd>
              <dd className="min-w-28 text-right tabular-nums"><strong>{count}</strong> · {money(total)}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function PaymentFilters({ f, env, companies }: { f: Record<string, string | undefined>; env: Environment; companies?: { id: string; name: string }[] }) {
  return (
    <form className={`grid grid-cols-2 items-end gap-3 rounded-xl bg-fundo p-4 sm:grid-cols-3 ${companies ? "xl:grid-cols-7" : "xl:grid-cols-6"}`}>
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
      <button className="btn h-[42px]">Filtrar</button>
    </form>
  );
}

export function PaymentsTable({ rows, href, showCompany }: { rows: Payment[]; href?: string; showCompany?: boolean }) {
  if (!rows.length) return <p className="rounded-xl bg-fundo px-5 py-10 text-center text-suave">Ainda não há pagamentos com estes critérios.</p>;
  const ref = (p: Payment) => (href ? <Link className="ligacao" href={`${href}/${p.reference}`}>{p.merchantRef}</Link> : p.merchantRef);
  return (
    <>
      <ul className="divide-y divide-linha border-y border-linha md:hidden">
        {rows.map((p) => (
          <li key={p.reference} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3.5">
            <span className="font-semibold break-words">{ref(p)}</span>
            <strong className="text-right tabular-nums">{money(p.amount)}</strong>
            <span className="text-sm break-words text-suave">{showCompany && <>{p.companyName}<br /></>}{p.email}<br />{dateTime(p.createdAt)}</span>
            <span className="text-right text-sm"><StatusBadge status={p.status} /></span>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto md:block">
        <table className="tabela">
          <thead><tr><th>Referência</th>{showCompany && <th>Empresa</th>}<th>Cliente</th><th className="hidden xl:table-cell">Integração</th><th>Data</th><th>Estado</th><th className="text-right">Montante</th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.reference}>
                <td className="font-semibold whitespace-nowrap">{ref(p)}</td>
                {showCompany && <td>{p.companyName}</td>}
                <td className="break-all">{p.email}</td>
                <td className="hidden xl:table-cell">{p.clientName}</td>
                <td className="whitespace-nowrap tabular-nums">{dateTime(p.createdAt)}</td>
                <td><StatusBadge status={p.status} /></td>
                <td className="text-right font-bold whitespace-nowrap tabular-nums">{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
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
