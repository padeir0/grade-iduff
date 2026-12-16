// js/core/estado-adaptadores.js: adaptadorLocalStorage e adaptadorMemoria.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHAVE_PADRAO,
  ErroSemArmazenamento,
  adaptadorLocalStorage,
  adaptadorMemoria,
} from "../../js/core/estado-adaptadores.js";
import * as estado from "../../js/core/estado.js";

// Um Storage mínimo (só os três métodos que o adaptador usa).
function storageFalso(inicial = {}) {
  const mapa = new Map(Object.entries(inicial));
  return {
    mapa,
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => { mapa.set(k, String(v)); },
    removeItem: (k) => { mapa.delete(k); },
  };
}

const erroNomeado = (nome, mensagem = nome) => Object.assign(new Error(mensagem), { name: nome });

test("estado.js reexporta os adaptadores do contrato", () => {
  assert.equal(estado.adaptadorLocalStorage, adaptadorLocalStorage);
  assert.equal(estado.adaptadorMemoria, adaptadorMemoria);
  assert.equal(estado.ErroSemArmazenamento, ErroSemArmazenamento);
});

test("adaptadorLocalStorage: chave padrão grade:v1; ler/escrever/limpar", () => {
  assert.equal(CHAVE_PADRAO, "grade:v1");
  const s = storageFalso();
  const a = adaptadorLocalStorage(s);
  assert.equal(a.ler(), null);
  a.escrever("conteúdo");
  assert.equal(s.mapa.get("grade:v1"), "conteúdo");
  assert.equal(a.ler(), "conteúdo");
  a.limpar();
  assert.equal(s.mapa.has("grade:v1"), false);
  assert.equal(a.ler(), null);
});

test("adaptadorLocalStorage: chave personalizada, desde que comece com grade:", () => {
  const s = storageFalso({ "grade:outra": "x", "grade:v1": "y" });
  const a = adaptadorLocalStorage(s, "grade:outra");
  assert.equal(a.ler(), "x");
  a.escrever("novo");
  assert.equal(s.mapa.get("grade:outra"), "novo");
  assert.equal(s.mapa.get("grade:v1"), "y", "não mexe em outra chave");
});

test("adaptadorLocalStorage: recusa chave sem o prefixo grade: (a origem é compartilhada)", () => {
  assert.throws(() => adaptadorLocalStorage(storageFalso(), "outroprojeto:v1"), RangeError);
  assert.throws(() => adaptadorLocalStorage(storageFalso(), ""), RangeError);
  assert.throws(() => adaptadorLocalStorage(storageFalso(), 42), RangeError);
});

test("adaptadorLocalStorage: sem storage, ler dá null e escrever/limpar lançam ErroSemArmazenamento", () => {
  for (const nada of [null, undefined]) {
    const a = adaptadorLocalStorage(nada);
    assert.equal(a.ler(), null);
    assert.throws(() => a.escrever("x"), (e) => e instanceof ErroSemArmazenamento && e.semArmazenamento === true);
    assert.throws(() => a.limpar(), (e) => e instanceof ErroSemArmazenamento);
  }
});

test("adaptadorLocalStorage: SecurityError vira ErroSemArmazenamento (com a causa) em ler, escrever e limpar", () => {
  const bloqueio = erroNomeado("SecurityError");
  const s = {
    getItem() { throw bloqueio; },
    setItem() { throw bloqueio; },
    removeItem() { throw bloqueio; },
  };
  const a = adaptadorLocalStorage(s);
  for (const acao of [() => a.ler(), () => a.escrever("x"), () => a.limpar()]) {
    assert.throws(acao, (e) => e instanceof ErroSemArmazenamento && e.cause === bloqueio);
  }
});

test("adaptadorLocalStorage: outros erros (cota cheia) passam intactos e NÃO são 'sem armazenamento'", () => {
  const cota = erroNomeado("QuotaExceededError");
  const s = { getItem: () => null, setItem() { throw cota; }, removeItem() { throw cota; } };
  const a = adaptadorLocalStorage(s);
  assert.throws(() => a.escrever("x"), (e) => e === cota && e.semArmazenamento !== true);
  assert.throws(() => a.limpar(), (e) => e === cota);
});

test("adaptadorLocalStorage: getItem que devolve undefined conta como vazio", () => {
  const a = adaptadorLocalStorage({ getItem: () => undefined, setItem() {}, removeItem() {} });
  assert.equal(a.ler(), null);
});

test("adaptadorMemoria: começa vazio ou com texto inicial; escrever substitui; limpar apaga", () => {
  const vazio = adaptadorMemoria();
  assert.equal(vazio.ler(), null);
  vazio.escrever("a");
  assert.equal(vazio.ler(), "a");
  vazio.escrever("b");
  assert.equal(vazio.ler(), "b");
  vazio.limpar();
  assert.equal(vazio.ler(), null);

  const cheio = adaptadorMemoria("inicial");
  assert.equal(cheio.ler(), "inicial");
});

test("adaptadorMemoria: escrever algo que não é texto lança TypeError e não altera o guardado", () => {
  const a = adaptadorMemoria("ok");
  assert.throws(() => a.escrever(42), TypeError);
  assert.throws(() => a.escrever(null), TypeError);
  assert.throws(() => a.escrever({}), TypeError);
  assert.equal(a.ler(), "ok");
});

test("adaptadorMemoria: instâncias não compartilham estado", () => {
  const a = adaptadorMemoria();
  const b = adaptadorMemoria();
  a.escrever("só em a");
  assert.equal(b.ler(), null);
});
