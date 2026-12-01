/** Modo claro ou escuro: abre no claro, e a escolha da pessoa fica salva. */

import { useCallback, useEffect, useState } from "react";

type Tema = "claro" | "escuro";
const CHAVE = "alvor:tema";

function temaInicial(): Tema {
  const salvo = localStorage.getItem(CHAVE);
  return salvo === "escuro" ? "escuro" : "claro";
}

export function useTema(): [Tema, () => void] {
  const [tema, setTema] = useState<Tema>(temaInicial);
  useEffect(() => {
    document.documentElement.dataset.tema = tema === "escuro" ? "escuro" : "";
  }, [tema]);
  const alternar = useCallback(() => {
    setTema((atual) => {
      const proximo = atual === "escuro" ? "claro" : "escuro";
      localStorage.setItem(CHAVE, proximo);
      return proximo;
    });
  }, []);
  return [tema, alternar];
}
