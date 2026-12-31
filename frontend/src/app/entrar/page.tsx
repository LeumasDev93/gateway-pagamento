import { login } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Field } from "@/components/ui";
import { call } from "@/lib/backend";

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
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <div className="card">
        <h1 className="mb-4 text-xl font-semibold">Entrar no gateway</h1>
        {erro && <p role="alert" className="mb-4 text-sm text-red-700">{erro}</p>}
        {ativo && (
          <div className="mb-5 border-b border-linha pb-5">
            {/* Não é um Link: o endereço não pode ser pedido antes do clique */}
            <a href="/api/auth/portal" className="btn w-full">Entrar com o Portal 360</a>
            <p className="mt-2 text-xs text-suave">Para a gestão do gateway. As empresas entram com email e palavra-passe.</p>
          </div>
        )}
        <ActionForm action={login} submit="Entrar">
          <Field label="Email" name="email" type="email" autoComplete="username" required />
          <Field label="Palavra-passe" name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
      </div>
      <a href="/docs" className="ligacao mt-4 text-center text-sm">Documentação da API</a>
    </main>
  );
}
