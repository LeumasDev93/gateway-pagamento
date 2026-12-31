import { redirect } from "next/navigation";
import { changePassword } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Entrada } from "@/components/Entrada";
import { PasswordField } from "@/components/PasswordField";
import { getUser } from "@/lib/auth";

export const metadata = { title: "Palavra-passe · Gateway SISP" };

export default async function Senha() {
  const user = await getUser();
  if (!user) redirect("/entrar");
  return (
    <Entrada title={user.mustChange ? "Escolha a sua palavra-passe" : "Mudar palavra-passe"} intro={user.mustChange ? "A que recebeu é provisória e só serve para esta entrada." : <>Conta <strong className="font-semibold text-tinta">{user.email}</strong>. Depois de guardar, continua com a sessão aberta.</>}
      footer={!user.mustChange && <a href="/" className="ligacao"><span aria-hidden="true">← </span>Voltar ao painel</a>}>
      <ActionForm action={changePassword} submit="Guardar palavra-passe" large className="space-y-5">
        <PasswordField label={user.mustChange ? "Palavra-passe provisória" : "Palavra-passe atual"} name="atual" autoComplete="current-password" required />
        <PasswordField label="Nova palavra-passe" name="nova" autoComplete="new-password" minLength={12} required hint="Pelo menos 12 caracteres" />
        <PasswordField label="Repetir nova palavra-passe" name="repetir" autoComplete="new-password" required />
      </ActionForm>
    </Entrada>
  );
}
