"use client";

import { useState } from "react";

/** Formulário que só abre quando é preciso. Depois de aberto, não fecha sozinho: pode estar a mostrar chaves acabadas de criar. */
export function Abrir({ label, open: initial = false, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <section className="card">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="-m-5 sm:-m-6 flex w-[calc(100%+2.5rem)] sm:w-[calc(100%+3rem)] cursor-pointer items-center gap-3 rounded-xl p-5 sm:p-6 text-left text-lg font-bold text-marca outline-offset-[-3px] hover:bg-fundo focus-visible:outline-3 focus-visible:outline-marca">
        <span aria-hidden="true" className={`w-4 text-center text-xl leading-none transition-transform motion-reduce:transition-none ${open ? "rotate-45" : ""}`}>+</span>{label}
      </button>
      <div hidden={!open} className="mt-7">{children}</div>
    </section>
  );
}
