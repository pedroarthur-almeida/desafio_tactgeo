/**
 * Aviso quando a etapa e a rede escolhidas têm IDEB em poucos municípios do recorte.
 * Diz quantos, por que isso acontece e oferece a rede pública, que reúne todas.
 */

import { ETAPAS, REDES, useFiltros } from "../filtros";
import { useSituacaoDaCobertura } from "../hooks/useCobertura";
import { numero } from "../util/formato";
import { naEtapa } from "../paginas/visao-geral/textos";

export interface AvisoCoberturaProps {
  /** Nome do recorte já com a preposição: "do Acre", "do Brasil". */
  doRecorte: string;
  /** A aba mostra análises de distribuição que somem com poucos municípios. */
  temDistribuicao?: boolean;
}

export function AvisoCobertura({ doRecorte, temDistribuicao = true }: Readonly<AvisoCoberturaProps>) {
  const [filtros, mudar] = useFiltros();
  const s = useSituacaoDaCobertura(filtros);
  if (!s || !s.incompleta) return null;

  const etapa = ETAPAS.find((e) => e.valor === filtros.etapa)!.rotulo.toLowerCase();
  const rede = REDES.find((r) => r.valor === filtros.rede)!.rotulo.toLowerCase();
  const sugerirPublica = filtros.rede !== "PUBLICA" && s.publica > s.municipios;

  return (
    <div className="aviso-cobertura" role="status">
      <p>
        {s.municipios === 0 ? (
          <>
            <b>
              Nenhum município {doRecorte} tem IDEB da rede {rede} {naEtapa(etapa)} em {filtros.ano}.
            </b>{" "}
            Cada rede oferece etapas diferentes conforme o estado: nesta combinação, a etapa fica com outra rede.
          </>
        ) : s.municipios === s.total ? (
          <>
            <b>O recorte tem {s.total === 1 ? "um único município" : `só ${numero(s.total)} municípios`}.</b>
            {temDistribuicao && " Com tão poucos, as análises de distribuição (percentis e correlações) ficam de fora."}
          </>
        ) : (
          <>
            <b>
              IDEB da rede {rede} {naEtapa(etapa)} em {numero(s.municipios)} dos {numero(s.total)} municípios {doRecorte}.
            </b>{" "}
            Nos outros, a etapa fica com outra rede ou o resultado não foi divulgado.
            {!s.suficiente && temDistribuicao && " Com tão poucos municípios, as análises de distribuição (percentis e correlações) ficam de fora."}
          </>
        )}
      </p>
      {sugerirPublica && (
        <button className="botao" onClick={() => mudar({ rede: "PUBLICA" })}>
          Ver a rede pública ({numero(s.publica)} municípios)
        </button>
      )}
    </div>
  );
}
