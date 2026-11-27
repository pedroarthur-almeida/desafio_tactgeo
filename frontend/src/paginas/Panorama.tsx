/**
 * Panorama: a conclusão principal do recorte, o mapa e três padrões que a média do
 * estado (ou do país) esconde. Todos os textos são montados a partir dos dados.
 */

import { useCallback, useMemo, useState } from "react";

import { useContornos, useDesigualdade, useIdebOficial, useResumo, useTabela } from "../api/consultas";
import { concentracao, relacaoRendaIdeb } from "../componentes/graficos/calculos";
import { Concentracao } from "../componentes/graficos/Concentracao";
import { Distribuicao } from "../componentes/graficos/Distribuicao";
import { RendaIdeb } from "../componentes/graficos/RendaIdeb";
import { PainelMunicipio } from "../componentes/PainelMunicipio";
import { ETAPAS, REDES, useFiltros } from "../filtros";
import { comSinal, numero } from "../util/formato";
import { useNaTela } from "../util/ganchos";
import { Abertura } from "./panorama/Abertura";
import { comparadoAoBrasil, de, leituraDaRenda, manchete, tendenciaDaDistancia } from "./panorama/textos";

function Insight({
  numeroOrdem,
  id,
  tag,
  titulo,
  destaque,
  legendaDestaque,
  texto,
  acao,
  grafico,
}: {
  numeroOrdem: number;
  id: string;
  tag: string;
  titulo: string;
  destaque: React.ReactNode;
  legendaDestaque: string;
  texto: React.ReactNode;
  acao: string;
  grafico: (visivel: boolean) => { titulo: string; sub: string; corpo: React.ReactNode };
}) {
  const [ref, visivel] = useNaTela<HTMLDivElement>();
  const g = grafico(visivel);
  return (
    <article className="insight" id={id}>
      <div>
        <div className="tag">
          <span className="nr">{String(numeroOrdem).padStart(2, "0")}</span>
          {tag}
        </div>
        <h3>{titulo}</h3>
        <div className="destaque">
          <span className="n num">{destaque}</span>
          <span className="l">{legendaDestaque}</span>
        </div>
        <p>{texto}</p>
        <div className="acao">
          <span>Para quem decide</span>
          {acao}
        </div>
      </div>
      <div ref={ref} className={`grafico ${visivel ? "" : "escondido"}`}>
        <div className="grafico-titulo">{g.titulo}</div>
        <div className="grafico-sub">{g.sub}</div>
        {g.corpo}
      </div>
    </article>
  );
}

function Carregando() {
  return <div className="carregando" aria-busy="true" aria-label="Carregando o panorama" />;
}

