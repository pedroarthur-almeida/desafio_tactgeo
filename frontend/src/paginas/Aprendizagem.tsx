/**
 * Aprendizagem: o que explica o IDEB dos municípios. Separa nota (aprendizagem) e
 * aprovação (fluxo), mostra a distância entre os melhores e os piores e a passagem dos
 * anos iniciais para os finais.
 */

import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router";

import { useDesigualdade, useIdebOficial, useResumo, useTabela } from "../api/consultas";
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
import { diferencaNoAno, useAprendizagem } from "../hooks/useAprendizagem";
import { lista, numero } from "../util/formato";
import { escolherTituloDaAprendizagem, tituloDaProporcao, tituloDaTrajetoria, tituloDoPeso } from "./aprendizagem/textos";
import { acaoDaDesigualdade, leituraDaDesigualdade, tituloDaDesigualdade } from "./visao-geral/manchete";
import { de, deAte, sujeito } from "./visao-geral/textos";

export function Aprendizagem() {
  const [filtros] = useFiltros();
  const resumo = useResumo(filtros.uf);
  const d = useAprendizagem(filtros);
  const desigualdade = useDesigualdade(filtros);
  // Todas as UFs, para saber se a parcela que aprova sem aprender é incomum (só com uma UF escolhida).
  const brasil = useTabela({ ...filtros, uf: null }, filtros.uf !== null);
  // Só para o número do cabeçalho da seção ("o que a média de 5,8 esconde"): a página não espera por ele.
  const oficial = useIdebOficial(filtros);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const { search } = useLocation();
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
  if (d.carregando || !resumo.data || !d.tabela || !d.trajetoria || !desigualdade.data || (filtros.uf !== null && !brasil.data))
    return <div className="carregando" aria-busy="true" />;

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

  const idebDoRecorte =
    oficial.data?.find((l) => l.ano === filtros.ano && (filtros.uf ? l.abrangencia === "UF" && l.uf === filtros.uf : l.abrangencia === "BRASIL"))?.ideb ?? null;
  // Análises que a seção mostra: nota e aprovação, distância entre municípios e, havendo perda recorrente, os anos finais.
  const analises = Math.max(1, [peso !== null, leitura !== null, trajetoria.recorrentes.length > 0].filter(Boolean).length);

  // Parcela que aprova sem aprender em cada UF com municípios suficientes e no Brasil.
  const porUf = new Map<string, { total: number; aprova: number }>();
  for (const l of brasil.data?.municipios ?? []) {
    const c = porUf.get(l.uf) ?? { total: 0, aprova: 0 };
    c.total += 1;
    if (l.aprova_sem_aprender) c.aprova += 1;
    porUf.set(l.uf, c);
  }
  const todas = [...porUf.values()];
  const totalBrasil = todas.reduce((s, c) => s + c.total, 0);
  // A aba compara municípios entre si: com menos de 10 (o DF é um só), não há o que comparar.
  const poucos = d.linhas.length > 0 && d.linhas.length < MINIMO_MUNICIPIOS;
  const nomes = (ls: { municipio_nome: string }[]) => lista(ls.slice(0, 3).map((l) => l.municipio_nome));
  const porNota = [...d.linhas].filter((l) => l.nota_media !== null).sort((a, b) => a.nota_media! - b.nota_media!);
  const porAprovacao = [...d.linhas].filter((l) => l.rendimento !== null).sort((a, b) => a.rendimento! - b.rendimento!);
  const grupoDeBaixo = leitura
    ? d.linhas
        .filter((l) => l.ideb <= leitura.final.p10)
        .sort((a, b) => a.ideb - b.ideb)
        .map((l) => l.municipio_nome)
    : [];
  // Quem perdeu em mais edições primeiro; no empate, a maior perda na edição escolhida.
  const recorrentesPrimeiro = [...trajetoria.recorrentes].sort((a, b) => b.perdas_recentes - a.perdas_recentes || diferencaNoAno(a) - diferencaNoAno(b));
  const escolha =
    d.linhas.length >= MINIMO_MUNICIPIOS
      ? escolherTituloDaAprendizagem({
          nome,
          municipios: d.linhas.length,
          aprovaSemAprender: aprovaSemAprender.length,
          parcelasDasUfs: filtros.uf ? todas.filter((c) => c.total >= MINIMO_MUNICIPIOS).map((c) => c.aprova / c.total) : null,
          parcelaBrasil: filtros.uf && totalBrasil ? todas.reduce((s, c) => s + c.aprova, 0) / totalBrasil : null,
          pesoDaNota: peso?.nota ?? null,
          desigualdade: leitura ? { tipo: leitura.tipo, anoInicial: leitura.inicial.ano } : null,
          recorrentes: trajetoria.recorrentes.length,
        })
      : null;

  return (
    <>
      <CabecalhoAnalise
        sobrelinha={`Aprendizagem ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        titulo={
          escolha
            ? escolha.titulo
            : poucos
              ? `${sujeito(nome)} tem ${d.linhas.length === 1 ? "um único município" : `só ${numero(d.linhas.length)} municípios`} com IDEB nesta etapa e rede.`
              : `Sem IDEB por município ${de(nome)} nesta etapa, rede e edição.`
        }
        lead={
          escolha
            ? `O IDEB é a nota no SAEB multiplicada pela taxa de aprovação. Esta aba separa as duas partes, mede a distância entre os municípios e acompanha a passagem dos anos iniciais para os finais.`
            : poucos
              ? `Esta aba compara os municípios entre si, e a comparação precisa de pelo menos 10 para que percentis e proporções signifiquem algo. ${d.linhas.length === 1 ? "O resultado dele está na ficha do município." : "Os resultados de cada um estão no Explorar e na ficha de cada município."}`
              : "Esta aba compara os municípios entre si: sem o IDEB de cada um, não há o que comparar. O aviso abaixo explica o motivo e o que escolher."
        }
        numeros={
          escolha
            ? [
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
              ]
            : []
        }
      />

      {poucos ? (
        <div className="nota-secao">
          {d.linhas.length === 1 ? (
            <>
              <b>{d.linhas[0]!.municipio_nome}</b> tem IDEB {numero(d.linhas[0]!.ideb, 1)}, nota {numero(d.linhas[0]!.nota_media, 2)} no SAEB e aprovação de{" "}
              {numero((d.linhas[0]!.rendimento ?? 0) * 100, 1)}%.{" "}
              <Link to={{ pathname: `/municipio/${d.linhas[0]!.municipio}`, search }}>Ver a ficha de {d.linhas[0]!.municipio_nome} →</Link>
            </>
          ) : (
            <>
              Os {numero(d.linhas.length)} municípios, com a nota e a aprovação de cada um, estão na aba{" "}
              <Link to={{ pathname: "/explorar", search }}>Explorar →</Link>
            </>
          )}
        </div>
      ) : (
        <AvisoCobertura doRecorte={de(nome)} />
      )}

      <section className="secao">
        {escolha && (
          <div className="secao-cabeca">
            <h2>
              O que a média{idebDoRecorte !== null ? ` de ${numero(idebDoRecorte, 1)}` : ""} esconde
              <span>
                {["Um padrão", "Dois padrões", "Três padrões"][analises - 1]} nos {numero(d.linhas.length)} municípios {de(nome)} que o número{" "}
                {filtros.uf ? "do estado" : "do país"} não mostra. Clique num ponto dos gráficos para abrir o município.
              </span>
            </h2>
          </div>
        )}
        {escolha && peso && (
          <Insight
            ordem={1}
            id="nota-e-aprovacao"
            tag="Nota e aprovação"
            titulo={
              escolha?.fato === "aprova"
                ? tituloDoPeso(peso.nota)
                : aprovaSemAprender.length === 0
                  ? "Nenhum município combina aprovação quase total com nota muito baixa"
                  : `${aprovaSemAprender.length === 1 ? "Um município aprova" : `${numero(aprovaSemAprender.length)} municípios aprovam`} quase todos os alunos, mas com nota entre as 25% mais baixas do país`
            }
            texto={
              escolha?.fato === "aprova" ? (
                // O título já deu o peso da nota: o texto fica com a aprovação e o que o destaque mostra.
                <>
                  {aprovacaoMediana !== null && (
                    <>Na metade dos municípios, a aprovação já passa de {numero(aprovacaoMediana * 100, 1)}%: sobra pouco espaço para o IDEB subir por ela. </>
                  )}
                  {aprovaSemAprender.length > 0
                    ? "Em destaque no gráfico, os que aprovam quase todos com nota entre as 25% mais baixas do país: o IDEB parece razoável pela aprovação, mas os alunos avançam sem aprender o esperado."
                    : "Nenhum município combina aprovação quase total com nota muito baixa."}
                </>
              ) : (
                <>
                  {numero(peso.nota * 100)}% das diferenças de IDEB entre os municípios vêm da nota e {numero(peso.aprovacao * 100)}% da aprovação
                  {aprovacaoMediana !== null && <>, que na metade deles já passa de {numero(aprovacaoMediana * 100, 1)}%</>}.
                  {aprovaSemAprender.length > 0 &&
                    " Nos municípios em destaque, o IDEB parece razoável pela aprovação, mas os alunos avançam sem aprender o esperado."}
                </>
              )
            }
            acao={
              aprovaSemAprender.length > 0
                ? `Comece por ${nomes(aprovaSemAprender)}: aprovam quase todos com as notas mais baixas do recorte. Ali, o IDEB só sobe se os alunos aprenderem mais, e vale avaliar o que se ensina em sala.`
                : peso.nota < 0.7
                  ? `As aprovações mais baixas estão em ${nomes(porAprovacao)}: ali, reduzir reprovação e abandono ainda move o IDEB.`
                  : `Com a aprovação quase total, o IDEB só sobe se os alunos aprenderem mais; as notas mais baixas estão em ${nomes(porNota)}.`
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

        {escolha && leitura && (
          <Insight
            ordem={2}
            id="desigualdade"
            tag="Distância entre municípios"
            titulo={escolha?.fato === "desigualdade" ? tituloDaProporcao(leitura.proporcao, leitura.inicial.ano) : tituloDaDesigualdade(leitura)}
            texto={
              escolha?.fato === "desigualdade" ? (
                <>
                  Em pontos, a distância entre os 10% melhores e os 10% piores foi {deAte(leitura.inicial.amplitude, leitura.final.amplitude)}, e o município
                  mediano de {numero(leitura.inicial.mediana, 1)} para {numero(leitura.final.mediana, 1)}.
                  {leituraBrasil &&
                    ` No Brasil, em proporção da mediana, de ${numero(leituraBrasil.proporcao[0] * 100)}% para ${numero(leituraBrasil.proporcao[1] * 100)}%.`}
                </>
              ) : (
                <>
                  O município mediano foi de {numero(leitura.inicial.mediana, 1)} para {numero(leitura.final.mediana, 1)}. Em proporção da mediana, a distância
                  foi de {numero(leitura.proporcao[0] * 100)}% para {numero(leitura.proporcao[1] * 100)}%
                  {leituraBrasil ? `; no Brasil, de ${numero(leituraBrasil.proporcao[0] * 100)}% para ${numero(leituraBrasil.proporcao[1] * 100)}%` : ""}.
                </>
              )
            }
            acao={acaoDaDesigualdade(leitura, grupoDeBaixo)}
            grafico={() => ({
              titulo: "IDEB de cada município, por edição",
              sub: desigualdade.data.municipios.length
                ? "Cada ponto é um município. A faixa vai dos 10% piores aos 10% melhores."
                : "A faixa vai dos 10% piores aos 10% melhores municípios do país.",
              corpo: <Distribuicao dados={{ ...desigualdade.data, recorte: faixas }} aoSelecionar={selecionar} />,
            })}
          />
        )}

        {escolha && trajetoria.ano !== null && trajetoria.recorrentes.length === 0 && (
          <div className="nota-secao" id="anos-finais">
            <b>Anos finais.</b> Nenhum município {de(nome)} perdeu {numero(perdaRelevante)} posições ou mais dos anos iniciais para os finais em{" "}
            {d.trajetoria.parametros.minimo_de_perdas} das últimas {d.trajetoria.parametros.edicoes.length} edições.
          </div>
        )}

        {escolha && trajetoria.ano !== null && trajetoria.recorrentes.length > 0 && (
          <Insight
            ordem={leitura ? 3 : 2}
            id="anos-finais"
            tag="Anos finais"
            titulo={
              escolha?.fato === "anos-finais"
                ? `${numero(trajetoria.recorrentes.length)} de ${numero(trajetoria.linhas.length)} municípios perderam ${numero(perdaRelevante)} posições ou mais em ${d.trajetoria.parametros.minimo_de_perdas} das últimas ${d.trajetoria.parametros.edicoes.length} edições`
                : tituloDaTrajetoria(nome, trajetoria.recorrentes.length, trajetoria.medianaDaDiferenca)
            }
            texto={
              <>
                Em {trajetoria.ano}, {numero(trajetoria.perdem.length)} dos {numero(trajetoria.linhas.length)} municípios {de(nome)} ficaram{" "}
                {numero(perdaRelevante)} posições ou mais abaixo nos anos finais, entre todos os do país, e {numero(trajetoria.ganham.length)} ficaram acima.
                Uma edição pode ser acaso: os da lista perderam em {d.trajetoria.parametros.minimo_de_perdas} das últimas{" "}
                {d.trajetoria.parametros.edicoes.length}.
              </>
            }
            acao={`Comece por ${nomes(recorrentesPrimeiro)}: a queda se repete, então o problema está na passagem para os anos finais (troca de rede, de professores, de escola), e não num ano ruim.`}
            grafico={() => ({
              titulo: `Mudança de posição dos anos iniciais para os anos finais, ${trajetoria.ano}`,
              sub: "Quantos municípios em cada faixa de mudança. Abaixo, os que perdem posição de forma recorrente.",
              corpo: (
                <>
                  <MudancaDePosicao linhas={trajetoria.linhas} perdaRelevante={perdaRelevante} />
                  <ListaMunicipios
                    itens={recorrentesPrimeiro.map((l) => ({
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
