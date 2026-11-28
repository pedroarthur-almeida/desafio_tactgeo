/** Acesso à API REST do backend (/api/v1), com o formato único de erro dela. */

const BASE = "/api/v1";

export class ErroApi extends Error {
  readonly status: number;
  readonly codigo: string;

  constructor(status: number, codigo: string, mensagem: string) {
    super(mensagem);
    this.name = "ErroApi";
    this.status = status;
    this.codigo = codigo;
  }
}

export type Parametros = Record<string, string | number | undefined | null>;

export function montarUrl(caminho: string, parametros: Parametros = {}): string {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) {
    if (valor !== undefined && valor !== null && valor !== "") busca.set(chave, String(valor));
  }
  const consulta = busca.toString();
  return `${BASE}/${caminho}${consulta ? `?${consulta}` : ""}`;
}

export async function buscar<T>(caminho: string, parametros?: Parametros, sinal?: AbortSignal): Promise<T> {
  const resposta = await fetch(montarUrl(caminho, parametros), {
    headers: { Accept: "application/json" },
    signal: sinal,
  });
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    const erro = corpo?.erro;
    throw new ErroApi(
      resposta.status,
      erro?.codigo ?? "erro_desconhecido",
      erro?.mensagem ?? "Não foi possível carregar os dados.",
    );
  }
  return resposta.json() as Promise<T>;
}
