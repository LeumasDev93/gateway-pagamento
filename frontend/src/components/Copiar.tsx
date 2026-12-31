"use client";

import { useState } from "react";

/** Valor técnico com botão para copiar. */
export function Copiar({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState("Copiar");
  return (
    <span className="flex min-w-0 items-center gap-2">
      <code className="min-w-0 flex-1 rounded-lg border border-linha bg-white px-3 py-2 font-mono text-[13px] break-all select-all sm:flex-initial">{value}</code>
      <button type="button" className="btn-sec shrink-0" aria-label={`Copiar ${label}`}
        onClick={() => navigator.clipboard.writeText(value).then(() => setState("Copiado"), () => setState("Não copiou")).then(() => setTimeout(() => setState("Copiar"), 2000))}>
        <span aria-live="polite">{state}</span>
      </button>
    </span>
  );
}
