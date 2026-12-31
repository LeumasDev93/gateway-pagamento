export const metadata = { title: "Serviço indisponível", robots: { index: false } };

export default function Indisponivel() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <div className="card">
        <h1 className="text-xl font-semibold">Serviço indisponível</h1>
        <p className="mt-2 text-sm">Estamos em manutenção. Voltamos dentro de momentos.</p>
        <a href="/" className="ligacao mt-4 inline-block text-sm">Tentar de novo</a>
      </div>
    </main>
  );
}
