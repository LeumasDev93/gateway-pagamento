import { login } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Entrada } from "@/components/Entrada";
import { PasswordField } from "@/components/PasswordField";

export const metadata = { title: "Entrar · Gateway SISP" };

export default function Entrar() {
  return (
    <Entrada title="Entrar na sua conta" intro="Veja os pagamentos e as integrações da sua empresa."
      footer={<>Vai integrar pagamentos? <a href="/docs" className="ligacao">Documentação da API</a></>}>
      <ActionForm action={login} submit="Entrar" pendingLabel="A entrar…" large className="space-y-5">
        <div>
          <label htmlFor="email" className="rotulo">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" required className="campo-g" />
        </div>
        <PasswordField label="Palavra-passe" name="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="mt-6 text-sm text-suave">Esqueceu-se da palavra-passe? Peça uma nova ao administrador da sua empresa.</p>
    </Entrada>
  );
}
