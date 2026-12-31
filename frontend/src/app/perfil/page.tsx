import { changePasswordPerfil } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { Avatar } from "@/components/Avatar";
import { PasswordField } from "@/components/PasswordField";
import { Shell } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { menu, PAPEL } from "@/lib/menu";

export const metadata = { title: "Perfil · Gateway SISP" };

const PODE: Record<string, string[]> = {
  GESTOR: ["Criar e suspender empresas", "Configurar credenciais SISP e chaves de API", "Ver os movimentos de todas as empresas", "Mudar as definições do gateway"],
  ADMIN: ["Ver os movimentos da empresa", "Configurar credenciais SISP e chaves de API", "Gerir os utilizadores da empresa", "Reenviar avisos e pedir reembolsos"],
  LEITURA: ["Ver os movimentos da empresa", "Exportar os movimentos"],
};

const Visto = () => <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-green-700" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;

export default async function Perfil() {
  const user = await requireUser();
  const dados: [string, string | null][] = [["Nome", user.name], ["Email", user.email], ["Perfil", PAPEL[user.role]], ["Empresa", user.companyName], ["Forma de entrada", user.sso ? "Portal 360" : "Email e palavra-passe"]];
  return (
    <Shell user={user} {...menu(user)}>
      <section className="relative overflow-hidden rounded-2xl bg-tinta text-white">
        <span aria-hidden="true" className="absolute -top-28 -right-16 h-72 w-72 rounded-full bg-marca" />
        <span aria-hidden="true" className="absolute -top-10 right-24 h-40 w-40 rounded-full bg-marca-escura/80" />
        <div className="relative flex flex-wrap items-center gap-x-6 gap-y-4 p-6 sm:p-8">
          <Avatar nome={user.name} className="h-20 w-20 text-2xl ring-4 ring-white/15 sm:h-24 sm:w-24 sm:text-3xl" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-white/75">O meu perfil</p>
            <h1 className="mt-1 break-words">{user.name}</h1>
            <p className="mt-2 break-all text-white/85">{user.email}</p>
            <p className="mt-4 flex flex-wrap gap-2">
              <span className="etiqueta bg-ouro text-tinta">{PAPEL[user.role]}</span>
              {user.companyName && <span className="etiqueta bg-white/15 text-white">{user.companyName}</span>}
              <span className="etiqueta bg-white/15 text-white">{user.sso ? "Entra pelo Portal 360" : "Entra com palavra-passe"}</span>
            </p>
          </div>
        </div>
      </section>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-6">
          <section className="card">
            <h2>Dados da conta</h2>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {dados.filter(([, v]) => v).map(([k, v]) => <div key={k} className="min-w-0 rounded-lg bg-fundo px-4 py-3"><dt className="text-sm text-suave">{k}</dt><dd className="mt-0.5 font-semibold break-words">{v}</dd></div>)}
            </dl>
            <p className="ajuda mt-4">{user.role === "GESTOR" ? "Para mudar o nome ou o email, use o comando criar-gestor ou o Portal 360." : "Para mudar o nome, o email ou o perfil, fale com um administrador da sua empresa."}</p>
          </section>
          <section className="card">
            <h2>O que pode fazer</h2>
            <ul className="mt-4 space-y-2.5 text-[15px]">{PODE[user.role].map((t) => <li key={t} className="flex gap-2.5"><Visto />{t}</li>)}</ul>
          </section>
        </div>
        <section className="card">
          <h2>Segurança</h2>
          {user.sso ? (
            <p className="mt-2 text-suave">A sua conta entra pelo Portal 360. A palavra-passe muda-se no portal, não aqui.</p>
          ) : (
            <>
              <p className="mt-1.5 text-[15px] text-suave">Mude a palavra-passe sempre que achar que alguém a pode saber.</p>
              <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
                <ActionForm action={changePasswordPerfil} submit="Guardar palavra-passe" resetOnOk className="space-y-5">
                  <PasswordField label="Palavra-passe atual" name="atual" autoComplete="current-password" required />
                  <PasswordField label="Nova palavra-passe" name="nova" autoComplete="new-password" minLength={12} required />
                  <PasswordField label="Repetir nova palavra-passe" name="repetir" autoComplete="new-password" required />
                </ActionForm>
                <ul className="h-fit space-y-2.5 rounded-lg bg-fundo p-4 text-sm">
                  <li className="font-bold">Uma boa palavra-passe</li>
                  {["Tem pelo menos 12 caracteres", "Não é usada noutro serviço", "Não tem o seu nome nem o da empresa"].map((t) => <li key={t} className="flex gap-2"><Visto />{t}</li>)}
                  <li className="border-t border-linha pt-2.5 text-suave">Depois de guardar, a sessão continua aberta neste dispositivo.</li>
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </Shell>
  );
}
