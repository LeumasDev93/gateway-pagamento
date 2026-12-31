"use client";

import { useState } from "react";

export function PasswordField({ label, name, hint, ...props }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={name} className="rotulo">{label}</label>
      <div className="relative">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] h-5 w-5 -translate-y-1/2 text-marca" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        <input id={name} name={name} className="campo-g pr-24 pl-11" {...props} type={visible ? "text" : "password"} aria-describedby={hint ? `${name}-ajuda` : undefined} />
        <button type="button" aria-pressed={visible} aria-label={`Mostrar ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-1 my-auto h-10 cursor-pointer rounded-md px-3 text-sm font-semibold text-marca hover:bg-fundo focus-visible:outline-offset-0">
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {hint && <p id={`${name}-ajuda`} className="ajuda">{hint}</p>}
    </div>
  );
}
