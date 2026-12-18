// ui/atalhos.js
// Teclado global: `Esc` (entrega à pilha de camadas) e `Ctrl/Cmd+Z`,
// `Ctrl/Cmd+Shift+Z` (spec §5.10). A decisão de "isto é um atalho de histórico?"
// é de `core/menu.js` (testada); aqui só se liga ao `keydown` e ao estado.

import { atalhoDeHistorico } from "../core/menu.js";

// Devolve a função que remove o listener (para testes e para o tutorial).
export function instalarAtalhos({ estado, mensagens, pilhaEsc, documento = document }) {
  function aoTeclar(ev) {
    if (ev.isComposing) return;

    if (ev.key === "Escape" || ev.key === "Esc") {
      // Quem já tratou o Esc (um campo, o tutorial) tem a palavra.
      if (ev.defaultPrevented) return;
      if (pilhaEsc.tratar()) ev.preventDefault();
      return;
    }

    const acao = atalhoDeHistorico(ev);
    if (!acao) return;
    // Por trás de uma caixa modal não se mexe na grade.
    if (mensagens.abertas > 0) return;
    ev.preventDefault();
    // Durante um gesto (arrasto em andamento) desfazer lança; ignora o atalho
    // (T03, pedido 5).
    if (estado.emGesto) return;
    if (acao === "desfazer") estado.desfazer();
    else estado.refazer();
  }

  documento.addEventListener("keydown", aoTeclar);
  return () => documento.removeEventListener("keydown", aoTeclar);
}
