import { completarArestas as normalizarArestas } from "../../js/core/rota.js";
// js/core/preparar.js (D33), com layout e rotas falsos que seguem os contratos
// das trilhas 01 e 02, e o schema.js de verdade.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepararGrade } from "../../js/core/preparar.js";
import { corPadrao } from "../../js/core/paleta.js";
import { validarGrade, serializar } from "../../js/core/schema.js";

const LADO = 128;
const STUB = 16;

// Coluna = período; só devolve quem está no grafo e não tem posição.
function posicionar(grade) {
  const posicoes = new Map();
  let linha = 0;
  for (const [codigo, d] of Object.entries(grade.disciplinas)) {
    if (d.view.noGrafo === true && d.view.x === undefined) {
      posicoes.set(codigo, { x: d.periodo * 200, y: linha++ * 200 });
    }
  }
  return posicoes;
}

// Cria as arestas ausentes entre nós posicionados.
function completarArestas(grade) {
  for (const d of Object.values(grade.disciplinas)) {
    if (d.view.x === undefined) continue;
    for (const mae of [...d.pre, ...d.co]) {
      if (grade.disciplinas[mae].view.x === undefined) continue;
      d.view.arestas[mae] ??= { saida: "E", entrada: "W", quinas: null };
    }
  }
}

const deps = (extra = {}) => ({ posicionar, corPadrao, completarArestas, lado: LADO, stub: STUB, ...extra });

const disc = (extra = {}) => ({
  nome: "Nome", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "e", conteudo: "c", bibBasica: "bb", bibComp: "bc", pre: [], co: [], ...extra,
});

function validar(entrada) {
  const r = validarGrade(entrada);
  assert.deepEqual([r.fatais, r.descartes], [[], []]);
  return r.grade;
}

const exemplo = () => validar({
  curso: "Curso", grade: "g", periodos: 3, maximoPeriodos: 6,
  disciplinas: {
    VMA00001: disc(),
    VFI00002: disc({ periodo: 2, pre: ["VMA00001"], student: { concluida: true, media: 8 } }),
    VQI00003: disc({ periodo: 2, co: ["VFI00002"],
      view: { noGrafo: true, color: "#123456", x: 7, y: -9,
        arestas: { VFI00002: { saida: "S", entrada: "N", quinas: [[1, 2]] } } } }),
    VMD00004: disc({ tipo: "optativa", periodo: 0, pre: ["VMA00001"] }),
  },
});

const congelar = (o) => {
  if (o !== null && typeof o === "object") Object.values(o).forEach(congelar), Object.freeze(o);
  return o;
};

test("completa cor, posição e arestas só do que falta", () => {
  const { disciplinas: d } = prepararGrade(exemplo(), deps());
  assert.deepEqual(d.VMA00001.view, { noGrafo: true, arestas: {}, color: corPadrao("VMA00001"), x: 200, y: 0 });
  assert.equal(d.VFI00002.view.color, corPadrao("VFI00002"));
  assert.deepEqual([d.VFI00002.view.x, d.VFI00002.view.y], [400, 200]);
  assert.deepEqual(d.VFI00002.view.arestas, { VMA00001: { saida: "E", entrada: "W", quinas: null } });
});

test("mantém cor, posição e arestas já presentes", () => {
  const antes = exemplo().disciplinas.VQI00003.view;
  assert.deepEqual(prepararGrade(exemplo(), deps()).disciplinas.VQI00003.view, antes);
});

test("posição existente não é trocada mesmo que o layout a devolva", () => {
  const tudo = (g) => new Map(Object.keys(g.disciplinas).map((c) => [c, { x: 999, y: 999 }]));
  const { disciplinas: d } = prepararGrade(exemplo(), deps({ posicionar: tudo }));
  assert.deepEqual([d.VQI00003.view.x, d.VQI00003.view.y], [7, -9]);
  assert.equal(d.VMA00001.view.x, 999);
});

test("nó fora do grafo não ganha cor nem posição", () => {
  const tudo = (g) => new Map(Object.keys(g.disciplinas).map((c) => [c, { x: 1, y: 1 }]));
  assert.deepEqual(prepararGrade(exemplo(), deps({ posicionar: tudo })).disciplinas.VMD00004.view,
    { noGrafo: false, arestas: {} });
});

