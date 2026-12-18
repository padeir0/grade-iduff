// Estado de navegação e geometria do tutorial, sem dependência do DOM.

/**
 * Cria um cursor independente. Os limites ficam aqui para que botões e
 * teclado usem exatamente as mesmas transições, inclusive no último passo.
 */
export function criarNavegador(passos) {
  if (!Array.isArray(passos) || passos.length === 0) {
    throw new TypeError("o tutorial precisa de ao menos um passo");
  }
  const total = passos.length;
  let indice = 0;
  return {
    get indice() { return indice; },
    get total() { return total; },
    get ehPrimeiro() { return indice === 0; },
    get ehUltimo() { return indice === total - 1; },
    get rotulo() { return `${indice + 1}/${total}`; },
    avancar() { return indice = Math.min(indice + 1, total - 1); },
    voltar() { return indice = Math.max(0, indice - 1); },
  };
}

const limitar = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Intersecta um DOMRect (ou objeto equivalente) com a área visível. Trabalhar
 * com a parte realmente visível evita ancorar um balão fora da tela ou no
 * trecho de um nó encoberto pelo menu.
 */
export function recortarAlvo(alvo, janela) {
  if (!alvo) return null;
  const { left, top, right, bottom } = alvo;
  if (![left, top, right, bottom].every(Number.isFinite)) return null;
  const recorte = {
    left: Math.max(0, left),
    top: Math.max(0, top),
    right: Math.min(janela.width, right),
    bottom: Math.min(janela.height, bottom),
  };
  return recorte.right > recorte.left && recorte.bottom > recorte.top ? recorte : null;
}

/**
 * Posição em pixels de tela para um balão já medido. Escolhe o lado com maior
 * folga suficiente, sem sobrepor o alvo; limita o eixo perpendicular às
 * bordas. Se não houver lado possível, o centro é o fallback previsível.
 */
export function calcularPosicaoBalao(alvo, balao, janela, { margem = 12, folga = 12 } = {}) {
  const { width: w, height: h } = janela;
  const { width: bw, height: bh } = balao;
  const mx = Math.min(margem, Math.max(0, (w - bw) / 2));
  const my = Math.min(margem, Math.max(0, (h - bh) / 2));
  const xSeguro = (x) => limitar(x, mx, w - mx - bw);
  const ySeguro = (y) => limitar(y, my, h - my - bh);
  const centro = { x: xSeguro((w - bw) / 2), y: ySeguro((h - bh) / 2), lado: "centro" };
  if (bw > w || bh > h) return centro;
  const r = recortarAlvo(alvo, janela);
  if (!r) return centro;

  const meioX = (r.left + r.right - bw) / 2;
  const meioY = (r.top + r.bottom - bh) / 2;
  const candidatos = [
    { lado: "baixo", x: xSeguro(meioX), y: r.bottom + folga, sobra: h - my - r.bottom - folga - bh },
    { lado: "cima", x: xSeguro(meioX), y: r.top - folga - bh, sobra: r.top - folga - my - bh },
    { lado: "direita", x: r.right + folga, y: ySeguro(meioY), sobra: w - mx - r.right - folga - bw },
    { lado: "esquerda", x: r.left - folga - bw, y: ySeguro(meioY), sobra: r.left - folga - mx - bw },
  ];
  const melhor = candidatos.filter((c) => c.sobra >= 0).sort((a, b) => b.sobra - a.sobra)[0];
  if (!melhor) return centro;
  const { x, y, lado } = melhor;
  return { x, y, lado };
}
