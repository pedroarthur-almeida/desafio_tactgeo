/** Como ler o painel: para que serve, o que é o IDEB, o que cada aba, filtro e edição mostram. */

import { useEffect } from "react";
import { Link, useLocation } from "react-router";

import { useIdebOficial, useUfs } from "../api/consultas";
import { CabecalhoAnalise } from "../componentes/CabecalhoAnalise";
import { AJUDA_DOS_FILTROS, EDICOES, ETAPAS, REDES, useFiltros } from "../filtros";
import { ABAS } from "../navegacao";
import { numero } from "../util/formato";
import { em, naEtapa } from "./visao-geral/textos";

/** A pergunta de cada aba e o que ela mostra, na ordem do menu. */
const RESPOSTAS: Record<string, { pergunta: string; conteudo: string }> = {
  "/": {
    pergunta: "Como está o IDEB do recorte?",
    conteudo: "Posição entre as 27 UFs, variação desde a edição anterior, mapa dos municípios e a evolução desde 2005 comparada ao Brasil.",
  },
  "/aprendizagem": {
    pergunta: "O que explica o IDEB?",
    conteudo:
      "Se as diferenças vêm da nota ou da aprovação, quem aprova quase todos sem que aprendam o esperado, a distância entre os melhores e os piores municípios e a passagem para os anos finais.",
  },
  "/condicoes": {
    pergunta: "Em que contexto as escolas funcionam?",
    conteudo: "Alunos em escolas sem internet para eles, a relação entre a riqueza do município e o IDEB e como as matrículas mudaram desde 2022.",
  },
  "/onde-agir": {
    pergunta: "Quem precisa de atenção primeiro?",
    conteudo: "Os municípios que acumulam mais alertas ao mesmo tempo, com a gravidade de cada um.",
  },
  "/explorar": {
    pergunta: "Como está cada município?",
    conteudo: "Todos os indicadores numa tabela, com busca, filtros, ordenação e exportação em CSV.",
  },
};

/** O que cada grupo de edições permite cruzar com o IDEB, da mais antiga à mais recente. */
const FAIXAS_DE_EDICOES = [
  { de: 2005, ate: 2015, titulo: "IDEB por município", texto: "Ensino médio só por estado; sem o Censo Escolar." },
  { de: 2017, ate: 2019, titulo: "Todas as etapas por município", texto: "O ensino médio passa a sair por município; ainda sem o Censo Escolar." },
  { de: 2021, ate: 2021, titulo: "Com o Censo Escolar", texto: "Internet e escolas; sem a comparação de matrículas. Ano afetado pela pandemia." },
  { de: 2023, ate: 2025, titulo: "Todas as análises", texto: "IDEB, Censo Escolar e matrículas comparadas desde 2022." },
];

const CUIDADOS = [
  { titulo: "Correlação não é causa", texto: "Quando a renda acompanha o IDEB, isso não quer dizer que a renda o produz." },
  { titulo: "Recortes pequenos", texto: "Com menos de 10 municípios, as comparações entre eles saem da tela, e ela avisa." },
  { titulo: "IDEB perto de 10", texto: "Um IDEB de 9,5 ou mais está quase no máximo da escala: vale conferir antes de tomar como exemplo." },
  { titulo: "Matrículas desde 2022", texto: "É o primeiro Censo Escolar com aulas presenciais depois da pandemia; 2021 distorceria a comparação." },
];

function Icone({ caminho }: Readonly<{ caminho: string }>) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d={caminho} />
    </svg>
  );
}

/** A conta do IDEB com os números oficiais do recorte escolhido nos filtros. */
function ExemploDaFormula() {
  const [filtros] = useFiltros();
  const oficial = useIdebOficial(filtros);
  const ufs = useUfs();
  const linha = oficial.data?.find((l) => l.ano === filtros.ano && (filtros.uf ? l.abrangencia === "UF" && l.uf === filtros.uf : l.abrangencia === "BRASIL"));
  if (!linha || linha.ideb === null || linha.nota_media_padronizada == null || linha.indicador_rendimento == null) return null;
  const nome = filtros.uf ? (ufs.data?.find((u) => u.sigla === filtros.uf)?.nome ?? filtros.uf) : "Brasil";
  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === linha.rede)!.rotulo.toLowerCase();
  const onde = em(nome).replace(/^./, (c) => c.toUpperCase());
  return (
    <p className="formula-exemplo">
      {onde}, {naEtapa(etapa)}, rede {rede}, {filtros.ano}:{" "}
      <b className="num">
        {numero(linha.nota_media_padronizada, 2)} × {numero(linha.indicador_rendimento, 2)} = {numero(linha.ideb, 1)}
      </b>
      . A conta muda com os filtros.
    </p>
  );
}

