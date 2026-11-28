/**
 * Diagnóstico: por que o IDEB de cada município é o que é. Separa nota (aprendizagem) e
 * aprovação (fluxo), aponta quem aprova sem aprender e quem perde terreno nos anos finais.
 */

import { useCallback, useState } from "react";

import { useResumo } from "../api/consultas";
import { AvisoCobertura } from "../componentes/AvisoCobertura";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { NotaAprovacao } from "../componentes/graficos/NotaAprovacao";
import { MudancaDePosicao } from "../componentes/graficos/MudancaDePosicao";
import { NotasAbaixo } from "../componentes/graficos/NotasAbaixo";
import { Insight } from "../componentes/Insight";
import { ListaMunicipios } from "../componentes/ListaMunicipios";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { useDiagnostico } from "../hooks/useDiagnostico";
import { numero, percentil } from "../util/formato";
import { de } from "./panorama/textos";
import { tituloDaTrajetoria, tituloDoDiagnostico } from "./diagnostico/textos";

export function Diagnostico() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const d = useDiagnostico(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  const erro = d.erro ?? resumo.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar o diagnóstico</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (d.carregando || !resumo.data || !d.tabela || !d.trajetoria) return <div className="carregando" aria-busy="true" />;

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();
  const { peso, aprovaSemAprender, resumo: trajetoria } = d;
  const comNota = d.linhas.filter((l) => l.nota_media !== null && l.rendimento !== null);
  const aprovacaoMediana = comNota.length ? comNota.map((l) => l.rendimento!).sort((a, b) => a - b)[Math.floor(comNota.length / 2)]! : null;
  const perdaRelevante = d.trajetoria.parametros.perda_relevante;
  const linhaSelecionada = selecionado !== null ? (d.linhas.find((l) => l.municipio === selecionado) ?? null) : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Diagnóstico ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        titulo={peso ? tituloDoDiagnostico(nome, peso.nota) : `Diagnóstico ${de(nome)}`}
        lead={
          peso
            ? `O IDEB é a nota no SAEB multiplicada pela taxa de aprovação. Entre os municípios ${de(nome)}, ${numero(peso.nota * 100)}% das diferenças de IDEB vêm da nota e ${numero(peso.aprovacao * 100)}% da aprovação${
                aprovacaoMediana !== null ? `, que na metade dos municípios já passa de ${numero(aprovacaoMediana * 100, 1)}%` : ""
              }.`
            : "Não há dados de nota e aprovação suficientes para este recorte."
        }
        numeros={[
          ...(peso
            ? [{ valor: `${numero(peso.nota * 100)}%`, descricao: <><b>das diferenças de IDEB vêm da nota</b> no SAEB (aprendizagem)</> }]
            : []),
          { valor: numero(aprovaSemAprender.length), descricao: <><b>municípios aprovam quase todos, mas com nota entre as 25% piores</b> do país</> },
          ...(aprovacaoMediana !== null
            ? [{ valor: `${numero(aprovacaoMediana * 100, 1)}%`, descricao: <><b>de aprovação</b> na metade dos municípios, ou mais</> }]
            : []),
        ]}
      />

      <AvisoCobertura doRecorte={de(nome)} />

      <section className="secao">
        {peso && (
          <Insight
            ordem={1}
            id="diagnostico-1"
            tag="Nota e aprovação"
            titulo={
              peso.nota >= 0.7
                ? "A diferença entre os municípios está na nota, e não na aprovação"
                : peso.nota <= 0.6
                  ? "Reprovação e abandono pesam quase tanto quanto a nota"
                  : "A nota pesa mais que a aprovação nas diferenças de IDEB"
            }
            destaque={
              <>
                {numero(peso.nota * 100)}% <em>·</em> {numero(peso.aprovacao * 100)}%
              </>
            }
            legendaDestaque="das diferenças de IDEB vêm da nota e da aprovação, respectivamente"
            texto={
              <>
                {aprovacaoMediana !== null && <>Na metade dos municípios, a aprovação já passa de {numero(aprovacaoMediana * 100, 1)}%. </>}
                {peso.nota >= 0.7
                  ? "Sobra pouco espaço para o IDEB crescer pela aprovação: ele sobe quando os alunos aprendem mais."
                  : "Reduzir reprovação e abandono ainda move o IDEB, junto com a aprendizagem."}
              </>
            }
            acao="Políticas de correção de fluxo têm pouco espaço onde a aprovação já é quase total; o ganho está na aprendizagem."
            grafico={() => ({
              titulo: `Nota no SAEB × aprovação, ${etapa}, ${filtros.ano}`,
              sub: "Cada ponto é um município. A área destacada marca aprovação quase total com nota no quartil inferior do país.",
              corpo: (
                <NotaAprovacao
                  linhas={d.linhas}
                  limiteNota={d.tabela!.parametros.nota_quartil_inferior}
                  limiteAprovacao={d.tabela!.parametros.rendimento_quase_total}
                  aoSelecionar={selecionar}
                />
              ),
            })}
          />
        )}

        <Insight
          ordem={2}
          id="diagnostico-2"
          tag="Aprova sem aprender"
          titulo={
            aprovaSemAprender.length
              ? aprovaSemAprender.length === 1
                ? "Um município aprova quase todos os alunos, mas eles aprendem pouco"
                : `${numero(aprovaSemAprender.length)} municípios aprovam quase todos os alunos, mas eles aprendem pouco`
              : "Nenhum município combina aprovação quase total com nota muito baixa"
          }
          destaque={numero(aprovaSemAprender.length)}
          legendaDestaque="municípios com aprovação de 98% ou mais e nota entre as 25% mais baixas do país"
          texto={
            aprovaSemAprender.length ? (
              <>
                Nesses municípios o IDEB parece razoável por causa da aprovação, mas a nota mostra que os alunos avançam sem aprender o esperado. Os de nota
                mais baixa estão no início da lista.
              </>
            ) : (
              <>Neste recorte, onde a aprovação é quase total, a nota acompanha.</>
            )
          }
          acao="Aprovação alta com nota baixa pede avaliação da aprendizagem em sala, não só acompanhamento do fluxo."
          grafico={() => ({
            titulo: "Nota no SAEB de cada município que aprova sem aprender",
            sub: "Ordenados da nota mais baixa para a mais alta. À direita, a taxa de aprovação.",
            corpo: (
              <NotasAbaixo
                linhas={aprovaSemAprender}
                limiteNota={d.tabela!.parametros.nota_quartil_inferior}
                medianaNota={comNota.length ? percentil(comNota.map((l) => l.nota_media!), 0.5) : null}
                aoSelecionar={selecionar}
              />
            ),
          })}
        />

        {trajetoria.ano !== null && trajetoria.recorrentes.length === 0 && (
          <div className="nota-secao" id="diagnostico-3">
            <b>Anos finais.</b> Nenhum município {de(nome)} perdeu {numero(perdaRelevante)} posições ou mais dos anos iniciais para os finais em{" "}
            {d.trajetoria.parametros.minimo_de_perdas} das últimas {d.trajetoria.parametros.edicoes.length} edições. Em {trajetoria.ano},{" "}
            {numero(trajetoria.linhas.filter((l) => l.posicao_anos_finais > l.posicao_anos_iniciais).length)} de {numero(trajetoria.linhas.length)} ficaram mais
            bem colocados nos anos finais; parte disso pode ser efeito estatístico, porque quem parte de posições baixas tende a subir em qualquer outra
            medida.
          </div>
        )}

        {trajetoria.ano !== null && trajetoria.recorrentes.length > 0 && (
          <Insight
            ordem={3}
            id="diagnostico-3"
            tag="Anos finais"
            titulo={tituloDaTrajetoria(nome, trajetoria.recorrentes.length, trajetoria.medianaDaDiferenca)}
            destaque={
              <>
                {numero(trajetoria.perdem.length)} <em>·</em> {numero(trajetoria.ganham.length)}
              </>
            }
            legendaDestaque={`municípios que perdem e que ganham ${numero(perdaRelevante)} posições ou mais dos anos iniciais para os finais em ${trajetoria.ano}`}
            texto={
              trajetoria.recorrentes.length ? (
                <>
                  Perder posição numa edição pode ser acaso; perder em {d.trajetoria.parametros.minimo_de_perdas} das últimas{" "}
                  {d.trajetoria.parametros.edicoes.length} indica um problema dos anos finais. A lista abaixo do gráfico mostra esses municípios.
                </>
              ) : (
                <>
                  A posição é calculada entre todos os municípios do país, em cada etapa. Nenhum município do recorte perdeu {numero(perdaRelevante)} posições ou
                  mais em {d.trajetoria.parametros.minimo_de_perdas} das últimas {d.trajetoria.parametros.edicoes.length} edições.
                </>
              )
            }
            acao="Onde a queda se repete, o problema está na passagem para os anos finais (troca de rede, de professores, de escola), e não num ano ruim."
            grafico={() => ({
              titulo: `Mudança de posição dos anos iniciais para os anos finais, ${trajetoria.ano}`,
              sub: "Posição entre todos os municípios do país, em cada etapa. Quantos municípios em cada faixa de mudança.",
              corpo: (
                <>
                  <MudancaDePosicao linhas={trajetoria.linhas} perdaRelevante={perdaRelevante} />
                  {trajetoria.recorrentes.length > 0 && (
                    <ListaMunicipios
                      itens={trajetoria.recorrentes.map((l) => ({
                        municipio: l.municipio,
                        municipio_nome: l.municipio_nome,
                        detalhe: `${l.perdas_recentes} de ${l.edicoes_recentes} edições`,
                      }))}
                      aoSelecionar={selecionar}
                    />
                  )}
                </>
              ),
            })}
          />
        )}
      </section>

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={undefined} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}
