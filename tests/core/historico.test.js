// Grupo 7 da spec (§8): js/core/historico.js. Sem arquivos, sem rede, sem DOM.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarHistorico } from "../../js/core/historico.js";

// PRNG próprio, semente fixa (convenção da spec §8): mulberry32.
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

test("histórico novo: nada a desfazer nem a refazer, rótulos nulos", () => {
  const h = criarHistorico();
  assert.equal(h.podeDesfazer, false);
  assert.equal(h.podeRefazer, false);
  assert.equal(h.rotuloDesfazer, null);
  assert.equal(h.rotuloRefazer, null);
  assert.equal(h.desfazer({ s: 0 }), null);
  assert.equal(h.refazer({ s: 0 }), null);
  assert.equal(h.profundidade, 100);
});

test("profundidade só aceita inteiro >= 1", () => {
  for (const ruim of [0, -1, 1.5, NaN, Infinity, "3", null]) {
    assert.throws(() => criarHistorico(ruim), RangeError, String(ruim));
  }
  assert.equal(criarHistorico(1).profundidade, 1);
});

test("registrar + desfazer + refazer: devolve o estado de antes e depois, com o rótulo", () => {
  const h = criarHistorico();
  const antes = { v: 0 };
  const depois = { v: 1 };
  h.registrar("Mover", antes);
  assert.equal(h.podeDesfazer, true);
  assert.equal(h.rotuloDesfazer, "Mover");
  assert.equal(h.podeRefazer, false);

  const d = h.desfazer(depois);
  assert.deepEqual(d, { rotulo: "Mover", grade: antes });
  assert.equal(d.grade, antes, "devolve o próprio instantâneo, sem copiar");
  assert.equal(h.podeDesfazer, false);
  assert.equal(h.podeRefazer, true);
  assert.equal(h.rotuloRefazer, "Mover");

  const r = h.refazer(antes);
  assert.deepEqual(r, { rotulo: "Mover", grade: depois });
  assert.equal(r.grade, depois, "o estado que valia ao desfazer volta ao refazer");
  assert.equal(h.podeDesfazer, true);
  assert.equal(h.podeRefazer, false);
});

test("a pilha é LIFO e os rótulos acompanham o topo", () => {
  const h = criarHistorico();
  h.registrar("a", { n: 0 });
  h.registrar("b", { n: 1 });
  h.registrar("c", { n: 2 });
  assert.equal(h.rotuloDesfazer, "c");
  assert.equal(h.desfazer({ n: 3 }).rotulo, "c");
  assert.equal(h.rotuloDesfazer, "b");
  assert.equal(h.rotuloRefazer, "c");
  assert.equal(h.desfazer({ n: 2 }).rotulo, "b");
  assert.equal(h.rotuloRefazer, "b", "o último desfeito é o próximo a refazer");
  assert.equal(h.tamanhoDesfazer, 1);
  assert.equal(h.tamanhoRefazer, 2);
});

test("ação nova invalida o refazer", () => {
  const h = criarHistorico();
  h.registrar("a", { n: 0 });
  h.registrar("b", { n: 1 });
  h.desfazer({ n: 2 });
  assert.equal(h.podeRefazer, true);
  h.registrar("c", { n: 1 });
  assert.equal(h.podeRefazer, false);
  assert.equal(h.rotuloRefazer, null);
  assert.equal(h.tamanhoRefazer, 0);
  assert.equal(h.refazer({ n: 3 }), null);
  assert.equal(h.rotuloDesfazer, "c");
});

test("limite de profundidade: a entrada mais antiga é descartada", () => {
  const h = criarHistorico(3);
  for (let i = 0; i < 5; i++) h.registrar(`ação ${i}`, { n: i });
  assert.equal(h.tamanhoDesfazer, 3);
  const vistos = [];
  let atual = { n: 5 };
  for (let e; (e = h.desfazer(atual)); atual = e.grade) vistos.push(e.rotulo);
  assert.deepEqual(vistos, ["ação 4", "ação 3", "ação 2"]);
  assert.equal(atual.n, 2, "o estado mais antigo alcançável é o de antes da ação 2");
});

