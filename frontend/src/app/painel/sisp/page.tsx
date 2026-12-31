import Link from "next/link";
import { SispForm, type SispConfig } from "@/components/SispForm";
import { Destaque, ICONES, Numero, Topo } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import { saveSisp } from "../actions";

const TRATA: [keyof typeof ICONES, string, React.ReactNode][] = [
  ["moeda", "Moeda", "Escudo cabo-verdiano (código 132)."],
  ["escudo", "Versão do fingerprint", "1, calculada pelo gateway em cada pagamento."],
  ["voltar", "Callback do SISP", "O SISP responde ao gateway, que confirma o pagamento e avisa a sua plataforma."],
  ["ligacao", "Endereços de sucesso, cancelamento e erro", <>Definidos em <Link className="ligacao" href="/painel/integracao">Integração</Link>, no URL de retorno de cada plataforma.</>],
];

export default async function Page() {
  await requireCompanyAdmin();
  const configs = await get<SispConfig[]>("/empresa/admin/sisp");
  const de = (env: string) => configs.find((x) => x.environment === env);
  return (
    <>
      <Topo title="Credenciais SISP" />
      <Destaque rotulo="Terminais Vinti4" titulo="Os dados do seu terminal de pagamento, dados pela SISP. O dinheiro de cada pagamento vai para o terminal indicado aqui.">
        <Numero rotulo="Produção" valor={de("producao") ? "Configurado" : "Por configurar"} nota={de("producao") ? `POS ${de("producao")!.posId}` : "Não recebe pagamentos reais"} />
        <Numero rotulo="Teste" valor={de("teste") ? "Configurado" : "Simulador"} nota={de("teste") ? `POS ${de("teste")!.posId}` : "Sem cobrança real"} />
      </Destaque>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {(["producao", "teste"] as const).map((env) => <SispForm key={env} env={env} config={de(env)} action={saveSisp.bind(null, env)} />)}
      </div>
      <section className="card">
        <h2 className="!text-[13px] font-bold tracking-wider text-suave uppercase">O que o gateway trata por si</h2>
        <p className="mt-1.5 text-[15px] text-suave">Não precisa de configurar nada disto.</p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
          {TRATA.map(([icone, k, v]) => (
            <div key={k} className="rounded-2xl bg-fundo p-4">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6 text-marca" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONES[icone]} /></svg>
              <dt className="mt-3 font-bold">{k}</dt><dd className="mt-1 text-sm leading-snug text-suave">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
