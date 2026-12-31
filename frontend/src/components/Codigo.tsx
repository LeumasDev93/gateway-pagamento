"use client";

import { useState } from "react";

/** Bloco de código com botão para copiar. */
export function Codigo({ children, label }: { children: string; label: string }) {
  const [state, setState] = useState("Copiar");
  return (
    <div className="relative">
      <pre className="codigo pt-11" tabIndex={0} aria-label={label}>{children}</pre>
      <button type="button" aria-label={`Copiar ${label}`}
        className="absolute top-2 right-2 cursor-pointer rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20 focus-visible:outline-white"
        onClick={() => navigator.clipboard.writeText(children).then(() => setState("Copiado"), () => setState("Não copiou")).then(() => setTimeout(() => setState("Copiar"), 2000))}>
        <span aria-live="polite">{state}</span>
      </button>
    </div>
  );
}
