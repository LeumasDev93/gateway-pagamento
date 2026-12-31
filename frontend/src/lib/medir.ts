import { subscribe } from "node:diagnostics_channel";
import { iniciar, registar } from "./monitor360";

type Evento = { request: { method?: string; url?: string }; response: { statusCode: number } };

/** Mede os pedidos a este servidor pelos canais de diagnóstico do Node, sem passar pelo caminho deles. */
export function medir() {
  const inicios = new WeakMap<object, { em: number; url?: string }>();
  // O endereço guarda-se logo no início, porque o Next pode reescrevê-lo
  subscribe("http.server.request.start", (m) => {
    const { request } = m as Evento;
    inicios.set(request, { em: performance.now(), url: request.url });
  });
  subscribe("http.server.response.finish", (m) => {
    const { request, response } = m as Evento;
    const inicio = inicios.get(request);
    if (inicio) registar(request.method ?? "GET", inicio.url ?? "/", response.statusCode, performance.now() - inicio.em);
  });
  iniciar();
}
