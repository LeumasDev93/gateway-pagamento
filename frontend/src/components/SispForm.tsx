import { ActionForm, type ActionState } from "./ActionForm";
import { EnvTag, Estado, Field, Seccao, Select } from "./ui";

export type SispConfig = { environment: string; posId: string; merchantId: string | null; initUrl: string | null; language: string };

const OFICIAL = {
  teste: "https://3dsteste.vinti4net.cv/3ds_middleware_php/public/3ds_init.php",
  producao: "https://mc.vinti4net.cv/Client_VbV_v2/biz_vbv_clientdata.jsp",
};
const ESTADO = {
  teste: ["Os pagamentos de teste vão ao SISP de teste.", "Sem credenciais, os pagamentos de teste usam o simulador do gateway."],
  producao: ["Pode receber pagamentos reais.", "Sem credenciais, não pode receber pagamentos reais."],
};

/** Credenciais do terminal SISP de um ambiente. Igual no painel da empresa e na ficha do gestor. */
export function SispForm({ env, config: s, action }: { env: "teste" | "producao"; config?: SispConfig; action: (prev: ActionState, data: FormData) => Promise<ActionState> }) {
  const id = `sisp-${env}`;
  return (
    <Seccao icone="cartao" title={<>Terminal <EnvTag env={env} /></>} intro={ESTADO[env][s ? 0 : 1]}
      aside={<Estado ok={Boolean(s)}>{s ? "Configurado" : env === "teste" ? "Simulador" : "Por configurar"}</Estado>}>
      <ActionForm action={action} submit="Guardar credenciais">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Field label="POS ID" name="posId" id={`${id}-pos`} defaultValue={s?.posId} inputMode="numeric" required />
          <Field label="Merchant ID" name="merchantId" optional defaultValue={s?.merchantId ?? ""} />
        </div>
        <Field label="Código de autorização (posAutCode)" name="posAutCode" type="password" autoComplete="new-password" required={!s}
          placeholder={s ? "Guardado. Escreva só para o trocar" : undefined} hint="Fica cifrado e não volta a ser mostrado." />
        <Select label="Idioma da página de pagamento" name="language" defaultValue={s?.language ?? "pt"}><option value="pt">Português</option><option value="en">Inglês</option></Select>
        <details className="rounded-2xl bg-fundo px-4 py-3" open={Boolean(s?.initUrl)}>
          <summary className="cursor-pointer text-sm font-semibold text-marca">Usar outro endereço do SISP</summary>
          <div className="mt-3">
            <Field label="Endereço do SISP (Init URL)" name="initUrl" type="url" optional defaultValue={s?.initUrl ?? ""} placeholder={OFICIAL[env]} hint="Em branco usa o endereço oficial deste ambiente. Só mude se a SISP lhe der outro." />
          </div>
        </details>
      </ActionForm>
    </Seccao>
  );
}
