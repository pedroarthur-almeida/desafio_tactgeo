/**
 * Logo do Alvor em SVG inline, para animar o sol nascendo atrás do horizonte ao abrir.
 * Usa o mesmo arquivo da marca (docs/marca), com classes acrescentadas às partes.
 */

import logoBruto from "../../public/alvor-logo-escuro.svg?raw";

const logo = logoBruto
  .replace('width="184" height="64" ', "")
  .replace(
    "<title>Alvor</title>",
    '<title>Alvor</title><defs><clipPath id="acima-do-horizonte"><rect x="0" y="0" width="64" height="44"/></clipPath></defs>',
  )
  .replace('<path d="M8 42A24', '<path class="arco arco-2" d="M8 42A24')
  .replace('<path d="M15 42A17', '<path class="arco arco-1" d="M15 42A17')
  .replace(
    '<path d="M22 42A10 10 0 0 1 42 42Z" fill="#F2A43A"/>',
    '<g clip-path="url(#acima-do-horizonte)"><path class="sol" d="M22 42A10 10 0 0 1 42 42Z" fill="#F2A43A"/></g>',
  )
  .replace('<path d="M50 6Q', '<path class="estrela" d="M50 6Q');

export function Logo({ slogan = true }: { slogan?: boolean }) {
  return (
    <a className="logo" href="/" aria-label="Alvor, página inicial">
      <span dangerouslySetInnerHTML={{ __html: logo }} />
      {slogan && <span className="slogan">Educação à luz dos dados</span>}
    </a>
  );
}
