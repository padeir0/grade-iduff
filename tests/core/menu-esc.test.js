// js/core/menu-esc.js: a pilha de camadas que reagem ao Esc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarPilhaEsc, PRIORIDADE_LEGENDA, PRIORIDADE_POPOVER, PRIORIDADE_MENSAGEM } from "../../js/core/menu-esc.js";

test("prioridades: legenda < popover < mensagem", () => {
  assert.ok(PRIORIDADE_LEGENDA < PRIORIDADE_POPOVER);
  assert.ok(PRIORIDADE_POPOVER < PRIORIDADE_MENSAGEM);
});

test("pilha vazia: tratar devolve false", () => {
  const p = criarPilhaEsc();
  assert.equal(p.tratar(), false);
  assert.equal(p.tamanho, 0);
});

test("a camada de maior prioridade trata, mesmo registrada ANTES", () => {
  const p = criarPilhaEsc();
  const chamadas = [];
  p.registrar(PRIORIDADE_MENSAGEM, () => chamadas.push("mensagem"));
  p.registrar(PRIORIDADE_POPOVER, () => chamadas.push("popover"));
  assert.equal(p.tratar(), true);
  assert.deepEqual(chamadas, ["mensagem"]);
  assert.equal(p.tratar(), true);
  assert.deepEqual(chamadas, ["mensagem", "popover"]);
  assert.equal(p.tratar(), false);
});

test("mesma prioridade: vence quem registrou por último", () => {
  const p = criarPilhaEsc();
  const chamadas = [];
  p.registrar(20, () => chamadas.push("a"));
  p.registrar(20, () => chamadas.push("b"));
  p.registrar(20, () => chamadas.push("c"));
  p.tratar();
  p.tratar();
  p.tratar();
  assert.deepEqual(chamadas, ["c", "b", "a"]);
});

test("só UMA camada trata por Esc", () => {
  const p = criarPilhaEsc();
  let n = 0;
  p.registrar(1, () => n++);
  p.registrar(1, () => n++);
  p.tratar();
  assert.equal(n, 1);
  assert.equal(p.tamanho, 1);
});

test("o remover devolvido tira a camada e é idempotente", () => {
  const p = criarPilhaEsc();
  let n = 0;
  const remover = p.registrar(5, () => n++);
  remover();
  remover();
  assert.equal(p.tamanho, 0);
  assert.equal(p.tratar(), false);
  assert.equal(n, 0);
});

test("remover uma camada não afeta as outras", () => {
  const p = criarPilhaEsc();
  const chamadas = [];
  p.registrar(1, () => chamadas.push("a"));
  const remB = p.registrar(1, () => chamadas.push("b"));
  p.registrar(1, () => chamadas.push("c"));
  remB();
  p.tratar();
  p.tratar();
  assert.deepEqual(chamadas, ["c", "a"]);
});

test("a camada se fecha (remove) dentro do próprio aoEsc sem quebrar nada", () => {
  const p = criarPilhaEsc();
  let remover;
  remover = p.registrar(1, () => remover());
  assert.equal(p.tratar(), true);
  assert.equal(p.tamanho, 0);
});

test("uma camada que lança sai da pilha: o Esc seguinte não fica preso nela", () => {
  const p = criarPilhaEsc();
  let n = 0;
  p.registrar(1, () => n++);
  p.registrar(2, () => { throw new Error("falhou"); });
  assert.throws(() => p.tratar(), /falhou/);
  assert.equal(p.tamanho, 1);
  assert.equal(p.tratar(), true);
  assert.equal(n, 1);
});

test("argumentos inválidos lançam TypeError", () => {
  const p = criarPilhaEsc();
  assert.throws(() => p.registrar("1", () => {}), TypeError);
  assert.throws(() => p.registrar(1, null), TypeError);
});