export function Sobre() {
  const { search, hash } = useLocation();
  const [filtros] = useFiltros();
  // Vindo do "?" dos filtros (#filtros), rola até a seção.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);

  const edicoes = [...EDICOES].sort((a, b) => a - b);

  return (
    <>
      <CabecalhoAnalise
        sobrelinha="Como ler o painel"
        titulo="O Alvor mostra como está a educação pública nos municípios e onde agir primeiro."
        lead="É feito para quem planeja a educação num estado ou município. Reúne o IDEB e o Censo Escolar, do INEP, com população, PIB e mapas, do IBGE. Todos os textos são calculados a partir dos dados do recorte escolhido."
        numeros={[]}
        rodape={
          <nav className="atalhos-abas" aria-label="Abas do painel">
            {ABAS.map((a) => (
              <Link key={a.caminho} to={{ pathname: a.caminho, search }}>
                <Icone caminho={a.icone} />
                {a.rotulo}
              </Link>
            ))}
          </nav>
        }
      />

      <section className="secao">
        <div className="secao-cabeca">
          <h2>
            O que é o IDEB
            <span>
              O Índice de Desenvolvimento da Educação Básica, do INEP, junta aprendizagem e fluxo num número só. Uma rede que aprova todos, mas ensina pouco,
              tem IDEB baixo; uma que ensina bem, mas reprova muito, também.
            </span>
          </h2>
        </div>
        <div className="formula-ideb">
          <div className="termo">
            <small>Nota no SAEB</small>
            <b>0 a 10</b>
            <span>Prova de português e matemática, em escala padronizada.</span>
          </div>
          <span className="operador" aria-hidden="true">
            ×
          </span>
          <div className="termo">
            <small>Aprovação</small>
            <b>0 a 1</b>
            <span>Parcela dos alunos que passam de ano.</span>
          </div>
          <span className="operador" aria-hidden="true">
            =
          </span>
          <div className="termo resultado">
            <small>IDEB</small>
            <b>0 a 10</b>
            <span>Publicado a cada dois anos, por município, estado e país, para cada etapa e rede.</span>
          </div>
        </div>
        <ExemploDaFormula />
      </section>

      <section className="secao">
        <div className="secao-cabeca">
          <h2>
            As abas
            <span>
              Cada aba responde a uma pergunta. Clique num município, no mapa, num gráfico ou numa tabela, para abrir o resumo dele e a ficha completa.
            </span>
          </h2>
        </div>
        <div className="cartoes-abas">
          {ABAS.map((a) => (
            <Link key={a.caminho} className="cartao-aba" to={{ pathname: a.caminho, search }}>
              <span className="cartao-aba-icone">
                <Icone caminho={a.icone} />
              </span>
              <span className="cartao-aba-nome">{a.rotulo}</span>
              <b>{RESPOSTAS[a.caminho]!.pergunta}</b>
              <span className="cartao-aba-texto">{RESPOSTAS[a.caminho]!.conteudo}</span>
              <span className="cartao-aba-abrir">Abrir →</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="secao" id="filtros">
        <div className="secao-cabeca">
          <h2>
            Os filtros
            <span>Ficam na barra lateral e valem para todas as abas. O recorte escolhido fica no endereço da página, que pode ser compartilhado.</span>
          </h2>
        </div>
        <div className="cartoes-filtros">
          <div className="cartao-filtro">
            <small>Território</small>
            <p>{AJUDA_DOS_FILTROS.territorio}. O mapa e as análises mostram os municípios desse recorte.</p>
            <div className="opcoes">
              <span>Brasil</span>
              <span>27 UFs</span>
            </div>
          </div>
          <div className="cartao-filtro">
            <small>Etapa</small>
            <p>{AJUDA_DOS_FILTROS.etapa}.</p>
            <div className="opcoes">
              {ETAPAS.map((e) => (
                <span key={e.valor}>
                  {e.rotulo} <em>{e.descricao}</em>
                </span>
              ))}
            </div>
          </div>
          <div className="cartao-filtro">
            <small>Rede</small>
            <p>{AJUDA_DOS_FILTROS.rede}. Quando uma rede não oferece a etapa em parte dos municípios, o filtro mostra quantos têm IDEB, como "9 de 22".</p>
            <div className="opcoes">
              {REDES.map((r) => (
                <span key={r.valor}>
                  {r.rotulo} <em>{r.descricao.toLowerCase()}</em>
                </span>
              ))}
            </div>
          </div>
          <div className="cartao-filtro">
            <small>Edição do IDEB</small>
            <p>O IDEB sai a cada dois anos. Cada edição usa o Censo, o PIB e a população do mesmo ano ou do anterior mais próximo.</p>
            <div className="opcoes">
              <span>
                {edicoes.length} edições{" "}
                <em>
                  de {edicoes[0]} a {edicoes.at(-1)}
                </em>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="secao">
        <div className="secao-cabeca">
          <h2>
            O que cada edição permite
            <span>
              O número de municípios com IDEB muda pouco de uma edição para outra; o que muda é o que dá para cruzar com ele. As edições recentes também têm
              mais histórico atrás delas, o que dá corpo à evolução e à perda recorrente nos anos finais.
            </span>
          </h2>
        </div>
        <ol className="linha-edicoes">
          {FAIXAS_DE_EDICOES.map((f, i) => {
            const anos = edicoes.filter((a) => a >= f.de && a <= f.ate);
            const escolhida = filtros.ano >= f.de && filtros.ano <= f.ate;
            return (
              <li key={f.de} className={`faixa-edicoes nivel-${i + 1} ${escolhida ? "escolhida" : ""}`}>
                <span className="faixa-barra" aria-hidden="true" />
                <span className="faixa-anos num">{anos.join(" · ")}</span>
                <b>{f.titulo}</b>
                <span className="faixa-texto">{f.texto}</span>
                {escolhida && <span className="faixa-marca">Edição escolhida: {filtros.ano}</span>}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="secao">
        <div className="secao-cabeca">
          <h2>Cuidados de leitura</h2>
        </div>
        <ul className="cuidados">
          {CUIDADOS.map((c) => (
            <li key={c.titulo}>
              <span className="cuidados-icone" aria-hidden="true">
                <Icone caminho="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8h.01M11 12h1v5h1" />
              </span>
              <b>{c.titulo}</b>
              <span>{c.texto}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
