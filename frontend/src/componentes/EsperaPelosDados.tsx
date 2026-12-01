/**
 * O painel só abre com os dados completos. Enquanto alguma fonte nunca foi carregada (a
 * primeira carga, depois do `docker compose up`), as abas dão lugar a uma tela de espera
 * com o progresso de cada fonte; quando a última termina, o painel abre sozinho.
 *
 * Nas atualizações seguintes isso não acontece: cada fonte troca os dados numa transação,
 * e o banco continua com a versão anterior inteira até a nova entrar.
 */

import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef } from "react";
import { useLocation } from "react-router";

import { useStatusDaCarga } from "../api/consultas";

/** Nome de cada fonte, na ordem da carga. */
const FONTES: [string, string][] = [
  ["IBGE_LOCALIDADES", "Municípios e UFs (IBGE)"],
  ["IBGE_MALHAS", "Mapas dos municípios (IBGE)"],
  ["IBGE_POPULACAO", "População (IBGE)"],
  ["IBGE_PIB", "PIB dos municípios (IBGE)"],
  ["INEP_IDEB_MUNICIPIOS", "IDEB por município (INEP)"],
  ["INEP_IDEB_OFICIAL", "IDEB do Brasil e das UFs (INEP)"],
  ["INEP_CENSO_ESCOLAR", "Censo Escolar (INEP), o maior"],
];

export function EsperaPelosDados({ children }: Readonly<{ children: ReactNode }>) {
  const { data, isPending, isError } = useStatusDaCarga();
  const { pathname } = useLocation();
  const cliente = useQueryClient();
  const completos = data ? Object.values(data.ultima_atualizacao).every((fim) => fim !== null) : false;
  const estavamEsperando = useRef(false);

  useEffect(() => {
    if (!data) return;
    if (!completos) estavamEsperando.current = true;
    else if (estavamEsperando.current) {
      // A carga terminou com a página aberta: o que a barra lateral buscou durante a espera
      // (lista de UFs, cobertura dos filtros) veio vazio ou incompleto.
      estavamEsperando.current = false;
      cliente.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "status" });
    }
  }, [data, completos, cliente]);

  // "Como ler o painel" não depende dos dados: fica aberta durante a espera.
  if (pathname === "/sobre") return children;
  if (isPending) return <div className="carregando" aria-busy="true" />;
  // Sem resposta do status (API fora do ar), as páginas mostram o próprio erro.
  if (isError || !data || completos) return children;

  const prontas = FONTES.filter(([fonte]) => data.ultima_atualizacao[fonte]).length;
  const carregando = data.em_andamento.length > 0;

  return (
    <section className="espera-dados" aria-live="polite">
      <div className="sobrelinha">Primeira carga dos dados</div>
      <h1>{carregando ? "Os dados estão sendo carregados." : "A carga dos dados não terminou."}</h1>
      <p className="lead">
        {carregando
          ? `O painel abre sozinho quando a carga terminar, sem precisar recarregar a página. Na primeira vez, leva de 5 a 15 minutos, conforme o computador e a internet; o Censo Escolar, a última fonte, é a mais demorada. ${prontas} de ${FONTES.length} fontes prontas.`
          : `${prontas} de ${FONTES.length} fontes prontas e nenhuma carregando agora. Logo depois do docker compose up, a carga começa sozinha em alguns segundos. Se esta mensagem continuar, a carga foi interrompida ou está desligada (CARGA_AUTOMATICA=0): rode o comando abaixo na pasta do projeto; o painel abre sozinho quando ela terminar.`}
      </p>
      {!carregando && <code className="comando">docker compose exec backend python manage.py ingerir --todas</code>}
      <ol className="fontes">
        {FONTES.map(([fonte, nome]) => {
          const pronta = data.ultima_atualizacao[fonte] !== null;
          const agora = data.em_andamento.includes(fonte);
          return (
            <li key={fonte} className={pronta ? "pronta" : agora ? "agora" : undefined}>
              <span aria-hidden="true">
                {pronta ? (
                  "✓"
                ) : agora ? (
                  <span className="pontos-carregando">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  ""
                )}
              </span>
              {nome}
              <small>{pronta ? "pronta" : agora ? "carregando agora" : "na fila"}</small>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
