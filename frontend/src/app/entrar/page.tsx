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
    <Entrada saudacao="Bem-vindo de volta!" title="Entrar na sua conta" intro="Veja os pagamentos e as integrações da sua empresa."
      footer={<>Vai integrar pagamentos? <a href="/docs" className="ligacao">Documentação da API</a></>}>
      {erro && <Aviso tom="erro" className="mb-6">{erro}</Aviso>}
      <ActionForm action={login} submit="Entrar" pendingLabel="A entrar…" large className="space-y-5">
        <div>
          <label htmlFor="email" className="rotulo mb-1.5">Email</label>
          <div className="relative">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-marca" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" /></svg>
            <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" required placeholder="nome@empresa.cv" className="campo-g mt-0 pl-11" />
          </div>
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
