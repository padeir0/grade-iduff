import { test } from "node:test";
import assert from "node:assert/strict";
import { alunoPadrao, validarAluno, MEDIA_APROVACAO, MEDIA_MINIMA_VS } from "../../js/core/aluno.js";
import {
  marcarConcluida, salvarAluno, definirCor, moverNo, aplicarReorganizacao,
  dependentesDesenhados, contatosNoAlvo,
} from "../../js/core/edicao.js";

function grade() {
  return { disciplinas: {
    A: {
      tipo: "obrigatoria", pre: [], co: [],
      view: { noGrafo: true, x: 0, y: 5, color: "#FEDCBA", arestas: {} },
      student: alunoPadrao(),
    },
    B: {
      tipo: "obrigatoria", pre: ["A"], co: [],
      view: { noGrafo: true, x: 200, y: 0, color: "#FFFFFF", arestas: {
        A: { saida: "N", entrada: "S", quinas: [[10, 20], [30, 40]] },
      } },
      student: alunoPadrao(),
    },
    C: { tipo: "obrigatoria", pre: ["B"], co: [], view: { noGrafo: true, x: 400, y: 0 } },
    D: { tipo: "obrigatoria", pre: ["A"], co: [], view: { noGrafo: false } },
    E: { tipo: "optativa", pre: [], co: ["A"] },
  } };
}

test("atalho: conclusão sem nota, preserva demais campos e encerra cursando", () => {
  const g = grade();
  Object.assign(g.disciplinas.A.student, { cursando: true, dificuldade: 3 });
  assert.deepEqual(marcarConcluida(g, "A", true), { ok: true, erros: [] });
  assert.deepEqual(g.disciplinas.A.student, {
    concluida: true, cursando: false, media: null, notaVs: null, dificuldade: 3,
  });
  assert.deepEqual(validarAluno(g.disciplinas.A.student), []);
  assert.deepEqual(marcarConcluida(g, "A", false), { ok: true, erros: [] });
  assert.equal(g.disciplinas.A.student.concluida, false);
  assert.equal(g.disciplinas.A.student.cursando, false);
});

test("atalho: aceita aprovação por média e por VS sem alterar nota", () => {
  const g = grade();
  g.disciplinas.A.student.media = MEDIA_APROVACAO;
  Object.assign(g.disciplinas.B.student, { media: MEDIA_MINIMA_VS, notaVs: MEDIA_APROVACAO });
  for (const codigo of ["A", "B"]) {
    const anterior = { ...g.disciplinas[codigo].student };
    assert.equal(marcarConcluida(g, codigo, true).ok, true);
    assert.deepEqual(g.disciplinas[codigo].student, { ...anterior, concluida: true });
  }
});

test("atalho: recusa nota insuficiente sem mudar sequer cursando", () => {
  const g = grade();
  Object.assign(g.disciplinas.A.student, { media: MEDIA_MINIMA_VS, cursando: true });
  const antes = structuredClone(g);
  const r = marcarConcluida(g, "A", true);
  assert.equal(r.ok, false);
  assert.ok(r.erros.length > 0);
  assert.deepEqual(g, antes);
});

test("salvar: entradas em decimal pt-BR, valores vazios e dificuldade", () => {
  const g = grade();
  assert.equal(salvarAluno(g, "A", {
    media: " 7,25 ", notaVs: "", dificuldade: "2", concluida: true,
  }).ok, true);
  assert.deepEqual(g.disciplinas.A.student, {
    concluida: true, media: 7.25, notaVs: null, dificuldade: 2, cursando: false,
  });
  assert.equal(salvarAluno(g, "A", { media: "  ", dificuldade: "" }).ok, true);
  assert.equal(g.disciplinas.A.student.media, null);
  assert.equal(g.disciplinas.A.student.dificuldade, null);
});

test("salvar: campos omitidos e cursando são preservados, inclusive sem student", () => {
  const g = grade();
  Object.assign(g.disciplinas.B.student, { media: 8, cursando: true });
  assert.equal(salvarAluno(g, "B", { dificuldade: 1, cursando: false, extra: true }).ok, true);
  assert.deepEqual(g.disciplinas.B.student, { ...alunoPadrao(), dificuldade: 1, media: 8, cursando: true });
  assert.equal(salvarAluno(g, "C", { dificuldade: 3 }).ok, true);
  assert.deepEqual(g.disciplinas.C.student, { ...alunoPadrao(), dificuldade: 3 });
  assert.equal(salvarAluno(g, "B", { concluida: true }).ok, true);
  assert.equal(g.disciplinas.B.student.cursando, false);
});

