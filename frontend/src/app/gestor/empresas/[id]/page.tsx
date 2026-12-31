import Link from "next/link";
import { notFound } from "next/navigation";
import { Abrir } from "@/components/Abrir";
import { ActionForm } from "@/components/ActionForm";
import { Copiar } from "@/components/Copiar";
import { SispForm, type SispConfig } from "@/components/SispForm";
import { EnvTag, Field, Pessoa, Ponto, Seccao, Select, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import type { PanelUser } from "@/lib/types";
import { dateTime, isUuid } from "@/lib/util";
import { createClientFor, resetPassword, rotateSecretFor, saveSisp, toggleCompany, updateCompany } from "../../actions";

type Company = { id: string; name: string; nif: string | null; email: string; phone: string | null; website: string | null; active: boolean };

const ACOES: Record<string, string> = {
  "empresa.criada": "Empresa criada",
  "empresa.editada": "Dados da empresa alterados",
  "empresa.ativada": "Empresa ativada",
  "empresa.suspensa": "Empresa suspensa",
  "integracao.criada": "Chaves de API criadas",
  "integracao.segredo_trocado": "Novo segredo gerado",
  "sisp.configurado": "Credenciais SISP guardadas",
  "utilizador.criado": "Utilizador criado",
  "utilizador.ativado": "Utilizador ativado",
  "utilizador.desativado": "Utilizador desativado",
  "utilizador.senha_reposta": "Palavra-passe reposta",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { company: c, sisp: configs, clients, users, log } = await get<{
    company: Company;
    sisp: SispConfig[];
    clients: { id: string; name: string; environment: string; clientId: string; returnUrl: string; active: boolean; lastUsedAt: string | null }[];
    users: PanelUser[];
    log: { name: string | null; action: string; detail: string | null; createdAt: string }[];
  }>(`/gestor/empresas/${id}`);
  return (
    <>
      <Topo title={c.name} back={["/gestor/empresas", "Empresas"]}>
        <div className="flex flex-wrap items-center gap-3">
          <Ponto ok={c.active}>{c.active ? "Ativa" : "Suspensa"}</Ponto>
          <Link className="btn-sec" href={`/gestor/pagamentos?empresa=${id}`}>Ver movimentos</Link>
          <ActionForm key={String(c.active)} action={toggleCompany.bind(null, id, !c.active)} submit={c.active ? "Suspender" : "Ativar"} secondary danger={c.active} className="flex flex-wrap items-center gap-3"
            confirm={c.active ? "A empresa deixa de poder entrar e de receber pagamentos. Suspender?" : undefined} />
        </div>
      </Topo>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {(["producao", "teste"] as const).map((env) => <SispForm key={env} env={env} config={configs.find((x) => x.environment === env)} action={saveSisp.bind(null, id, env)} />)}
      </div>
      <Seccao title="Chaves de API" intro="O Client ID e o Client Secret que a plataforma da empresa usa para criar pagamentos. O segredo só aparece ao criar ou ao gerar um novo.">
        {clients.length > 0 && (
          <ul className="mb-5 divide-y divide-linha border-y border-linha">
            {clients.map((k) => (
              <li key={k.id} className="space-y-3 py-4">
                <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1">{k.name} <EnvTag env={k.environment} />{!k.active && <span className="etiqueta bg-slate-200 text-slate-700">Desativada</span>}</h3>
                <div><p className="mb-1 text-sm text-suave">Client ID</p><Copiar value={k.clientId} label="Client ID" /></div>
                <dl className="grid gap-x-8 gap-y-2 text-[15px] sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0"><dt className="text-sm text-suave">URL de retorno</dt><dd className="break-all">{k.returnUrl}</dd></div>
                  <div><dt className="text-sm text-suave">Último uso</dt><dd className="tabular-nums">{k.lastUsedAt ? dateTime(k.lastUsedAt) : "Nunca"}</dd></div>
                </dl>
                <ActionForm action={rotateSecretFor.bind(null, id, k.id)} submit="Gerar novo segredo" secondary confirm="O segredo atual deixa de funcionar imediatamente. Continuar?" />
              </li>
            ))}
          </ul>
        )}
        <Abrir label="Criar chaves de API" open={!clients.length}>
          <ActionForm action={createClientFor.bind(null, id)} submit="Criar chaves">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome da plataforma" name="nome" placeholder="Loja online" required />
              <Select label="Ambiente" name="ambiente"><option value="teste">Teste</option><option value="producao">Produção</option></Select>
              <Field label="URL de retorno" name="returnUrl" type="url" required placeholder="https://" hint="Para onde o cliente volta depois de pagar" />
              <Field label="URL do webhook" name="webhookUrl" type="url" optional placeholder="https://" hint="Recebe o resultado mesmo que o cliente feche a página" />
            </div>
          </ActionForm>
        </Abrir>
      </Seccao>
      <Seccao title="Utilizadores" intro="Repor a palavra-passe gera uma provisória, que o utilizador muda na entrada seguinte.">
        <ul className="divide-y divide-linha border-y border-linha">
          {users.map((u) => (
            <Pessoa key={u.id} name={u.name} email={u.email} role={u.role} active={u.active}>
              <ActionForm action={resetPassword.bind(null, id, u.id)} submit="Repor palavra-passe" secondary className="flex flex-wrap items-center justify-end gap-3 max-sm:w-full max-sm:justify-start" confirm={`Repor a palavra-passe de ${u.email}?`} />
            </Pessoa>
          ))}
        </ul>
      </Seccao>
      <Seccao title="Dados da empresa">
        <ActionForm action={updateCompany.bind(null, id)} submit="Guardar dados">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Nome" name="nome" defaultValue={c.name} required />
            <Field label="NIF" name="nif" optional defaultValue={c.nif ?? ""} />
            <Field label="Email de apoio ao cliente" name="email" type="email" defaultValue={c.email} required />
            <Field label="Telefone" name="telefone" optional defaultValue={c.phone ?? ""} />
            <Field label="Website" name="website" type="url" optional defaultValue={c.website ?? ""} />
          </div>
        </ActionForm>
      </Seccao>
      <Seccao title="Registo de ações" intro="As últimas 20 alterações feitas nesta empresa.">
        {log.length ? (
          <ul className="divide-y divide-linha border-y border-linha text-[15px]">{log.map((l, i) => (
            <li key={i} className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
              <span className="text-sm text-suave tabular-nums sm:text-[15px]">{dateTime(l.createdAt)}</span>
              <span className="break-words"><strong className="font-semibold">{ACOES[l.action] ?? l.action}</strong>{l.detail && !isUuid(l.detail) && <>: {l.detail.replace(/\bproducao\b/g, "produção")}</>}<span className="text-suave"> · {l.name ?? "Sistema"}</span></span>
            </li>
          ))}</ul>
        ) : <p className="text-suave">Ainda sem ações registadas.</p>}
      </Seccao>
    </>
  );
}
