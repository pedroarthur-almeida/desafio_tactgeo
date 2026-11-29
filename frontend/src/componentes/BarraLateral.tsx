import { Link, NavLink, useLocation } from "react-router";

import { useCobertura, useUfs } from "../api/consultas";
import { AJUDA_DOS_FILTROS, descricaoDaEdicao, EDICOES, ETAPAS, REDES, useFiltros } from "../filtros";
import { situacao } from "../hooks/useCobertura";
import { numero } from "../util/formato";
import { Logo } from "./Logo";
import { Seletor } from "./Seletor";

const PAGINAS = [
  { caminho: "/", rotulo: "Visão geral", descricao: "IDEB e posição entre as UFs", icone: "M3 12h4l3-8 4 16 3-8h4" },
  {
    caminho: "/aprendizagem",
    rotulo: "Aprendizagem",
    descricao: "Nota, aprovação, desigualdade",
    icone: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5",
  },
  { caminho: "/condicoes", rotulo: "Condições", descricao: "Internet, renda e matrículas", icone: "M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6" },
  {
    caminho: "/onde-agir",
    rotulo: "Onde agir",
    descricao: "Municípios com mais alertas",
    icone: "M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  },
  { caminho: "/explorar", rotulo: "Explorar", descricao: "Tabela de indicadores", icone: "M3 5h18M3 12h18M3 19h18M8 5v14" },
];

/** Os quatro filtros globais; usados na barra lateral e no topo do celular. */
export function Filtros({ compacto = false }: { compacto?: boolean }) {
  const [filtros, mudar] = useFiltros();
  const { data: ufs = [] } = useUfs();
  const ordenadas = [...ufs].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const { data: cobertura } = useCobertura(filtros);
  // "Municipal · 9 de 22": quem filtra vê antes de escolher quantos municípios têm IDEB.
  const contagem = (etapa: typeof filtros.etapa, rede: typeof filtros.rede) => {
    if (!cobertura || compacto) return undefined;
    const s = situacao(cobertura, etapa, rede);
    if (!s.incompleta) return undefined;
    return s.municipios === 0 ? "sem IDEB" : `${numero(s.municipios)} de ${numero(s.total)}`;
  };

  return (
    <>
      <Seletor
        nativo={compacto}
        rotulo="Território"
        ajuda={AJUDA_DOS_FILTROS.territorio}
        valor={filtros.uf ?? "BR"}
        opcoes={[{ valor: "BR", rotulo: "Brasil" }, ...ordenadas.map((uf) => ({ valor: uf.sigla, rotulo: compacto ? uf.sigla : uf.nome }))]}
        aoMudar={(v) => mudar({ uf: v === "BR" ? null : v })}
      />
      <Seletor
        nativo={compacto}
        rotulo="Etapa"
        ajuda={AJUDA_DOS_FILTROS.etapa}
        valor={filtros.etapa}
        opcoes={ETAPAS.map((o) => ({ valor: o.valor, rotulo: o.rotulo, descricao: o.descricao, detalhe: contagem(o.valor, filtros.rede) }))}
        aoMudar={(v) => mudar({ etapa: v })}
      />
      <Seletor
        nativo={compacto}
        rotulo="Rede"
        ajuda={AJUDA_DOS_FILTROS.rede}
        valor={filtros.rede}
        opcoes={REDES.map((o) => ({ valor: o.valor, rotulo: o.rotulo, descricao: o.descricao, detalhe: contagem(filtros.etapa, o.valor) }))}
        aoMudar={(v) => mudar({ rede: v })}
      />
      <Seletor
        nativo={compacto}
        rotulo="Edição do IDEB"
        ajuda={AJUDA_DOS_FILTROS.edicao}
        valor={filtros.ano}
        opcoes={EDICOES.map((ano) => ({ valor: ano, rotulo: String(ano), descricao: descricaoDaEdicao(ano) }))}
        aoMudar={(v) => mudar({ ano: v })}
      />
    </>
  );
}

function BotaoTema({ tema, alternar, rotulo = true }: { tema: string; alternar: () => void; rotulo?: boolean }) {
  return (
    <button className="alternar-tema" onClick={alternar} aria-label={tema === "escuro" ? "Usar modo claro" : "Usar modo escuro"}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      {rotulo && <span>{tema === "escuro" ? "Modo claro" : "Modo escuro"}</span>}
    </button>
  );
}

export function BarraLateral({ tema, alternarTema }: { tema: string; alternarTema: () => void }) {
  const { search } = useLocation();
  return (
    <aside className="lateral">
      <Logo />
      <div>
        <div className="grupo-rotulo">
          Recorte
          <Link
            className="ajuda-filtros"
            to={{ pathname: "/sobre", search, hash: "#filtros" }}
            aria-label="O que cada filtro significa"
            title="O que cada filtro significa"
          >
            ?
          </Link>
        </div>
        <Filtros />
      </div>
      <nav className="navegacao" aria-label="Análises">
        <div className="grupo-rotulo">Análises</div>
        {PAGINAS.map((p) => (
          <NavLink key={p.caminho} to={{ pathname: p.caminho, search }} end>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={p.icone} />
            </svg>
            <span className="nav-texto">
              {p.rotulo}
              <small>{p.descricao}</small>
            </span>
          </NavLink>
        ))}
        <NavLink to={{ pathname: "/sobre", search }} end>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
          </svg>
          <span className="nav-texto">
            Como ler o painel
            <small>O que é o IDEB, filtros e abas</small>
          </span>
        </NavLink>
      </nav>
      <div className="rodape">
        <BotaoTema tema={tema} alternar={alternarTema} />
        <span>
          Dados do INEP e do IBGE
          <br />
          <a href="/api/docs/" style={{ color: "inherit" }}>
            Documentação da API
          </a>
        </span>
      </div>
    </aside>
  );
}

export function TopoMovel({ tema, alternarTema }: { tema: string; alternarTema: () => void }) {
  const { search } = useLocation();
  return (
    <div className="topo-movel">
      <div className="linha1">
        <Logo slogan={false} />
        <BotaoTema tema={tema} alternar={alternarTema} rotulo={false} />
      </div>
      <div className="filtros">
        <Filtros compacto />
      </div>
      {/* No celular a barra lateral some: as abas ficam numa linha que rola na horizontal. */}
      <nav className="abas-movel" aria-label="Análises">
        {[...PAGINAS, { caminho: "/sobre", rotulo: "Como ler" }].map((p) => (
          <NavLink key={p.caminho} to={{ pathname: p.caminho, search }} end>
            {p.rotulo}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
