import Link from "next/link";
import { notFound } from "next/navigation";
import { Abrir } from "@/components/Abrir";
import { ActionForm } from "@/components/ActionForm";
import { LogoInput } from "@/components/Logo";
import { Integracao, type Cliente } from "@/components/Integracao";
import { SispForm, type SispConfig } from "@/components/SispForm";
import { Destaque, Field, Numero, Pessoa, Seccao, Select, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import type { PanelUser } from "@/lib/types";
import { dateTime, isUuid } from "@/lib/util";
import { createClientFor, deleteClientFor, removeLogo, resetPassword, saveLogo, rotateSecretFor, saveSisp, toggleClientFor, toggleCompany, updateClientFor, updateCompany } from "../../actions";

type Company = { id: string; name: string; nif: string | null; email: string; phone: string | null; website: string | null; active: boolean; logo: boolean };

const ACOES: Record<string, string> = {
  "empresa.criada": "Empresa criada",
  "empresa.editada": "Dados da empresa alterados",
  "empresa.ativada": "Empresa ativada",
  "empresa.suspensa": "Empresa suspensa",
  "integracao.criada": "Chaves de API criadas",
  "integracao.segredo_trocado": "Novo segredo gerado",
  "integracao.editada": "Endereços da integração alterados",
  "integracao.ativada": "Integração ativada",
  "integracao.desativada": "Integração desativada",
  "integracao.eliminada": "Integração eliminada",
  "empresa.logotipo": "Logótipo",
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
    clients: Cliente[];
    users: PanelUser[];
    log: { name: string | null; action: string; detail: string | null; createdAt: string }[];
  }>(`/gestor/empresas/${id}`);
  const producao = configs.find((x) => x.environment === "producao");
  return (
    <>
      <Topo title={c.name} back={["/gestor/empresas", "Empresas"]}>
        <div className="flex flex-wrap items-center gap-3">
          <Link className="btn-sec" href={`/gestor/pagamentos?empresa=${id}`}>Ver movimentos</Link>
          <ActionForm key={String(c.active)} action={toggleCompany.bind(null, id, !c.active)} submit={c.active ? "Suspender" : "Ativar"} secondary danger={c.active} className="flex flex-wrap items-center gap-3"
            confirm={c.active ? "A empresa deixa de poder entrar e de receber pagamentos. Suspender?" : undefined} />
        </div>
      </Topo>
      <Destaque rotulo="Ficha da empresa" titulo={<>{c.email}{c.nif && <span className="font-normal text-white/75"> · NIF {c.nif}</span>}</>}>
        <Numero rotulo="Estado" valor={c.active ? "Ativa" : "Suspensa"} />
        <Numero rotulo="SISP produção" valor={producao ? "Configurado" : "Por configurar"} nota={producao ? `POS ${producao.posId}` : undefined} />
        <Numero rotulo="Chaves ativas" valor={clients.filter((k) => k.active).length} nota={`de ${clients.length}`} />
        <Numero rotulo="Utilizadores" valor={users.filter((u) => u.active).length} nota={`de ${users.length}`} />
      </Destaque>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {(["producao", "teste"] as const).map((env) => <SispForm key={env} env={env} config={configs.find((x) => x.environment === env)} action={saveSisp.bind(null, id, env)} />)}
      </div>
      <Seccao icone="chave" title="Chaves de API" intro="O Client ID e o Client Secret que a plataforma da empresa usa para criar pagamentos. O segredo só aparece ao criar ou ao gerar um novo. Para corrigir um endereço, edite a integração: não crie outra.">
        <div className="mb-5 space-y-4">
          {clients.map((k) => <Integracao key={k.id} c={k} update={updateClientFor.bind(null, id, k.id)} rotate={rotateSecretFor.bind(null, id, k.id)} toggle={toggleClientFor.bind(null, id, k.id, !k.active)} remove={deleteClientFor.bind(null, id, k.id)} />)}
        </div>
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
      <Seccao icone="pessoas" title="Utilizadores" intro="Repor a palavra-passe envia uma provisória por email ao utilizador, que a muda na entrada seguinte.">
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {users.map((u) => (
            <Pessoa key={u.id} name={u.name} email={u.email} role={u.role} active={u.active}>
              <ActionForm action={resetPassword.bind(null, id, u.id)} submit="Repor palavra-passe" secondary className="flex flex-wrap items-center gap-3" confirm={`Repor a palavra-passe de ${u.email}?`} />
            </Pessoa>
          ))}
        </ul>
      </Seccao>
      <Seccao icone="ligacao" title="Dados da empresa" intro="Aparecem no recibo do cliente.">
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
      <Seccao icone="cartao" title="Logótipo" intro="Aparece no menu do painel da empresa, na lista de empresas e na página de pagamento que o cliente vê.">
        <div className="flex flex-wrap items-end gap-3">
          <ActionForm key={String(c.logo)} action={saveLogo.bind(null, id)} submit="Guardar logótipo" className="flex min-w-0 flex-1 flex-wrap items-end gap-4">
            <div className="min-w-0 flex-1 basis-72"><LogoInput atual={c.logo ? id : undefined} nome={c.name} /></div>
          </ActionForm>
          {c.logo && <ActionForm action={removeLogo.bind(null, id)} submit="Remover" secondary danger className="contents" confirm="A empresa volta a aparecer sem logótipo. Remover?" />}
        </div>
      </Seccao>
      <Seccao icone="voltar" title="Registo de ações" intro="As últimas 20 alterações feitas nesta empresa.">
        {log.length ? (
          <ol className="relative space-y-1 before:absolute before:inset-y-3 before:left-[7px] before:w-px before:bg-linha">{log.map((l, i) => (
            <li key={i} className="relative grid gap-x-6 gap-y-0.5 rounded-xl py-2.5 pr-3 pl-8 text-[15px] hover:bg-fundo sm:grid-cols-[9rem_minmax(0,1fr)]">
              <i aria-hidden="true" className="absolute top-4 left-0.5 h-3 w-3 rounded-full border-2 border-white bg-marca ring-1 ring-linha" />
              <span className="text-sm text-suave tabular-nums sm:text-[15px]">{dateTime(l.createdAt)}</span>
              <span className="break-words"><strong className="font-semibold">{ACOES[l.action] ?? l.action}</strong>{l.detail && !isUuid(l.detail) && <>: {l.detail.replace(/\bproducao\b/g, "produção")}</>}<span className="text-suave"> · {l.name ?? "Sistema"}</span></span>
            </li>
          ))}</ol>
        ) : <p className="text-suave">Ainda sem ações registadas.</p>}
      </Seccao>
    </>
  );
}
