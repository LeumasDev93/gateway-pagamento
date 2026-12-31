"use client";

import { Copiar } from "./Copiar";
import { startTransition, useActionState, useEffect, useRef } from "react";

export type ActionState = { ok?: string; error?: string; secrets?: { label: string; value: string }[] } | null;

/** Formulário ligado a uma server action. Mantém o que foi escrito quando há erro. */
export function ActionForm({
  action,
  children,
  submit,
  secondary,
  large,
  pendingLabel = "A guardar…",
  confirm,
  className = "space-y-3",
}: {
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submit: string;
  secondary?: boolean;
  large?: boolean;
  pendingLabel?: string;
  confirm?: string;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.secrets) form.current?.reset();
  }, [state]);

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
      <button className={large ? "btn-g" : secondary ? "btn-sec" : "btn"} disabled={pending}>
        {pending ? pendingLabel : submit}
      </button>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-green-800">{state.ok}</p>}
      {state?.secrets && (
        <div className="rounded-lg bg-ouro/20 p-4 text-sm">
          <p className="mb-2 font-medium">Copie agora: não volta a ser mostrado.</p>
          <dl className="space-y-3">
            {state.secrets.map((s) => (
              <div key={s.label}>
                <dt className="text-suave">{s.label}</dt>
                <dd><Copiar value={s.value} label={s.label} /></dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </form>
  );
}
