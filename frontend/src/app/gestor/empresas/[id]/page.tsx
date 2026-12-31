import Link from "next/link";
import { notFound } from "next/navigation";
import { Abrir } from "@/components/Abrir";
import { ActionForm } from "@/components/ActionForm";
import { Copiar } from "@/components/Copiar";
import { EnvTag, Field, Ponto, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import type { PanelUser } from "@/lib/types";
import { dateTime, isUuid } from "@/lib/util";
import { createClientFor, resetPassword, rotateSecretFor, saveSisp, toggleCompany, updateCompany } from "../../actions";

type Company = { id: string; name: string; nif: string | null; email: string; phone: string | null; website: string | null; active: boolean };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { company: c, sisp: configs, clients, users, log } = await get<{
    company: Company;
    sisp: { environment: string; posId: string; merchantId: string | null; initUrl: string | null; language: string }[];
    clients: { id: string; name: string; environment: string; clientId: string; returnUrl: string; active: boolean; lastUsedAt: string | null }[];
    users: PanelUser[];
    log: { name: string | null; action: string; detail: string | null; createdAt: string }[];
  }>(`/gestor/empresas/${id}`);
  return (
    <>
      <Topo title={c.name}>
        <div className="flex flex-wrap items-center gap-3">
          <Ponto ok={c.active}>{c.active ? "Ativa" : "Suspensa"}</Ponto>
          <Link className="btn-sec" href={`/gestor/pagamentos?empresa=${id}`}>Ver movimentos</Link>
          <ActionForm key={String(c.active)} action={toggleCompany.bind(null, id, !c.active)} submit={c.active ? "Suspender" : "Ativar"} secondary className=""
            confirm={c.active ? "A empresa deixa de poder entrar e de receber pagamentos. Suspender?" : undefined} />
        </div>
      </Topo>
      <div className="grid gap-6 lg:grid-cols-2">
        {(["teste", "producao"] as const).map((env) => {
          const s = configs.find((x) => x.environment === env);
          return (
            <section key={env} className="card">
              <h2 className="flex flex-wrap items-center gap-3">Credenciais SISP <EnvTag env={env} /></h2>
              <p className="mt-1 mb-5 text-suave">{s ? "Configurado." : env === "teste" ? "Sem credenciais: usa o simulador." : "Sem credenciais: não aceita pagamentos reais."}</p>
              <ActionForm action={saveSisp.bind(null, id, env)} submit="Guardar credenciais">
                <Field label="POS ID" name="posId" defaultValue={s?.posId} inputMode="numeric" required />
                <Field label="Código de autorização (posAutCode)" name="posAutCode" type="password" autoComplete="new-password" required={!s} hint={s ? "Guardado e cifrado. Preencha só para substituir." : undefined} />
                <Field label="Merchant ID" name="merchantId" defaultValue={s?.merchantId ?? ""} />
                <label className="rotulo">Idioma da página de pagamento<select name="language" defaultValue={s?.language ?? "pt"} className="campo font-normal"><option value="pt">Português</option><option value="en">Inglês</option></select></label>
                <Field label="Endereço do SISP" name="initUrl" type="url" defaultValue={s?.initUrl ?? ""} hint="Vazio usa o endereço oficial" />
              </ActionForm>
            </section>
          );
        })}
      </div>
      <section className="card space-y-5">
        <div>
          <h2>Chaves de API</h2>
          <p className="mt-1 text-suave">O Client ID e o Client Secret que a plataforma da empresa usa para criar pagamentos. O segredo só aparece ao criar ou ao gerar um novo.</p>
        </div>
        {clients.length > 0 && (
          <ul className="divide-y divide-linha border-y border-linha">
            {clients.map((k) => (
              <li key={k.id} className="space-y-3 py-4">
                <p className="flex flex-wrap items-center gap-3 font-semibold">{k.name} <EnvTag env={k.environment} />{!k.active && <Ponto ok={false}>Desativada</Ponto>}</p>
                <div><p className="text-sm text-suave">Client ID</p><Copiar value={k.clientId} label="Client ID" /></div>
                <p className="text-sm break-all text-suave">Retorno: {k.returnUrl} · Último uso: {k.lastUsedAt ? dateTime(k.lastUsedAt) : "nunca"}</p>
                <ActionForm action={rotateSecretFor.bind(null, id, k.id)} submit="Gerar novo segredo" secondary confirm="O segredo atual deixa de funcionar imediatamente. Continuar?" />
              </li>
            ))}
          </ul>
        )}
        <Abrir label="Criar chaves de API" open={!clients.length}>
          <ActionForm action={createClientFor.bind(null, id)} submit="Criar chaves">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome da plataforma" name="nome" placeholder="Loja online" required />
              <label className="rotulo">Ambiente<select name="ambiente" className="campo font-normal"><option value="teste">Teste</option><option value="producao">Produção</option></select></label>
              <Field label="URL de retorno" name="returnUrl" type="url" required hint="Para onde o cliente volta depois de pagar" />
              <Field label="URL do webhook" name="webhookUrl" type="url" hint="Opcional. Recebe o resultado mesmo que o cliente feche a página" />
            </div>
          </ActionForm>
        </Abrir>
      </section>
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
        <ul className="divide-y divide-linha">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <span className="min-w-0"><strong>{u.name}</strong>{!u.active && <span className="ml-2 text-suave">(desativado)</span>}<br /><span className="break-all text-suave">{u.email} · {u.role === "ADMIN" ? "Administrador" : "Só leitura"}</span></span>
              <ActionForm action={resetPassword.bind(null, id, u.id)} submit="Repor palavra-passe" secondary confirm={`Repor a palavra-passe de ${u.email}?`} />
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Registo de ações</h2>
        {!log.length && <p className="text-suave">Ainda sem ações registadas.</p>}
        <ul className="divide-y divide-linha text-[15px]">{log.map((l, i) => (
          <li key={i} className="grid gap-x-6 py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]"><span className="text-suave tabular-nums">{dateTime(l.createdAt)}</span><span className="break-words">{l.name ?? "—"} · {l.action}{l.detail && ` · ${l.detail}`}</span></li>
        ))}</ul>
      </section>
    </>
  );
}
