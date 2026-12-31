import Link from "next/link";
import { Abrir } from "@/components/Abrir";
import { ActionForm } from "@/components/ActionForm";
import { Field, Ponto, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { money } from "@/lib/util";
import { createCompany } from "../actions";

type Linha = { id: string; name: string; active: boolean; teste: boolean; producao: boolean; total: number };

const Estado = ({ c }: { c: Linha }) => <Ponto ok={c.active}>{c.active ? "Ativa" : "Suspensa"}</Ponto>;
const Producao = ({ c }: { c: Linha }) => <Ponto ok={c.producao}>{c.producao ? "Configurado" : "Por configurar"}</Ponto>;
const Teste = ({ c }: { c: Linha }) => <Ponto ok={c.teste}>{c.teste ? "Configurado" : "Simulador"}</Ponto>;

export default async function Page() {
  const companies = await get<Linha[]>("/gestor/empresas");
  return (
    <>
      <Topo title="Empresas" />
      {companies.length ? (
        <>
          <p className="text-suave">Abra uma empresa para configurar as credenciais SISP, criar chaves de API e gerir os utilizadores.</p>
          <ul className="space-y-3 md:hidden">
            {companies.map((c) => (
              <li key={c.id} className="card space-y-3">
                <div className="flex items-start justify-between gap-3"><strong className="min-w-0 text-lg leading-snug break-words">{c.name}</strong><Estado c={c} /></div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[15px]">
                  <dt className="text-suave">SISP produção</dt><dd><Producao c={c} /></dd>
                  <dt className="text-suave">SISP teste</dt><dd><Teste c={c} /></dd>
                  <dt className="text-suave">Recebido</dt><dd className="font-bold tabular-nums">{money(c.total)}</dd>
                </dl>
                <Link className="btn w-full" href={`/gestor/empresas/${c.id}`}>Configurar</Link>
              </li>
            ))}
          </ul>
          <div className="relative hidden overflow-x-auto rounded-xl border border-linha bg-white px-5 pb-1 md:block">
            <table className="tabela border-t-0">
              <thead><tr><th>Empresa</th><th>SISP produção</th><th className="hidden min-[1150px]:table-cell">SISP teste</th><th className="text-right">Recebido em produção</th><th><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>
                {companies.map((c) => (
                  <tr key={c.id}>
                    <td className="w-full min-w-[11rem] font-semibold">
                      <Link className="ligacao" href={`/gestor/empresas/${c.id}`}>{c.name}</Link>
                      {!c.active && <span className="etiqueta ml-2 bg-slate-200 text-slate-700">Suspensa</span>}
                    </td>
                    <td><Producao c={c} /></td>
                    <td className="hidden min-[1150px]:table-cell"><Teste c={c} /></td>
                    <td className="text-right font-bold whitespace-nowrap tabular-nums">{money(c.total)}</td>
                    <td className="w-px text-right"><Link className="btn-sec" href={`/gestor/empresas/${c.id}`} aria-label={`Configurar ${c.name}`}>Configurar</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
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
          </fieldset>
          <fieldset>
            <legend className="mb-3 font-bold">Responsável</legend>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Nome" name="adminNome" required />
              <Field label="Email" name="adminEmail" type="email" required hint="Será a conta de entrada da empresa. Recebe uma palavra-passe provisória." />
            </div>
          </fieldset>
        </ActionForm>
      </Abrir>
    </>
  );
}
