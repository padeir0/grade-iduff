import { test } from "node:test";
import assert from "node:assert/strict";
import {
  GRADES_EXEMPLO, carregarExemplo, escolherExemplo, posicaoDeslocada,
  planejarQuina, removerNoExemplo,
} from "../../js/core/tutorial-cenario.js";

test("Matemática tem prioridade e sucesso interrompe as tentativas", async () => {
  const vistos = [];
  const r = await carregarExemplo(async (arquivo) => {
    vistos.push(arquivo);
    return { ok: true };
  });
  assert.deepEqual(vistos, ["matematica.json"]);
  assert.deepEqual(r, { arquivo: "matematica.json", falhas: [] });
});

test("falha explícita e exceção tentam Física e depois Química", async () => {
  const vistos = [];
  const r = await carregarExemplo(async (arquivo) => {
    vistos.push(arquivo);
    if (arquivo === "matematica.json") return { ok: false };
    if (arquivo === "fisica.json") throw new Error("rede");
    return { ok: true };
  });
  assert.deepEqual(vistos, ["matematica.json", "fisica.json", "quimica_bacharelado.json"]);
  assert.deepEqual(r, { arquivo: "quimica_bacharelado.json", falhas: vistos.slice(0, 2) });
});

test("todas as falhas devolvem resultado sem grade, inclusive licenciatura", async () => {
  const vistos = [];
  const r = await carregarExemplo(async (a) => { vistos.push(a); return { ok: false }; });
  assert.deepEqual(vistos, GRADES_EXEMPLO);
  assert.deepEqual(r, { arquivo: null, falhas: [...GRADES_EXEMPLO] });
});

const no = (x, y, e = {}) => ({ view: { x, y, noGrafo: true, arestas: {}, ...e } });
const grade = () => ({
  disciplinas: {
    A: no(0, 0),
    B: no(0, 128),
    C: no(256, 0),
    D: no(0, -128),
    E: no(0, 256, { noGrafo: false }),
  },
});

test("escolhe pré entre nós desenhados, co como fallback e nó sozinho se necessário", () => {
  const g = grade();
  const rotas = new Map([
    ["E:A", { tipo: "pre", filho: "E", mae: "A" }],
    ["B:C", { tipo: "co", filho: "B", mae: "C" }],
    ["C:A", { tipo: "pre", filho: "C", mae: "A" }],
  ]);
  assert.deepEqual(escolherExemplo(g, rotas), { codigo: "C", mae: "A" });
  rotas.delete("C:A");
  assert.deepEqual(escolherExemplo(g, rotas), { codigo: "B", mae: "C" });
  assert.deepEqual(escolherExemplo(g, new Map()), { codigo: "A", mae: null });
  assert.deepEqual(escolherExemplo(null, null), { codigo: null, mae: null });
});

test("movimento livre ignora nós fora do grafo e não muta a grade", () => {
  const g = grade();
  const original = structuredClone(g);
  assert.deepEqual(posicaoDeslocada(g, "A", 128), { x: 0, y: 256 });
  assert.deepEqual(g, original);
  assert.throws(() => posicaoDeslocada(g, "A", 0), RangeError);
});

test("quina usa segmento interior mais longo e desvia perpendicularmente", () => {
  const vertical = [[0, 0], [16, 0], [16, 200], [80, 200], [90, 200]];
  const horizontal = [[0, 0], [0, 16], [300, 16], [300, 24]];
  assert.deepEqual(planejarQuina(vertical, 32), {
    origem: { x: 16, y: 100 }, destino: { x: 48, y: 100 },
  });
  assert.deepEqual(planejarQuina(horizontal, 32), {
    origem: { x: 150, y: 16 }, destino: { x: 150, y: 48 },
  });
  assert.deepEqual(planejarQuina([[0, 0], [40, 0]], 8), {
    origem: { x: 20, y: 0 }, destino: { x: 20, y: 8 },
  });
});

test("remoção apaga apenas geometria do nó e das arestas incidentes; é idempotente", () => {
  const g = grade();
  const { A, B, C } = g.disciplinas;
  A.nome = "Disciplina";
  A.student = { concluida: true, media: 8 };
  A.pre = ["C"];
  A.view.color = "#123456";
  A.view.arestas.C = { entrada: "N" };
  B.pre = ["A", "C"];
  B.view.arestas.A = { entrada: "S" };
  B.view.arestas.C = { entrada: "W" };
  C.co = ["A"];
  C.view.arestas.A = { entrada: "E" };
  removerNoExemplo(g, "A");
  assert.deepEqual(A, {
    nome: "Disciplina", student: { concluida: true, media: 8 }, pre: ["C"],
    view: { noGrafo: false, arestas: {}, color: "#123456" },
  });
  assert.deepEqual(B.pre, ["A", "C"]);
  assert.deepEqual(B.view.arestas, { C: { entrada: "W" } });
  assert.deepEqual(C.co, ["A"]);
  assert.deepEqual(C.view.arestas, {});
  const original = structuredClone(g);
  removerNoExemplo(g, "A");
  removerNoExemplo(g, "X");
  assert.deepEqual(g, original);
});
