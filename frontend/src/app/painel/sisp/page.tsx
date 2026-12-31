import { ActionForm } from "@/components/ActionForm";
import { EnvTag, Field, Topo } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import { saveSisp } from "../actions";

const ESTADO = {
  teste: ["Configurado: os pagamentos de teste vão ao SISP de teste.", "Sem credenciais: os pagamentos de teste usam o simulador."],
  producao: ["Configurado: pode receber pagamentos reais.", "Sem credenciais: ainda não pode receber pagamentos reais."],
};

export default async function Page() {
  await requireCompanyAdmin();
  const configs = await get<{ environment: string; posId: string; merchantId: string | null }[]>("/empresa/admin/sisp");
  return (
    <>
      <Topo title="Credenciais SISP" />
      <p className="max-w-2xl text-suave">Os dados do seu terminal de pagamento Vinti4, dados pela SISP. O dinheiro de cada pagamento vai para o terminal indicado aqui.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        {(["teste", "producao"] as const).map((env) => {
          const s = configs.find((x) => x.environment === env);
          return (
            <section key={env} className="card">
              <h2 className="flex flex-wrap items-center gap-3">Terminal <EnvTag env={env} /></h2>
              <p className="mt-1 mb-5 text-suave">{ESTADO[env][s ? 0 : 1]}</p>
              <ActionForm action={saveSisp.bind(null, env)} submit="Guardar credenciais">
                <Field label="POS ID" name="posId" defaultValue={s?.posId} inputMode="numeric" required />
                <Field label="Código de autorização (posAutCode)" name="posAutCode" type="password" autoComplete="new-password" required={!s}
                  hint={s ? "Guardado e cifrado. Preencha só para substituir." : "Fica cifrado e não volta a ser mostrado."} />
                <Field label="Merchant ID" name="merchantId" defaultValue={s?.merchantId ?? ""} hint="Opcional" />
              </ActionForm>
            </section>
          );
        })}
      </div>
    </>
  );
}
