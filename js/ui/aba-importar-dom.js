// ui/aba-importar-dom.js (trilha 07)
// Construtor de elementos da aba Importar. Todo texto entra por `textContent`:
// o conteúdo vem de JSON e de nomes de arquivo, que não são confiáveis, e
// `innerHTML` os executaria como HTML (spec §2, contratos).

// el("button", { class: "g-botao", "data-ui": "x", disabled: true }, "texto", outroElemento)
// `false`, `null` e `undefined` nos atributos são ignorados; `true` liga o atributo.
export function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === false || valor === null || valor === undefined) continue;
    e.setAttribute(nome, valor === true ? "" : String(valor));
  }
  for (const filho of filhos.flat()) {
    if (filho === null || filho === undefined || filho === false) continue;
    e.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return e;
}
