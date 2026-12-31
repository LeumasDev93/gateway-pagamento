import { login } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";

export default function Entrar() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <div className="card">
        <h1 className="mb-4 text-xl font-semibold">Entrar no gateway</h1>
        <ActionForm action={login} submit="Entrar">
          <Field label="Email" name="email" type="email" autoComplete="username" required />
          <Field label="Palavra-passe" name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
      </div>
      <a href="/docs" className="ligacao mt-4 text-center text-sm">Documentação da API</a>
    </main>
  );
}
