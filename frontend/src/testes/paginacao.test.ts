import { describe, expect, it } from "vitest";

import { paginasVisiveis } from "../util/paginas";

describe("páginas visíveis da paginação", () => {
  it("primeira, última e vizinhas da atual, com reticências nos saltos", () => {
    expect(paginasVisiveis(1, 157)).toEqual([1, 2, null, 157]);
    expect(paginasVisiveis(50, 157)).toEqual([1, null, 49, 50, 51, null, 157]);
    expect(paginasVisiveis(157, 157)).toEqual([1, null, 156, 157]);
  });
  it("uma página só entre dois números aparece no lugar das reticências", () => {
    expect(paginasVisiveis(4, 10)).toEqual([1, 2, 3, 4, 5, null, 10]);
    expect(paginasVisiveis(2, 3)).toEqual([1, 2, 3]);
    expect(paginasVisiveis(1, 1)).toEqual([1]);
  });
});
