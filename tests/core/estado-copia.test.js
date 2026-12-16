// js/core/estado-copia.js: cópia profunda e congelamento da grade (helpers do estado).
import { test } from "node:test";
import assert from "node:assert/strict";
import { clonar, congelarProfundo } from "../../js/core/estado-copia.js";

const exemplo = () => ({
  texto: "ementa",
  n: 3,
  ligado: true,
  nulo: null,
  lista: [1, [2, 3], { a: "x" }],
  filho: { neto: { bisneto: [{ k: 1 }] } },
});

test("clonar: cópia profunda igual e independente", () => {
  const original = exemplo();
  const copia = clonar(original);
  assert.deepEqual(copia, original);
  assert.notEqual(copia, original);
  assert.notEqual(copia.lista, original.lista);
  assert.notEqual(copia.lista[1], original.lista[1]);
  assert.notEqual(copia.filho.neto.bisneto[0], original.filho.neto.bisneto[0]);
  copia.filho.neto.bisneto[0].k = 99;
  copia.lista[1].push(4);
  assert.equal(original.filho.neto.bisneto[0].k, 1);
  assert.deepEqual(original.lista[1], [2, 3]);
});

test("clonar: tipos primitivos, null, listas vazias e ordem das chaves", () => {
  assert.equal(clonar(5), 5);
  assert.equal(clonar("a"), "a");
  assert.equal(clonar(null), null);
  assert.equal(clonar(undefined), undefined);
  assert.deepEqual(clonar([]), []);
  assert.deepEqual(clonar({}), {});
  assert.deepEqual(Object.keys(clonar({ b: 1, a: 2, c: 3 })), ["b", "a", "c"]);
  assert.ok(Array.isArray(clonar([1, 2])));
});

test("clonar: valores `undefined` dentro de objetos são mantidos como estão", () => {
  const copia = clonar({ a: undefined, b: 1 });
  assert.ok("a" in copia);
  assert.equal(copia.b, 1);
});

test("clonar: a chave __proto__ de um JSON vira propriedade própria, sem trocar o protótipo", () => {
  const nocivo = JSON.parse('{"__proto__": {"admin": true}, "x": 1}');
  const copia = clonar(nocivo);
  assert.equal(Object.getPrototypeOf(copia), Object.prototype);
  assert.equal(copia.admin, undefined);
  assert.ok(Object.prototype.hasOwnProperty.call(copia, "__proto__"));
  assert.deepEqual(copia.__proto__, { admin: true });
  assert.equal(({}).admin, undefined, "nenhuma poluição global");
});

test("clonar: recusa o que não é JSON, com TypeError", () => {
  assert.throws(() => clonar({ f() {} }), TypeError);
  assert.throws(() => clonar({ s: Symbol("x") }), TypeError);
  assert.throws(() => clonar({ b: 10n }), TypeError);
  assert.throws(() => clonar({ m: new Map() }), TypeError);
  assert.throws(() => clonar({ d: new Date() }), TypeError);
  class Classe {}
  assert.throws(() => clonar({ c: new Classe() }), TypeError);
});

test("clonar: objeto de protótipo nulo é aceito", () => {
  const o = Object.create(null);
  o.a = 1;
  assert.deepEqual(clonar(o), { a: 1 });
});

test("clonar: estrutura cíclica vira RangeError e não estouro de pilha", () => {
  // A mensagem importa: o estouro de pilha do próprio motor também é um RangeError,
  // e é justamente o que o limite de profundidade existe para evitar.
  const explicado = { name: "RangeError", message: /profunda demais/ };
  const a = { n: 1 };
  a.eu = a;
  assert.throws(() => clonar(a), explicado);
  const lista = [];
  lista.push(lista);
  assert.throws(() => clonar(lista), explicado);
});

test("clonar: a grade real (7 níveis) não esbarra no limite de profundidade", () => {
  let o = { fim: true };
  for (let i = 0; i < 40; i++) o = { filho: o };
  assert.doesNotThrow(() => clonar(o));
});

test("congelarProfundo: congela todos os níveis, inclusive listas, e devolve o mesmo objeto", () => {
  const o = exemplo();
  const r = congelarProfundo(o);
  assert.equal(r, o);
  assert.ok(Object.isFrozen(o));
  assert.ok(Object.isFrozen(o.lista));
  assert.ok(Object.isFrozen(o.lista[1]));
  assert.ok(Object.isFrozen(o.lista[2]));
  assert.ok(Object.isFrozen(o.filho.neto.bisneto[0]));
  assert.throws(() => { o.n = 4; }, TypeError);
  assert.throws(() => { o.lista[1].push(9); }, TypeError);
  assert.throws(() => { o.filho.neto.bisneto[0].k = 2; }, TypeError);
  assert.throws(() => { delete o.texto; }, TypeError);
});

test("congelarProfundo: entra em subárvore que já estava congelada só na superfície", () => {
  const interno = { k: { v: 1 } };
  Object.freeze(interno);
  const o = { interno };
  congelarProfundo(o);
  assert.ok(Object.isFrozen(interno.k), "o neto do objeto 'meio congelado' também é congelado");
});

test("congelarProfundo: primitivos passam direto e ciclo vira RangeError", () => {
  assert.equal(congelarProfundo(3), 3);
  assert.equal(congelarProfundo(null), null);
  assert.equal(congelarProfundo("a"), "a");
  const a = {};
  a.eu = a;
  assert.throws(() => congelarProfundo(a), { name: "RangeError", message: /profunda demais/ });
});
