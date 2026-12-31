import { Entrada } from "@/components/Entrada";

export const metadata = { title: "Serviço indisponível", robots: { index: false } };

export default function Indisponivel() {
  return (
    <Entrada title="Serviço indisponível" intro="Estamos em manutenção. Voltamos dentro de momentos.">
      <a href="/" className="btn-g">Tentar de novo</a>
    </Entrada>
  );
}
