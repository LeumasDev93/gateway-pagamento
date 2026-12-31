"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/actions";

export const iniciais = (nome: string) => nome.trim().split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase() || "?";

export const Avatar = ({ nome, className = "h-10 w-10 text-sm" }: { nome: string; className?: string }) => (
  <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-marca font-bold text-white ${className}`}>{iniciais(nome)}</span>
);

/** Utilizador com sessão aberta: o botão abre uma janela com os dados, o perfil e a saída. */
export function Conta({ nome, email, papel, empresa, compacto }: { nome: string; email: string; papel: string; empresa?: string | null; compacto?: boolean }) {
  const [open, setOpen] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setOpen(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", tecla); };
  }, [open]);
  return (
    <div ref={caixa} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="dialog" aria-label={compacto ? `Conta de ${nome}` : undefined} onClick={() => setOpen(!open)}
        className={compacto ? "block cursor-pointer rounded-full" : "flex w-full cursor-pointer items-center gap-3 rounded-xl border border-linha bg-white p-2.5 text-left hover:border-marca hover:bg-fundo"}>
        <Avatar nome={nome} className={compacto ? "h-9 w-9 text-xs" : "h-10 w-10 text-sm"} />
        {!compacto && (
          <>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{nome}</span><span className="block truncate text-xs text-suave">{papel}</span></span>
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 text-suave" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m8 15 4 4 4-4M8 9l4-4 4 4" /></svg>
          </>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="A sua conta" className={`absolute z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-linha bg-white p-4 text-tinta shadow-[0_12px_32px_rgba(20,33,43,.18)] ${compacto ? "top-full right-0 mt-2" : "bottom-full left-0 mb-2"}`}>
          <div className="flex items-center gap-3">
            <Avatar nome={nome} className="h-12 w-12 text-base" />
            <p className="min-w-0"><strong className="block truncate">{nome}</strong><span className="block truncate text-sm text-suave" title={email}>{email}</span></p>
          </div>
          <dl className="mt-4 space-y-1.5 border-y border-linha py-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-suave">Perfil</dt><dd className="font-semibold">{papel}</dd></div>
            {empresa && <div className="flex justify-between gap-4"><dt className="text-suave">Empresa</dt><dd className="min-w-0 truncate font-semibold" title={empresa}>{empresa}</dd></div>}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/perfil" onClick={() => setOpen(false)} className="btn">Ver perfil</Link>
            <form action={logout}><button className="btn-sec w-full">Sair</button></form>
          </div>
        </div>
      )}
    </div>
  );
}
