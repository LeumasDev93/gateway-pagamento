"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Menu: assinala a página atual. O primeiro link é o resumo e só conta quando é exato. */
export function NavLinks({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return links.map(([href, label], i) => (
    <Link key={href} href={href} aria-current={(i === 0 ? path === href : path.startsWith(href)) ? "page" : undefined}
      className="shrink-0 rounded-lg px-3 py-2.5 text-[15px] font-medium text-white/80 outline-offset-[-2px] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-marca-escura">
      {label}
    </Link>
  ));
}
