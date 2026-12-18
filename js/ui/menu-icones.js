// ui/menu-icones.js
// Ícones de pixel da mini-barra e da legenda. Cada ícone é uma grade 12×12 de
// texto ("#" = pixel ligado) convertida num único <path> SVG de quadradinhos.
//
// Por que bitmap e não texto ("↶", "⤢"): o glifo depende da fonte do sistema (no
// iOS vira emoji, em outros cai num quadrado), e o tema só usa fontes de sistema.
// Um desenho em pixels é igual em toda parte e combina com o visual retrô; a cor
// vem de `currentColor`, então o botão desabilitado fica cinza sozinho.

const LADO = 12;

const BITMAPS = {
  // Quatro cantos: "enquadrar tudo".
  ajustar: [
    "............",
    ".####..####.",
    ".#........#.",
    ".#........#.",
    ".#........#.",
    "............",
    "............",
    ".#........#.",
    ".#........#.",
    ".#........#.",
    ".####..####.",
    "............",
  ],
  // Seta que volta: cabeça à esquerda, curva à direita.
  desfazer: [
    "............",
    "...#........",
    "..##........",
    ".#########..",
    "..##.....##.",
    "...#......##",
    "..........##",
    "..........##",
    ".........##.",
    "..#######...",
    "............",
    "............",
  ],
  // Lista com marcadores.
  legenda: [
    "............",
    ".##.######..",
    ".##.######..",
    "............",
    ".##.######..",
    ".##.######..",
    "............",
    ".##.######..",
    ".##.######..",
    "............",
    "............",
    "............",
  ],
  ajuda: [
    "............",
    "...######...",
    "..##....##..",
    "..##....##..",
    "........##..",
    ".......##...",
    "......##....",
    "......##....",
    "............",
    "......##....",
    "......##....",
    "............",
  ],
};

// Refazer é o desfazer espelhado: um só desenho a manter, e os dois nunca
// divergem em tamanho ou estilo.
BITMAPS.refazer = BITMAPS.desfazer.map((linha) => [...linha].reverse().join(""));

for (const [nome, linhas] of Object.entries(BITMAPS)) {
  if (linhas.length !== LADO || linhas.some((l) => l.length !== LADO)) {
    throw new Error(`ícone "${nome}" não é ${LADO}×${LADO}`);
  }
}

const NS = "http://www.w3.org/2000/svg";

export function criarIcone(nome, documento = document) {
  const linhas = BITMAPS[nome];
  if (!linhas) throw new RangeError(`ícone desconhecido: ${nome}`);
  let d = "";
  linhas.forEach((linha, y) => {
    [...linha].forEach((c, x) => {
      if (c === "#") d += `M${x} ${y}h1v1h-1z`;
    });
  });
  const svg = documento.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${LADO} ${LADO}`);
  svg.setAttribute("class", "g-icone-pixel");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = documento.createElementNS(NS, "path");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}
