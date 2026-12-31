import { ActionForm } from "@/components/ActionForm";
import { Abrir } from "@/components/Abrir";
import { Integracao, type Cliente } from "@/components/Integracao";
import { Destaque, Field, Numero, Select, Topo } from "@/components/ui";
import { requireCompanyAdmin } from "@/lib/auth";
import { get } from "@/lib/backend";
import { createClient, deleteClient, rotateSecret, toggleClient, updateClient } from "../actions";

export default async function Page() {
  await requireCompanyAdmin();
  const clients = await get<Cliente[]>("/empresa/admin/integracoes");
  return (
    <>
      <Topo title="Integração"><a className="btn-sec" href="/docs" target="_blank" rel="noopener">Documentação da API<span aria-hidden="true">&nbsp;↗</span></a></Topo>
      <Destaque rotulo="Plataformas ligadas" titulo="Cada site ou aplicação que recebe pagamentos tem as suas próprias chaves. Use as de teste até estar tudo a funcionar.">
        <Numero rotulo="Ativas" valor={clients.filter((c) => c.active).length} nota={`de ${clients.length}`} />
        <Numero rotulo="Produção" valor={clients.filter((c) => c.environment === "producao").length} />
        <Numero rotulo="Teste" valor={clients.filter((c) => c.environment === "teste").length} />
      </Destaque>
      {!clients.length && <p className="vazio">Ainda não ligou nenhuma plataforma. Crie as primeiras chaves abaixo.</p>}
      <div className="grid items-start gap-5 min-[1500px]:grid-cols-2">{clients.map((c) => <Integracao key={c.id} c={c} update={updateClient.bind(null, c.id)} rotate={rotateSecret.bind(null, c.id)} toggle={toggleClient.bind(null, c.id, !c.active)} remove={deleteClient.bind(null, c.id)} />)}</div>
      <Abrir label="Ligar uma plataforma" open={!clients.length}>
        <p className="mb-5 text-suave">Para mudar os endereços de uma plataforma que já existe, edite-a em cima: não crie outra. Depois de criar, copie o Client ID e o Client Secret: o segredo só aparece uma vez.</p>
        <ActionForm action={createClient} submit="Criar chaves">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome da plataforma" name="nome" placeholder="Loja online" required />
            <Select label="Ambiente" name="ambiente"><option value="teste">Teste</option><option value="producao">Produção</option></Select>
            <Field label="URL de retorno" name="returnUrl" type="url" required placeholder="https://" hint="Para onde o cliente volta depois de pagar" />
            <Field label="URL do webhook" name="webhookUrl" type="url" optional placeholder="https://" hint="Recebe o resultado mesmo que o cliente feche a página" />
          </div>
        </ActionForm>
      </Abrir>
    </>
  );
}
