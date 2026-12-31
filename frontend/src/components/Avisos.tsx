"use client";

import { useEffect, useState } from "react";

export type Tom = "ok" | "erro" | "atencao";
type Item = { id: number; tom: Tom; texto: string };

const EVENTO = "gateway:aviso";

/** Mostra um aviso flutuante. Pode ser chamado de qualquer componente do browser. */
export function avisar(tom: Tom, texto: string) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { tom, texto } }));
}

const ESTILO: Record<Tom, [string, string, string]> = {
  ok: ["Feito", "bg-green-600", "m5 12.5 4.5 4.5L19 7.5"],
  erro: ["Não foi possível", "bg-red-600", "M12 7.5v6m0 3.5v.01"],
  atencao: ["Atenção", "bg-ouro", "M12 7.5v6m0 3.5v.01"],
};

/** Pilha de avisos no canto do ecrã. Fecham sozinhos; os erros ficam mais tempo. */
export function Avisos() {
  const [itens, setItens] = useState<Item[]>([]);
  useEffect(() => {
    let n = 0;
    const novo = (e: Event) => {
      const { tom, texto } = (e as CustomEvent<{ tom: Tom; texto: string }>).detail;
      const id = ++n;
      setItens((l) => [...l.slice(-3), { id, tom, texto }]);
      setTimeout(() => setItens((l) => l.filter((i) => i.id !== id)), tom === "ok" ? 5000 : 9000);
    };
    window.addEventListener(EVENTO, novo);
    return () => window.removeEventListener(EVENTO, novo);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-3 p-4 sm:inset-x-auto sm:top-auto sm:right-0 sm:bottom-0 sm:items-end sm:p-6 print:hidden">
      {itens.map((i) => {
        const [titulo, cor, icone] = ESTILO[i.tom];
        return (
          <div key={i.id} role={i.tom === "ok" ? "status" : "alert"} className="aviso pointer-events-auto flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl bg-tinta p-4 pr-3 text-white shadow-[0_16px_40px_rgba(20,33,43,.35)]">
            <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${cor} ${i.tom === "atencao" ? "text-tinta" : "text-white"}`}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d={icone} /></svg>
            </span>
            <p className="min-w-0 flex-1 pt-0.5 text-sm leading-snug"><strong className="block text-[15px]">{titulo}</strong><span className="break-words text-white/85">{i.texto}</span></p>
            <button type="button" aria-label="Fechar aviso" onClick={() => setItens((l) => l.filter((x) => x.id !== i.id))} className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-white">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
        );
      })}
    </div>
  );
}
