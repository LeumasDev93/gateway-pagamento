import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { get } from "@/lib/backend";
import type { PanelUser } from "@/lib/types";
import { dateTime, envLabel, isUuid } from "@/lib/util";
import { resetPassword, saveSisp, toggleCompany, updateCompany } from "../../actions";

type Company = { id: string; name: string; nif: string | null; email: string; phone: string | null; website: string | null; active: boolean };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { company: c, sisp: configs, users, log } = await get<{
    company: Company;
    sisp: { environment: string; posId: string; merchantId: string | null; initUrl: string | null }[];
    users: PanelUser[];
    log: { name: string | null; action: string; detail: string | null; createdAt: string }[];
  }>(`/gestor/empresas/${id}`);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{c.name}{!c.active && " (suspensa)"}</h1>
        <div className="flex gap-2">
          <Link className="btn-sec" href={`/gestor/pagamentos?empresa=${id}`}>Ver movimentos</Link>
          <ActionForm key={String(c.active)} action={toggleCompany.bind(null, id, !c.active)} submit={c.active ? "Suspender" : "Ativar"} secondary className=""
            confirm={c.active ? "A empresa deixa de poder entrar e de receber pagamentos. Suspender?" : undefined} />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {(["teste", "producao"] as const).map((env) => {
          const s = configs.find((x) => x.environment === env);
          return (
            <section key={env} className="card">
              <h2 className="text-lg font-semibold">SISP: {envLabel(env)}</h2>
              <p className="mb-3 text-sm text-suave">{s ? "Configurado." : env === "teste" ? "Sem credenciais: usa o simulador." : "Sem credenciais: não aceita pagamentos reais."}</p>
              <ActionForm action={saveSisp.bind(null, id, env)} submit="Guardar credenciais">
                <Field label="POS ID" name="posId" defaultValue={s?.posId} inputMode="numeric" required />
                <Field label="Código de autorização (posAutCode)" name="posAutCode" type="password" autoComplete="new-password" required={!s} hint={s ? "Guardado e cifrado. Preencha só para substituir." : undefined} />
                <Field label="Merchant ID" name="merchantId" defaultValue={s?.merchantId ?? ""} />
                <Field label="Endereço do SISP" name="initUrl" type="url" defaultValue={s?.initUrl ?? ""} hint="Vazio usa o endereço oficial" />
              </ActionForm>
            </section>
          );
        })}
      </div>
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Dados da empresa</h2>
        <ActionForm action={updateCompany.bind(null, id)} submit="Guardar dados">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nome" name="nome" defaultValue={c.name} required />
            <Field label="NIF" name="nif" defaultValue={c.nif ?? ""} />
            <Field label="Email de apoio ao cliente" name="email" type="email" defaultValue={c.email} required />
            <Field label="Telefone" name="telefone" defaultValue={c.phone ?? ""} />
            <Field label="Website" name="website" type="url" defaultValue={c.website ?? ""} />
          </div>
        </ActionForm>
      </section>
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Utilizadores</h2>
        <ul className="divide-y divide-linha text-sm">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{u.name} · {u.email} · {u.role === "ADMIN" ? "Administrador" : "Só leitura"}{!u.active && " · desativado"}</span>
              <ActionForm action={resetPassword.bind(null, id, u.id)} submit="Repor palavra-passe" secondary confirm={`Repor a palavra-passe de ${u.email}?`} />
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Registo de ações</h2>
        <ul className="space-y-1 text-sm">{log.map((l, i) => <li key={i}>{dateTime(l.createdAt)} · {l.name ?? "—"} · {l.action}{l.detail && ` · ${l.detail}`}</li>)}</ul>
      </section>
    </>
  );
}
