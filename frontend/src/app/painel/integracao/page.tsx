import { ActionForm } from "@/components/ActionForm";
import { Abrir } from "@/components/Abrir";
import { Copiar } from "@/components/Copiar";
import { EnvTag, Field, Ponto, Topo } from "@/components/ui";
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
      <Abrir label="Ligar uma plataforma" open={!clients.length}>
        <p className="mb-5 text-suave">Crie uma integração por site ou aplicação. Cada uma tem as suas próprias chaves.</p>
        <ActionForm action={createClient} submit="Criar chaves">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome da plataforma" name="nome" placeholder="Loja online" required />
            <label className="rotulo">Ambiente<select name="ambiente" className="campo font-normal"><option value="teste">Teste</option><option value="producao">Produção</option></select></label>
            <Field label="URL de retorno" name="returnUrl" type="url" required hint="Para onde o cliente volta depois de pagar" />
            <Field label="URL do webhook" name="webhookUrl" type="url" hint="Recebe o resultado mesmo que o cliente feche a página" />
          </div>
        </ActionForm>
      </Abrir>
      {clients.map((c) => (
        <section key={c.id} className="card space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex flex-wrap items-center gap-3">{c.name} <EnvTag env={c.environment} />{!c.active && <Ponto ok={false}>Desativada</Ponto>}</h2>
              <p className="mt-1 text-sm text-suave">Último uso: {c.lastUsedAt ? dateTime(c.lastUsedAt) : "nunca"}</p>
              <p className="mt-4 text-sm text-suave">Client ID</p>
              <Copiar value={c.clientId} label="Client ID" />
            </div>
            <ActionForm key={String(c.active)} action={toggleClient.bind(null, c.id, !c.active)} submit={c.active ? "Desativar" : "Ativar"} secondary confirm={c.active ? "Esta plataforma deixa de poder criar pagamentos. Desativar?" : undefined} />
          </div>
          <ActionForm action={updateClient.bind(null, c.id)} submit="Guardar endereços" secondary>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="URL de retorno" name="returnUrl" type="url" defaultValue={c.returnUrl} required />
              <Field label="URL do webhook" name="webhookUrl" type="url" defaultValue={c.webhookUrl ?? ""} />
            </div>
          </ActionForm>
          <ActionForm action={rotateSecret.bind(null, c.id)} submit="Gerar novo segredo" secondary confirm="O segredo atual deixa de funcionar imediatamente. Continuar?" />
        </section>
      ))}
    </>
  );
}
