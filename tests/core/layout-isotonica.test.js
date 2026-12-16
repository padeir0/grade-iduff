// Grupo 6 da spec (§8), parte do solver 1D: js/core/layout-isotonica.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isotonicaComFixos } from "../../js/core/layout-isotonica.js";

const PASSO = 10;
const livre = (alvo, tamanho = 1, peso = 1) => ({ tamanho, alvo, peso, fixo: false });
const fixo = (alvo, tamanho = 1) => ({ tamanho, alvo, fixo: true });
const quase = (obtido, esperado, tolerancia = 1e-9) =>
  assert.ok(Math.abs(obtido - esperado) <= tolerancia, `${obtido} != ${esperado}`);

// PRNG próprio de semente fixa (mulberry32): nada de Math.random nos testes.
function prng(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("lista vazia e item único não se movem", () => {
  assert.deepEqual(isotonicaComFixos([], PASSO), []);
  assert.deepEqual(isotonicaComFixos([livre(7)], PASSO), [7]);
});

test("alvos que já respeitam o passo são devolvidos como estão", () => {
  assert.deepEqual(isotonicaComFixos([livre(0), livre(10), livre(35)], PASSO), [0, 10, 35]);
});

test("dois itens no mesmo alvo se afastam simetricamente", () => {
  const [a, b] = isotonicaComFixos([livre(50), livre(50)], PASSO);
  quase(b - a, PASSO);
  quase((a + b) / 2, 50);
});

test("o peso decide quem cede mais: o mais pesado fica mais perto do alvo", () => {
  const [a, b] = isotonicaComFixos([livre(50, 1, 3), livre(50, 1, 1)], PASSO);
  quase(b - a, PASSO);
  // média ponderada dos alvos corrigidos: (3·u + 1·u)/4 = 50 - 10·(1/4) => a = 47.5
  quase(a, 47.5);
  quase(b, 57.5);
});

test("a distância mínima entre itens depende dos tamanhos (bloco de 3 ao lado de 1)", () => {
  const [a, b] = isotonicaComFixos([livre(0, 3), livre(0, 1)], PASSO);
  quase(b - a, (PASSO * (3 + 1)) / 2);
});

test("a ordem é preservada mesmo com alvos invertidos", () => {
  const [a, b, c] = isotonicaComFixos([livre(100), livre(0), livre(50)], PASSO);
  assert.ok(a < b && b < c);
  assert.ok(b - a >= PASSO - 1e-9 && c - b >= PASSO - 1e-9);
});

test("fixo volta exatamente no próprio alvo e o livre cede a ele", () => {
  const [f, l] = isotonicaComFixos([fixo(100), livre(100)], PASSO);
  assert.equal(f, 100);
  quase(l, 110);
  const [l2, f2] = isotonicaComFixos([livre(100), fixo(100)], PASSO);
  assert.equal(f2, 100);
  quase(l2, 90);
});

test("livres entre dois fixos que cabem exatamente ficam apertados entre eles", () => {
  // fixos em 0 e 30: cabem dois livres em 10 e 20.
  const r = isotonicaComFixos([fixo(0), livre(15), livre(15), fixo(30)], PASSO);
  assert.equal(r[0], 0);
  assert.equal(r[3], 30);
  quase(r[1], 10);
  quase(r[2], 20);
});

test("dois fixos sobrepostos de origem não travam o solver (recusa a fusão)", () => {
  const r = isotonicaComFixos([fixo(0), fixo(3)], PASSO);
  assert.deepEqual(r, [0, 3]);
});

test("fixos sobrepostos não arrastam o livre que vem depois: ele fica a um passo do segundo fixo", () => {
  const r = isotonicaComFixos([fixo(0), fixo(3), livre(10)], PASSO);
  assert.deepEqual(r.slice(0, 2), [0, 3]);
  quase(r[2], 13);
});

test("propriedade: viável e ótimo (certificado KKT) em 400 instâncias sorteadas", () => {
  const aleatorio = prng(20240611);
  for (let caso = 0; caso < 400; caso++) {
    const n = 1 + Math.floor(aleatorio() * 9);
    // Tamanhos e fixos sorteados; fixos só em posições compatíveis entre si
    // (monótonas em u), como as que a atribuição de vãos entrega.
    const tamanhos = Array.from({ length: n }, () => 1 + Math.floor(aleatorio() * 3));
    const desloc = [0];
    for (let i = 1; i < n; i++) desloc.push(desloc[i - 1] + (PASSO * (tamanhos[i - 1] + tamanhos[i])) / 2);
    let baseFixa = -50;
    const itens = tamanhos.map((tamanho, i) => {
      if (aleatorio() < 0.25) {
        baseFixa += aleatorio() * 40;
        return fixo(desloc[i] + baseFixa, tamanho);
      }
      return livre(aleatorio() * 200 - 100, tamanho, 1 + Math.floor(aleatorio() * 4));
    });
    const c = isotonicaComFixos(itens, PASSO);

    // Viabilidade: distância mínima entre vizinhos e fixos exatamente onde estavam.
    itens.forEach((item, i) => {
      if (item.fixo) assert.equal(c[i], item.alvo);
      if (i > 0) {
        const minima = (PASSO * (tamanhos[i - 1] + tamanhos[i])) / 2;
        assert.ok(c[i] - c[i - 1] >= minima - 1e-7, `caso ${caso}: item ${i} viola a distância`);
      }
    });

    // Otimalidade: em u = c - S, cada trecho de itens colados (mesmo u) e sem
    // fixo vale a média ponderada dos alvos corrigidos; com fixo vale o do fixo.
    const u = c.map((v, i) => v - desloc[i]);
    const tau = itens.map((item, i) => item.alvo - desloc[i]);
    let i = 0;
    while (i < n) {
      let f = i;
      while (f + 1 < n && Math.abs(u[f + 1] - u[i]) < 1e-7) f++;
      const fixoDentro = itens.slice(i, f + 1).findIndex((it) => it.fixo);
      if (fixoDentro >= 0) {
        quase(u[i], tau[i + fixoDentro], 1e-7);
      } else {
        let soma = 0;
        let pesos = 0;
        for (let k = i; k <= f; k++) {
          soma += itens[k].peso * tau[k];
          pesos += itens[k].peso;
        }
        quase(u[i], soma / pesos, 1e-7);
      }
      i = f + 1;
    }
    for (let k = 1; k < n; k++) assert.ok(u[k] >= u[k - 1] - 1e-7, `caso ${caso}: u não monótono`);
  }
});
