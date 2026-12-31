import { headers } from "next/headers";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { get } from "@/lib/backend";
import { savePortal, saveSettings } from "../actions";

type Portal = { url: string | null; appPainel: string | null; appApi: string | null; chavePainel: boolean; chaveApi: boolean; estadoPainel: string; estadoApi: string };

export default async function Page() {
  const [{ url }, portal, h] = await Promise.all([get<{ url: string | null }>("/endereco"), get<Portal>("/gestor/portal"), headers()]);
  const host = h.get("host") ?? "";
  const site = `${h.get("x-forwarded-proto")?.split(",")[0] ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
  const chave = (existe: boolean) => ({ type: "password", autoComplete: "off", placeholder: existe ? "Guardada. Escreva só para a trocar" : "m360_…" });
  const linhas = [
    ["Painéis: endereço da aplicação", site],
    ["Painéis: URL de callback", `${site}/api/auth/sso/callback`],
    ["Painéis: caminho de saúde", "/api/saude"],
    ["API: URL base", url ?? "Defina primeiro o endereço público da API"],
    ["API: caminho de saúde", "/actuator/health"],
  ];
  return (
    <>
      <h1 className="text-2xl font-semibold">Definições</h1>
      <section className="card max-w-xl">
        <ActionForm action={saveSettings} submit="Guardar">
          <Field label="Endereço público da API" name="url" type="url" required defaultValue={url ?? ""} placeholder="https://api.exemplo.cv"
            hint="O domínio da API no Coolify, só com https:// e sem caminho. É para aqui que o SISP devolve o cliente depois de pagar." />
        </ActionForm>
      </section>
      <section className="card max-w-xl space-y-4">
        <h2 className="text-lg font-semibold">Portal 360</h2>
        <p className="text-sm text-suave">Entrada do gestor e monitorização. Registe no portal duas aplicações, uma para os painéis e outra para a API, com estes valores:</p>
        <dl className="space-y-1 text-sm">
          {linhas.map(([k, v]) => <div key={k}><dt className="text-suave">{k}</dt><dd className="break-all font-mono select-all">{v}</dd></div>)}
        </dl>
        <ActionForm action={savePortal} submit="Guardar">
          <Field label="Endereço do Portal 360" name="url" type="url" defaultValue={portal.url ?? ""} placeholder="https://portal.exemplo.cv"
            hint="Igual ao PORTAL_URL do portal, sem caminho. Em branco desliga a entrada pelo portal e a monitorização." />
          <Field label="Código da aplicação dos painéis" name="appPainel" defaultValue={portal.appPainel ?? ""} placeholder="gateway-painel" />
          <Field label="Chave de monitorização dos painéis" name="chavePainel" {...chave(portal.chavePainel)} hint={`Monitorização dos painéis: ${portal.estadoPainel}`} />
          <Field label="Código da aplicação da API" name="appApi" defaultValue={portal.appApi ?? ""} placeholder="gateway-api" />
          <Field label="Chave de monitorização da API" name="chaveApi" {...chave(portal.chaveApi)} hint={`Monitorização da API: ${portal.estadoApi}`} />
        </ActionForm>
      </section>
    </>
  );
}
