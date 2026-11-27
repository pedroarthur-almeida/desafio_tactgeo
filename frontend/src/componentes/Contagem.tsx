import { useEffect, useState } from "react";

import { numero } from "../util/formato";
import { useSemMovimento } from "../util/ganchos";

/** Número que conta de zero até o valor ao aparecer (desligado se o sistema pede menos movimento). */
export function Contagem({ valor, casas = 0, duracao = 1100 }: { valor: number; casas?: number; duracao?: number }) {
  const semMovimento = useSemMovimento();
  const [atual, setAtual] = useState(0);

  useEffect(() => {
    if (semMovimento) return;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - inicio) / duracao);
      setAtual(valor * (1 - Math.pow(1 - p, 3)));
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor, duracao, semMovimento]);

  return (
    <span className="num" aria-label={numero(valor, casas)}>
      {numero(semMovimento ? valor : atual, casas)}
    </span>
  );
}
