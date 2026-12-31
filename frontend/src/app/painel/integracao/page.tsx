import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import { dateTime, envLabel } from "@/lib/util";
import { createClient, rotateSecret, toggleClient, updateClient } from "../actions";

export default async function Page() {
  await requireCompanyAdmin();
  const clients = await get<({ id: string; name: string; environment: string; clientId: string; returnUrl: string; webhookUrl: string | null; active: boolean; lastUsedAt: string | null })[]>("/empresa/admin/integracoes");
  return (
    <>
      <h1 className="text-2xl font-semibold">Integração</h1>
      <section className="card">
        <h2 className="text-lg font-semibold">Ligar uma plataforma</h2>
        <p className="mb-3 text-sm text-suave">Crie uma integração por site ou aplicação. Cada uma tem as suas próprias chaves.</p>
        <ActionForm action={createClient} submit="Criar chaves">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome da plataforma" name="nome" placeholder="Loja online" required />
            <label className="rotulo">Ambiente<select name="ambiente" className="campo font-normal"><option value="teste">Teste</option><option value="producao">Produção</option></select></label>
            <Field label="URL de retorno" name="returnUrl" type="url" required hint="Para onde o cliente volta depois de pagar" />
            <Field label="URL do webhook" name="webhookUrl" type="url" hint="Recebe o resultado mesmo que o cliente feche a página" />
          </div>
        </ActionForm>
      </section>
      {clients.map((c) => (
        <section key={c.id} className="card space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{c.name}{!c.active && " (desativada)"}</h2>
              <p className="text-sm text-suave">{envLabel(c.environment)} · último uso: {dateTime(c.lastUsedAt)}</p>
              <p className="mt-1 font-mono text-sm break-all">{c.clientId}</p>
            </div>
            <ActionForm key={String(c.active)} action={toggleClient.bind(null, c.id, !c.active)} submit={c.active ? "Desativar" : "Ativar"} secondary confirm={c.active ? "Esta plataforma deixa de poder criar pagamentos. Desativar?" : undefined} />
          </div>
          <ActionForm action={updateClient.bind(null, c.id)} submit="Guardar endereços" secondary>
            <div className="grid gap-3 sm:grid-cols-2">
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
