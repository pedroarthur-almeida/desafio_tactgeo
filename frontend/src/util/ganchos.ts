import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const CONSULTA_MOVIMENTO = "(prefers-reduced-motion: reduce)";

/** Verdadeiro quando o sistema pede menos movimento: as animações são desligadas. */
export function useSemMovimento(): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const consulta = matchMedia(CONSULTA_MOVIMENTO);
      consulta.addEventListener("change", avisar);
      return () => consulta.removeEventListener("change", avisar);
    },
    () => matchMedia(CONSULTA_MOVIMENTO).matches,
    () => false,
  );
}

/** Fica verdadeiro (uma vez só) quando o elemento entra na tela. */
export function useNaTela<T extends Element>(limiar = 0.25): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento || visivel) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada?.isIntersecting) {
          setVisivel(true);
          observador.disconnect();
        }
      },
      { threshold: limiar },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [limiar, visivel]);
  return [ref, visivel];
}

/** Largura atual do elemento, para os gráficos se redesenharem no tamanho disponível. */
export function useLargura<T extends Element>(inicial = 760): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [largura, setLargura] = useState(inicial);
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    const observador = new ResizeObserver(([entrada]) => {
      if (entrada) setLargura(Math.max(280, Math.round(entrada.contentRect.width)));
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  return [ref, largura];
}
