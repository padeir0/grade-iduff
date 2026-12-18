// core/menu-popover.js
// Geometria do popover ancorado a um nó (spec §5.6): onde ele fica, que largura
// e altura tem. Função pura; a UI (`js/ui/popover.js`) mede o nó e o conteúdo e
// aplica o resultado. Está em `core/menu-*.js` só porque esse prefixo é o que a
// trilha da casca pode usar em `core/`.
//
// Tudo em coordenadas de TELA (px), o mesmo espaço de `grafo.retanguloDoNo`.

export const LARGURA_POPOVER = 360; // largura preferida do popover lateral
export const MARGEM_POPOVER = 8; // folga até a borda da janela e até o menu
export const FOLGA_POPOVER = 4; // vão entre o nó e o popover ("encosta" no nó)
export const LIMITE_PAINEL = 600; // janela mais estreita que isto vira painel (spec §5.6)
export const FRACAO_PAINEL = 0.5; // altura máxima do painel, da área acima do menu

const finito = (v, padrao) => (typeof v === "number" && Number.isFinite(v) ? v : padrao);
const prender = (v, min, max) => Math.max(min, Math.min(max, v));

// Calcula a caixa do popover.
//   no              { x0, y0, x1, y1 }  retângulo do nó na tela
//   janela          { largura, altura }
//   margemInferior  altura do menu (o popover nunca entra nessa faixa)
//   medir(largura)  altura NATURAL do conteúdo se a caixa tiver essa largura
//
// `medir` é injetado porque a altura de um texto depende da largura e só o DOM a
// sabe; sendo um parâmetro, a regra de posição é testada com alturas inventadas.
//
// Devolve { modo, lado, esquerda, topo, largura, altura, alturaMax }:
//   modo "painel": janela estreita; ocupa a largura toda, colado no topo do menu.
//   modo "lateral": ao lado do nó; `lado` diz onde caiu: "direita" (preferido,
//     porque o texto das disciplinas lê da esquerda para a direita e o nó fica
//     visível à esquerda do popover), "esquerda" (quando não cabe à direita) ou
//     "sobreposto" (não cabe de nenhum lado: ocupa o lado com mais espaço e cobre
//     parte do nó, melhor que sair da tela).
//
// Nó fora da tela (o usuário fez pan): o popover é preso à área visível em vez de
// sumir; fica na borda mais próxima, e voltar com o pan o reencontra.
export function calcularPopover({ no, janela, margemInferior = 0, medir }) {
  if (typeof medir !== "function") throw new TypeError("`medir` deve ser uma função");
  const W = finito(janela && janela.largura, 0);
  const H = finito(janela && janela.altura, 0);
  const inferior = Math.max(0, finito(margemInferior, 0));
  const areaAltura = Math.max(0, H - inferior);

  if (W < LIMITE_PAINEL) {
    const alturaMax = Math.floor(areaAltura * FRACAO_PAINEL);
    const altura = Math.min(Math.max(0, medir(W)), alturaMax);
    return { modo: "painel", lado: "baixo", esquerda: 0, topo: areaAltura - altura, largura: W, altura, alturaMax };
  }

  // Área onde o popover pode ficar: janela menos margens, acima do menu.
  const x0 = MARGEM_POPOVER;
  const x1 = Math.max(x0, W - MARGEM_POPOVER);
  const y0 = MARGEM_POPOVER;
  const y1 = Math.max(y0, areaAltura - MARGEM_POPOVER);
  const largura = Math.min(LARGURA_POPOVER, x1 - x0);
  const alturaMax = y1 - y0;
  const altura = Math.min(Math.max(0, medir(largura)), alturaMax);

  const espacoDireita = x1 - (no.x1 + FOLGA_POPOVER);
  const espacoEsquerda = no.x0 - FOLGA_POPOVER - x0;
  let esquerda;
  let lado;
  if (espacoDireita >= largura) {
    lado="direita"; esquerda=no.x1+FOLGA_POPOVER;
  } else if(espacoEsquerda>=largura){
    lado="esquerda"; esquerda=no.x0-FOLGA_POPOVER-largura;
  } else {
    lado="sobreposto"; esquerda=espacoDireita>=espacoEsquerda?x1-largura:x0;
  }
  esquerda=prender(esquerda,x0,x1-largura);
  const topo=prender(no.y0,y0,y1-altura);
  return {modo:"lateral",lado,esquerda,topo,largura,altura,alturaMax};
}
