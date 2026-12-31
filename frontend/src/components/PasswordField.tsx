"use client";

import { useState } from "react";

export function PasswordField({ label, name, hint, ...props }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={name} className="rotulo">{label}</label>
      <div className="relative">
        <input id={name} name={name} className="campo-g pr-24" {...props} type={visible ? "text" : "password"} aria-describedby={hint ? `${name}-ajuda` : undefined} />
        <button type="button" aria-pressed={visible} aria-label={`Mostrar ${label.toLowerCase()}`} onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-1 my-auto h-10 cursor-pointer rounded-md px-3 text-sm font-semibold text-marca hover:bg-fundo focus-visible:outline-offset-0">
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {hint && <p id={`${name}-ajuda`} className="ajuda">{hint}</p>}
    </div>
  );
}
