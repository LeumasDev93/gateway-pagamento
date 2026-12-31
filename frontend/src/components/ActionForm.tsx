"use client";

import { Aviso } from "./Aviso";
import { Copiar } from "./Copiar";
import { startTransition, useActionState, useEffect, useRef } from "react";

export type ActionState = { ok?: string; error?: string; secrets?: { label: string; value: string }[] } | null;

/** Formulário ligado a uma server action. Mantém o que foi escrito quando há erro. */
export function ActionForm({
  action,
  children,
  submit,
  secondary,
  danger,
  large,
  pendingLabel = "A guardar…",
  confirm,
  resetOnOk,
  className = "space-y-4",
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submit: string;
  secondary?: boolean;
  danger?: boolean;
  large?: boolean;
  pendingLabel?: string;
  confirm?: string;
  /** Limpa os campos depois de guardar, por exemplo palavras-passe. */
  resetOnOk?: boolean;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.secrets || (resetOnOk && state?.ok)) form.current?.reset();
  }, [state, resetOnOk]);

  const feedback = (
    <>
      {state?.error && <Aviso tom="erro" className="w-full basis-full">{state.error}</Aviso>}
      {/* O backend junta avisos ao sucesso, por exemplo "Atenção: o portal não respondeu" */}
      {state?.ok && <Aviso tom={state.ok.includes("Atenção") ? "atencao" : "ok"} className="w-full basis-full">{state.ok}</Aviso>}
    </>
  );
  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {children}
      {/* Na entrada, o erro fica por cima do botão, junto dos campos */}
      {large && feedback}
      <button className={large ? "btn-g" : danger ? "btn-perigo" : secondary ? "btn-sec" : "btn"} disabled={pending}>
        {pending ? pendingLabel : submit}
      </button>
      {!large && feedback}
      {state?.secrets && (
        <div className="w-full basis-full rounded-lg border border-ouro bg-ouro/15 p-4 text-sm">
          <p className="mb-3 font-bold">Copie agora. Estes dados não voltam a ser mostrados.</p>
          <dl className="space-y-3">
            {state.secrets.map((s) => (
              <div key={s.label}>
                <dt className="font-medium text-[#5c3d00]">{s.label}</dt>
                <dd className="mt-1"><Copiar value={s.value} label={s.label} /></dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </form>
  );
}
