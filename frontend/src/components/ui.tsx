import Link from "next/link";
import { logout } from "@/app/actions";
import { Avatar } from "./Avatar";
import { Data, Select } from "./Campos";
import { Marca } from "./Marca";
import { NavLinks } from "./NavLinks";
import type { User } from "@/lib/auth";
import { PAPEL } from "@/lib/menu";
import type { Payment } from "@/lib/types";
import { amount, dateTime, envLabel, money, STATUSES, type Environment, type PaymentStatus } from "@/lib/util";

export function Shell({ user, title, links, children }: { user: User; title: string; links: [string, string][]; children: React.ReactNode }) {
  const sair = "cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold text-white/85 hover:bg-white/10 hover:text-white";
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <header className="escuro relative z-20 bg-tinta text-white print:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:py-5">
        <div className="flex items-center gap-3 px-4 pt-3 lg:px-5 lg:pt-0 lg:pb-6">
          <Marca className="h-9 w-9 shrink-0" />
          <strong className="min-w-0 flex-1 truncate text-lg leading-tight lg:break-words lg:whitespace-normal" title={title}>{title}</strong>
          <Link href="/perfil" aria-label={`Perfil de ${user.name}`} className="rounded-full lg:hidden"><Avatar nome={user.name} className="h-9 w-9 text-xs" /></Link>
          <form action={logout} className="-mr-2 lg:hidden"><button className={sair}>Sair</button></form>
        </div>
        {/* No telemóvel o menu desliza para o lado: a sombra à direita mostra que há mais */}
        <div className="relative lg:flex-1 lg:overflow-y-auto">
          <p className="hidden px-6 pb-2 text-xs font-bold tracking-wide text-white/55 uppercase lg:block">Menu</p>
          <nav aria-label="Menu" className="flex gap-1 overflow-x-auto px-3 py-3 pr-10 [scrollbar-width:none] lg:flex-col lg:overflow-visible lg:py-0 lg:pr-3"><NavLinks links={links} /></nav>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-tinta to-transparent lg:hidden" />
        </div>
        <div className="mx-3 mt-4 hidden items-center gap-1 rounded-xl bg-white/8 p-1.5 lg:flex">
          <Link href="/perfil" title="Ver o meu perfil" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 hover:bg-white/10">
            <Avatar nome={user.name} />
            <span className="min-w-0"><span className="block truncate text-sm font-bold">{user.name}</span><span className="block truncate text-xs text-white/70">{PAPEL[user.role]}</span></span>
          </Link>
          <form action={logout}><button className={sair}>Sair</button></form>
        </div>
      </header>
      <main className="painel w-full min-w-0 space-y-6 bg-fundo px-4 py-7 sm:px-8 lg:py-9 2xl:px-12">{children}</main>
    </div>
  );
}

export function Field({ label, name, hint, optional, ...props }: { label: string; name: string; hint?: string; optional?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="rotulo">
      {label}{optional && <span className="font-normal text-suave"> (opcional)</span>}
      <input name={name} className="campo font-normal" {...props} />
      {hint && <span className="ajuda">{hint}</span>}
    </label>
  );
}

export { Select };

