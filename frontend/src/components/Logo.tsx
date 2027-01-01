"use client";

import { useState } from "react";

/** Logótipo de uma empresa. Se a empresa não tiver um, ou não carregar, mostra o que vier em `fallback`. */
export function Logo({ id, nome, fallback, className = "h-12 w-12" }: { id: string; nome: string; fallback: React.ReactNode; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return fallback;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/logo/${id}`} alt={`Logótipo de ${nome}`} onError={() => setFalhou(true)} className={`shrink-0 rounded-2xl border border-linha bg-white object-contain p-1 ${className}`} />;
}

/** Reduz a imagem para caber em 512 px de lado, mantendo a transparência. Um logótipo não precisa de mais. */
async function reduzir(f: File): Promise<File> {
  const img = await createImageBitmap(f);
  const escala = Math.min(1, 512 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * escala));
  canvas.height = Math.max(1, Math.round(img.height * escala));
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
  if (!blob) throw new Error("sem imagem");
  return new File([blob], "logotipo.png", { type: "image/png" });
}

/** Escolha da imagem do logótipo, com pré-visualização antes de guardar. */
export function LogoInput({ name = "logo", atual, nome }: { name?: string; atual?: string; nome?: string }) {
  const [previa, setPrevia] = useState<string | null>(null);
  const [ficheiro, setFicheiro] = useState("");
  const [erro, setErro] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-[#9fb0b8] bg-fundo text-xs text-suave">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {previa ? <img src={previa} alt="Pré-visualização do logótipo" className="h-full w-full object-contain p-1.5" />
          : atual ? <Logo id={atual} nome={nome ?? ""} className="h-full w-full border-0 bg-transparent" fallback={<span>Sem logótipo</span>} />
          : <span className="px-1 text-center">Sem logótipo</span>}
      </span>
      <div className="min-w-0 flex-1">
        <label className="btn-sec cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-marca">
          {previa || atual ? "Escolher outra imagem" : "Escolher imagem"}
          <input type="file" name={name} accept="image/png,image/jpeg,image/webp" className="sr-only"
            onChange={async (e) => {
              const input = e.target;
              const f = input.files?.[0];
              setErro("");
              if (!f) { setPrevia(null); setFicheiro(""); return; }
              try {
                // Qualquer tamanho serve: a imagem é reduzida aqui, antes de ser enviada
                const pequena = await reduzir(f);
                const dt = new DataTransfer();
                dt.items.add(pequena);
                input.files = dt.files;
                setPrevia(URL.createObjectURL(pequena));
                setFicheiro(f.name);
              } catch {
                input.value = "";
                setPrevia(null);
                setFicheiro("");
                setErro("Não foi possível ler este ficheiro como imagem. Escolha um PNG, JPEG ou WebP.");
              }
            }} />
        </label>
        <p className="ajuda">{ficheiro || "PNG, JPEG ou WebP, de qualquer tamanho: é ajustada automaticamente. De preferência quadrada."}</p>
        {erro && <p role="alert" className="mt-1 text-sm font-medium text-red-700">{erro}</p>}
      </div>
    </div>
  );
}
