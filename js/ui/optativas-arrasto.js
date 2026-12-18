// Drag da lista para o grafo por Pointer Events. A captura fica com o item
// (nunca com o renderizador), para que o toque seja acompanhado fora do menu.
import { passouDoLimiar } from "../core/gestos.js";

// Um único arrasto por vez. Cancelar libera a captura e remove o fantasma
// inclusive antes de uma troca de aba ou substituição da grade.
export function criarArrastoOptativas(grafo, aoSoltar) {
  let atual = null;

  function cancelar() {
    if (!atual) return;
    const { item, ponteiro, fantasma } = atual;
    atual = null;
    fantasma?.remove();
    item.removeEventListener("pointermove", mover);
    item.removeEventListener("pointerup", terminar);
    item.removeEventListener("pointercancel", abortar);
    item.removeEventListener("lostpointercapture", abortar);
    document.removeEventListener("pointerdown", outroPonteiro, true);
    document.removeEventListener("keydown", tecla);
    window.removeEventListener("blur", cancelar);
    if (item.hasPointerCapture(ponteiro)) item.releasePointerCapture(ponteiro);
  }

  function abortar(ev) {
    if (atual?.ponteiro === ev.pointerId) cancelar();
  }

  function outroPonteiro(ev) {
    if (atual && ev.pointerId !== atual.ponteiro) cancelar();
  }

  function tecla(ev) {
    if (ev.key === "Escape") cancelar();
  }

  function arrastouAo(ev) {
    return passouDoLimiar(atual.x, atual.y, ev.clientX, ev.clientY);
  }

  function mover(ev) {
    if (atual?.ponteiro !== ev.pointerId) return;
    if (!atual.fantasma) {
      if (!arrastouAo(ev)) return;
      const fantasma = document.createElement("div");
      fantasma.className = "g-janela optativas-fantasma";
      fantasma.textContent = atual.disciplina.nome;
      fantasma.setAttribute("aria-hidden", "true");
      document.body.append(fantasma);
      atual.fantasma = fantasma;
    }
    atual.fantasma.style.left = `${ev.clientX}px`;
    atual.fantasma.style.top = `${ev.clientY}px`;
  }

  function terminar(ev) {
    if (atual?.ponteiro !== ev.pointerId) return;
    const { disciplina, fantasma } = atual;
    const arrastou = fantasma !== null || arrastouAo(ev);
    cancelar();

    // O alvo do evento é o item capturado, não aquilo que está sob o dedo.
    // Hit-test e área visível descartam o menu, janelas e solturas fora da tela.
    if (!arrastou || !grafo.elemento.contains(
      document.elementFromPoint(ev.clientX, ev.clientY),
    )) return;
    const ponto = grafo.telaParaMundo({ x: ev.clientX, y: ev.clientY });
    const { x0, x1, y0, y1 } = grafo.areaVisivel();
    if (ponto.x < x0 || ponto.x > x1 || ponto.y < y0 || ponto.y > y1) return;
    aoSoltar(disciplina.codigo, ponto);
  }

  function iniciar(ev, item, alca, disciplina) {
    // Mouse: todo o cartão, exceto o botão de adicionar. Toque/caneta:
    // só a alça, mantendo a lista rolável por gesto vertical no restante.
    if (atual || !ev.isPrimary || ev.button !== 0
      || ev.target.closest("button")
      || (ev.pointerType !== "mouse" && !alca.contains(ev.target))) return;

    ev.preventDefault();
    item.setPointerCapture(ev.pointerId);
    atual = {
      item, disciplina, ponteiro: ev.pointerId,
      x: ev.clientX, y: ev.clientY, fantasma: null,
    };
    item.addEventListener("pointermove", mover);
    item.addEventListener("pointerup", terminar);
    item.addEventListener("pointercancel", abortar);
    item.addEventListener("lostpointercapture", abortar);
    document.addEventListener("pointerdown", outroPonteiro, true);
    document.addEventListener("keydown", tecla);
    window.addEventListener("blur", cancelar);
  }

  return { iniciar, cancelar };
}
