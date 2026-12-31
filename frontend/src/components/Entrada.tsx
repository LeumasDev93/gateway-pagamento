import { Marca } from "./Marca";
import { Terminal } from "./Terminal";

/** Moldura dos ecrãs sem sessão: formulário de um lado, ilustração do outro (no telemóvel, por cima). */
export function Entrada({ title, intro, children, footer }: { title: string; intro?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh grid-rows-[8rem_1fr] bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:grid-rows-1">
      <div className="overflow-hidden bg-marca lg:order-2">
        <Terminal className="h-full w-full lg:h-dvh" />
      </div>
      <div className="flex flex-col px-6 py-7 sm:px-10 lg:px-16 lg:py-10">
        <p className="flex items-center gap-3 text-lg font-bold"><Marca className="h-9 w-9" />Gateway SISP</p>
        <div className="mx-auto my-auto w-full max-w-sm py-8">
          <h1 className="text-[2rem] leading-[1.05] sm:text-4xl font-extrabold [font-stretch:112%] text-balance">{title}</h1>
          {intro && <p className="mt-3 text-suave">{intro}</p>}
          <div className="mt-8">{children}</div>
        </div>
        {footer && <div className="border-t border-linha pt-5 text-sm text-suave lg:border-0 lg:pt-0">{footer}</div>}
      </div>
    </main>
  );
}
