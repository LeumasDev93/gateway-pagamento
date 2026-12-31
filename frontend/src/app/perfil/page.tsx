import { changePasswordPerfil } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Avatar } from "@/components/Conta";
import { PasswordField } from "@/components/PasswordField";
import { Seccao, Shell, Topo } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { menu, PAPEL } from "@/lib/menu";

export const metadata = { title: "Perfil · Gateway SISP" };

export default async function Perfil() {
  const user = await requireUser();
  const dados: [string, string | null][] = [["Nome", user.name], ["Email", user.email], ["Perfil", PAPEL[user.role]], ["Empresa", user.companyName], ["Entrada", user.sso ? "Pelo Portal 360" : "Email e palavra-passe"]];
  return (
    <Shell user={user} {...menu(user)}>
      <Topo title="Perfil" />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="card">
          <div className="flex items-center gap-4">
            <Avatar nome={user.name} className="h-16 w-16 text-xl" />
            <div className="min-w-0"><h2 className="truncate">{user.name}</h2><p className="truncate text-suave">{user.email}</p></div>
          </div>
          <dl className="mt-6 divide-y divide-linha border-y border-linha text-[15px]">
            {dados.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3"><dt className="text-suave">{k}</dt><dd className="min-w-0 text-right font-semibold break-words">{v}</dd></div>)}
          </dl>
          <p className="ajuda mt-4">{user.role === "GESTOR" ? "Para mudar o nome ou o email, use o comando criar-gestor ou o Portal 360." : "Para mudar o nome, o email ou o perfil, fale com um administrador da sua empresa."}</p>
        </section>
        {user.sso ? (
          <Seccao title="Palavra-passe" intro="A sua conta entra pelo Portal 360. A palavra-passe muda-se no portal, não aqui." />
        ) : (
          <Seccao title="Mudar palavra-passe" intro="Depois de guardar, a sessão continua aberta neste dispositivo.">
            <ActionForm action={changePasswordPerfil} submit="Guardar palavra-passe" resetOnOk className="max-w-md space-y-5">
              <PasswordField label="Palavra-passe atual" name="atual" autoComplete="current-password" required />
              <PasswordField label="Nova palavra-passe" name="nova" autoComplete="new-password" minLength={12} required hint="Pelo menos 12 caracteres" />
              <PasswordField label="Repetir nova palavra-passe" name="repetir" autoComplete="new-password" required />
            </ActionForm>
          </Seccao>
        )}
      </div>
    </Shell>
  );
}
