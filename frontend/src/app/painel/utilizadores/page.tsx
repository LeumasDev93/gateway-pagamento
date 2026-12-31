import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import type { PanelUser } from "@/lib/types";
import { addUser, toggleUser } from "../actions";

export default async function Page() {
  const user = await requireCompanyAdmin();
  const users = await get<PanelUser[]>("/empresa/admin/utilizadores");
  return (
    <>
      <h1 className="text-2xl font-semibold">Utilizadores</h1>
      <ul className="card divide-y divide-linha text-sm">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{u.name} · {u.email} · {u.role === "ADMIN" ? "Administrador" : "Só leitura"}{!u.active && " · desativado"}</span>
            {u.id !== user.id && <ActionForm key={String(u.active)} action={toggleUser.bind(null, u.id, !u.active)} submit={u.active ? "Desativar" : "Ativar"} secondary />}
          </li>
        ))}
      </ul>
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Novo utilizador</h2>
        <ActionForm action={addUser} submit="Criar utilizador">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Nome" name="nome" required />
            <Field label="Email" name="email" type="email" required />
            <label className="rotulo">Perfil<select name="perfil" className="campo font-normal"><option value="LEITURA">Só leitura</option><option value="ADMIN">Administrador</option></select></label>
          </div>
        </ActionForm>
      </section>
    </>
  );
}
