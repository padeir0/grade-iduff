import { test } from "node:test";
import assert from "node:assert/strict";
import { criarNavegador, calcularPosicaoBalao, recortarAlvo } from "../../js/core/tutorial.js";

const passos = Object.freeze([{}, {}, {}]);

test("navegador mantém índice, limites, estados inicial/final e rótulo", () => {
  const n = criarNavegador(passos);
  const conferir = (indice, rotulo, primeiro, ultimo) => {
    assert.deepEqual([n.indice, n.rotulo, n.ehPrimeiro, n.ehUltimo, n.total],
      [indice, rotulo, primeiro, ultimo, 3]);
  };
  conferir(0, "1/3", true, false);
  assert.equal(n.voltar(), 0);
  assert.equal(n.avancar(), 1);
  conferir(1, "2/3", false, false);
  n.avancar();
  conferir(2, "3/3", false, true);
  assert.equal(n.avancar(), 2);
  n.voltar();
  conferir(1, "2/3", false, false);
  n.voltar();
  conferir(0, "1/3", true, false);
  assert.equal(criarNavegador(passos).indice, 0);
});

test("um passo tem ambos os limites; tutorial vazio é erro", () => {
  const n = criarNavegador([{}]);
  assert.equal(n.ehPrimeiro, true);
  assert.equal(n.ehUltimo, true);
  assert.equal(n.rotulo, "1/1");
  assert.equal(n.avancar(), 0);
  assert.equal(n.voltar(), 0);
  assert.throws(() => criarNavegador([]), TypeError);
  assert.throws(() => criarNavegador(null), TypeError);
});

const ret = (left, top, right, bottom) => ({ left, top, right, bottom });
const janela = { width: 800, height: 600 };
const balao = { width: 220, height: 110 };

test("recorta alvo parcialmente visível e rejeita alvo nulo, fora da tela ou sem área", () => {
  assert.deepEqual(recortarAlvo(ret(-30, -10, 80, 50), janela), ret(0, 0, 80, 50));
  assert.deepEqual(recortarAlvo(ret(720, 550, 900, 800), janela), ret(720, 550, 800, 600));
  for (const r of [null, ret(-50, 10, 0, 50), ret(800, 20, 900, 40),
    ret(100, 600, 130, 650), ret(3, 3, 3, 4), ret(1, 2, 3, NaN)]) {
    assert.equal(recortarAlvo(r, janela), null);
  }
});

test("centraliza se alvo falta, está fora ou não há espaço em nenhum lado", () => {
  const esperado = { x: 290, y: 245, lado: "centro" };
  for (const r of [null, ret(-50, 0, -1, 30), ret(0, 0, 800, 600), ret(20, 20, 780, 580)]) {
    assert.deepEqual(calcularPosicaoBalao(r, balao, janela), esperado);
  }
});

test("escolhe cada lado quando ele oferece a maior folga", () => {
  const casos = [
    [ret(280, 5, 520, 60), { x: 290, y: 72, lado: "baixo" }],
    [ret(280, 540, 520, 595), { x: 290, y: 418, lado: "cima" }],
    [ret(5, 240, 50, 360), { x: 62, y: 245, lado: "direita" }],
    [ret(750, 240, 795, 360), { x: 518, y: 245, lado: "esquerda" }],
  ];
  for (const [alvo, esperado] of casos) {
    assert.deepEqual(calcularPosicaoBalao(alvo, balao, janela), esperado);
  }
});

test("ancoragem limita o eixo perpendicular na borda, mesmo com alvo cortado", () => {
  const pequeno = { width: 320, height: 640 };
  assert.deepEqual(calcularPosicaoBalao(ret(-12, 10, 9, 40), balao, pequeno),
    { x: 12, y: 52, lado: "baixo" });
  assert.deepEqual(calcularPosicaoBalao(ret(312, 10, 340, 40), balao, pequeno),
    { x: 88, y: 52, lado: "baixo" });
});

test("em tela mínima, margem cede espaço ao balão em vez de empurrá-lo para fora", () => {
  const estreita = { width: 224, height: 114 };
  assert.deepEqual(calcularPosicaoBalao(null, balao, estreita),
    { x: 2, y: 2, lado: "centro" });
  assert.deepEqual(calcularPosicaoBalao(null, balao, { width: 100, height: 100 }),
    { x: 0, y: 0, lado: "centro" });
});

test("balão que cabe sempre permanece na janela e, quando ancorado, não invade alvo", () => {
  // Malha determinística com alvos fora, parcialmente dentro e dentro da tela.
  for (const w of [240, 375, 1024]) {
    for (const h of [180, 640]) {
      const j = { width: w, height: h };
      const b = { width: 210, height: 130 };
      for (let x = -60; x < w + 60; x += 49) {
        for (let y = -60; y < h + 60; y += 51) {
          const r = ret(x, y, x + 85, y + 90);
          const p = calcularPosicaoBalao(r, b, j);
          assert.ok(p.x >= 0 && p.y >= 0 && p.x + b.width <= w && p.y + b.height <= h);
          const a = recortarAlvo(r, j);
          if (p.lado !== "centro") {
            assert.ok(p.x + b.width <= a.left || p.x >= a.right ||
              p.y + b.height <= a.top || p.y >= a.bottom);
          }
        }
      }
    }
  }
});
