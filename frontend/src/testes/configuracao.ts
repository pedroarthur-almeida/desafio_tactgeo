import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Desmonta o que cada teste renderizou, para o seguinte começar com a página vazia.
afterEach(cleanup);

// O jsdom não implementa a rolagem até um elemento; nos testes, ela não faz nada.
Element.prototype.scrollIntoView = () => {};
