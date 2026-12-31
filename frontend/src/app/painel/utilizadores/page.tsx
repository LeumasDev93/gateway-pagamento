import { ActionForm } from "@/components/ActionForm";
import { Abrir } from "@/components/Abrir";
import { Field, Topo } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import type { PanelUser } from "@/lib/types";
import { addUser, toggleUser } from "../actions";

export default async function Page() {
  const user = await requireCompanyAdmin();
  const users = await get<PanelUser[]>("/empresa/admin/utilizadores");
  return (
    <>
      <Topo title="Utilizadores" />
      <ul className="divide-y divide-linha border-y border-linha">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <span className="min-w-0"><strong>{u.name}</strong>{!u.active && <span className="ml-2 text-suave">(desativado)</span>}<br /><span className="break-all text-suave">{u.email} · {u.role === "ADMIN" ? "Administrador" : "Só leitura"}</span></span>
            {u.id !== user.id && <ActionForm key={String(u.active)} action={toggleUser.bind(null, u.id, !u.active)} submit={u.active ? "Desativar" : "Ativar"} secondary />}
          </li>
        ))}
      </ul>
      <Abrir label="Novo utilizador">
        <ActionForm action={addUser} submit="Criar utilizador">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nome" name="nome" required />
            <Field label="Email" name="email" type="email" required />
            <label className="rotulo">Perfil<select name="perfil" className="campo font-normal"><option value="LEITURA">Só leitura</option><option value="ADMIN">Administrador</option></select></label>
          </div>
        </ActionForm>
      </Abrir>
    </>
  );
}
