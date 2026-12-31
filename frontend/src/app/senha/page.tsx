import { redirect } from "next/navigation";
import { changePassword } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { getUser } from "@/lib/auth";

export default async function Senha() {
  const user = await getUser();
  if (!user) redirect("/entrar");
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <div className="card">
        <h1 className="text-xl font-semibold">Mudar palavra-passe</h1>
        <p className="mb-4 mt-1 text-sm text-suave">{user.mustChange ? "Escolha a sua palavra-passe para começar." : user.email}</p>
        <ActionForm action={changePassword} submit="Guardar">
          <Field label="Palavra-passe atual" name="atual" type="password" autoComplete="current-password" required />
          <Field label="Nova palavra-passe" name="nova" type="password" autoComplete="new-password" minLength={12} required hint="Pelo menos 12 caracteres" />
          <Field label="Repetir nova palavra-passe" name="repetir" type="password" autoComplete="new-password" required />
        </ActionForm>
      </div>
      {!user.mustChange && <a href="/" className="ligacao mt-4 text-center text-sm">Voltar</a>}
    </main>
  );
}
