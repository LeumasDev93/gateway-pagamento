"use client";

import { useState } from "react";

/** Formulário que só abre quando é preciso. Depois de aberto, não fecha sozinho: pode estar a mostrar chaves acabadas de criar. */
export function Abrir({ label, open: initial = false, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initial);
  return (
    <section className={`rounded-xl border bg-white ${open ? "border-linha" : "border-dashed border-[#9fb0b8]"}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-5 py-4 text-left font-bold text-marca hover:bg-fundo sm:px-6">
        <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-marca text-lg leading-none font-medium text-white transition-transform motion-reduce:transition-none ${open ? "rotate-45" : ""}`}>+</span>{label}
      </button>
      <div hidden={!open} className="border-t border-linha p-5 sm:p-6">{children}</div>
    </section>
  );
}
