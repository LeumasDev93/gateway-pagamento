import { headers } from "next/headers";
import { ActionForm } from "@/components/ActionForm";
import { Copiar } from "@/components/Copiar";
import { Destaque, Estado, Field, Numero, Seccao, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { saveEmail, savePortal, saveSettings, testEmail } from "../actions";

type Portal = { url: string | null; appPainel: string | null; appApi: string | null; chavePainel: boolean; chaveApi: boolean; estadoPainel: string; estadoApi: string };

export default async function Page() {
  const [{ url }, portal, email, h] = await Promise.all([get<{ url: string | null }>("/endereco"), get<Portal>("/gestor/portal"), get<{ remetente: string | null; chave: boolean }>("/gestor/email"), headers()]);
  const host = h.get("host") ?? "";
  const site = `${h.get("x-forwarded-proto")?.split(",")[0] ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const chave = (existe: boolean) => ({ type: "password", autoComplete: "off", placeholder: existe ? "Guardada. Escreva só para a trocar" : "m360_…" });
  const linhas = [
    ["Endereço da aplicação", site],
    ["URL de callback", `${site}/api/auth/sso/callback`],
    ["Caminho de saúde dos painéis", "/api/saude"],
    ...(url ? [["URL base da API", url]] : []),
    ["Caminho de saúde da API", "/actuator/health"],
  ];
  return (
    <>
      <Topo title="Definições" />
      <Destaque rotulo="Configuração do gateway" titulo="O endereço público da API é obrigatório para criar pagamentos. O Portal 360 é opcional.">
        <Numero rotulo="Endereço da API" valor={url ? "Definido" : "Por definir"} />
        <Numero rotulo="Envio de emails" valor={email.remetente ? "Ligado" : "Desligado"} />
        <Numero rotulo="Portal 360" valor={portal.url ? "Ligado" : "Desligado"} />
        <Numero rotulo="Monitorização" valor={portal.estadoPainel === "Ligada" && portal.estadoApi === "Ligada" ? "Ligada" : portal.url ? "Com falhas" : "Desligada"} />
      </Destaque>
      <div className="grid items-start gap-5 min-[1400px]:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <div className="min-w-0 space-y-5">
      <Seccao icone="ligacao" title="Endereço público da API" intro="É para aqui que o SISP devolve o cliente depois de pagar. Sem este endereço não é possível criar pagamentos."
        aside={<Estado ok={Boolean(url)}>{url ? "Definido" : "Por definir"}</Estado>}>
        <ActionForm action={saveSettings} submit="Guardar endereço">
          <Field label="Endereço" name="url" type="url" required defaultValue={url ?? ""} placeholder="https://api.exemplo.cv"
            hint="O domínio da API no Coolify, só com https:// e sem caminho." />
        </ActionForm>
      </Seccao>
      <Seccao icone="chave" title="Envio de emails (Resend)" intro="Com o envio ligado, a palavra-passe provisória de uma conta nova ou reposta vai por email para o utilizador e deixa de aparecer no painel."
        aside={<Estado ok={Boolean(email.remetente)}>{email.remetente ? "Ligado" : "Desligado"}</Estado>}>
        <ActionForm action={saveEmail} submit="Guardar envio de emails">
          <Field label="Chave de API do Resend" name="chave" type="password" autoComplete="off" required={!email.chave} placeholder={email.chave ? "Guardada. Escreva só para a trocar" : "re_…"}
            hint="Cria-se em resend.com, em API Keys. Fica cifrada e não volta a ser mostrada." />
          <Field label="Remetente" name="remetente" defaultValue={email.remetente ?? ""} placeholder="Gateway SISP <nao-responder@oseudominio.cv>"
            hint="O domínio tem de estar verificado no Resend. Em branco desliga o envio." />
        </ActionForm>
        {email.remetente && (
          <div className="mt-5 border-t border-linha pt-5">
            <p className="mb-3 text-[15px] text-suave">Envia um email de teste para o seu próprio endereço.</p>
            <ActionForm action={testEmail} submit="Enviar email de teste" pendingLabel="A enviar…" secondary />
          </div>
        )}
      </Seccao>
      </div>
      <Seccao icone="escudo" title="Portal 360" intro="Opcional. Permite ao gestor entrar pelo portal e envia a monitorização dos painéis e da API."
        aside={<Estado ok={Boolean(portal.url)}>{portal.url ? "Ligado" : "Desligado"}</Estado>}>
        <div className="space-y-7">
          <div>
            <h3>1. Registe o gateway no portal</h3>
            <p className="mt-1 mb-3 text-[15px] text-suave">Crie uma aplicação no Portal 360 com estes valores. A mesma aplicação serve para os painéis e para a API.</p>
            <dl className="space-y-2 text-[15px]">
              {linhas.map(([k, v]) => <div key={k} className="grid items-center gap-x-4 gap-y-1.5 rounded-2xl bg-fundo px-4 py-3 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="font-medium">{k}</dt><dd><Copiar value={v} label={k} /></dd></div>)}
            </dl>
            {!url && <p className="ajuda">O URL base da API aparece aqui depois de guardar o endereço público, em cima.</p>}
          </div>
          <div>
            <h3>2. Escreva aqui os dados do portal</h3>
            <dl className="mt-2 mb-4 flex flex-wrap gap-x-8 gap-y-1 text-[15px]">
              <div className="flex gap-2"><dt className="text-suave">Monitorização dos painéis:</dt><dd><Estado ok={portal.estadoPainel === "Ligada"}>{portal.estadoPainel}</Estado></dd></div>
              <div className="flex gap-2"><dt className="text-suave">Monitorização da API:</dt><dd><Estado ok={portal.estadoApi === "Ligada"}>{portal.estadoApi}</Estado></dd></div>
            </dl>
            <ActionForm action={savePortal} submit="Guardar ligação ao portal">
              <Field label="Endereço do Portal 360" name="url" type="url" defaultValue={portal.url ?? ""} placeholder="https://portal.exemplo.cv"
                hint="Igual ao PORTAL_URL do portal, sem caminho. Em branco desliga a entrada pelo portal e a monitorização." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Código da aplicação" name="appPainel" defaultValue={portal.appPainel ?? ""} placeholder="gateway-painel" />
                <Field label="Chave de monitorização" name="chavePainel" {...chave(portal.chavePainel)} />
              </div>
              <details className="rounded-2xl bg-fundo px-4 py-3" open={Boolean(portal.appApi)}>
                <summary className="cursor-pointer text-sm font-semibold text-marca">Registei a API como aplicação separada</summary>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Código da aplicação da API" name="appApi" defaultValue={portal.appApi ?? ""} placeholder="gateway-api" hint="Em branco, a API usa a aplicação de cima." />
                  <Field label="Chave de monitorização da API" name="chaveApi" {...chave(portal.chaveApi)} />
                </div>
              </details>
            </ActionForm>
          </div>
        </div>
      </Seccao>
      </div>
    </>
  );
}
