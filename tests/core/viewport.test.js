// Grupo 9 da spec (§8): js/core/viewport.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ZOOM_MIN, ZOOM_MAX, viewportInicial, mundoParaTela, telaParaMundo, panear,
  zoomarNoPonto, pincar, limitesDosCentros, ajustarATela, areaVisivel,
} from "../../js/core/viewport.js";

// PRNG de semente fixa (mulberry32): as "propriedades" são repetíveis.
function prng(semente) {
  return () => {
    semente = (semente + 0x6d2b79f5) >>> 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = prng(904);
const entre = (a, b) => a + R() * (b - a);
const ponto = () => ({ x: entre(-2000, 2000), y: entre(-2000, 2000) });
const vpAleatorio = () => Object.freeze(
  { tx: entre(-1000, 1000), ty: entre(-1000, 1000), k: entre(ZOOM_MIN, ZOOM_MAX) });
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg ?? ""} ${a} ≠ ${b}`);
const mesmoPonto = (a, b, msg) => { perto(a.x, b.x, msg); perto(a.y, b.y, msg); };

test("constantes e viewport inicial", () => {
  assert.deepEqual([ZOOM_MIN, ZOOM_MAX], [0.15, 3]);
  assert.deepEqual(viewportInicial(), { tx: 0, ty: 0, k: 1 });
  assert.notEqual(viewportInicial(), viewportInicial());
});

test("tela = mundo·k + (tx, ty), e a volta desfaz a ida", () => {
  assert.deepEqual(mundoParaTela({ tx: 10, ty: 20, k: 2 }, { x: 3, y: 4 }), { x: 16, y: 28 });
  for (let i = 0; i < 500; i++) {
    const vp = vpAleatorio();
    const p = ponto();
    mesmoPonto(telaParaMundo(vp, mundoParaTela(vp, p)), p);
    mesmoPonto(mundoParaTela(vp, telaParaMundo(vp, p)), p);
  }
});

test("panear move na tela sem mudar o zoom", () => {
  assert.deepEqual(panear(Object.freeze({ tx: 1, ty: 2, k: 0.5 }), 10, -3), { tx: 11, ty: -1, k: 0.5 });
});

test("zoom mantém o ponto sob o cursor, inclusive quando bate no limite", () => {
  for (let i = 0; i < 2000; i++) {
    const vp = vpAleatorio();
    const cursor = ponto();
    const fator = entre(0.01, 40);
    const novo = zoomarNoPonto(vp, cursor, fator);
    perto(novo.k, Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, vp.k * fator)), "k");
    mesmoPonto(telaParaMundo(novo, cursor), telaParaMundo(vp, cursor), "ponto");
  }
});

test("fator que não é número positivo não muda nada", () => {
  const vp = Object.freeze({ tx: 5, ty: 6, k: 1.5 });
  for (const f of [0, -2, NaN]) {
    assert.deepEqual(zoomarNoPonto(vp, { x: 100, y: 100 }, f), { tx: 5, ty: 6, k: 1.5 });
  }
});

test("pinça: o ponto sob o meio dos dedos os acompanha e o zoom segue a distância", () => {
  for (let i = 0; i < 1000; i++) {
    const vp = vpAleatorio();
    const [a0, b0, a1, b1] = [ponto(), ponto(), ponto(), ponto()];
    const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const razao = Math.hypot(b1.x - a1.x, b1.y - a1.y) / Math.hypot(b0.x - a0.x, b0.y - a0.y);
    const novo = pincar(vp, a0, b0, a1, b1);
    perto(novo.k, Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, vp.k * razao)), "k");
    mesmoPonto(telaParaMundo(novo, meio(a1, b1)), telaParaMundo(vp, meio(a0, b0)), "meio");
  }
});

test("pinça sem distância entre os dedos só faz pan", () => {
  const p = { x: 10, y: 10 };
  const q = { x: 30, y: 50 };
  const vp = Object.freeze({ tx: 0, ty: 0, k: 2 });
  assert.deepEqual(pincar(vp, p, p, q, q), { tx: 20, ty: 40, k: 2 });
  assert.equal(pincar(vp, p, q, p, p).k, 2);
  assert.equal(pincar(vp, p, p, p, q).k, 2, "não salta para o zoom máximo");
});

test("limitesDosCentros envolve os quadrados e aceita qualquer iterável", () => {
  const mapa = new Map([["a", { x: 0, y: 0 }], ["b", { x: 100, y: -50 }]]);
  const esperado = { x0: -10, y0: -60, x1: 110, y1: 10 };
  assert.deepEqual(limitesDosCentros(mapa.values(), 20), esperado);
  assert.deepEqual(limitesDosCentros([...mapa.values()], 20), esperado);
});

test("limitesDosCentros: vazio é null e centro sem posição é ignorado", () => {
  assert.equal(limitesDosCentros([], 128), null);
  assert.equal(limitesDosCentros([{}, { x: NaN, y: 0 }, undefined], 128), null);
  assert.deepEqual(limitesDosCentros([{ x: 1 }, { x: 0, y: 0 }], 2), { x0: -1, y0: -1, x1: 1, y1: 1 });
});

test("ajustarATela sem limites devolve o viewport inicial", () => {
  assert.deepEqual(ajustarATela(null, { largura: 800, altura: 600 }), viewportInicial());
});

test("ajustarATela enquadra e centraliza na área acima do menu", () => {
  for (let i = 0; i < 1000; i++) {
    const x0 = entre(-3000, 3000);
    const y0 = entre(-3000, 3000);
    const lim = Object.freeze({ x0, y0, x1: x0 + entre(128, 1800), y1: y0 + entre(128, 1800) });
    const tela = { largura: entre(400, 1600), altura: entre(600, 1200), margemInferior: entre(0, 250), margem: entre(0, 40) };
    const vp = ajustarATela(lim, tela);
    const a = mundoParaTela(vp, { x: lim.x0, y: lim.y0 });
    const b = mundoParaTela(vp, { x: lim.x1, y: lim.y1 });
    const livre = tela.altura - tela.margemInferior;
    perto((a.x + b.x) / 2, tela.largura / 2, "centro x");
    perto((a.y + b.y) / 2, livre / 2, "centro y");
    assert.ok(vp.k >= ZOOM_MIN && vp.k <= 1);
    if (vp.k > ZOOM_MIN) {
      assert.ok(a.x >= tela.margem - 1e-6 && b.x <= tela.largura - tela.margem + 1e-6, "cabe em x");
      assert.ok(a.y >= tela.margem - 1e-6 && b.y <= livre - tela.margem + 1e-6, "cabe em y");
      if (vp.k < 1) {
        const folga = Math.min(a.x - tela.margem, a.y - tela.margem);
        perto(folga, 0, "encosta em um dos eixos");
      }
    }
  }
});

test("ajustarATela usa margem 32 e menu 0 por padrão", () => {
  const lim = { x0: 0, y0: 0, x1: 1000, y1: 100 };
  const vp = ajustarATela(lim, { largura: 564, altura: 600 });
  assert.deepEqual(vp, { tx: 32, ty: 275, k: 0.5 });
});

test("ajustarATela não amplia além de 1×", () => {
  const vp = ajustarATela({ x0: -64, y0: -64, x1: 64, y1: 64 }, { largura: 1000, altura: 800 });
  assert.deepEqual(vp, { tx: 500, ty: 400, k: 1 });
});

test("grade grande demais fica em ZOOM_MIN, centralizada", () => {
  const vp = ajustarATela({ x0: 0, y0: 0, x1: 10000, y1: 1000 }, { largura: 360, altura: 700, margemInferior: 100 });
  assert.equal(vp.k, ZOOM_MIN);
  mesmoPonto(mundoParaTela(vp, { x: 5000, y: 500 }), { x: 180, y: 300 });
});

test("menu maior que a tela não gera valores inválidos", () => {
  const vp = ajustarATela({ x0: 0, y0: 0, x1: 500, y1: 500 }, { largura: 360, altura: 300, margemInferior: 400 });
  assert.equal(vp.k, ZOOM_MIN);
  assert.ok(Number.isFinite(vp.tx) && Number.isFinite(vp.ty));
  assert.equal(mundoParaTela(vp, { x: 250, y: 250 }).y, 0);
});

test("areaVisivel é o retângulo do mundo acima do menu", () => {
  const vp = Object.freeze({ tx: 100, ty: 50, k: 2 });
  assert.deepEqual(areaVisivel(vp, { largura: 800, altura: 600, margemInferior: 200 }),
    { x0: -50, y0: -25, x1: 350, y1: 175 });
  assert.deepEqual(areaVisivel(vp, { largura: 800, altura: 600 }), { x0: -50, y0: -25, x1: 350, y1: 275 });
  assert.equal(areaVisivel(vp, { largura: 800, altura: 100, margemInferior: 300 }).y1, -25);
});
