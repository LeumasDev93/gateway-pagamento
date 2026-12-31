"use client";

import { useState } from "react";

export function PasswordField({ label, name, hint, ...props }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={name} className="rotulo">{label}</label>
      <div className="relative">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] h-5 w-5 -translate-y-1/2 text-marca" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
        <input id={name} name={name} className="campo-g pr-14 pl-11" {...props} type={visible ? "text" : "password"} aria-describedby={hint ? `${name}-ajuda` : undefined} />
        <button type="button" aria-pressed={visible} aria-label={`Mostrar ${label.toLowerCase()}`} title={visible ? "Ocultar" : "Mostrar"} onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-1.5 my-auto mt-[9px] grid h-9 w-10 cursor-pointer place-items-center rounded-lg text-marca hover:bg-fundo focus-visible:outline-offset-0">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {visible
              ? <path d="M3 3l18 18M10.6 6.2A9.7 9.7 0 0 1 12 6c5 0 8.5 4.2 9.5 6a13 13 0 0 1-2.7 3.4M6.5 7.6A13.5 13.5 0 0 0 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.8-.4 4-.9M9.9 9.900a3 3 0 0 0 4.2 4.2" />
              : <><path d="M2.5 12c1-1.8 4.5-6 9.5-6s8.5 4.2 9.5 6c-1 1.8-4.5 6-9.5 6s-8.5-4.2-9.5-6Z" /><circle cx="12" cy="12" r="3" /></>}
          </svg>
        </button>
      </div>
      {hint && <p id={`${name}-ajuda`} className="ajuda">{hint}</p>}
    </div>
  );
}
