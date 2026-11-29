/**
 * Lista de escolha dos filtros. Substitui o select nativo, cuja lista aberta segue o tema do
 * sistema (texto escuro em fundo escuro no modo escuro) e não aceita a identidade visual.
 * Segue o padrão de listbox do WAI-ARIA: setas, Home/End, Enter, Esc e a inicial da opção.
 */

import { useEffect, useId, useRef, useState } from "react";

export interface Opcao<T extends string | number> {
  valor: T;
  rotulo: string;
  /** Texto curto ao lado do rótulo, como a cobertura da rede ("9 de 22"). */
  detalhe?: string;
  /** O que a opção significa, numa linha abaixo do rótulo ("1º ao 5º ano"). */
  descricao?: string;
}

export interface SeletorProps<T extends string | number> {
  rotulo: string;
  valor: T;
  opcoes: Opcao<T>[];
  aoMudar: (valor: T) => void;
  /** O que o filtro escolhe, no topo da lista aberta. */
  ajuda?: string;
  /** No celular, o select nativo: o seletor do sistema é melhor ao toque e não é cortado pela barra rolável. */
  nativo?: boolean;
}

const SETA = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export function Seletor<T extends string | number>({ rotulo, valor, opcoes, aoMudar, ajuda, nativo = false }: Readonly<SeletorProps<T>>) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const atual = opcoes.find((o) => o.valor === valor) ?? opcoes[0];

  // Fecha ao clicar fora.
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  // Mantém a opção ativa visível na lista.
  useEffect(() => {
    if (aberto) lista.current?.children[ativo]?.scrollIntoView({ block: "nearest" });
  }, [aberto, ativo]);

  const abrir = () => {
    setAtivo(
      Math.max(
        0,
        opcoes.findIndex((o) => o.valor === valor),
      ),
    );
    setAberto(true);
    requestAnimationFrame(() => lista.current?.focus());
  };
  const escolher = (i: number) => {
    const opcao = opcoes[i];
    if (opcao) aoMudar(opcao.valor);
    setAberto(false);
    botao.current?.focus();
  };

  const teclado = (e: React.KeyboardEvent) => {
    const ultimo = opcoes.length - 1;
    const mover: Record<string, number> = { ArrowDown: Math.min(ultimo, ativo + 1), ArrowUp: Math.max(0, ativo - 1), Home: 0, End: ultimo };
    if (e.key in mover) {
      e.preventDefault();
      setAtivo(mover[e.key]!);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      escolher(ativo);
    } else if (e.key === "Escape" || e.key === "Tab") {
      setAberto(false);
      if (e.key === "Escape") botao.current?.focus();
    } else if (e.key.length === 1) {
      // Pula para a próxima opção que começa com a letra digitada.
      const letra = e.key.toLocaleLowerCase("pt-BR");
      const ordem = [...opcoes.slice(ativo + 1), ...opcoes.slice(0, ativo + 1)];
      const achada = ordem.find((o) => o.rotulo.toLocaleLowerCase("pt-BR").normalize("NFD").startsWith(letra));
      if (achada) setAtivo(opcoes.indexOf(achada));
    }
  };

  if (nativo) {
    return (
      <label className="campo">
        <span>{rotulo}</span>
        <select
          className="campo-botao"
          value={String(valor)}
          onChange={(e) => {
            const escolhida = opcoes.find((o) => String(o.valor) === e.target.value);
            if (escolhida) aoMudar(escolhida.valor);
          }}
        >
          {opcoes.map((o) => (
            <option key={String(o.valor)} value={String(o.valor)}>
              {o.rotulo}
            </option>
          ))}
        </select>
        {SETA}
      </label>
    );
  }

  return (
    // O teclado é tratado no contêiner: vale com o foco no botão ou na lista aberta.
    <div
      className={`campo ${aberto ? "aberto" : ""}`}
      ref={caixa}
      onKeyDown={(e) => {
        if (aberto) return teclado(e);
        if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
          e.preventDefault();
          abrir();
        }
      }}
    >
      <span id={`${id}-rotulo`}>{rotulo}</span>
      <button
        ref={botao}
        type="button"
        className="campo-botao"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-labelledby={`${id}-rotulo ${id}-valor`}
        onClick={() => (aberto ? setAberto(false) : abrir())}
      >
        <span id={`${id}-valor`} className="campo-valor">
          {atual?.rotulo}
          {atual?.detalhe && <small> · {atual.detalhe}</small>}
        </span>
        {SETA}
      </button>
      {aberto && (
        <div className="campo-lista">
          {ajuda && <p className="campo-ajuda">{ajuda}</p>}
          <ul ref={lista} role="listbox" tabIndex={-1} aria-labelledby={`${id}-rotulo`} aria-activedescendant={`${id}-${ativo}`}>
            {opcoes.map((o, i) => (
              <li
                key={String(o.valor)}
                id={`${id}-${i}`}
                role="option"
                aria-selected={o.valor === valor}
                className={i === ativo ? "ativo" : undefined}
                onPointerMove={() => setAtivo(i)}
                onClick={() => escolher(i)}
              >
                <span>
                  {o.rotulo}
                  {o.descricao && <em>{o.descricao}</em>}
                </span>
                {o.detalhe && <small>{o.detalhe}</small>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
