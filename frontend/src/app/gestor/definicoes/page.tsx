import { headers } from "next/headers";
import { ActionForm } from "@/components/ActionForm";
import { Copiar } from "@/components/Copiar";
import { Field, Topo } from "@/components/ui";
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
      <Topo title="Definições" />
      <section className="card max-w-xl">
        <ActionForm action={saveSettings} submit="Guardar">
          <Field label="Endereço público da API" name="url" type="url" required defaultValue={url ?? ""} placeholder="https://api.exemplo.cv"
            hint="O domínio da API no Coolify, só com https:// e sem caminho. É para aqui que o SISP devolve o cliente depois de pagar." />
        </ActionForm>
      </section>
      <section className="card max-w-xl space-y-4">
        <h2>Portal 360</h2>
        <p className="text-sm text-suave">Entrada do gestor e monitorização. Registe o gateway no portal como uma aplicação, com estes valores. A mesma aplicação serve para os painéis e para a API.</p>
        <dl className="space-y-3 text-sm">
          {linhas.map(([k, v]) => <div key={k}><dt className="text-suave">{k}</dt><dd><Copiar value={v} label={k} /></dd></div>)}
        </dl>
        <ActionForm action={savePortal} submit="Guardar">
          <Field label="Endereço do Portal 360" name="url" type="url" defaultValue={portal.url ?? ""} placeholder="https://portal.exemplo.cv"
            hint="Igual ao PORTAL_URL do portal, sem caminho. Em branco desliga a entrada pelo portal e a monitorização." />
          <Field label="Código da aplicação" name="appPainel" defaultValue={portal.appPainel ?? ""} placeholder="gateway-painel" />
          <Field label="Chave de monitorização" name="chavePainel" {...chave(portal.chavePainel)} hint={`Painéis: ${portal.estadoPainel}. API: ${portal.estadoApi}.`} />
          <details className="rounded-lg bg-fundo p-4">
            <summary className="cursor-pointer text-sm font-semibold text-marca">Registei a API como aplicação separada</summary>
            <div className="mt-4 space-y-3">
              <Field label="Código da aplicação da API" name="appApi" defaultValue={portal.appApi ?? ""} placeholder="gateway-api" hint="Em branco, a API usa a aplicação de cima." />
              <Field label="Chave de monitorização da API" name="chaveApi" {...chave(portal.chaveApi)} />
            </div>
          </details>
        </ActionForm>
      </section>
    </>
  );
}
