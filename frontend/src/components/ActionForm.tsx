"use client";

import { avisar } from "./Avisos";
import { Copiar } from "./Copiar";
import { startTransition, useActionState, useEffect, useId, useRef } from "react";

export type ActionState = { ok?: string; error?: string; secrets?: { label: string; value: string }[] } | null;

/** Formulário ligado a uma server action. Mantém o que foi escrito quando há erro. O resultado aparece num aviso flutuante. */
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
  /** Pergunta a fazer antes de avançar, numa janela de confirmação. */
  confirm?: string;
  /** Limpa os campos depois de guardar, por exemplo palavras-passe. */
  resetOnOk?: boolean;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const dados = useRef<FormData>(null);
  const titulo = useId();
  useEffect(() => {
    if (state?.secrets || (resetOnOk && state?.ok)) form.current?.reset();
    if (state?.error) avisar("erro", state.error);
    // O backend junta avisos ao sucesso, por exemplo "Atenção: o portal não respondeu"
    else if (state?.ok) avisar(state.ok.includes("Atenção") ? "atencao" : "ok", state.ok);
  }, [state, resetOnOk]);
  const enviar = () => {
    const data = dados.current;
    janela.current?.close();
    if (data) startTransition(() => run(data));
  };

  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        dados.current = new FormData(e.currentTarget);
        if (confirm) janela.current?.showModal();
        else enviar();
      }}
    >
      {children}
      <button className={large ? "btn-g" : danger ? "btn-perigo" : secondary ? "btn-sec" : "btn"} disabled={pending}>
        {pending ? pendingLabel : submit}
      </button>
      {confirm && (
        <dialog ref={janela} aria-labelledby={titulo} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-left text-tinta shadow-[0_24px_60px_rgba(20,33,43,.35)] backdrop:bg-tinta/55 backdrop:backdrop-blur-[2px]">
          <div className="p-6 sm:p-7">
            <span aria-hidden="true" className={`grid h-12 w-12 place-items-center rounded-full ${danger ? "bg-red-100 text-red-700" : "bg-ouro/25 text-[#8a5a00]"}`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8v5m0 3.5v.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
            </span>
            <h2 id={titulo} className="mt-4 text-xl font-extrabold">{submit}?</h2>
            <p className="mt-2 leading-relaxed font-normal whitespace-normal text-suave">{confirm}</p>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button type="button" className="btn-sec min-h-11 px-5" onClick={() => janela.current?.close()}>Cancelar</button>
              <button type="button" className={`${danger ? "inline-flex cursor-pointer items-center justify-center rounded-lg bg-red-700 text-sm font-semibold text-white hover:bg-red-800" : "btn"} min-h-11 px-5`} onClick={enviar}>{submit}</button>
            </div>
          </div>
        </dialog>
      )}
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
