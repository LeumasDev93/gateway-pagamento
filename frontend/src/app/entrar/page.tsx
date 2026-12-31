import { login } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Aviso } from "@/components/Aviso";
import { Entrada } from "@/components/Entrada";
import { PasswordField } from "@/components/PasswordField";
import { call } from "@/lib/backend";

export const metadata = { title: "Entrar · Gateway SISP" };

const ERROS: Record<string, string> = {
  invalida: "A entrada pelo Portal 360 não é válida ou expirou. Tente de novo.",
  permissao: "A sua conta do Portal 360 não tem acesso ao gateway. Peça o papel admin nesta aplicação.",
  empresa: "Este email já pertence a um utilizador de uma empresa. Entre com email e palavra-passe.",
  limite: "Demasiadas tentativas. Tente mais tarde.",
  indisponivel: "O Portal 360 não está disponível. Tente mais tarde ou entre com email e palavra-passe.",
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string | string[] }> }) {
  const erro = ERROS[String((await searchParams).erro)];
  const { ativo } = await call("/sso").then((r) => (r.ok ? r.json() : { ativo: false }), () => ({ ativo: false }));
  return (
    <Entrada title="Entrar na sua conta" intro="Veja os pagamentos e as integrações da sua empresa."
      footer={<>Vai integrar pagamentos? <a href="/docs" className="ligacao">Documentação da API</a></>}>
      {erro && <Aviso tom="erro" className="mb-6">{erro}</Aviso>}
      <ActionForm action={login} submit="Entrar" pendingLabel="A entrar…" large className="space-y-5">
        <div>
          <label htmlFor="email" className="rotulo">Email</label>
          <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" required className="campo-g" />
        </div>
        <PasswordField label="Palavra-passe" name="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="mt-5 text-sm text-suave">Esqueceu-se da palavra-passe? Peça uma nova ao administrador da sua empresa.</p>
      {ativo && (
        <div className="mt-8">
          <p className="mb-5 flex items-center gap-3 text-sm text-suave before:h-px before:flex-1 before:bg-linha after:h-px after:flex-1 after:bg-linha">ou, se gere o gateway</p>
          {/* Não é um Link: o endereço não pode ser pedido antes do clique */}
          <a href="/api/auth/portal" className="btn-g-sec">Entrar com o Portal 360</a>
        </div>
      )}
    </Entrada>
  );
}
