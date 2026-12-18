// js/core/menu-popover.js: onde o popover fica (spec §5.6).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LARGURA_POPOVER, MARGEM_POPOVER, FOLGA_POPOVER, LIMITE_PAINEL, FRACAO_PAINEL, calcularPopover,
} from "../../js/core/menu-popover.js";

const no = (x0, y0, lado = 100) => ({ x0, y0, x1: x0 + lado, y1: y0 + lado });
const medir = (altura) => () => altura;

test("constantes", () => {
  assert.deepEqual([LARGURA_POPOVER, MARGEM_POPOVER, FOLGA_POPOVER, LIMITE_PAINEL, FRACAO_PAINEL], [360, 8, 4, 600, 0.5]);
});

test("lateral: cabe à direita, encostado no nó (folga de 4 px) e alinhado ao topo dele", () => {
  const r = calcularPopover({ no: no(100, 200), janela: { largura: 1200, altura: 800 }, medir: medir(300) });
  assert.equal(r.modo, "lateral");
  assert.equal(r.lado, "direita");
  assert.equal(r.esquerda, 100 + 100 + FOLGA_POPOVER);
  assert.equal(r.topo, 200);
  assert.equal(r.largura, 360);
  assert.equal(r.altura, 300);
});

test("lateral: não cabe à direita, cabe à esquerda", () => {
  const r = calcularPopover({ no: no(1000, 200), janela: { largura: 1200, altura: 800 }, medir: medir(300) });
  assert.equal(r.lado, "esquerda");
  assert.equal(r.esquerda, 1000 - FOLGA_POPOVER - 360);
});

test("lateral: não cabe de nenhum lado -> sobreposto, preso à janela, do lado com mais espaço", () => {
  // janela 620 de largura: popover 360; nó no meio (260..360) deixa 8+... não cabe nos dois lados
  const r = calcularPopover({ no: no(260, 100), janela: { largura: 620, altura: 800 }, medir: medir(200) });
  assert.equal(r.lado, "sobreposto");
  assert.ok(r.esquerda >= MARGEM_POPOVER);
  assert.ok(r.esquerda + r.largura <= 620 - MARGEM_POPOVER);
});

test("lateral: o limite exato (espaço == largura) ainda cabe", () => {
  const W = 1000;
  // espaço à direita = (W - 8) - (x1 + 4) deve ser exatamente 360 -> x1 = W - 8 - 4 - 360
  const x1 = W - MARGEM_POPOVER - FOLGA_POPOVER - 360;
  const r = calcularPopover({ no: { x0: x1 - 100, y0: 50, x1, y1: 150 }, janela: { largura: W, altura: 800 }, medir: medir(100) });
  assert.equal(r.lado, "direita");
  assert.equal(r.esquerda + r.largura, W - MARGEM_POPOVER);
});

test("lateral: o topo sobe para o popover caber acima do menu", () => {
  const r = calcularPopover({ no: no(100, 700), janela: { largura: 1200, altura: 800 }, margemInferior: 200, medir: medir(300) });
  // área útil termina em 800 - 200 - 8 = 592; topo máximo = 592 - 300
  assert.equal(r.topo, 292);
  assert.ok(r.topo + r.altura <= 800 - 200 - MARGEM_POPOVER);
});

test("lateral: nó acima da área visível prende o topo na margem", () => {
  const r = calcularPopover({ no: no(100, -500), janela: { largura: 1200, altura: 800 }, medir: medir(300) });
  assert.equal(r.topo, MARGEM_POPOVER);
});

test("lateral: conteúdo mais alto que a área é limitado, com alturaMax = área útil", () => {
  const r = calcularPopover({ no: no(100, 50), janela: { largura: 1200, altura: 800 }, margemInferior: 100, medir: medir(5000) });
  assert.equal(r.alturaMax, 800 - 100 - 2 * MARGEM_POPOVER);
  assert.equal(r.altura, r.alturaMax);
  assert.equal(r.topo, MARGEM_POPOVER);
});

test("lateral: `medir` recebe a largura efetiva (reduzida em janela estreita)", () => {
  let recebida = null;
  const r=calcularPopover({no:no(100,200),janela:{largura:610,altura:800},medir:l=>(recebida=l,100)});
  assert.equal(recebida,r.largura);
});
test("painel móvel ocupa largura e metade da área acima do menu",()=>{
  const r=calcularPopover({no:no(100,200),janela:{largura:390,altura:800},margemInferior:200,medir:medir(1000)});
  assert.deepEqual(r,{modo:"painel",lado:"baixo",esquerda:0,topo:300,largura:390,altura:300,alturaMax:300});
});
