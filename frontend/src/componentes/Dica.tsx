/** Dica flutuante compartilhada pelo mapa e pelos gráficos. */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";

interface EstadoDica {
  conteudo: ReactNode;
  x: number;
  y: number;
  /** Página em que a dica foi aberta (a `key` da navegação). */
  pagina: string;
}

interface ApiDica {
  mostrar: (conteudo: ReactNode, evento: { clientX: number; clientY: number }) => void;
  esconder: () => void;
}

const ContextoDica = createContext<ApiDica>({ mostrar: () => {}, esconder: () => {} });

export function ProvedorDica({ children }: { children: ReactNode }) {
  // Um clique que troca de página tira o gráfico da tela com o mouse ainda em cima dele, sem o
  // evento de saída que esconderia a dica. Por isso a dica guarda a página em que foi aberta e
  // só aparece enquanto o painel continua nela.
  const { key: pagina } = useLocation();
  const paginaAtual = useRef(pagina);
  useEffect(() => {
    paginaAtual.current = pagina;
  }, [pagina]);

  const [estado, setEstado] = useState<EstadoDica | null>(null);
  const mostrar = useCallback<ApiDica["mostrar"]>(
    (conteudo, evento) => setEstado({ conteudo, x: evento.clientX, y: evento.clientY, pagina: paginaAtual.current }),
    [],
  );
  const esconder = useCallback(() => setEstado(null), []);
  const api = useMemo(() => ({ mostrar, esconder }), [mostrar, esconder]);

  return (
    <ContextoDica.Provider value={api}>
      {children}
      {estado && estado.pagina === pagina && (
        <div className="dica" role="tooltip" style={{ left: Math.min(estado.x + 14, window.innerWidth - 272), top: estado.y + 16 }}>
          {estado.conteudo}
        </div>
      )}
    </ContextoDica.Provider>
  );
}

// O hook acompanha o provedor no mesmo arquivo de propósito.
// eslint-disable-next-line react-refresh/only-export-components
export function useDica(): ApiDica {
  return useContext(ContextoDica);
}
