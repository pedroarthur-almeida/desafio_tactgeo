/**
 * Explorar: todos os indicadores por município numa tabela para consulta livre, com
 * busca, filtros rápidos, ordenação e exportação em CSV do que estiver filtrado.
 */

import { useCallback, useMemo, useState } from "react";

import { useResumo, useTabela } from "../api/consultas";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { IDEB_QUASE_MAXIMO } from "../componentes/graficos/calculos";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { TabelaExplorar } from "../componentes/TabelaExplorar";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { MINIMO_MUNICIPIOS } from "../hooks/useCobertura";
import { FILTROS_RAPIDOS, filtrarEOrdenar, paraCsv, useExplorar, type Ordem } from "../hooks/useExplorar";
import { numero, percentil } from "../util/formato";
import { de } from "./visao-geral/textos";

function baixar(conteudo: string, nome: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}

export function Explorar() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const tabela = useTabela(filtros);
  const d = useExplorar(filtros);
  const [busca, setBusca] = useState("");
  const [ativos, setAtivos] = useState<string[]>([]);
  const [ordem, setOrdem] = useState<Ordem>({ coluna: "ideb", crescente: false });
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  const linhas = useMemo(() => filtrarEOrdenar([...d.linhas], busca, ativos, ordem), [d.linhas, busca, ativos, ordem]);

  const erro = d.erro ?? resumo.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar os municípios</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (d.carregando || !resumo.data || !tabela.data) return <div className="carregando" aria-busy="true" />;

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();
  const idebs = d.linhas.map((l) => l.ideb);
  const acima = d.linhas.filter((l) => (l.diferenca_do_esperado_na_uf ?? 0) >= 0.3).length;
  const abaixo = d.linhas.filter((l) => (l.diferenca_do_esperado_na_uf ?? 0) <= -0.3).length;
  // A comparação por riqueza só existe em UFs com pelo menos 10 municípios no recorte: sem ela,
  // o número e os filtros de riqueza dariam zero, como se fosse um resultado.
  const temRiqueza = d.linhas.some((l) => l.diferenca_do_esperado_na_uf !== null);
  // Os alertas comparam o município com os outros do recorte: com menos de 10, como no Onde agir, saem.
  const temAlertas = d.linhas.length >= MINIMO_MUNICIPIOS;
  const ocultas = [...(temRiqueza ? [] : ["esperado"]), ...(temAlertas ? [] : ["alertas"])];
  const filtrosRapidos = FILTROS_RAPIDOS.filter((f) => (temRiqueza || (f.chave !== "acima" && f.chave !== "abaixo")) && (temAlertas || f.chave !== "alertas"));
  const { ano_censo: anoCenso, ano_pib_per_capita: anoPib } = tabela.data.parametros;
  const comUf = filtros.uf === null;
  // Nota quase máxima no SAEB numa rede inteira: dado publicado, mas pouco plausível.
  const quaseMaximos = d.linhas.filter((l) => l.ideb >= IDEB_QUASE_MAXIMO);
  const ufsQuaseMaximos = [...new Set(quaseMaximos.map((l) => l.uf))];
  const alternar = (chave: string) => setAtivos((atual) => (atual.includes(chave) ? atual.filter((c) => c !== chave) : [...atual, chave]));
  const linhaSelecionada = selecionado !== null ? (d.linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Explorar ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        titulo={
          d.linhas.length === 0
            ? `Nenhum município ${de(nome)} tem IDEB nesta etapa e rede.`
            : d.linhas.length === 1
              ? `O único município ${de(nome)} com IDEB nesta etapa e rede, em todos os indicadores.`
              : `Os ${numero(d.linhas.length)} municípios ${de(nome)}, lado a lado em todos os indicadores.`
        }
        lead={
          d.linhas.length === 0
            ? "A tabela lista os municípios com IDEB nesta etapa, rede e edição, e aqui não há nenhum. O aviso abaixo explica o motivo e o que escolher."
            : "Ordene por qualquer coluna, combine os filtros e exporte o resultado em CSV. As barras comparam cada valor com os dos outros municípios do recorte. Clique num município para abrir o resumo."
        }
        numeros={
          d.linhas.length === 0
            ? []
            : [
                {
                  valor: idebs.length ? numero(percentil(idebs, 0.5), 1) : "—",
                  descricao: (
                    <>
                      <b>IDEB mediano</b>
                      {idebs.length > 1 && (
                        <>
                          , de {numero(Math.min(...idebs), 1)} a {numero(Math.max(...idebs), 1)}
                        </>
                      )}
                    </>
                  ),
                },
                ...(temRiqueza
                  ? [
                      {
                        valor: numero(acima),
                        descricao: (
                          <>
                            <b>{acima === 1 ? "município acima" : "municípios acima"} dos de mesma riqueza</b> na UF, por 0,3 ponto ou mais; {numero(abaixo)}{" "}
                            abaixo
                          </>
                        ),
                      },
                    ]
                  : []),
                {
                  valor: anoCenso ?? "—",
                  descricao: (
                    <>
                      <b>Censo Escolar</b> usado nas colunas de alunos e internet; PIB per capita de {anoPib ?? "—"}
                    </>
                  ),
                },
              ]
        }
      />

      <AvisoCobertura doRecorte={de(nome)} temDistribuicao={false} />

      {d.linhas.length > 0 && (
        <section className="secao">
          <div className="barra-explorar">
            <label className="busca">
              <span className="sr-only">Buscar município</span>
              <input type="search" placeholder="Buscar município" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
            <div className="filtros-rapidos" role="group" aria-label="Filtros rápidos">
              {filtrosRapidos.map((f) => (
                <button
                  key={f.chave}
                  className={`chip ${ativos.includes(f.chave) ? "ativo" : ""}`}
                  aria-pressed={ativos.includes(f.chave)}
                  onClick={() => alternar(f.chave)}
                >
                  {f.rotulo}
                </button>
              ))}
            </div>
            <div className="acoes-explorar">
              <span>
                {numero(linhas.length)} de {numero(d.linhas.length)}
              </span>
              <button
                className="botao"
                disabled={linhas.length === 0}
                onClick={() => baixar(paraCsv(linhas, comUf), `alvor-municipios-${filtros.uf ?? "BR"}-${filtros.etapa}-${filtros.rede}-${filtros.ano}.csv`)}
              >
                Exportar CSV
              </button>
            </div>
          </div>
          <TabelaExplorar
            // Qualquer mudança no que a tabela mostra volta para a primeira página.
            key={`${busca}|${ativos.join(",")}|${ordem.coluna}|${ordem.crescente}|${filtros.uf}|${filtros.etapa}|${filtros.rede}|${filtros.ano}`}
            linhas={linhas}
            referencia={d.linhas}
            ordem={ordem}
            aoOrdenar={setOrdem}
            comUf={comUf}
            aoSelecionar={selecionar}
            ocultas={ocultas}
          />
          {quaseMaximos.length > 0 && (
            <div className="nota-secao">
              <b>IDEB de 9,5 ou mais.</b> {numero(quaseMaximos.length)} {quaseMaximos.length === 1 ? "município tem" : "municípios têm"} nota quase máxima no
              SAEB com aprovação quase total ({ufsQuaseMaximos.join(", ")}). O valor é o publicado pelo INEP, mas resultados assim numa rede inteira são raros e
              cresceram muito nas últimas edições: vale conferir antes de usar esses municípios como referência.
            </div>
          )}
        </section>
      )}

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={undefined} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
