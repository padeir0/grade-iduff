// core/viewport.js
// Transformação de pan e zoom do grafo (spec §5.2): tela = mundo·k + (tx, ty).
//
// ES module puro, sem DOM e sem imports. Toda função devolve um valor novo e não
// altera o `vp` recebido: assim a UI pode guardar o viewport do início de um
// gesto e calcular a partir dele sem se preocupar com quem mais o usa.
//
// "Tela" são coordenadas relativas ao elemento do grafo, que ocupa a janela
// inteira (por isso coincidem com clientX/clientY).

export const ZOOM_MIN = 0.15;
export const ZOOM_MAX = 3;

// Teto do "ajustar à tela" (T04-D1). Sem ele, uma grade com um nó só seria
// ampliada até ZOOM_MAX. O zoom manual continua indo até ZOOM_MAX.
const AJUSTE_MAXIMO = 1;

const limitarZoom = (k) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k));

export function viewportInicial() {
  return { tx: 0, ty: 0, k: 1 };
}

export function mundoParaTela(vp, p) {
  return { x: p.x * vp.k + vp.tx, y: p.y * vp.k + vp.ty };
}

export function telaParaMundo(vp, p) {
  return { x: (p.x - vp.tx) / vp.k, y: (p.y - vp.ty) / vp.k };
}

export function panear(vp, dx, dy) {
  return { tx: vp.tx + dx, ty: vp.ty + dy, k: vp.k };
}

// O ponto do mundo que está sob `pontoTela` continua sob ele depois do zoom.
// O deslocamento é calculado com o `k` JÁ LIMITADO: usar o `fator` pedido faria
// o grafo "escorregar" quando o zoom bate no limite.
// Fator que não seja um número positivo (0, negativo, NaN) não muda nada, para
// que um evento estranho não transforme o viewport em NaN sem volta.
export function zoomarNoPonto(vp, pontoTela, fator) {
  if (!(fator > 0)) return { tx: vp.tx, ty: vp.ty, k: vp.k };
  const k = limitarZoom(vp.k * fator);
  const alvo = telaParaMundo(vp, pontoTela);
  return { tx: pontoTela.x - alvo.x * k, ty: pontoTela.y - alvo.y * k, k };
}

// Pinça: os dedos estavam em a0 e b0 e agora estão em a1 e b1. O ponto do meio
// arrasta o grafo (pan) e a razão entre as distâncias amplia em torno do novo
// meio (zoom). É a composição das duas funções acima, e não uma terceira conta,
// para que mouse e toque se comportem igual, inclusive nos limites.
// Dedos no mesmo lugar não definem razão: nesse caso só há pan.
export function pincar(vp, a0, b0, a1, b1) {
  const meio0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
  const meio1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
  const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y);
  const d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  const fator = d0 > 0 && d1 > 0 ? d1 / d0 : 1;
  return zoomarNoPonto(panear(vp, meio1.x - meio0.x, meio1.y - meio0.y), meio1, fator);
}

// Retângulo que envolve os quadrados de lado `lado` centrados em `centros`.
// Aceita qualquer iterável de {x, y} (um array, ou `mapa.values()`). Centros sem
// coordenadas finitas são ignorados: um nó ainda sem posição não pode
// transformar o enquadramento inteiro em NaN.
export function limitesDosCentros(centros, lado) {
  const meio = lado / 2;
  let limites = null;
  for (const c of centros) {
    if (!Number.isFinite(c?.x) || !Number.isFinite(c?.y)) continue;
    limites ??= { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    limites.x0 = Math.min(limites.x0, c.x - meio);
    limites.y0 = Math.min(limites.y0, c.y - meio);
    limites.x1 = Math.max(limites.x1, c.x + meio);
    limites.y1 = Math.max(limites.y1, c.y + meio);
  }
  return limites;
}

// Enquadra `limites` (mundo) na parte da tela que o menu inferior não cobre
// (`margemInferior` é a altura dele), com `margem` pixels de folga, e centraliza.
// Se nem ZOOM_MIN basta, fica em ZOOM_MIN centralizado e as bordas sobram
// (T04-D2): descer abaixo faria o próximo gesto de zoom saltar de volta.
// Menu maior que a tela dá área útil negativa; o limite de zoom a transforma em
// ZOOM_MIN, e o resultado continua válido.
export function ajustarATela(limites, { largura, altura, margemInferior = 0, margem = 32 }) {
  if (!limites) return viewportInicial();
  const util = { w: largura - 2 * margem, h: altura - margemInferior - 2 * margem };
  const k = limitarZoom(Math.min(
    util.w / (limites.x1 - limites.x0),
    util.h / (limites.y1 - limites.y0),
    AJUSTE_MAXIMO,
  ));
  return {
    tx: largura / 2 - k * (limites.x0 + limites.x1) / 2,
    ty: Math.max(0, altura - margemInferior) / 2 - k * (limites.y0 + limites.y1) / 2,
    k,
  };
}

// O retângulo do mundo visível acima do menu. Usado, por exemplo, para trazer
// uma optativa ao centro do que o usuário está vendo.
export function areaVisivel(vp, { largura, altura, margemInferior = 0 }) {
  const a = telaParaMundo(vp, { x: 0, y: 0 });
  const b = telaParaMundo(vp, { x: largura, y: Math.max(0, altura - margemInferior) });
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y };
}
