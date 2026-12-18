// js/core/gestos.js (spec §5.11), sem relógio de verdade.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TOQUE_LONGO_MS, TOQUE_LONGO_TOLERANCIA, ARRASTO_LIMIAR, criarToqueLongo, passouDoLimiar,
} from "../../js/core/gestos.js";

// Relógio falso. O primeiro identificador é 0 de propósito: o módulo não pode
// tratar o identificador como "verdadeiro = armado".
function relogio() {
  let agora = 0;
  let proximo = 0;
  const fila = new Map();
  return {
    agendar: (fn, ms) => { fila.set(proximo, { fn, quando: agora + ms }); return proximo++; },
    cancelar: (id) => { fila.delete(id); },
    avancar(ms) {
      agora += ms;
      for (const [id, t] of [...fila]) {
        if (t.quando <= agora) { fila.delete(id); t.fn(); }
      }
    },
    get armados() { return fila.size; },
  };
}

function montar(opcoes = {}) {
  const r = relogio();
  let disparos = 0;
  const g = criarToqueLongo({ aoDisparar: () => disparos++, agendar: r.agendar, cancelar: r.cancelar, ...opcoes });
  return { r, g, disparos: () => disparos };
}

test("constantes", () => {
  assert.deepEqual([TOQUE_LONGO_MS, TOQUE_LONGO_TOLERANCIA, ARRASTO_LIMIAR], [500, 8, 4]);
});

test("dispara uma vez depois do atraso, nem um milissegundo antes", () => {
  const { r, g, disparos } = montar();
  g.iniciar(10, 10);
  r.avancar(499);
  assert.equal(disparos(), 0);
  assert.equal(g.disparou, false);
  r.avancar(1);
  assert.equal(disparos(), 1);
  assert.equal(g.disparou, true);
  r.avancar(5000);
  assert.equal(disparos(), 1);
});

test("terminar antes do atraso: foi toque simples", () => {
  const { r, g, disparos } = montar();
  g.iniciar(0, 0);
  r.avancar(100);
  assert.equal(g.terminar(), false);
  assert.equal(r.armados, 0);
  r.avancar(1000);
  assert.equal(disparos(), 0);
});

test("terminar depois de disparar devolve true uma vez e zera", () => {
  const { r, g } = montar();
  g.iniciar(0, 0);
  r.avancar(500);
  assert.equal(g.terminar(), true);
  assert.equal(g.disparou, false);
  assert.equal(g.terminar(), false);
});

test("movimento até a tolerância mantém; além dela cancela", () => {
  for (const [x, y, dispara] of [[18, 10, true], [10, 2, true], [18.01, 10, false], [16, 16, false], [15, 15, true]]) {
    const { r, g, disparos } = montar();
    g.iniciar(10, 10);
    g.mover(x, y);
    r.avancar(500);
    assert.equal(disparos(), dispara ? 1 : 0, `(${x}, ${y})`);
  }
});

test("voltar para perto depois de sair da tolerância não rearma", () => {
  const { r, g, disparos } = montar();
  g.iniciar(0, 0);
  g.mover(30, 0);
  g.mover(0, 0);
  r.avancar(500);
  assert.equal(disparos(), 0);
});

test("mover depois de disparar não apaga o disparo", () => {
  const { r, g } = montar();
  g.iniciar(0, 0);
  r.avancar(500);
  g.mover(100, 100);
  assert.equal(g.terminar(), true);
});

test("cancelar desarma e zera", () => {
  const { r, g, disparos } = montar();
  g.iniciar(0, 0);
  g.cancelar();
  r.avancar(500);
  assert.equal(disparos(), 0);
  g.iniciar(0, 0);
  r.avancar(500);
  g.cancelar();
  assert.equal(g.disparou, false);
});

test("mover, terminar e cancelar sem iniciar não fazem nada", () => {
  const { g, disparos } = montar();
  g.mover(100, 100);
  g.cancelar();
  assert.equal(g.terminar(), false);
  assert.equal(disparos(), 0);
});

test("iniciar de novo recomeça a contagem com um só temporizador", () => {
  const { r, g, disparos } = montar();
  g.iniciar(0, 0);
  r.avancar(400);
  g.iniciar(100, 100);
  assert.equal(r.armados, 1);
  r.avancar(400);
  assert.equal(disparos(), 0);
  g.mover(105, 100); // a tolerância vale a partir do novo ponto
  r.avancar(100);
  assert.equal(disparos(), 1);
  g.iniciar(0, 0);
  assert.equal(g.disparou, false);
});

test("atraso e tolerância são configuráveis", () => {
  const { r, g, disparos } = montar({ atrasoMs: 50, tolerancia: 1 });
  g.iniciar(0, 0);
  r.avancar(50);
  assert.equal(disparos(), 1);
  g.iniciar(0, 0);
  g.mover(2, 0);
  r.avancar(50);
  assert.equal(disparos(), 1);
});

test("por padrão usa setTimeout e clearTimeout", (t) => {
  const r = relogio();
  const originais = [globalThis.setTimeout, globalThis.clearTimeout];
  t.after(() => { [globalThis.setTimeout, globalThis.clearTimeout] = originais; });
  [globalThis.setTimeout, globalThis.clearTimeout] = [r.agendar, r.cancelar];
  let disparos = 0;
  const g = criarToqueLongo({ aoDisparar: () => disparos++ });
  [globalThis.setTimeout, globalThis.clearTimeout] = originais;
  g.iniciar(0, 0);
  g.cancelar();
  assert.equal(r.armados, 0);
  g.iniciar(0, 0);
  r.avancar(TOQUE_LONGO_MS);
  assert.equal(disparos, 1);
});

test("passouDoLimiar: só quando a distância passa do limiar", () => {
  assert.equal(passouDoLimiar(0, 0, 4, 0), false);
  assert.equal(passouDoLimiar(0, 0, 0, -4.01), true);
  assert.equal(passouDoLimiar(10, 10, 13, 13), true); // diagonal ≈ 4,24
  assert.equal(passouDoLimiar(10, 10, 12, 13), false);
  assert.equal(passouDoLimiar(0, 0, 6, 0, 8), false);
  assert.equal(passouDoLimiar(0, 0, 9, 0, 8), true);
});
