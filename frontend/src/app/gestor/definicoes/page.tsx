import { headers } from "next/headers";
import { ActionForm } from "@/components/ActionForm";
import { Copiar } from "@/components/Copiar";
import { Field, Ponto, Seccao, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { savePortal, saveSettings } from "../actions";

type Portal = { url: string | null; appPainel: string | null; appApi: string | null; chavePainel: boolean; chaveApi: boolean; estadoPainel: string; estadoApi: string };

export default async function Page() {
  const [{ url }, portal, h] = await Promise.all([get<{ url: string | null }>("/endereco"), get<Portal>("/gestor/portal"), headers()]);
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
      <Seccao className="max-w-3xl" title="Endereço público da API" intro="É para aqui que o SISP devolve o cliente depois de pagar. Sem este endereço não é possível criar pagamentos."
        aside={<Ponto ok={Boolean(url)}>{url ? "Definido" : "Por definir"}</Ponto>}>
        <ActionForm action={saveSettings} submit="Guardar endereço">
          <Field label="Endereço" name="url" type="url" required defaultValue={url ?? ""} placeholder="https://api.exemplo.cv"
            hint="O domínio da API no Coolify, só com https:// e sem caminho." />
        </ActionForm>
      </Seccao>
      <Seccao className="max-w-3xl" title="Portal 360" intro="Opcional. Permite ao gestor entrar pelo portal e envia a monitorização dos painéis e da API."
        aside={<Ponto ok={Boolean(portal.url)}>{portal.url ? "Ligado" : "Desligado"}</Ponto>}>
        <div className="space-y-7">
          <div>
            <h3>1. Registe o gateway no portal</h3>
            <p className="mt-1 mb-3 text-[15px] text-suave">Crie uma aplicação no Portal 360 com estes valores. A mesma aplicação serve para os painéis e para a API.</p>
            <dl className="divide-y divide-linha border-y border-linha text-[15px]">
              {linhas.map(([k, v]) => <div key={k} className="grid items-center gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="text-suave">{k}</dt><dd><Copiar value={v} label={k} /></dd></div>)}
            </dl>
            {!url && <p className="ajuda">O URL base da API aparece aqui depois de guardar o endereço público, em cima.</p>}
          </div>
          <div>
            <h3>2. Escreva aqui os dados do portal</h3>
            <dl className="mt-2 mb-4 flex flex-wrap gap-x-8 gap-y-1 text-[15px]">
              <div className="flex gap-2"><dt className="text-suave">Monitorização dos painéis:</dt><dd><Ponto ok={portal.estadoPainel === "Ligada"}>{portal.estadoPainel}</Ponto></dd></div>
              <div className="flex gap-2"><dt className="text-suave">Monitorização da API:</dt><dd><Ponto ok={portal.estadoApi === "Ligada"}>{portal.estadoApi}</Ponto></dd></div>
            </dl>
            <ActionForm action={savePortal} submit="Guardar ligação ao portal">
              <Field label="Endereço do Portal 360" name="url" type="url" defaultValue={portal.url ?? ""} placeholder="https://portal.exemplo.cv"
                hint="Igual ao PORTAL_URL do portal, sem caminho. Em branco desliga a entrada pelo portal e a monitorização." />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Código da aplicação" name="appPainel" defaultValue={portal.appPainel ?? ""} placeholder="gateway-painel" />
                <Field label="Chave de monitorização" name="chavePainel" {...chave(portal.chavePainel)} />
              </div>
              <details className="rounded-lg bg-fundo px-4 py-3" open={Boolean(portal.appApi)}>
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
    </>
  );
}
