const iniciais = (nome: string) => nome.trim().split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join("").toUpperCase() || "?";

/** Círculo com as iniciais do utilizador. */
export const Avatar = ({ nome, className = "h-10 w-10 text-sm" }: { nome: string; className?: string }) => (
  <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-ouro font-extrabold text-tinta ${className}`}>{iniciais(nome)}</span>
);
