import { ActionForm } from "@/components/ActionForm";
import { Abrir } from "@/components/Abrir";
import { Field, Pessoa, Select, Topo } from "@/components/ui";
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
      <p className="max-w-2xl text-suave">Quem pode entrar no painel da sua empresa. Um administrador gere credenciais, chaves e utilizadores. Só leitura vê apenas os movimentos.</p>
      <ul className="divide-y divide-linha rounded-xl border border-linha bg-white px-5">
        {users.map((u) => (
          <Pessoa key={u.id} name={u.name} email={u.email} role={u.role} active={u.active} you={u.id === user.id}>
            {u.id !== user.id && <ActionForm key={String(u.active)} action={toggleUser.bind(null, u.id, !u.active)} submit={u.active ? "Desativar" : "Ativar"} secondary danger={u.active} className="flex flex-wrap items-center justify-end gap-3"
              confirm={u.active ? `${u.name} deixa de poder entrar. Desativar?` : undefined} />}
          </Pessoa>
        ))}
      </ul>
      <Abrir label="Novo utilizador">
        <ActionForm action={addUser} submit="Criar utilizador">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nome" name="nome" required />
            <Field label="Email" name="email" type="email" required />
            <Select label="Perfil" name="perfil"><option value="LEITURA">Só leitura</option><option value="ADMIN">Administrador</option></Select>
          </div>
          <p className="text-sm text-suave">Ao criar, aparece uma palavra-passe provisória para entregar ao utilizador.</p>
        </ActionForm>
      </Abrir>
    </>
  );
}
