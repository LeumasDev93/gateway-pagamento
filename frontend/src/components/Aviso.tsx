const TOM = {
  erro: ["border-red-300 bg-red-50 text-red-900", "M12 8v5m0 3.5v.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"],
  ok: ["border-green-300 bg-green-50 text-green-900", "m5 12.5 4.5 4.5L19 7.5"],
  atencao: ["border-amber-300 bg-amber-50 text-[#5c3d00]", "M12 8v5m0 3.5v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"],
} as const;

/** Mensagem de erro, de sucesso ou de atenção, sempre com o mesmo aspeto. */
export function Aviso({ tom, children, className = "" }: { tom: keyof typeof TOM; children: React.ReactNode; className?: string }) {
  const [cores, icone] = TOM[tom];
  return (
    <p role={tom === "ok" ? "status" : "alert"} className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm font-medium ${cores} ${className}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-px h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={icone} /></svg>
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}
