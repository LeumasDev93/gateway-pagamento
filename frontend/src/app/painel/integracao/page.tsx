import { ActionForm } from "@/components/ActionForm";
import { Abrir } from "@/components/Abrir";
import { Copiar } from "@/components/Copiar";
import { EnvTag, Field, Seccao, Select, Topo } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import { dateTime } from "@/lib/util";
import { createClient, rotateSecret, toggleClient, updateClient } from "../actions";

export default async function Page() {
  await requireCompanyAdmin();
  const clients = await get<({ id: string; name: string; environment: string; clientId: string; returnUrl: string; webhookUrl: string | null; active: boolean; lastUsedAt: string | null })[]>("/empresa/admin/integracoes");
  return (
    <>
      <Topo title="Integração"><a className="btn-sec" href="/docs">Documentação da API</a></Topo>
      <p className="max-w-2xl text-suave">Cada site ou aplicação que recebe pagamentos tem as suas próprias chaves. Use as de teste até estar tudo a funcionar.</p>
      {!clients.length && <p className="vazio">Ainda não ligou nenhuma plataforma. Crie as primeiras chaves abaixo.</p>}
      {clients.map((c) => (
        <Seccao key={c.id} title={<>{c.name} <EnvTag env={c.environment} />{!c.active && <span className="etiqueta bg-slate-200 text-slate-700">Desativada</span>}</>}
          aside={<span className="text-sm text-suave">Último uso: {c.lastUsedAt ? dateTime(c.lastUsedAt) : "nunca"}</span>}>
          <div className="space-y-6">
            <div><p className="mb-1 text-sm font-medium">Client ID</p><Copiar value={c.clientId} label="Client ID" /></div>
            <ActionForm action={updateClient.bind(null, c.id)} submit="Guardar endereços" secondary>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="URL de retorno" name="returnUrl" type="url" defaultValue={c.returnUrl} required hint="Para onde o cliente volta depois de pagar" />
                <Field label="URL do webhook" name="webhookUrl" type="url" optional defaultValue={c.webhookUrl ?? ""} placeholder="https://" hint="Recebe o resultado mesmo que o cliente feche a página" />
              </div>
            </ActionForm>
            <div className="flex flex-wrap items-start gap-3 border-t border-linha pt-5">
              <ActionForm action={rotateSecret.bind(null, c.id)} submit="Gerar novo segredo" secondary className="contents" confirm="O segredo atual deixa de funcionar imediatamente. Continuar?" />
              <ActionForm key={String(c.active)} action={toggleClient.bind(null, c.id, !c.active)} submit={c.active ? "Desativar" : "Ativar"} secondary danger={c.active} className="contents" confirm={c.active ? "Esta plataforma deixa de poder criar pagamentos. Desativar?" : undefined} />
            </div>
          </div>
        </Seccao>
      ))}
      <Abrir label="Ligar uma plataforma" open={!clients.length}>
        <p className="mb-5 text-suave">Depois de criar, copie o Client ID e o Client Secret: o segredo só aparece uma vez.</p>
        <ActionForm action={createClient} submit="Criar chaves">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome da plataforma" name="nome" placeholder="Loja online" required />
            <Select label="Ambiente" name="ambiente"><option value="teste">Teste</option><option value="producao">Produção</option></Select>
            <Field label="URL de retorno" name="returnUrl" type="url" required placeholder="https://" hint="Para onde o cliente volta depois de pagar" />
            <Field label="URL do webhook" name="webhookUrl" type="url" optional placeholder="https://" hint="Recebe o resultado mesmo que o cliente feche a página" />
          </div>
        </ActionForm>
      </Abrir>
    </>
  );
}
