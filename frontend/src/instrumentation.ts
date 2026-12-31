import type { Instrumentation } from "next";

/** Monitorização no Portal 360. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { medir } = await import("@/lib/medir");
    medir();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (erro, pedido) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registarErro } = await import("@/lib/monitor360");
    registarErro(pedido.method, pedido.path, erro);
  }
};