test("textos, requisitos e dados do aluno ficam intactos", () => {
  const antes = exemplo();
  const depois = prepararGrade(antes, deps());
  for (const [codigo, d] of Object.entries(depois.disciplinas)) {
    const { view: _a, ...novo } = d;
    const { view: _b, ...velho } = antes.disciplinas[codigo];
    assert.deepEqual(novo, velho);
  }
});

test("não muta a entrada", () => {
  const entrada = congelar(exemplo());
  const copia = structuredClone(entrada);
  const saida = prepararGrade(entrada, deps());
  assert.deepEqual(entrada, copia);
  assert.notEqual(saida, entrada);
  assert.notEqual(saida.disciplinas.VQI00003.view, entrada.disciplinas.VQI00003.view);
});

test("é idempotente", () => {
  const uma = prepararGrade(exemplo(), deps());
  assert.deepEqual(prepararGrade(uma, deps()), uma);
});

test("layout recebe lado e stub, já com as cores; arestas vêm depois das posições", () => {
  const chamadas = [];
  prepararGrade(exemplo(), deps({
    posicionar: (g, opcoes) => {
      chamadas.push("posicionar");
      assert.deepEqual(opcoes, { lado: LADO, stub: STUB });
      assert.ok(g.disciplinas.VMA00001.view.color);
      return posicionar(g);
    },
    completarArestas: (g, ...resto) => {
      chamadas.push("completarArestas");
      assert.equal(resto.length, 0, "sem refazer: arestas do usuário ficam");
      assert.equal(g.disciplinas.VMA00001.view.x, 200);
    },
  }));
  assert.deepEqual(chamadas, ["posicionar", "completarArestas"]);
});

test("layout que deixa um nó sem posição é erro", () => {
  for (const p of [() => new Map(), (g) => new Map([...posicionar(g)].map(([c]) => [c, { x: NaN, y: 0 }]))]) {
    assert.throws(() => prepararGrade(exemplo(), deps({ posicionar: p })), /VMA00001/);
  }
});

test("completa view e student ausentes em grade montada por código", () => {
  const grade = { disciplinas: { VMA00001: disc(), VMD00004: disc({ tipo: "optativa", periodo: 0 }) } };
  const { disciplinas: d } = prepararGrade(grade, deps());
  assert.equal(d.VMA00001.view.noGrafo, true);
  assert.equal(d.VMA00001.view.x, 200);
  assert.deepEqual(d.VMD00004.view, { noGrafo: false, arestas: {} });
  assert.deepEqual(d.VMD00004.student,
    { concluida: false, media: null, notaVs: null, cursando: false, dificuldade: null });
});

test("a saída passa pelo round-trip do schema", () => {
  const saida = prepararGrade(exemplo(), deps());
  const normalizada=structuredClone(saida); normalizarArestas(normalizada);
  assert.deepEqual(validar(serializar(saida)), normalizada);
});

test("as grades embutidas ficam preparadas e sobrevivem ao round-trip", () => {
  const base = new URL("../../data/matriz-json/", import.meta.url);
  for (const nome of ["fisica", "matematica", "quimica_bacharelado", "quimica_licenciatura", "administracao", "geografia"]) {
    const saida = prepararGrade(validar(readFileSync(new URL(`${nome}.json`, base), "utf8")), deps());
    for (const d of Object.values(saida.disciplinas)) {
      assert.ok(d.student);
      if (!d.view.noGrafo) continue;
      assert.ok(Number.isFinite(d.view.x) && Number.isFinite(d.view.y));
      assert.match(d.view.color, /^#[0-9A-F]{6}$/);
      for (const mae of [...d.pre, ...d.co]) {
        if (saida.disciplinas[mae].view.noGrafo) assert.ok(d.view.arestas[mae], `${nome}: ${mae}`);
      }
    }
    const normalizada=structuredClone(saida); normalizarArestas(normalizada);
  assert.deepEqual(validar(serializar(saida)), normalizada);
  }
});