/** Bloco com título, explicação curta e conteúdo. */
export function Seccao({ title, intro, aside, children, className = "" }: { title: React.ReactNode; intro?: React.ReactNode; aside?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1">{title}</h2>
          {intro && <p className="mt-1.5 max-w-2xl text-[15px] text-suave">{intro}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

const DOTS: Record<PaymentStatus, string> = { PAGO: "bg-green-600", PENDENTE: "bg-ouro", FALHA: "bg-red-600", CANCELADO: "bg-slate-500", EXPIRADO: "bg-slate-400", REEMBOLSADO: "bg-violet-600" };
export const LABELS: Record<PaymentStatus, string> = { PAGO: "Pago", PENDENTE: "Pendente", FALHA: "Falhou", CANCELADO: "Cancelado", EXPIRADO: "Expirado", REEMBOLSADO: "Reembolsado" };

export const StatusBadge = ({ status }: { status: PaymentStatus }) => (
  <span className="inline-flex items-center gap-2 font-medium whitespace-nowrap"><i className={`h-2.5 w-2.5 rounded-full ${DOTS[status]}`} />{LABELS[status]}</span>
);

export const EnvTag = ({ env }: { env: string }) => <span className={`etiqueta ${env === "teste" ? "bg-ouro/30 text-[#5c3d00]" : "bg-green-100 text-green-900"}`}>{envLabel(env)}</span>;

/** Título da página com as ações ao lado e, se for uma ficha, o caminho de volta. */
export function Topo({ title, back, children }: { title: React.ReactNode; back?: [string, string]; children?: React.ReactNode }) {
  return (
    <div>
      {back && <p className="mb-3"><Link className="ligacao text-sm no-underline hover:underline" href={back[0]}><span aria-hidden="true">← </span>{back[1]}</Link></p>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4"><h1 className="min-w-0 break-words">{title}</h1>{children}</div>
    </div>
  );
}

export const Ponto = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-2 text-[15px] font-medium whitespace-nowrap"><i className={`h-2.5 w-2.5 rounded-full ${ok ? "bg-green-600" : "bg-slate-400"}`} />{children}</span>
);

export function EnvTabs({ base, env }: { base: string; env: Environment }) {
  return (
    <nav aria-label="Ambiente" className="flex rounded-lg border border-linha bg-white p-1">
      {(["producao", "teste"] as const).map((e) => (
        <Link key={e} href={`${base}?ambiente=${e}`} aria-current={env === e ? "page" : undefined}
          className="rounded-md px-4 py-2 text-sm font-semibold text-suave hover:text-tinta aria-[current=page]:bg-marca aria-[current=page]:text-white">{envLabel(e)}</Link>
      ))}
    </nav>
  );
}

/** Totais do período: o recebido em destaque e a repartição por estado. */
export function SummaryCards({ rows, env }: { rows: { status: PaymentStatus; count: number; total: number }[]; env: Environment }) {
  const get = (s: PaymentStatus) => rows.find((r) => r.status === s) ?? { count: 0, total: 0 };
  const all = rows.reduce((n, r) => n + r.count, 0);
  const paid = get("PAGO");
  return (
    <section aria-label="Totais" className="grid overflow-hidden rounded-xl bg-marca text-white md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <p className="flex flex-wrap items-center gap-2 font-medium">Recebido{env === "teste" && <span className="etiqueta bg-ouro text-tinta">Teste, sem valor real</span>}</p>
        <p className="mt-3 leading-none font-extrabold whitespace-nowrap tabular-nums">
          <span className="text-[clamp(2.25rem,4.6vw,3.5rem)]">{amount(paid.total)}</span> <span className="text-[clamp(1.125rem,2vw,1.5rem)] font-bold text-white/85">CVE</span>
        </p>
        <p className="mt-4 text-white/85">{all ? <>{paid.count === 1 ? "1 pagamento pago" : `${paid.count} pagamentos pagos`}, de {all} {all === 1 ? "criado" : "criados"}</> : "Ainda sem pagamentos"}</p>
      </div>
      <dl className="grid content-center gap-3 bg-marca-escura p-6 text-[15px] sm:px-8">
        {(["PAGO", "PENDENTE", "FALHA", "CANCELADO", "EXPIRADO", "REEMBOLSADO"] as const).map((s) => {
          const { count, total } = get(s);
          return (
            <div key={s} className={`grid grid-cols-[5.5rem_1.75rem_minmax(1.5rem,1fr)_auto] items-center gap-3 ${count ? "" : "text-white/60"}`}>
              <dt>{LABELS[s]}</dt>
              <dd className="text-right font-bold tabular-nums">{count}</dd>
              <dd className="h-2 rounded-full bg-white/15"><i className={`block h-full rounded-full ${s === "PAGO" ? "bg-ouro" : "bg-white/75"}`} style={{ width: `${all ? (count / all) * 100 : 0}%` }} /></dd>
              <dd className="min-w-24 text-right whitespace-nowrap tabular-nums">{money(total)}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function PaymentFilters({ f, env, companies }: { f: Record<string, string | undefined>; env: Environment; companies?: { id: string; name: string }[] }) {
  const active = Boolean(f.estado || f.de || f.ate || f.q || f.empresa);
  return (
    <form key={`${env}|${f.estado}|${f.de}|${f.ate}|${f.q}|${f.empresa}`} aria-label="Filtros" className="flex flex-wrap items-end gap-3 rounded-xl border border-linha bg-white p-4 *:min-w-[8.75rem] *:flex-1">
      <Select label="Ambiente" name="ambiente" defaultValue={env}><option value="producao">Produção</option><option value="teste">Teste</option></Select>
      {companies && <Select label="Empresa" name="empresa" defaultValue={f.empresa ?? ""}><option value="">Todas</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}
      <Select label="Estado" name="estado" defaultValue={f.estado ?? ""}><option value="">Todos</option>{STATUSES.map((s) => <option key={s} value={s}>{LABELS[s]}</option>)}</Select>
      <Data label="De" name="de" defaultValue={f.de} />
      <Data label="Até" name="ate" defaultValue={f.ate} fim />
      <Field label="Procurar" name="q" type="search" defaultValue={f.q} placeholder="Referência ou email" />
      <div className="flex items-center gap-3">
        <button className="btn h-[42px] flex-1">Filtrar</button>
        {active && <Link className="ligacao text-sm" href={`?ambiente=${env}`}>Limpar</Link>}
      </div>
    </form>
  );
}

export function PaymentsTable({ rows, href, showCompany, empty = "Não há pagamentos com estes critérios.", action }: { rows: Payment[]; href?: string; showCompany?: boolean; empty?: React.ReactNode; action?: (p: Payment) => React.ReactNode }) {
  if (!rows.length) return <p className="vazio">{empty}</p>;
  const ref = (p: Payment) => (href ? <Link className="ligacao" href={`${href}/${p.reference}`}>{p.merchantRef}</Link> : p.merchantRef);
  return (
    <>
      <ul className="divide-y divide-linha rounded-xl border border-linha bg-white px-4 md:hidden">
        {rows.map((p) => (
          <li key={p.reference} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3.5">
            <span className="font-semibold break-words">{ref(p)}</span>
            <strong className="text-right whitespace-nowrap tabular-nums">{money(p.amount)}</strong>
            <span className="text-sm text-suave">{showCompany && <span className="block truncate font-medium text-tinta">{p.companyName}</span>}<span className="block truncate">{p.email}</span>{dateTime(p.createdAt)}</span>
            <span className="text-right text-sm"><StatusBadge status={p.status} /></span>
            {action && <span className="col-span-2">{action(p)}</span>}
          </li>
        ))}
      </ul>
      <div className="relative hidden overflow-x-auto rounded-xl border border-linha bg-white px-5 pb-1 md:block">
        <table className="tabela border-t-0">
          <thead><tr><th>Referência</th><th>{showCompany ? "Empresa e cliente" : "Cliente"}</th><th className="hidden xl:table-cell">Plataforma</th><th>Data</th><th>Estado</th><th className="text-right">Montante</th>{action && <th><span className="sr-only">Ações</span></th>}</tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.reference}>
                <td className="font-semibold whitespace-nowrap">{ref(p)}</td>
                {/* max-w-0 com w-full: esta coluna fica com o espaço que sobra e corta o texto, em vez de alargar a tabela */}
                <td className="w-full max-w-0">
                  {showCompany && <span className="line-clamp-2 font-medium" title={p.companyName}>{p.companyName}</span>}
                  <span className={`block truncate ${showCompany ? "text-sm text-suave" : ""}`} title={p.email}>{p.email}</span>
                </td>
                <td className="hidden max-w-[11rem] truncate whitespace-nowrap xl:table-cell">{p.clientName}</td>
                <td className="whitespace-nowrap tabular-nums">{dateTime(p.createdAt)}</td>
                <td><StatusBadge status={p.status} /></td>
                <td className="text-right font-bold whitespace-nowrap tabular-nums">{money(p.amount)}</td>
                {action && <td className="text-right">{action(p)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Pager({ params, page, more }: { params: Record<string, string | undefined>; page: number; more: boolean }) {
  if (page === 1 && !more) return null;
  const link = (n: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1]))), pagina: String(n) })}`;
  return (
    <nav aria-label="Páginas" className="flex items-center gap-3">
      {page > 1 && <Link className="btn-sec" href={link(page - 1)}><span aria-hidden="true">←&nbsp;</span>Anteriores</Link>}
      <span className="text-sm text-suave">Página {page}</span>
      {more && <Link className="btn-sec" href={link(page + 1)}>Seguintes<span aria-hidden="true">&nbsp;→</span></Link>}
    </nav>
  );
}

/** Utilizadores de uma empresa, com a ação de cada um à direita. */
export function Pessoa({ name, email, role, active, you, children }: { name: string; email: string; role: string; active: boolean; you?: boolean; children?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5">
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2"><strong>{name}</strong>{you && <span className="text-sm text-suave">(a sua conta)</span>}
          <span className={`etiqueta ${role === "ADMIN" ? "bg-marca/10 text-marca-escura" : "bg-fundo text-suave"}`}>{role === "ADMIN" ? "Administrador" : "Só leitura"}</span>
          {!active && <span className="etiqueta bg-slate-200 text-slate-700">Desativado</span>}
        </span>
        <span className="block break-all text-suave">{email}</span>
      </span>
      {children}
    </li>
  );
}