test("profundidade 1 guarda só a última ação", () => {
  const h = criarHistorico(1);
  h.registrar("a", { n: 0 });
  h.registrar("b", { n: 1 });
  assert.equal(h.tamanhoDesfazer, 1);
  assert.equal(h.desfazer({ n: 2 }).rotulo, "b");
  assert.equal(h.desfazer({ n: 1 }), null);
});

test("desfazer e refazer repetidos vão e voltam sem perder nada", () => {
  const h = criarHistorico();
  for (let i = 0; i < 10; i++) h.registrar(`r${i}`, { n: i });
  let atual = { n: 10 };
  for (let i = 9; i >= 0; i--) {
    const e = h.desfazer(atual);
    assert.equal(e.rotulo, `r${i}`);
    assert.equal(e.grade.n, i);
    atual = e.grade;
  }
  assert.equal(h.desfazer(atual), null);
  for (let i = 0; i < 10; i++) {
    const e = h.refazer(atual);
    assert.equal(e.rotulo, `r${i}`);
    assert.equal(e.grade.n, i + 1);
    atual = e.grade;
  }
  assert.equal(h.refazer(atual), null);
});

test("zerar esvazia as duas pilhas", () => {
  const h = criarHistorico();
  h.registrar("a", { n: 0 });
  h.registrar("b", { n: 1 });
  h.desfazer({ n: 2 });
  h.zerar();
  assert.equal(h.podeDesfazer, false);
  assert.equal(h.podeRefazer, false);
  assert.equal(h.desfazer({ n: 9 }), null);
  assert.equal(h.refazer({ n: 9 }), null);
});

test("o histórico não copia nem altera os instantâneos que recebe", () => {
  const h = criarHistorico();
  const antes = Object.freeze({ n: 0 });
  h.registrar("a", antes);
  const atual = Object.freeze({ n: 1 });
  const e = h.desfazer(atual);
  assert.equal(e.grade, antes);
  assert.equal(h.refazer(antes).grade, atual);
});

// Propriedade: contra um modelo ingênuo (lista de estados + cursor), em sequências
// aleatórias de ação/desfazer/refazer com limite pequeno.
test("propriedade: bate com um modelo de lista + cursor (500 sequências, semente fixa)", () => {
  const aleatorio = prng(20260101);
  for (let caso = 0; caso < 500; caso++) {
    const profundidade = 1 + Math.floor(aleatorio() * 6);
    const h = criarHistorico(profundidade);
    // modelo: estados[cursor] é o atual; rotulos[i] é a ação que levou de i-1 a i
    let estados = [0];
    let rotulos = [null];
    let cursor = 0;
    let contador = 0;
    let atual = 0;
    for (let passo = 0; passo < 40; passo++) {
      const dado = aleatorio();
      if (dado < 0.5) {
        contador += 1;
        h.registrar(`a${contador}`, atual);
        atual = contador;
        estados = [...estados.slice(0, cursor + 1), contador];
        rotulos = [...rotulos.slice(0, cursor + 1), `a${contador}`];
        cursor += 1;
        if (estados.length > profundidade + 1) {
          estados.shift();
          rotulos.shift();
          cursor -= 1;
        }
      } else if (dado < 0.75) {
        const e = h.desfazer(atual);
        if (cursor === 0) {
          assert.equal(e, null);
        } else {
          assert.equal(e.rotulo, rotulos[cursor]);
          cursor -= 1;
          assert.equal(e.grade, estados[cursor]);
          atual = e.grade;
        }
      } else {
        const e = h.refazer(atual);
        if (cursor === estados.length - 1) {
          assert.equal(e, null);
        } else {
          cursor += 1;
          assert.equal(e.rotulo, rotulos[cursor]);
          assert.equal(e.grade, estados[cursor]);
          atual = e.grade;
        }
      }
      assert.equal(h.podeDesfazer, cursor > 0, `caso ${caso} passo ${passo}`);
      assert.equal(h.podeRefazer, cursor < estados.length - 1, `caso ${caso} passo ${passo}`);
      assert.equal(h.rotuloDesfazer, cursor > 0 ? rotulos[cursor] : null);
      assert.equal(h.rotuloRefazer, cursor < estados.length - 1 ? rotulos[cursor + 1] : null);
    }
  }
});
