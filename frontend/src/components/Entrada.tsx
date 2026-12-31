import { Marca } from "./Marca";
import { Terminal } from "./Terminal";

/** Moldura dos ecrãs sem sessão: um cartão grande ao centro, com a ilustração num lado e o formulário no outro. */
export function Entrada({ title, intro, children, footer, saudacao = "Pagamentos Vinti4, simples e seguros" }: { title: string; intro?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; saudacao?: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#e6eef0] p-0 sm:p-6 lg:p-10">
      <div className="grid w-full max-w-6xl overflow-hidden bg-linear-to-b from-[#12809e] via-marca to-tinta shadow-[0_24px_60px_rgba(20,33,43,.22)] max-sm:min-h-dvh sm:rounded-[2.5rem] lg:min-h-[41rem] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="flex flex-col items-center px-6 pt-7 pb-6 text-center text-white lg:px-10 lg:py-12">
          <p className="flex items-center gap-3 text-lg font-bold"><Marca className="h-9 w-9" />Gateway SISP</p>
          <p className="mt-4 text-2xl leading-tight font-bold text-balance lg:mt-10 lg:text-[2rem]">{saudacao}</p>
          <div className="my-auto hidden w-full max-w-[19rem] py-8 lg:block">
            <div className="aspect-square overflow-hidden rounded-[2rem] shadow-[0_18px_40px_rgba(6,48,61,.45)] ring-1 ring-white/15"><Terminal className="h-full w-full" /></div>
          </div>
          <p className="hidden text-sm text-white/80 lg:block">© {new Date().getFullYear()} Gateway SISP. Todos os direitos reservados.</p>
        </div>
        <div className="flex flex-col justify-center rounded-t-[2rem] bg-white px-5 py-8 sm:px-10 lg:rounded-t-none lg:rounded-l-[2.5rem] lg:px-14 lg:py-12">
          <div className="mx-auto w-full max-w-md rounded-3xl bg-[#f1f5f5] p-6 shadow-[0_10px_30px_rgba(20,33,43,.10)] ring-1 ring-linha/70 sm:p-9">
            <h1 className="text-[1.75rem] leading-[1.1] font-extrabold [font-stretch:112%] text-balance">{title}</h1>
            <span aria-hidden="true" className="mt-3 block h-1 w-12 rounded-full bg-ouro" />
            {intro && <p className="mt-4 text-suave">{intro}</p>}
            <div className="mt-7">{children}</div>
          </div>
          {footer && <div className="mx-auto mt-6 w-full max-w-md text-center text-sm text-suave">{footer}</div>}
        </div>
      </div>
    </main>
  );
}
