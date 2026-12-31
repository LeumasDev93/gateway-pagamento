import Link from "next/link";
import { logout } from "@/app/actions";
import { Avatar } from "./Avatar";
import { Data, Select } from "./Campos";
import { Logo } from "./Logo";
import { Marca } from "./Marca";
import { NavLinks } from "./NavLinks";
import type { User } from "@/lib/auth";
import { PAPEL } from "@/lib/menu";
import type { Payment } from "@/lib/types";
import { amount, dateTime, envLabel, money, STATUSES, type Environment, type PaymentStatus } from "@/lib/util";

export function Shell({ user, title, links, children }: { user: User; title: string; links: [string, string][]; children: React.ReactNode }) {
  const movimentos = user.role === "GESTOR" ? "/gestor/pagamentos" : "/painel/pagamentos";
  const hoje = new Date().toLocaleDateString("pt-PT", { timeZone: "Atlantic/Cape_Verde", day: "2-digit", month: "2-digit", year: "numeric" });
  return (
    <div className="min-h-dvh bg-[#e8eeed] lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:p-3 lg:pl-0">
      <header className="relative z-20 print:hidden lg:sticky lg:top-3 lg:flex lg:h-[calc(100dvh-1.5rem)] lg:flex-col lg:py-5">
        <div className="flex items-center gap-3 px-4 pt-3 lg:px-6 lg:pt-1 lg:pb-8">
          {user.companyId ? <Logo id={user.companyId} nome={title} className="h-10 w-10 rounded-xl" fallback={<Marca className="h-9 w-9 shrink-0" />} /> : <Marca className="h-9 w-9 shrink-0" />}
          <strong className="min-w-0 flex-1 truncate text-lg leading-tight lg:break-words lg:whitespace-normal" title={title}>{title}</strong>
          <Link href="/perfil" aria-label={`Perfil de ${user.name}`} className="rounded-full lg:hidden"><Avatar nome={user.name} className="h-9 w-9 text-xs" /></Link>
          <form action={logout} className="-mr-2 lg:hidden"><button className="cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold text-marca hover:bg-white">Sair</button></form>
        </div>
        {/* No telemóvel o menu desliza para o lado: a sombra à direita mostra que há mais */}
        <div className="relative lg:flex-1 lg:overflow-y-auto">
          <nav aria-label="Menu" className="flex gap-1 overflow-x-auto px-3 py-3 pr-10 [scrollbar-width:none] lg:flex-col lg:gap-1.5 lg:overflow-visible lg:px-4 lg:py-0"><NavLinks links={links} /></nav>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-[#e8eeed] to-transparent lg:hidden" />
        </div>
        {/* No computador a documentação fica aqui em baixo; o perfil e a saída estão na barra de topo */}
        <div className="escuro relative mx-4 mt-4 hidden overflow-hidden rounded-3xl bg-tinta p-5 text-white lg:block">
          <span aria-hidden="true" className="absolute -top-12 -right-10 h-32 w-32 rounded-full bg-marca" />
          <div className="relative">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-7 w-7 text-ouro" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h7l4 4v12H7V4Zm7 0v4h4M10 12.5h5M10 16h5" /></svg>
            <p className="mt-3 font-bold">Documentação da API</p>
            <p className="mt-1 text-sm leading-snug text-white/75">Como criar pagamentos a partir da sua plataforma.</p>
            <Link href="/docs" target="_blank" rel="noopener" className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-bold text-tinta hover:bg-ouro">
              Abrir<svg viewBox="0 0 24 24" aria-label="(abre noutro separador)" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 5h5v5M19 5l-8 8M10 6H6v12h12v-4" /></svg>
            </Link>
          </div>
        </div>
      </header>
      <div className="min-w-0 bg-white lg:rounded-[2rem] lg:shadow-[0_1px_2px_rgba(20,33,43,.06)]">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-5 sm:px-8 lg:pt-6 2xl:px-10 print:hidden">
          <form action={movimentos} role="search" className="relative min-w-0 flex-1 sm:max-w-sm">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-suave" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
            <input name="q" type="search" aria-label="Procurar movimentos" placeholder="Procurar por referência ou email" className="h-11 w-full rounded-xl bg-[#f1f4f3] pr-3 pl-10 text-[15px] outline-none placeholder:text-[#7b8a93] focus:ring-3 focus:ring-marca/25" />
          </form>
          <span className="ml-auto hidden h-11 items-center gap-2 rounded-xl bg-[#f1f4f3] px-4 text-sm font-semibold tabular-nums md:inline-flex">
            {hoje}
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px] text-marca" fill="currentColor"><path d="M8 3a1 1 0 0 1 1 1v1h6V4a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v2H4V7a2 2 0 0 1 2-2h1V4a1 1 0 0 1 1-1ZM4 11h16v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7Z" /></svg>
          </span>
          <Link href="/perfil" className="hidden h-11 items-center gap-2.5 rounded-xl border border-linha pr-4 pl-1.5 text-sm font-bold hover:border-marca lg:inline-flex">
            <Avatar nome={user.name} className="h-8 w-8 text-xs" /><span className="min-w-0"><span className="block max-w-40 truncate leading-tight">{user.name}</span><span className="block text-xs font-medium text-suave">{PAPEL[user.role]}</span></span>
          </Link>
          <form action={logout} className="hidden lg:block"><button className="h-11 cursor-pointer rounded-xl bg-[#f1f4f3] px-4 text-sm font-bold text-tinta hover:bg-tinta hover:text-white">Sair</button></form>
        </div>
        <main className="painel w-full min-w-0 space-y-6 px-4 py-6 sm:px-8 2xl:px-10">{children}</main>
      </div>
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

const Icone = ({ d, className = "h-5 w-5" }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
export const ICONES = {
  cartao: "M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9ZM3.5 10.5h17M7 14.5h3",
  codigo: "m9 8-4 4 4 4m6-8 4 4-4 4m-2-11-2 14",
  pessoas: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5.5 8a5.5 5.5 0 0 1 11 0M16 11a3 3 0 0 0 0-6m1.5 8.3a5.5 5.5 0 0 1 3 5.7",
  moeda: "M12 4v16M16 7.5c-.6-1.2-2-2-4-2-2.5 0-4 1.2-4 3s1.5 2.7 4 3.2 4 1.3 4 3.3-1.5 3-4 3c-2 0-3.4-.8-4-2",
  escudo: "M12 3.5 5 6v5.500c0 4.3 2.9 7.3 7 9 4.1-1.7 7-4.7 7-9V6l-7-2.500Zm-3 8.5 2.2 2.200L15.5 10",
  voltar: "M4 12a8 8 0 1 0 2.3-5.600M4 5v4h4",
  ligacao: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.700l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1",
  chave: "M14.5 9.500a4 4 0 1 0-3.7 5.300L12 16h2v2h2v2h3v-3l-5.2-5.200a4 4 0 0 0 .700-2.300ZM9.5 9.500v.01",
} as const;

/** Bloco com título, explicação curta e conteúdo. Pode ter um ícone ao lado do título. */
export function Seccao({ title, intro, aside, icone, children, className = "" }: { title: React.ReactNode; intro?: React.ReactNode; aside?: React.ReactNode; icone?: keyof typeof ICONES; children?: React.ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-start gap-3.5">
          {icone && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-fundo text-marca"><Icone d={ICONES[icone]} /></span>}
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1">{title}</h2>
            {intro && <p className="mt-1.5 max-w-2xl text-[15px] text-suave">{intro}</p>}
          </div>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Faixa escura no topo de uma página, com os números que a resumem. */
export function Destaque({ rotulo, titulo, children }: { rotulo: string; titulo: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-tinta p-6 text-white sm:p-7">
      <span aria-hidden="true" className="absolute -right-16 -bottom-14 h-48 w-48 rounded-full bg-ouro/60 blur-3xl" />
      <span aria-hidden="true" className="absolute -top-24 -left-10 h-56 w-56 rounded-full bg-marca/60 blur-2xl" />
      <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0"><p className="text-[13px] font-bold tracking-wider text-white/70 uppercase">{rotulo}</p><p className="mt-2 max-w-2xl text-lg leading-snug font-semibold text-balance">{titulo}</p></div>
        {children && <dl className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">{children}</dl>}
      </div>
    </section>
  );
}

export const Numero = ({ rotulo, valor, nota }: { rotulo: string; valor: React.ReactNode; nota?: string }) => (
  <div className="min-w-0 rounded-2xl bg-white/10 px-4 py-3 sm:min-w-36">
    <dt className="text-sm text-white/75">{rotulo}</dt>
    <dd className="mt-1 text-xl leading-tight font-extrabold tabular-nums">{valor}</dd>
    {nota && <dd className="mt-0.5 truncate text-xs text-white/70">{nota}</dd>}
  </div>
);

/** Estado em etiqueta: verde quando está bem, cinzento quando falta alguma coisa. */
export const Estado = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <span className={`etiqueta gap-1.5 px-2.5 py-1 ${ok ? "bg-green-100 text-green-900" : "bg-slate-200 text-slate-700"}`}><i className={`h-2 w-2 rounded-full ${ok ? "bg-green-600" : "bg-slate-500"}`} />{children}</span>
);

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

/** Um utilizador de uma empresa, em cartão, com a ação por baixo. */
export function Pessoa({ name, email, role, active, you, children }: { name: string; email: string; role: string; active: boolean; you?: boolean; children?: React.ReactNode }) {
  return (
    <li className={`flex min-w-0 flex-col rounded-3xl border border-linha bg-white p-5 ${active ? "" : "opacity-75"}`}>
      <div className="flex items-start gap-3.5">
        <Avatar nome={name} className="h-12 w-12 text-base" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold" title={name}>{name}</p>
          <p className="truncate text-sm text-suave" title={email}>{email}</p>
        </div>
      </div>
      <p className="mt-4 flex flex-wrap gap-2">
        <span className={`etiqueta px-2.5 py-1 ${role === "ADMIN" ? "bg-marca/10 text-marca-escura" : "bg-fundo text-suave"}`}>{role === "ADMIN" ? "Administrador" : "Só leitura"}</span>
        <Estado ok={active}>{active ? "Ativo" : "Desativado"}</Estado>
        {you && <span className="etiqueta bg-ouro/30 px-2.5 py-1 text-[#5c3d00]">A sua conta</span>}
      </p>
      {children && <div className="mt-auto border-t border-linha pt-4 [&:not(:first-child)]:mt-5">{children}</div>}
    </li>
  );
}
