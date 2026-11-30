/** Como ler o painel: para que serve, o que é o IDEB, o que cada filtro e cada aba mostram. */

import { useEffect } from "react";
import { Link, useLocation } from "react-router";

import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { AJUDA_DOS_FILTROS, ETAPAS, REDES } from "../filtros";

const ABAS = [
  {
    caminho: "/",
    nome: "Visão geral",
    pergunta: "Como está o IDEB do recorte?",
    conteudo: "Posição entre as 27 UFs, variação desde a edição anterior, mapa dos municípios e a evolução desde 2005 comparada ao Brasil.",
  },
  {
    caminho: "/aprendizagem",
    nome: "Aprendizagem",
    pergunta: "O que explica o IDEB?",
    conteudo:
      "Se as diferenças vêm da nota ou da aprovação, quem aprova quase todos sem que aprendam o esperado, a distância entre os melhores e os piores municípios e a passagem para os anos finais.",
  },
  {
    caminho: "/condicoes",
    nome: "Condições",
    pergunta: "Em que contexto as escolas funcionam?",
    conteudo: "Alunos em escolas sem internet para eles, a relação entre a riqueza do município e o IDEB e como as matrículas mudaram desde 2022.",
  },
  {
    caminho: "/onde-agir",
    nome: "Onde agir",
    pergunta: "Quem precisa de atenção primeiro?",
    conteudo: "Os municípios que acumulam mais alertas ao mesmo tempo, com a gravidade de cada um.",
  },
  {
    caminho: "/explorar",
    nome: "Explorar",
    pergunta: "Como está cada município?",
    conteudo: "Todos os indicadores numa tabela, com busca, filtros, ordenação e exportação em CSV.",
  },
];

export function Sobre() {
  const { search, hash } = useLocation();
  // Vindo do "?" dos filtros (#filtros), rola até a seção.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);
  return (
    <>
      <CabecalhoAnalise
        sobrelinha="Como ler o painel"
        titulo="O Alvor mostra como está a educação pública nos municípios e onde agir primeiro."
        lead="É feito para quem planeja a educação num estado ou município. Reúne o IDEB e o Censo Escolar, do INEP, com população, PIB e mapas, do IBGE. Todos os textos são calculados a partir dos dados do recorte escolhido."
        numeros={[]}
      />

      <section className="secao sobre">
        <div>
          <h2>O que é o IDEB</h2>
          <p>
            O Índice de Desenvolvimento da Educação Básica, do INEP, vai de 0 a 10. Ele multiplica duas coisas: a nota dos alunos no SAEB, a prova de português
            e matemática, e a taxa de aprovação. Uma rede que aprova todos, mas ensina pouco, tem IDEB baixo; uma que ensina bem, mas reprova muito, também. O
            INEP publica o IDEB a cada dois anos, por município, estado e país, para cada etapa e rede.
          </p>
        </div>

        <div id="filtros">
          <h2>Os filtros</h2>
          <p>Ficam na barra lateral e valem para todas as abas. O recorte escolhido fica no endereço da página, que pode ser compartilhado.</p>
          <dl>
            <dt>Território</dt>
            <dd>{AJUDA_DOS_FILTROS.territorio}. O mapa e as análises mostram os municípios desse recorte.</dd>
            <dt>Etapa</dt>
            <dd>
              {AJUDA_DOS_FILTROS.etapa}:{" "}
              {ETAPAS.map((e) => `${e.rotulo.toLowerCase()} (${e.descricao})`)
                .join(", ")
                .replace(/, ([^,]*)$/, " e $1")}
              .
            </dd>
            <dt>Rede</dt>
            <dd>
              {AJUDA_DOS_FILTROS.rede}: {REDES.map((r) => `${r.rotulo.toLowerCase()} (${r.descricao.toLowerCase()})`).join("; ")}. Quando uma rede não oferece a
              etapa em parte dos municípios, o filtro mostra quantos têm IDEB, como "9 de 22".
            </dd>
            <dt>Edição do IDEB</dt>
            <dd>
              {AJUDA_DOS_FILTROS.edicao}. O número de municípios com IDEB muda pouco de uma edição para outra; o que muda é o que dá para cruzar com ele. Cada
              edição usa os dados do mesmo ano ou do anterior mais próximo:
              <ul className="edicoes">
                <li>
                  <b>2023 e 2025:</b> todas as análises, com o Censo Escolar (internet e matrículas desde 2022).
                </li>
                <li>
                  <b>2021:</b> Censo Escolar, mas sem a comparação de matrículas, que começa em 2022; resultados afetados pela pandemia, segundo o INEP.
                </li>
                <li>
                  <b>2017 e 2019:</b> IDEB de todas as etapas por município, sem o Censo Escolar.
                </li>
                <li>
                  <b>2005 a 2015:</b> sem o Censo Escolar, e o ensino médio só por estado.
                </li>
              </ul>
              As edições recentes também têm mais histórico atrás delas, o que dá corpo à evolução e à perda recorrente nos anos finais.
            </dd>
          </dl>
        </div>

        <div>
          <h2>As abas</h2>
          <p>Cada aba responde a uma pergunta. Clique num município, no mapa, num gráfico ou numa tabela, para abrir o resumo dele e a ficha completa.</p>
          <dl>
            {ABAS.map((a) => (
              <div key={a.caminho}>
                <dt>
                  <Link to={{ pathname: a.caminho, search }}>{a.nome}</Link>: {a.pergunta}
                </dt>
                <dd>{a.conteudo}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <h2>Cuidados de leitura</h2>
          <ul>
            <li>Correlação não é causa: quando a renda acompanha o IDEB, isso não quer dizer que a renda o produz.</li>
            <li>Com menos de 10 municípios no recorte, as análises de distribuição ficam de fora; a tela avisa.</li>
            <li>IDEB de 9,5 ou mais está quase no máximo da escala e vale conferir antes de tomar como exemplo.</li>
            <li>As matrículas são comparadas a partir de 2022, o primeiro Censo Escolar com aulas presenciais depois da pandemia.</li>
          </ul>
        </div>
      </section>
    </>
  );
}
