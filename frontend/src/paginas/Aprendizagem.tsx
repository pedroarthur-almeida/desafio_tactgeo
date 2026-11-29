/**
 * Aprendizagem: o que explica o IDEB dos municípios. Separa nota (aprendizagem) e
 * aprovação (fluxo), mostra a distância entre os melhores e os piores e a passagem dos
 * anos iniciais para os finais.
 */

import { useCallback, useState } from "react";

import { useDesigualdade, useResumo } from "../api/consultas";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { Distribuicao } from "../componentes/graficos/Distribuicao";
import { MudancaDePosicao } from "../componentes/graficos/MudancaDePosicao";
import { NotaAprovacao } from "../componentes/graficos/NotaAprovacao";
import { Insight } from "../componentes/Insight";
import { ListaMunicipios } from "../componentes/ListaMunicipios";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { MINIMO_MUNICIPIOS } from "../hooks/useCobertura";
import { useAprendizagem } from "../hooks/useAprendizagem";
import { numero } from "../util/formato";
import { tituloDaTrajetoria, tituloDaAprendizagem } from "./aprendizagem/textos";
import { acaoDaDesigualdade, leituraDaDesigualdade, tituloDaDesigualdade } from "./visao-geral/manchete";
import { de, pontos } from "./visao-geral/textos";

