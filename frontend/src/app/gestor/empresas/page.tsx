import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { get } from "@/lib/backend";
import { money } from "@/lib/util";
import { createCompany } from "../actions";

export default async function Page() {
  const companies = await get<{ id: string; name: string; active: boolean; teste: boolean; producao: boolean; total: number }[]>("/gestor/empresas");
  return (
    <>
      <h1 className="text-2xl font-semibold">Empresas</h1>
      {companies.length ? (
        <div className="card overflow-x-auto p-0">
          <table className="tabela">
            <thead><tr><th>Empresa</th><th>SISP teste</th><th>SISP produção</th><th>Estado</th><th className="text-right">Recebido (produção)</th></tr></thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id}>
                  <td><Link className="ligacao" href={`/gestor/empresas/${c.id}`}>{c.name}</Link></td>
                  <td>{c.teste ? "Configurado" : "Simulador"}</td>
                  <td>{c.producao ? "Configurado" : "Por configurar"}</td>
                  <td>{c.active ? "Ativa" : "Suspensa"}</td>
                  <td className="text-right tabular-nums">{money(c.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="card text-sm text-suave">Crie a primeira empresa no formulário abaixo.</p>}
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Nova empresa</h2>
        <ActionForm action={createCompany} submit="Criar empresa">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nome" name="nome" required />
            <Field label="NIF" name="nif" />
            <Field label="Email de apoio ao cliente" name="email" type="email" required />
            <Field label="Telefone" name="telefone" />
            <Field label="Website" name="website" type="url" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nome do responsável" name="adminNome" required />
            <Field label="Email do responsável" name="adminEmail" type="email" required hint="Será a conta de entrada da empresa" />
          </div>
        </ActionForm>
      </section>
    </>
  );
}
