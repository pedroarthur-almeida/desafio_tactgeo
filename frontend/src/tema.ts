/** Modo claro ou escuro: segue o sistema até a pessoa escolher, e a escolha fica salva. */

import { useCallback, useEffect, useState } from "react";

type Tema = "claro" | "escuro";
const CHAVE = "alvor:tema";

function temaInicial(): Tema {
  const salvo = localStorage.getItem(CHAVE);
  if (salvo === "claro" || salvo === "escuro") return salvo;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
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