export function Aprendizagem() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const d = useAprendizagem(filtros);
  const desigualdade = useDesigualdade(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  const erro = d.erro ?? resumo.error ?? desigualdade.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar a aprendizagem</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (d.carregando || !resumo.data || !d.tabela || !d.trajetoria || !desigualdade.data) return <div className="carregando" aria-busy="true" />;

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();
  const { peso, aprovaSemAprender, resumo: trajetoria } = d;
  const comNota = d.linhas.filter((l) => l.nota_media !== null && l.rendimento !== null);
  const aprovacaoMediana = comNota.length ? comNota.map((l) => l.rendimento!).sort((a, b) => a - b)[Math.floor(comNota.length / 2)]! : null;
  const perdaRelevante = d.trajetoria.parametros.perda_relevante;
  const linhaSelecionada = selecionado !== null ? (d.linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  // Distância entre os 10% melhores e os 10% piores, só em edições com municípios suficientes.
  const faixas = desigualdade.data.recorte.filter((f) => f.ano <= filtros.ano && f.n >= MINIMO_MUNICIPIOS);
  const [primeira, atual] = [faixas[0], faixas[faixas.length - 1]];
  const leitura = primeira && atual && atual.ano === filtros.ano && primeira !== atual ? leituraDaDesigualdade(primeira, atual) : null;
  const brasilInicio = leitura ? desigualdade.data.brasil.find((f) => f.ano === leitura.inicial.ano) : undefined;
  const brasilFim = desigualdade.data.brasil.find((f) => f.ano === filtros.ano);
  const leituraBrasil = filtros.uf && brasilInicio && brasilFim && brasilInicio !== brasilFim ? leituraDaDesigualdade(brasilInicio, brasilFim) : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Aprendizagem ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        titulo={peso ? tituloDaAprendizagem(nome, peso.nota) : `Aprendizagem ${de(nome)}`}
        lead={
          peso
            ? `O IDEB é a nota no SAEB multiplicada pela taxa de aprovação. Esta aba separa as duas partes, mede a distância entre os municípios e acompanha a passagem dos anos iniciais para os finais.`
            : "Não há dados de nota e aprovação suficientes para este recorte."
        }
        numeros={[
          ...(peso
            ? [
                {
                  valor: `${numero(peso.nota * 100)}%`,
                  descricao: (
                    <>
                      <b>das diferenças de IDEB vêm da nota</b> no SAEB, e não da aprovação
                    </>
                  ),
                },
              ]
            : []),
          {
            valor: numero(aprovaSemAprender.length),
            descricao: (
              <>
                <b>municípios aprovam quase todos</b>, mas têm nota entre as 25% mais baixas do país
              </>
            ),
          },
          ...(leitura
            ? [
                {
                  valor: numero(leitura.final.amplitude, 1),
                  descricao: (
                    <>
                      <b>ponto de IDEB separa os 10% melhores dos 10% piores</b> municípios
                    </>
                  ),
                },
              ]
            : []),
        ]}
      />

      <AvisoCobertura doRecorte={de(nome)} />

      <section className="secao">
        {peso && (
          <Insight
            ordem={1}
            id="nota-e-aprovacao"
            tag="Nota e aprovação"
            titulo={
              aprovaSemAprender.length === 0
                ? "Nenhum município combina aprovação quase total com nota muito baixa"
                : `${aprovaSemAprender.length === 1 ? "Um município aprova" : `${numero(aprovaSemAprender.length)} municípios aprovam`} quase todos os alunos, mas com nota entre as 25% mais baixas do país`
            }
            texto={
              <>
                {numero(peso.nota * 100)}% das diferenças de IDEB entre os municípios vêm da nota e {numero(peso.aprovacao * 100)}% da aprovação
                {aprovacaoMediana !== null && <>, que na metade deles já passa de {numero(aprovacaoMediana * 100, 1)}%</>}.
                {aprovaSemAprender.length > 0 &&
                  " Nos municípios em destaque, o IDEB parece razoável pela aprovação, mas os alunos avançam sem aprender o esperado."}
              </>
            }
            acao={
              peso.nota >= 0.7
                ? "Onde a aprovação já é quase total, o IDEB só sobe com mais aprendizagem; nos que aprovam sem aprender, vale avaliar o que se ensina em sala."
                : "Reduzir reprovação e abandono ainda move o IDEB, junto com a aprendizagem."
            }
            grafico={() => ({
              titulo: `Nota no SAEB × aprovação, ${etapa}, ${filtros.ano}`,
              sub: "Cada ponto é um município. Em destaque, os que aprovam sem aprender.",
              corpo: (
                <>
                  <NotaAprovacao
                    linhas={d.linhas}
                    limiteNota={d.tabela!.parametros.nota_quartil_inferior}
                    limiteAprovacao={d.tabela!.parametros.rendimento_quase_total}
                    aoSelecionar={selecionar}
                  />
                  {aprovaSemAprender.length > 0 && (
                    <>
                      <div className="lista-titulo">Aprovam sem aprender, da nota mais baixa para a mais alta</div>
                      <ListaMunicipios
                        itens={[...aprovaSemAprender]
                          .sort((a, b) => a.nota_media! - b.nota_media!)
                          .map((l) => ({ municipio: l.municipio, municipio_nome: l.municipio_nome, detalhe: `nota ${numero(l.nota_media, 2)}` }))}
                        aoSelecionar={selecionar}
                      />
                    </>
                  )}
                </>
              ),
            })}
          />
        )}

        {leitura && (
          <Insight
            ordem={2}
            id="desigualdade"
            tag="Distância entre municípios"
            titulo={tituloDaDesigualdade(leitura)}
            texto={
              <>
                De {leitura.inicial.ano} a {leitura.final.ano}, a distância entre os 10% melhores e os 10% piores foi de {pontos(leitura.inicial.amplitude)}{" "}
                para {pontos(leitura.final.amplitude)}, e o município mediano foi de {numero(leitura.inicial.mediana, 1)} para{" "}
                {numero(leitura.final.mediana, 1)}. Em proporção da mediana, de {numero(leitura.proporcao[0] * 100)}% para {numero(leitura.proporcao[1] * 100)}%
                {leituraBrasil ? `; no Brasil, de ${numero(leituraBrasil.proporcao[0] * 100)}% para ${numero(leituraBrasil.proporcao[1] * 100)}%` : ""}.
              </>
            }
            acao={acaoDaDesigualdade(leitura)}
            grafico={() => ({
              titulo: "IDEB de cada município, por edição",
              sub: desigualdade.data.municipios.length
                ? "Cada ponto é um município. A faixa vai dos 10% piores aos 10% melhores."
                : "A faixa vai dos 10% piores aos 10% melhores municípios do país.",
              corpo: <Distribuicao dados={{ ...desigualdade.data, recorte: faixas }} aoSelecionar={selecionar} />,
            })}
          />
        )}

        {trajetoria.ano !== null && trajetoria.recorrentes.length === 0 && (
          <div className="nota-secao" id="anos-finais">
            <b>Anos finais.</b> Nenhum município {de(nome)} perdeu {numero(perdaRelevante)} posições ou mais dos anos iniciais para os finais em{" "}
            {d.trajetoria.parametros.minimo_de_perdas} das últimas {d.trajetoria.parametros.edicoes.length} edições.
          </div>
        )}

        {trajetoria.ano !== null && trajetoria.recorrentes.length > 0 && (
          <Insight
            ordem={leitura ? 3 : 2}
            id="anos-finais"
            tag="Anos finais"
            titulo={tituloDaTrajetoria(nome, trajetoria.recorrentes.length, trajetoria.medianaDaDiferenca)}
            texto={
              <>
                A posição de cada município é calculada entre todos os do país, em cada etapa. Perder posição numa edição pode ser acaso; perder em{" "}
                {d.trajetoria.parametros.minimo_de_perdas} das últimas {d.trajetoria.parametros.edicoes.length} indica um problema dos anos finais.
              </>
            }
            acao="Onde a queda se repete, o problema está na passagem para os anos finais (troca de rede, de professores, de escola), e não num ano ruim."
            grafico={() => ({
              titulo: `Mudança de posição dos anos iniciais para os anos finais, ${trajetoria.ano}`,
              sub: "Quantos municípios em cada faixa de mudança. Abaixo, os que perdem posição de forma recorrente.",
              corpo: (
                <>
                  <MudancaDePosicao linhas={trajetoria.linhas} perdaRelevante={perdaRelevante} />
                  <ListaMunicipios
                    itens={trajetoria.recorrentes.map((l) => ({
                      municipio: l.municipio,
                      municipio_nome: l.municipio_nome,
                      detalhe: `${l.perdas_recentes} de ${l.edicoes_recentes} edições`,
                    }))}
                    aoSelecionar={selecionar}
                  />
                </>
              ),
            })}
          />
        )}
      </section>

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={desigualdade.data} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
