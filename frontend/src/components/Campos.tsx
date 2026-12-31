"use client";

import { Children, isValidElement, useEffect, useId, useRef, useState } from "react";

/** Fecha uma caixa aberta ao clicar fora ou com Esc. */
function useFechar(open: boolean, fechar: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const fora = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && fechar();
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", tecla); };
  }, [open, fechar]);
  return ref;
}

const BOTAO = "mt-1.5 flex h-[42px] w-full cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 text-left text-base font-normal outline-none hover:border-marca focus-visible:border-marca focus-visible:ring-3 focus-visible:ring-marca/25 sm:text-[15px]";
const CAIXA = "absolute z-40 mt-1.5 rounded-xl border border-linha bg-white shadow-[0_12px_32px_rgba(20,33,43,.18)]";

/** Lista de escolha com o desenho do painel. Recebe <option> como um select normal e envia o valor no formulário. */
export function Select({ label, name, defaultValue, children }: { label: string; name: string; defaultValue?: string; children: React.ReactNode }) {
  const opts = Children.toArray(children).filter(isValidElement).map((c) => {
    const p = c.props as { value?: string; children?: React.ReactNode };
    return { value: String(p.value ?? ""), label: p.children };
  });
  const id = useId();
  const [value, setValue] = useState(String(defaultValue ?? opts[0]?.value ?? ""));
  const [open, setOpen] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const ref = useFechar(open, () => setOpen(false));
  const atual = Math.max(0, opts.findIndex((o) => o.value === value));
  const abrir = () => { setAtivo(atual); setOpen(true); };
  const escolher = (i: number) => { setValue(opts[i].value); setOpen(false); };
  return (
    <div ref={ref} className="relative">
      <span id={`${id}-r`} className="rotulo">{label}</span>
      <input type="hidden" name={name} value={value} />
      <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-l`} aria-labelledby={`${id}-r ${id}-v`}
        className={`${BOTAO} ${open ? "border-marca ring-3 ring-marca/25" : "border-[#8a99a3]"}`}
        onClick={() => (open ? setOpen(false) : abrir())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return abrir();
            setAtivo((a) => (a + (e.key === "ArrowDown" ? 1 : opts.length - 1)) % opts.length);
          } else if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); escolher(ativo); }
          else if (e.key === "Tab") setOpen(false);
        }}>
        <span id={`${id}-v`} className="min-w-0 flex-1 truncate">{opts[atual]?.label}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className={`h-4 w-4 shrink-0 text-suave transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul id={`${id}-l`} role="listbox" aria-labelledby={`${id}-r`} className={`${CAIXA} left-0 max-h-80 max-w-[min(24rem,calc(100vw-2rem))] min-w-full overflow-y-auto p-1.5`}>
          {opts.map((o, i) => (
            <li key={o.value} role="option" aria-selected={i === atual} onMouseEnter={() => setAtivo(i)} onMouseDown={(e) => { e.preventDefault(); escolher(i); }}
              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[15px] whitespace-nowrap ${i === ativo ? "bg-fundo" : ""} ${i === atual ? "font-semibold text-marca" : ""}`}>
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {i === atual && <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const hojeIso = () => { const h = new Date(); return iso(h.getFullYear(), h.getMonth(), h.getDate()); };

/** Data com calendário próprio. Envia AAAA-MM-DD no formulário; vazio quer dizer qualquer data. */
export function Data({ label, name, defaultValue, fim }: { label: string; name: string; defaultValue?: string; fim?: boolean }) {
  const id = useId();
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [direita, setDireita] = useState(Boolean(fim));
  const base = value || hojeIso();
  const [mes, setMes] = useState({ a: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 });
  const ref = useFechar(open, () => setOpen(false));
  const dias = new Date(mes.a, mes.m + 1, 0).getDate();
  const vazios = (new Date(mes.a, mes.m, 1).getDay() + 6) % 7;
  const mudar = (n: number) => setMes(({ a, m }) => { const d = new Date(a, m + n, 1); return { a: d.getFullYear(), m: d.getMonth() }; });
  const escolher = (v: string) => { setValue(v); setOpen(false); };
  const hoje = hojeIso();
  const seta = "grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-marca hover:bg-fundo";
  return (
    <div ref={ref} className="relative">
      <span id={`${id}-r`} className="rotulo">{label}</span>
      <input type="hidden" name={name} value={value} />
      <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-labelledby={`${id}-r ${id}-v`}
        onClick={(e) => {
          // O calendário abre para o lado onde cabe
          setDireita(e.currentTarget.getBoundingClientRect().left + 320 > window.innerWidth);
          setOpen(!open);
        }}
        className={`${BOTAO} ${open ? "border-marca ring-3 ring-marca/25" : "border-[#8a99a3]"}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-marca" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1ZM4 10.5h16M8.5 4v4M15.5 4v4" /></svg>
        <span id={`${id}-v`} className={`min-w-0 flex-1 truncate tabular-nums ${value ? "" : "text-[#7b8a93]"}`}>{value ? `${value.slice(8)}/${value.slice(5, 7)}/${value.slice(0, 4)}` : "Qualquer"}</span>
      </button>
      {open && (
        <div role="dialog" aria-label={`Escolher data: ${label}`} className={`${CAIXA} w-[19rem] max-w-[calc(100vw-2rem)] p-3 ${direita ? "right-0" : "left-0"}`}>
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Mês anterior" className={seta} onClick={() => mudar(-1)}><span aria-hidden="true">←</span></button>
            <strong className="text-[15px] first-letter:uppercase" aria-live="polite">{MESES[mes.m]} de {mes.a}</strong>
            <button type="button" aria-label="Mês seguinte" className={seta} onClick={() => mudar(1)}><span aria-hidden="true">→</span></button>
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-xs font-semibold text-suave" aria-hidden="true">{["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => <span key={i} className="py-1.5">{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {Array.from({ length: vazios }, (_, i) => <span key={`v${i}`} />)}
            {Array.from({ length: dias }, (_, i) => {
              const v = iso(mes.a, mes.m, i + 1);
              return (
                <button key={v} type="button" aria-label={`${i + 1} de ${MESES[mes.m]} de ${mes.a}`} aria-pressed={v === value} onClick={() => escolher(v)}
                  className={`mx-auto grid h-9 w-9 cursor-pointer place-items-center rounded-full text-sm tabular-nums ${v === value ? "bg-marca font-bold text-white" : v === hoje ? "font-bold text-marca ring-1 ring-marca hover:bg-fundo" : "hover:bg-fundo"}`}>{i + 1}</button>
              );
            })}
          </div>
          <div className="mt-3 flex justify-between border-t border-linha pt-3">
            <button type="button" className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-suave hover:bg-fundo" onClick={() => escolher("")}>Limpar</button>
            <button type="button" className="cursor-pointer rounded-md px-2 py-1 text-sm font-semibold text-marca hover:bg-fundo" onClick={() => escolher(hoje)}>Hoje</button>
          </div>
        </div>
      )}
    </div>
  );
}