test("salvar: todos os dados inválidos são recusados atomicamente", () => {
  const g = grade();
  const antes = structuredClone(g);
  for (const campos of [
    { media: "NaN" },
    { media: "0x8" },
    { media: "1e0" },
    { media: "10,01" },
    { media: -0.1 },
    { media: true },
    { media: Infinity },
    { media: null, notaVs: 6 },
    { media: MEDIA_APROVACAO, notaVs: 6 },
    { media: MEDIA_MINIMA_VS - 1, notaVs: 6 },
    { media: MEDIA_MINIMA_VS, notaVs: 0, concluida: true },
    { dificuldade: 4 },
    { concluida: "true" },
  ]) {
    const resultado = salvarAluno(g, "A", campos);
    assert.equal(resultado.ok, false, JSON.stringify(campos));
    assert.ok(resultado.erros.length);
    assert.deepEqual(g, antes);
  }
  const r = salvarAluno(g, "C", { media: -1, dificuldade: 5 });
  assert.equal(r.erros.length, 2);
  assert.equal(g.disciplinas.C.student, undefined);
});

test("cor: usa normalizador injetado e preserva dados do aluno e geometria", () => {
  const g = grade();
  const antes = structuredClone(g);
  let chamada;
  definirCor(g, "A", "#aabbcc", { normalizarCor: (c) => {
    chamada = c;
    return "#AABBCC";
  } });
  assert.equal(chamada, "#aabbcc");
  antes.disciplinas.A.view.color = "#AABBCC";
  assert.deepEqual(g, antes);
  assert.throws(() => definirCor(g, "A", "erro", { normalizarCor: () => null }), TypeError);
  assert.deepEqual(g, antes);
});

test("mover: livre sobre outro nó, sem tocar nas faces e quinas", () => {
  const g = grade();
  const antes = structuredClone(g);
  moverNo(g, "A", { x: 200, y: 0 });
  antes.disciplinas.A.view.x = 200;
  antes.disciplinas.A.view.y = 0;
  assert.deepEqual(g, antes);
  assert.throws(() => moverNo(g, "A", { x: Infinity, y: 7 }), TypeError);
  assert.deepEqual(g, antes);
});

test("reorganizar: posições gravadas antes de completar e refazer todas as arestas", () => {
  const g = grade();
  const posicoes = new Map([["A", { x: 1, y: 2 }], ["B", { x: 3, y: 4 }]]);
  const antes = structuredClone(g);
  let chamadas = 0;
  aplicarReorganizacao(g, posicoes, { completarArestas: (rascunho, opcoes) => {
    chamadas++;
    assert.equal(rascunho, g);
    assert.deepEqual(opcoes, { refazer: true });
    for (const [codigo, { x, y }] of posicoes) {
      assert.equal(g.disciplinas[codigo].view.x, x);
      assert.equal(g.disciplinas[codigo].view.y, y);
    }
    g.disciplinas.B.view.arestas.A = { saida: "E", entrada: "W", quinas: null };
  } });
  assert.equal(chamadas, 1);
  for (const [codigo, p] of posicoes) Object.assign(antes.disciplinas[codigo].view, p);
  antes.disciplinas.B.view.arestas.A = { saida: "E", entrada: "W", quinas: null };
  assert.deepEqual(g, antes);
});

test("reorganizar: posição inválida não causa edição parcial nem chama roteador", () => {
  const g = grade();
  const antes = structuredClone(g);
  const deps = { completarArestas: () => assert.fail("não deveria chamar") };
  assert.throws(() => aplicarReorganizacao(g, new Map([
    ["A", { x: 1, y: 2 }], ["B", { x: 3, y: NaN }],
  ]), deps), TypeError);
  assert.throws(() => aplicarReorganizacao(g, new Map([
    ["A", { x: 1, y: 2 }], ["Z", { x: 3, y: 4 }],
  ]), deps), TypeError);
  assert.deepEqual(g, antes);
});

test("códigos inexistentes, inclusive propriedades herdadas, não são editados", () => {
  const g = grade();
  for (const codigo of ["Z", "constructor", "__proto__"]) {
    assert.throws(() => salvarAluno(g, codigo, {}), TypeError);
    assert.throws(() => moverNo(g, codigo, { x: 0, y: 0 }), TypeError);
  }
});

test("aviso: descendentes transitivos presentes, não co-requisitos nem removidos", () => {
  const g = grade();
  assert.deepEqual(new Set(dependentesDesenhados(g, "A")), new Set(["B", "C"]));
  assert.deepEqual(dependentesDesenhados(g, "C"), []);
  delete g.disciplinas.C.view;
  assert.deepEqual(new Set(dependentesDesenhados(g, "A")), new Set(["B", "C"]));
});

test("contatos: quadrado de tela, todos os sobrepostos, inclusive na borda", () => {
  const contatos = [
    { id: "a", x: 0, y: 0 }, { id: "b", x: 0, y: 0 },
    { id: "c", x: 22, y: 22 }, { id: "d", x: 22.01, y: 0 },
  ];
  const antes = structuredClone(contatos);
  const ids = (zoom) => contatosNoAlvo(contatos, { x: 0, y: 0 }, zoom).map((c) => c.id);
  assert.deepEqual(ids(1), ["a", "b", "c"]);
  assert.deepEqual(ids(2), ["a", "b"]);
  assert.deepEqual(ids(0.5), ["a", "b", "c", "d"]);
  assert.deepEqual(contatos, antes);
  assert.deepEqual(contatosNoAlvo(contatos, { x: 100, y: 0 }, 1), []);
});
