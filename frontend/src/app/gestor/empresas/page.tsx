import Link from "next/link";
import { Abrir } from "@/components/Abrir";
import { ActionForm } from "@/components/ActionForm";
import { Logo, LogoInput } from "@/components/Logo";
import { Destaque, Estado, Field, Numero, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { money } from "@/lib/util";
import { createCompany } from "../actions";

type Linha = { id: string; name: string; active: boolean; teste: boolean; producao: boolean; total: number; logo: boolean };

const Iniciais = ({ nome }: { nome: string }) => <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tinta text-lg font-extrabold text-ouro">{nome.trim().slice(0, 2).toUpperCase()}</span>;

export default async function Page() {
  const companies = await get<Linha[]>("/gestor/empresas");
  return (
    <>
      <Topo title="Empresas" />
      <Destaque rotulo="Empresas no gateway" titulo="Abra uma empresa para configurar as credenciais SISP, criar chaves de API e gerir os utilizadores.">
        <Numero rotulo="Ativas" valor={companies.filter((c) => c.active).length} nota={`de ${companies.length}`} />
        <Numero rotulo="Com SISP de produção" valor={companies.filter((c) => c.producao).length} />
        <Numero rotulo="Recebido em produção" valor={money(companies.reduce((n, c) => n + c.total, 0))} />
      </Destaque>
      {companies.length ? (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {companies.map((c) => (
            <li key={c.id} className={`flex min-w-0 flex-col rounded-3xl border border-linha bg-white p-5 ${c.active ? "" : "opacity-80"}`}>
              <div className="flex items-start gap-3.5">
                {c.logo ? <Logo id={c.id} nome={c.name} fallback={<Iniciais nome={c.name} />} /> : <Iniciais nome={c.name} />}
                <div className="min-w-0 flex-1">
                  <h2 className="!text-lg leading-snug break-words"><Link className="hover:underline" href={`/gestor/empresas/${c.id}`}>{c.name}</Link></h2>
                  <p className="mt-1.5"><Estado ok={c.active}>{c.active ? "Ativa" : "Suspensa"}</Estado></p>
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-2.5 text-sm">
                <div className="rounded-2xl bg-fundo px-3.5 py-3"><dt className="text-suave">SISP produção</dt><dd className="mt-1 font-bold">{c.producao ? "Configurado" : "Por configurar"}</dd></div>
                <div className="rounded-2xl bg-fundo px-3.5 py-3"><dt className="text-suave">SISP teste</dt><dd className="mt-1 font-bold">{c.teste ? "Configurado" : "Simulador"}</dd></div>
              </dl>
              <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                <p className="min-w-0"><span className="block text-sm text-suave">Recebido em produção</span><strong className="text-lg whitespace-nowrap tabular-nums">{money(c.total)}</strong></p>
                <Link className="btn" href={`/gestor/empresas/${c.id}`} aria-label={`Configurar ${c.name}`}>Configurar</Link>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="vazio">Ainda não há empresas. Crie a primeira abaixo.</p>}
      <Abrir label="Nova empresa" open={!companies.length}>
        <ActionForm action={createCompany} submit="Criar empresa" className="space-y-6">
          <fieldset>
            <legend className="mb-3 font-bold">Empresa</legend>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Nome" name="nome" required />
              <Field label="NIF" name="nif" optional />
              <Field label="Email de apoio ao cliente" name="email" type="email" required hint="Aparece no recibo do cliente" />
              <Field label="Telefone" name="telefone" optional />
              <Field label="Website" name="website" type="url" optional placeholder="https://" />
            </div>
            <div className="mt-5"><p className="rotulo mb-2">Logótipo <span className="font-normal text-suave">(opcional)</span></p><LogoInput /></div>
          </fieldset>
          <fieldset>
            <legend className="mb-3 font-bold">Responsável</legend>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Nome" name="adminNome" required />
              <Field label="Email" name="adminEmail" type="email" required hint="Será a conta de entrada da empresa. Recebe por email uma palavra-passe provisória." />
            </div>
          </fieldset>
        </ActionForm>
      </Abrir>
    </>
  );
}
