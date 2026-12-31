import { ActionForm, type ActionState } from "./ActionForm";
import { Copiar } from "./Copiar";
import { EnvTag, Estado, Field } from "./ui";
import { dateTime } from "@/lib/util";

export type Cliente = { id: string; name: string; environment: string; clientId: string; returnUrl: string; webhookUrl: string | null; active: boolean; lastUsedAt: string | null };
type Acao = (prev: ActionState, data: FormData) => Promise<ActionState>;

/** Uma integração já criada: Client ID, endereços editáveis, novo segredo, ativar ou desativar, e eliminar. Igual no painel da empresa e na ficha do gestor. */
export function Integracao({ c, update, rotate, toggle, remove }: { c: Cliente; update: Acao; rotate: Acao; toggle: Acao; remove: Acao }) {
  return (
    <section className="card">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tinta text-lg font-extrabold text-ouro">{c.name.trim().slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0">
            <h3 className="truncate text-lg" title={c.name}>{c.name}</h3>
            <p className="text-sm text-suave">Último uso: {c.lastUsedAt ? dateTime(c.lastUsedAt) : "nunca"}</p>
          </div>
        </div>
        <p className="flex flex-wrap gap-2"><EnvTag env={c.environment} /><Estado ok={c.active}>{c.active ? "Ativa" : "Desativada"}</Estado></p>
      </div>
      <div className="space-y-6">
        <div className="rounded-2xl bg-fundo p-4"><p className="mb-1.5 text-sm font-medium">Client ID</p><Copiar value={c.clientId} label="Client ID" /></div>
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
