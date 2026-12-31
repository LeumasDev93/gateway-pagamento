import { ActionForm } from "@/components/ActionForm";
import { Abrir } from "@/components/Abrir";
import { Destaque, Field, Numero, Pessoa, Select, Topo } from "@/components/ui";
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
      <Destaque rotulo="Acesso ao painel" titulo="Um administrador gere credenciais, chaves e utilizadores. Quem tem só leitura vê apenas os movimentos.">
        <Numero rotulo="Ativos" valor={users.filter((u) => u.active).length} nota={`de ${users.length}`} />
        <Numero rotulo="Administradores" valor={users.filter((u) => u.role === "ADMIN").length} />
        <Numero rotulo="Só leitura" valor={users.filter((u) => u.role !== "ADMIN").length} />
      </Destaque>
      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {users.map((u) => (
          <Pessoa key={u.id} name={u.name} email={u.email} role={u.role} active={u.active} you={u.id === user.id}>
            {u.id !== user.id && <ActionForm key={String(u.active)} action={toggleUser.bind(null, u.id, !u.active)} submit={u.active ? "Desativar" : "Ativar"} secondary danger={u.active} className="flex flex-wrap items-center gap-3"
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
          <p className="text-sm text-suave">O utilizador recebe por email uma palavra-passe provisória. Se o gateway não tiver o envio de emails ligado, ela aparece aqui para a entregar.</p>
        </ActionForm>
      </Abrir>
    </>
  );
}
