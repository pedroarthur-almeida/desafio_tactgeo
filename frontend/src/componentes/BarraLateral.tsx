import { NavLink, useLocation } from "react-router";

import { useCobertura, useUfs } from "../api/consultas";
import { EDICOES, ETAPAS, REDES, useFiltros } from "../filtros";
import { situacao } from "../hooks/useCobertura";
import { numero } from "../util/formato";
import { Logo } from "./Logo";

const SETA = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const PAGINAS = [
  { caminho: "/", rotulo: "Panorama", icone: "M3 12h4l3-8 4 16 3-8h4" },
  { caminho: "/diagnostico", rotulo: "Diagnóstico", icone: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5" },
  { caminho: "/onde-agir", rotulo: "Onde agir", icone: "M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" },
  { caminho: "/demografia", rotulo: "Demografia e escola", icone: "M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M21 20a6 6 0 0 0-4-5.6" },
  { caminho: "/explorar", rotulo: "Explorar", icone: "M3 5h18M3 12h18M3 19h18M8 5v14" },
];

/** Os quatro filtros globais; usados na barra lateral e no topo do celular. */
export function Filtros({ compacto = false }: { compacto?: boolean }) {
  const [filtros, mudar] = useFiltros();
  const { data: ufs = [] } = useUfs();
  const ordenadas = [...ufs].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const { data: cobertura } = useCobertura(filtros);
  // "Municipal · 9 de 22": quem filtra vê antes de escolher quantos municípios têm IDEB.
  const contagem = (etapa: typeof filtros.etapa, rede: typeof filtros.rede) => {
    if (!cobertura || compacto) return "";
    const s = situacao(cobertura, etapa, rede);
    if (!s.incompleta) return "";
    return s.municipios === 0 ? " · sem IDEB" : ` · ${numero(s.municipios)} de ${numero(s.total)}`;
  };

  return (
    <>
      <label className="campo">
        <span>Território</span>
        <select value={filtros.uf ?? "BR"} onChange={(e) => mudar({ uf: e.target.value === "BR" ? null : e.target.value })}>
          <option value="BR">Brasil</option>
          {ordenadas.map((uf) => (
            <option key={uf.sigla} value={uf.sigla}>
              {compacto ? uf.sigla : uf.nome}
            </option>
          ))}
        </select>
        {SETA}
      </label>
      <label className="campo">
        <span>Etapa</span>
        <select value={filtros.etapa} onChange={(e) => mudar({ etapa: e.target.value as typeof filtros.etapa })}>
          {ETAPAS.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
              {contagem(o.valor, filtros.rede)}
            </option>
          ))}
        </select>
        {SETA}
      </label>
      <label className="campo">
        <span>Rede</span>
        <select value={filtros.rede} onChange={(e) => mudar({ rede: e.target.value as typeof filtros.rede })}>
          {REDES.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
              {contagem(filtros.etapa, o.valor)}
            </option>
          ))}
        </select>
        {SETA}
      </label>
      <label className="campo">
        <span>Edição do IDEB</span>
        <select value={filtros.ano} onChange={(e) => mudar({ ano: Number(e.target.value) })}>
          {EDICOES.map((ano) => (
            <option key={ano} value={ano}>
              {ano}
            </option>
          ))}
        </select>
        {SETA}
      </label>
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
        <div className="grupo-rotulo">Recorte</div>
        <Filtros />
      </div>
      <nav className="navegacao" aria-label="Análises">
        <div className="grupo-rotulo">Análises</div>
        {PAGINAS.map((p) => (
          <NavLink key={p.caminho} to={{ pathname: p.caminho, search }} end>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d={p.icone} />
            </svg>
            {p.rotulo}
          </NavLink>
        ))}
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
  return (
    <div className="topo-movel">
      <div className="linha1">
        <Logo slogan={false} />
        <BotaoTema tema={tema} alternar={alternarTema} rotulo={false} />
      </div>
      <div className="filtros">
        <Filtros compacto />
      </div>
    </div>
  );
}
