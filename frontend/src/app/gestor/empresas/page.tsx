import Link from "next/link";
import { Abrir } from "@/components/Abrir";
import { ActionForm } from "@/components/ActionForm";
import { Field, Ponto, Topo } from "@/components/ui";
import { get } from "@/lib/backend";
import { money } from "@/lib/util";
import { createCompany } from "../actions";

export default async function Page() {
  const companies = await get<{ id: string; name: string; active: boolean; teste: boolean; producao: boolean; total: number }[]>("/gestor/empresas");
  return (
    <>
      <Topo title="Empresas" />
      {companies.length ? (
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead><tr><th>Empresa</th><th>Estado</th><th>SISP produção</th><th>SISP teste</th><th className="text-right">Recebido em produção</th></tr></thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold"><Link className="ligacao" href={`/gestor/empresas/${c.id}`}>{c.name}</Link></td>
                  <td><Ponto ok={c.active}>{c.active ? "Ativa" : "Suspensa"}</Ponto></td>
                  <td><Ponto ok={c.producao}>{c.producao ? "Configurado" : "Por configurar"}</Ponto></td>
                  <td><Ponto ok={c.teste}>{c.teste ? "Configurado" : "Simulador"}</Ponto></td>
                  <td className="text-right font-bold whitespace-nowrap tabular-nums">{money(c.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="rounded-xl bg-fundo px-5 py-10 text-center text-suave">Ainda não há empresas. Crie a primeira abaixo.</p>}
      <Abrir label="Nova empresa" open={!companies.length}>
        <ActionForm action={createCompany} submit="Criar empresa" className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nome" name="nome" required />
            <Field label="NIF" name="nif" />
            <Field label="Email de apoio ao cliente" name="email" type="email" required />
            <Field label="Telefone" name="telefone" />
            <Field label="Website" name="website" type="url" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nome do responsável" name="adminNome" required />
            <Field label="Email do responsável" name="adminEmail" type="email" required hint="Será a conta de entrada da empresa" />
          </div>
        </ActionForm>
      </Abrir>
    </>
  );
}
