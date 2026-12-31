import Link from "next/link";
import { SispForm, type SispConfig } from "@/components/SispForm";
import { Seccao, Topo } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import { saveSisp } from "../actions";

export default async function Page() {
  await requireCompanyAdmin();
  const configs = await get<SispConfig[]>("/empresa/admin/sisp");
  return (
    <>
      <Topo title="Credenciais SISP" />
      <p className="max-w-2xl text-suave">Os dados do seu terminal de pagamento Vinti4, dados pela SISP. O dinheiro de cada pagamento vai para o terminal indicado aqui.</p>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {(["producao", "teste"] as const).map((env) => <SispForm key={env} env={env} config={configs.find((x) => x.environment === env)} action={saveSisp.bind(null, env)} />)}
      </div>
      <Seccao title="O que o gateway trata por si" intro="Não precisa de configurar nada disto.">
        <dl className="grid gap-x-8 gap-y-4 text-[15px] sm:grid-cols-2">
          {[
            ["Moeda", "Escudo cabo-verdiano (código 132)."],
            ["Versão do fingerprint", "1, calculada pelo gateway em cada pagamento."],
            ["Callback do SISP", "O SISP responde ao gateway, que confirma o pagamento e avisa a sua plataforma."],
            ["Endereços de sucesso, cancelamento e erro", <>Definidos em <Link className="ligacao" href="/painel/integracao">Integração</Link>, no URL de retorno de cada plataforma. O estado do pagamento vai nesse endereço.</>],
          ].map(([k, v], i) => <div key={i}><dt className="font-semibold">{k}</dt><dd className="mt-0.5 text-suave">{v}</dd></div>)}
        </dl>
      </Seccao>
    </>
  );
}
