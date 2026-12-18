// Pequenos construtores DOM; texto de JSON nunca vira marcação.
export function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

export function botao(texto, classe = "g-botao") {
  const el = elemento("button", classe, texto);
  el.type = "button";
  return el;
}

export function campo(texto, controle) {
  const el = elemento("label", "ed-campo");
  el.append(elemento("span", "", texto), controle);
  return el;
}

export function erroMensagem(erro) {
  return erro?.message ?? String(erro);
}
