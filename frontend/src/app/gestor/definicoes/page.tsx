import { ActionForm } from "@/components/ActionForm";
import { Field, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { saveSettings } from "../actions";

export default async function Page() {
  const { url } = await get<{ url: string | null }>("/endereco");
  return (
    <>
      <Topo title="Definições" />
      <section className="card max-w-xl">
        <ActionForm action={saveSettings} submit="Guardar">
          <Field label="Endereço público da API" name="url" type="url" required defaultValue={url ?? ""} placeholder="https://api.exemplo.cv"
            hint="O domínio da API no Coolify, só com https:// e sem caminho. É para aqui que o SISP devolve o cliente depois de pagar." />
        </ActionForm>
      </section>
    </>
  );
}
