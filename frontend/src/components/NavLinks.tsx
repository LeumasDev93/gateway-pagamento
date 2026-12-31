"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONES: Record<string, string> = {
  "": "M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z",
  empresas: "M4 20V6l8-2v16M12 20h8V10l-8-2M7.5 9h1M7.5 12.5h1M7.5 16h1M15.5 13h1M15.5 16.5h1",
  pagamentos: "M4 7h13m0 0-3-3m3 3-3 3M20 17H7m0 0 3-3m-3 3 3 3",
  definicoes: "M5 7h7m4 0h3M5 17h3m4 0h7M14 5v4M10 15v4",
  sisp: "M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9ZM3.5 10.5h17M7 14.5h3",
  integracao: "m9 8-4 4 4 4m6-8 4 4-4 4m-2-11-2 14",
  utilizadores: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5.5 8a5.5 5.5 0 0 1 11 0M16 11a3 3 0 0 0 0-6m1.5 8.3a5.5 5.5 0 0 1 3 5.7",
  docs: "M7 4h7l4 4v12H7V4Zm7 0v4h4M10 12.5h5M10 16h5",
};

/** Menu: assinala a página atual. O primeiro link é o resumo e só conta quando é exato. */
export function NavLinks({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return links.map(([href, label], i) => (
    <Link key={href} href={href} {...(href === "/docs" && { target: "_blank", rel: "noopener" })} aria-current={(i === 0 ? path === href : path.startsWith(href)) ? "page" : undefined}
      className={`${href === "/docs" ? "lg:hidden " : ""}group relative flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2 text-[15px] font-medium text-[#4a5a64] hover:bg-white/70 hover:text-tinta aria-[current=page]:bg-white aria-[current=page]:font-bold aria-[current=page]:text-tinta aria-[current=page]:shadow-[0_1px_2px_rgba(20,33,43,.08),0_6px_16px_rgba(20,33,43,.07)] lg:py-3 lg:pl-5`}>
      <span aria-hidden="true" className="absolute inset-y-2.5 left-0 hidden w-1 rounded-full bg-ouro group-aria-[current=page]:block max-lg:inset-x-3 max-lg:inset-y-auto max-lg:bottom-0 max-lg:h-1 max-lg:w-auto" />
      <svg viewBox="0 0 24 24" aria-hidden="true" className="hidden h-5 w-5 shrink-0 group-aria-[current=page]:text-marca lg:block" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONES[i === 0 ? "" : href.split("/").pop()!] ?? ICONES.docs} /></svg>
      {label}
      {/* A documentação abre noutro separador, para não sair do painel */}
      {href === "/docs" && <svg viewBox="0 0 24 24" aria-label="(abre noutro separador)" className="h-4 w-4 shrink-0 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 5h5v5M19 5l-8 8M10 6H6v12h12v-4" /></svg>}
    </Link>
  ));
}