export function Panorama() {
  const [filtros] = useFiltros();
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const tabela = useTabela(filtros);
  const desigualdade = useDesigualdade(filtros);
  const oficial = useIdebOficial(filtros);
  const resumo = useResumo(filtros.uf);
  const resumoBrasil = useResumo(null);
  const contornos = useContornos(filtros.uf);

  const linhas = useMemo(() => tabela.data?.municipios ?? [], [tabela.data]);
  const internet = useMemo(() => concentracao(linhas), [linhas]);
  const renda = useMemo(() => relacaoRendaIdeb(linhas), [linhas]);
  const selecionar = useCallback((codigo: number) => setSelecionado(codigo), []);
  const fechar = useCallback(() => setSelecionado(null), []);

  const erro = [tabela, desigualdade, oficial, resumo, contornos].find((c) => c.error)?.error;
  if (erro) {
    return (
      <div className="aviso" role="alert">
        <h2>Não foi possível carregar o panorama</h2>
        <p>{erro.message}</p>
      </div>
    );
  }
  if (!tabela.data || !desigualdade.data || !oficial.data || !resumo.data || !resumoBrasil.data || !contornos.data) {
    return <Carregando />;
  }

  const nome = resumo.data.recorte.nome;
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();

  // IDEB oficial: recorte e Brasil na edição escolhida e na anterior; posição entre as UFs.
  const oficialDe = (abrangencia: string, ano: number, uf?: string | null) =>
    oficial.data.find((l) => l.abrangencia === abrangencia && l.ano === ano && (uf ? l.uf === uf : true))?.ideb ?? null;
  const ideb = filtros.uf ? oficialDe("UF", filtros.ano, filtros.uf) : oficialDe("BRASIL", filtros.ano);
  const anterior = filtros.uf ? oficialDe("UF", filtros.ano - 2, filtros.uf) : oficialDe("BRASIL", filtros.ano - 2);
  const brasil = oficialDe("BRASIL", filtros.ano);
  const variacao = ideb !== null && anterior !== null ? Math.round((ideb - anterior) * 10) / 10 : null;
  const ufs = oficial.data.filter((l) => l.abrangencia === "UF" && l.ano === filtros.ano && l.ideb !== null).sort((a, b) => b.ideb! - a.ideb!);
  // Posição com empates: 1 + número de UFs com IDEB maior.
  const lugar = ideb !== null && ufs.some((u) => u.uf === filtros.uf) ? ufs.filter((u) => u.ideb! > ideb).length + 1 : 0;
  const empatadas = ufs.filter((u) => u.uf !== filtros.uf && u.ideb === ideb).map((u) => u.uf!);

  // Distância entre os 10% melhores e os 10% piores municípios.
  const faixas = desigualdade.data.recorte.filter((f) => f.ano <= filtros.ano);
  const primeiraFaixa = faixas[0];
  const faixaAtual = faixas[faixas.length - 1];
  const brasilFaixas = desigualdade.data.brasil.filter((f) => f.ano <= filtros.ano);
  const tendencia = primeiraFaixa && faixaAtual ? tendenciaDaDistancia(primeiraFaixa.amplitude, faixaAtual.amplitude) : "ficou estável";
  const tendenciaBrasil =
    brasilFaixas.length > 1 ? tendenciaDaDistancia(brasilFaixas[0]!.amplitude, brasilFaixas[brasilFaixas.length - 1]!.amplitude) : null;

  const semInternet = resumo.data.censo.alunos_publica_sem_internet;
  const percentualBrasil = resumoBrasil.data.censo.alunos_publica_sem_internet.percentual;
  const linhaSelecionada = selecionado !== null ? (linhas.find((l) => l.municipio === selecionado) ?? null) : null;
  const percentualMetade = internet.metade && linhas.length ? Math.round((internet.metade / linhas.length) * 100) : null;
  const r = renda.modelo?.r ?? 0;

  const lead = [
    ideb !== null &&
      `${filtros.uf ? "O estado" : "O país"} chegou a ${numero(ideb, 1)} em ${filtros.ano}${variacao !== null ? ` (${comSinal(variacao)} desde ${filtros.ano - 2})` : ""}${
        filtros.uf && brasil !== null ? `, ${comparadoAoBrasil(ideb, brasil)} (${numero(brasil, 1)})` : ""
      }.`,
    primeiraFaixa && `Desde ${primeiraFaixa.ano}, a distância entre os municípios do topo e os da base ${tendencia}.`,
    semInternet.percentual !== null && `${numero(semInternet.percentual)}% dos alunos da rede pública estudam sem internet na escola.`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Abertura
        sobrelinha={`Panorama ${de(nome)} · ${etapa} · rede ${rede} · ${filtros.ano}`}
        manchete={manchete(nome, variacao, tendencia)}
        lead={lead}
        ideb={ideb}
        posicao={filtros.uf && lugar > 0 ? { lugar, total: ufs.length, ufs, sigla: filtros.uf, empatadas } : null}
        brasil={brasil}
        semInternet={{ alunos: semInternet.sem_internet, percentual: semInternet.percentual, percentualBrasil: filtros.uf ? percentualBrasil : null }}
        distancia={primeiraFaixa && faixaAtual ? { atual: faixaAtual.amplitude, inicial: primeiraFaixa.amplitude, anoInicial: primeiraFaixa.ano } : null}
        linhas={linhas}
        contornos={contornos.data}
        selecionado={selecionado}
        aoSelecionar={selecionar}
      />

      <section className="secao" aria-labelledby="titulo-secao">
        <div className="secao-cabeca">
          <h2 id="titulo-secao">
            O que a média{ideb !== null ? ` de ${numero(ideb, 1)}` : ""} esconde
            <span>
              Três padrões nos {numero(linhas.length)} municípios {de(nome)} que o número{" "}
              {filtros.uf ? "do estado" : "do país"} não mostra. Clique num ponto dos gráficos para abrir o município.
            </span>
          </h2>
          <ol className="indice">
            <li>
              <a href="#insight-1">
                <span className="nr">01</span>
                <b>Desigualdade</b>
                <span>Como a distância entre os municípios mudou</span>
              </a>
            </li>
            <li>
              <a href="#insight-2">
                <span className="nr">02</span>
                <b>Internet na escola</b>
                <span>Onde estão os alunos sem conexão</span>
              </a>
            </li>
            <li>
              <a href="#insight-3">
                <span className="nr">03</span>
                <b>Renda e escola</b>
                <span>O quanto a riqueza explica o IDEB</span>
              </a>
            </li>
          </ol>
        </div>

        {primeiraFaixa && faixaAtual && (
          <Insight
            numeroOrdem={1}
            id="insight-1"
            tag="Desigualdade"
            titulo={`A distância entre os melhores e os piores municípios ${tendencia} desde ${primeiraFaixa.ano}`}
            destaque={
              <>
                {numero(primeiraFaixa.amplitude, 1)} <em>→</em> {numero(faixaAtual.amplitude, 1)}
              </>
            }
            legendaDestaque={`pontos de IDEB separam os 10% melhores dos 10% piores municípios, em ${primeiraFaixa.ano} e em ${faixaAtual.ano}`}
            texto={
              filtros.uf && tendenciaBrasil && brasilFaixas.length > 1 ? (
                <>
                  No Brasil, no mesmo período, essa distância {tendenciaBrasil}: de {numero(brasilFaixas[0]!.amplitude, 1)} para{" "}
                  {numero(brasilFaixas[brasilFaixas.length - 1]!.amplitude, 1)}.{" "}
                  {faixaAtual.amplitude < brasilFaixas[brasilFaixas.length - 1]!.amplitude
                    ? `${nome} ainda é menos desigual que o país.`
                    : `${nome} já é mais desigual que o país.`}
                </>
              ) : (
                <>Todos os municípios melhoraram ao longo das edições, mas em ritmos diferentes.</>
              )
            }
            acao="A média esconde um grupo de municípios que ficou para trás. Política igual para todos tende a manter essa distância."
            grafico={() => ({
              titulo: "IDEB de cada município, por edição",
              sub: desigualdade.data.municipios.length
                ? "Cada ponto é um município. A faixa vai dos 10% piores aos 10% melhores."
                : "A faixa vai dos 10% piores aos 10% melhores municípios do país.",
              corpo: <Distribuicao dados={{ ...desigualdade.data, recorte: faixas }} aoSelecionar={selecionar} />,
            })}
          />
        )}

        {internet.metade > 0 && (
          <Insight
            numeroOrdem={2}
            id="insight-2"
            tag="Internet na escola"
            titulo={`Conectar as escolas de ${numero(internet.metade)} municípios alcança metade dos alunos sem internet`}
            destaque={
              <>
                {percentualMetade}% <em>→</em> 50%
              </>
            }
            legendaDestaque={`dos municípios ${de(nome)} reúnem metade dos alunos sem internet na escola`}
            texto={
              <>
                Os maiores números estão em{" "}
                <b>
                  {internet.ordenadas
                    .slice(0, 3)
                    .map((l) => l.municipio_nome)
                    .join(", ")
                    .replace(/, ([^,]*)$/, " e $1")}
                </b>
                , que somam {numero(internet.ordenadas.slice(0, 3).reduce((s, l) => s + l.alunos_sem_internet!, 0) / 1000)} mil alunos sem
                internet. A lista dos {numero(internet.metade)} municípios está abaixo do gráfico.
              </>
            }
            acao="Começar a conexão das escolas por esses municípios alcança o maior número de alunos por município atendido."
            grafico={(visivel) => ({
              titulo: "Alunos sem internet na escola, acumulados",
              sub: "Municípios ordenados do que tem mais alunos sem internet para o que tem menos",
              corpo: (
                <>
                  <Concentracao dados={internet} desenhar={visivel} aoSelecionar={selecionar} />
                  <ListaMunicipios linhas={internet.ordenadas.slice(0, internet.metade)} aoSelecionar={selecionar} />
                </>
              ),
            })}
          />
        )}

        {renda.modelo && (
          <Insight
            numeroOrdem={3}
            id="insight-3"
            tag="Renda e escola"
            titulo={leituraDaRenda(nome, r)}
            destaque={<>r = {numero(r, 2)}</>}
            legendaDestaque={`correlação entre PIB per capita e IDEB nos municípios ${de(nome)} (zero significa nenhuma relação)`}
            texto={
              renda.ricosAbaixo[0] && renda.pobresAcima[0] ? (
                <>
                  <b>{renda.ricosAbaixo[0].municipio_nome}</b>, com PIB per capita de R$ {numero(renda.ricosAbaixo[0].pib_per_capita! / 1000)} mil, tem IDEB{" "}
                  {numero(renda.ricosAbaixo[0].ideb, 1)}; <b>{renda.pobresAcima[0].municipio_nome}</b>, com R${" "}
                  {numero(renda.pobresAcima[0].pib_per_capita! / 1000, 1)} mil, tem {numero(renda.pobresAcima[0].ideb, 1)}. As diferenças vêm de outros fatores, que
                  a aba Diagnóstico investiga.
                </>
              ) : (
                <>A riqueza do município explica pouco das diferenças de IDEB.</>
              )
            }
            acao="Renda baixa não explica IDEB baixo. A comparação útil é com municípios parecidos que vão melhor, disponível no painel de cada município."
            grafico={() => ({
              titulo: "PIB per capita × IDEB, por município",
              sub: `PIB per capita de ${tabela.data.parametros.ano_pib_per_capita ?? "—"} em escala logarítmica; IDEB de ${filtros.ano}. Associação, não causa.`,
              corpo: <RendaIdeb dados={renda} aoSelecionar={selecionar} />,
            })}
          />
        )}
      </section>

      <PainelMunicipio municipio={linhaSelecionada} desigualdade={desigualdade.data} aoFechar={fechar} aoSelecionar={selecionar} />
    </>
  );
}

function ListaMunicipios({ linhas, aoSelecionar }: { linhas: { municipio: number; municipio_nome: string; alunos_sem_internet: number | null }[]; aoSelecionar: (codigo: number) => void }) {
  const [todos, setTodos] = useState(false);
  const visiveis = todos ? linhas : linhas.slice(0, 8);
  return (
    <div className="chips">
      {visiveis.map((l) => (
        <button key={l.municipio} className="chip" onClick={() => aoSelecionar(l.municipio)}>
          <b>{l.municipio_nome}</b> <span>{numero((l.alunos_sem_internet ?? 0) / 1000, 1)} mil</span>
        </button>
      ))}
      {linhas.length > 8 && (
        <button className="link-botao" onClick={() => setTodos(!todos)}>
          {todos ? "Mostrar menos" : `Ver todos os ${linhas.length}`}
        </button>
      )}
    </div>
  );
}
