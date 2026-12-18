// ui/barra.js
// Mini-barra do menu (spec §5.1): ajustar à tela, desfazer, refazer, legenda e
// `?` (tutorial). Fica sempre visível, com o menu aberto ou recolhido, porque no
// celular não há teclado para desfazer.
//
// Os botões carregam as âncoras `data-ui` do contrato (o tutorial as usa).
// Desfazer/refazer seguem o estado do histórico; a regra (inclusive "desabilitar
// durante um gesto") é de `core/menu.js`.

import { estadoBotoesHistorico } from "../core/menu.js";
import { criarIcone } from "./menu-icones.js";

// `container` é o elemento da mini-barra (criado pelo menu).
export function criarBarra({ container, estado, grafo, legenda, documento = document }) {
  function botao(tag, ui, icone, dica) {
    const b = documento.createElement(tag);
    b.className = "g-botao g-botao--icone";
    b.dataset.ui = ui;
    if (tag === "button") b.type = "button";
    b.title = dica;
    b.setAttribute("aria-label", dica);
    b.append(criarIcone(icone, documento));
    container.append(b);
    return b;
  }

  const ajustar = botao("button", "btn-ajustar", "ajustar", "Ajustar à tela");
  const desfazer = botao("button", "btn-desfazer", "desfazer", "Desfazer");
  const refazer = botao("button", "btn-refazer", "refazer", "Refazer");
  const btnLegenda = botao("button", "btn-legenda", "legenda", "Legenda");
  // `?` é um link comum: abre `tutorial.html` (caminho relativo, o site vive em
  // /grade/), funciona com clique do meio e sem JavaScript.
  const ajuda = botao("a", "btn-ajuda", "ajuda", "Tutorial");
  ajuda.href = "tutorial.html";
  btnLegenda.setAttribute("aria-haspopup", "dialog");

  ajustar.addEventListener("click", () => grafo.ajustarATela());
  desfazer.addEventListener("click", () => {
    if (!estado.emGesto) estado.desfazer();
  });
  refazer.addEventListener("click", () => {
    if (!estado.emGesto) estado.refazer();
  });
  btnLegenda.addEventListener("click", () => legenda.alternar());
  legenda.aoMudar((aberta) => btnLegenda.setAttribute("aria-expanded", String(aberta)));

  let ultimo = "";
  // Atualiza só o que mudou: durante um arrasto o estado notifica a cada
  // movimento, e mexer em atributos do DOM por nada custaria quadros.
  function atualizar() {
    const e = estadoBotoesHistorico({
      podeDesfazer: estado.podeDesfazer,
      podeRefazer: estado.podeRefazer,
      rotuloDesfazer: estado.rotuloDesfazer,
      rotuloRefazer: estado.rotuloRefazer,
      emGesto: estado.emGesto,
    });
    const chave = JSON.stringify(e);
    if (chave === ultimo) return;
    ultimo = chave;
    for (const [b, s] of [[desfazer, e.desfazer], [refazer, e.refazer]]) {
      b.disabled = !s.habilitado;
      b.title = s.dica;
      b.setAttribute("aria-label", s.dica);
    }
  }

  estado.aoMudar(atualizar);
  atualizar();

  return { atualizar, botoes: { ajustar, desfazer, refazer, legenda: btnLegenda, ajuda } };
}
