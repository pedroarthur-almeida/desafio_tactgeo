/** Dica flutuante compartilhada pelo mapa e pelos gráficos. */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface EstadoDica {
  conteudo: ReactNode;
  x: number;
  y: number;
}

interface ApiDica {
  mostrar: (conteudo: ReactNode, evento: { clientX: number; clientY: number }) => void;
  esconder: () => void;
}

const ContextoDica = createContext<ApiDica>({ mostrar: () => {}, esconder: () => {} });

export function ProvedorDica({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoDica | null>(null);
  const mostrar = useCallback<ApiDica["mostrar"]>(
    (conteudo, evento) => setEstado({ conteudo, x: evento.clientX, y: evento.clientY }),
    [],
  );
  const esconder = useCallback(() => setEstado(null), []);
  const api = useMemo(() => ({ mostrar, esconder }), [mostrar, esconder]);

  return (
    <ContextoDica.Provider value={api}>
      {children}
      {estado && (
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
