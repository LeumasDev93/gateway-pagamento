import { ActionForm, type ActionState } from "./ActionForm";
import { Copiar } from "./Copiar";
import { EnvTag, Field } from "./ui";
import { dateTime } from "@/lib/util";

export type Cliente = { id: string; name: string; environment: string; clientId: string; returnUrl: string; webhookUrl: string | null; active: boolean; lastUsedAt: string | null };
type Acao = (prev: ActionState, data: FormData) => Promise<ActionState>;

/** Uma integração já criada: Client ID, endereços editáveis, novo segredo, ativar ou desativar, e eliminar. Igual no painel da empresa e na ficha do gestor. */
export function Integracao({ c, update, rotate, toggle, remove }: { c: Cliente; update: Acao; rotate: Acao; toggle: Acao; remove: Acao }) {
  return (
    <section className="card">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg">{c.name} <EnvTag env={c.environment} />{!c.active && <span className="etiqueta bg-slate-200 text-slate-700">Desativada</span>}</h3>
        <span className="text-sm text-suave">Último uso: {c.lastUsedAt ? dateTime(c.lastUsedAt) : "nunca"}</span>
      </div>
      <div className="space-y-6">
        <div><p className="mb-1 text-sm font-medium">Client ID</p><Copiar value={c.clientId} label="Client ID" /></div>
        <ActionForm action={update} submit="Guardar endereços" secondary>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="URL de retorno" name="returnUrl" type="url" defaultValue={c.returnUrl} required hint="Para onde o cliente volta depois de pagar" />
            <Field label="URL do webhook" name="webhookUrl" type="url" optional defaultValue={c.webhookUrl ?? ""} placeholder="https://" hint="Recebe o resultado mesmo que o cliente feche a página" />
          </div>
        </ActionForm>
        <div className="flex flex-wrap items-start gap-3 border-t border-linha pt-5">
          <ActionForm action={rotate} submit="Gerar novo segredo" secondary className="contents" confirm="O segredo atual deixa de funcionar imediatamente. Continuar?" />
          <ActionForm key={String(c.active)} action={toggle} submit={c.active ? "Desativar" : "Ativar"} secondary danger={c.active} className="contents" confirm={c.active ? "Esta plataforma deixa de poder criar pagamentos. Desativar?" : undefined} />
          <ActionForm action={remove} submit="Eliminar" pendingLabel="A eliminar…" secondary danger className="contents"
            confirm={`Eliminar «${c.name}» (${c.environment === "producao" ? "Produção" : "Teste"})? As chaves deixam de funcionar e não podem ser recuperadas. Os movimentos já feitos mantêm-se.`} />
        </div>
      </div>
    </section>
  );
}
