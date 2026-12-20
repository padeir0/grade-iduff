import { completarArestas } from "../../js/core/rota.js";
// Grupos 1 e 2 da spec (§8): js/core/schema.js (`validarGrade`, normalização,
// `serializar`, `nomeArquivo`). Sem arquivos, sem PDF, sem rede.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITE_MENSAGENS,
  validarGrade,
  serializar,
  nomeArquivo,
} from "../../js/core/schema.js";
import {
  MEDIA_APROVACAO,
  MEDIA_MINIMA_VS,
  CAMPOS_ALUNO,
  alunoPadrao,
} from "../../js/core/aluno.js";

// ---------- fixtures ----------

const codigo = (n) => `AAA${String(n).padStart(5, "0")}`;
const [A, B, C, D] = [1, 2, 3, 4].map(codigo);

// Uma disciplina válida, mínima; `extra` sobrescreve.
const disc = (extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});
const grade = (disciplinas, extra = {}) => ({
  curso: "Curso", grade: "1.2.3", periodos: 8, maximoPeriodos: 12, disciplinas, ...extra,
});
const umaDisciplina = (extra) => grade({ [A]: disc(extra) });

// O exemplo de spec §3.1, copiado sem alteração (inclusive os "[…]" dos textos,
// que são texto comum). Sozinho ele é INVÁLIDO: o `pre` aponta para duas
// disciplinas que não estão em `disciplinas`. Por isso o teste de aceitação usa
// `EXEMPLO_3_1` (D28: o exemplo mais duas disciplinas mínimas).
const VFI00056 = {
  nome: "Introdução à Computação Científica",
  tipo: "obrigatoria",
  periodo: 3,
  cargaHoraria: 30,
  cargaHorariaMinima: 0,
  ementa: "1. APROFUNDAMENTO AO SISTEMA OPERACIONAL LINUX 2. INTRODUÇÃO AO LATEX 3. VISUALIZAÇÃO E TRATAMENTO DE DADOS 4. PACOTES DE COMPUTAÇÃO SIMBÓLICA 5. SOLUÇÕES NUMÉRICAS PROGRAMANDO APLICAÇÕES SIMPLES",
  conteudo: "1. SISTEMA OPERACIONAL LINUX 1.1 VERSÕES DO SISTEMA LINUX 1.2 COMANDOS BÁSICOS PARA MANIPULAÇÃO DE ARQUIVOS […] 5.3 ANÁLISE DE RESULTADOS USANDO O CONTEÚDO DO ITEM 3.",
  bibBasica: "1. MOTA FILHO J. E.. DESCOBRINDO O LINUX ENTENDA O SISTEMA OPERACIONAL GNU/LINUX. NOVATEC 2007 2. P. M. C. OLIVEIRA S. M. M. OLIVEIRA FÍSICA EM COMPUTADORES ED. LIVRARIA DA FÍSICA 2010 3. LATEX WIKIBOOKS 2016.",
  bibComp: "1. FARIN GERALD HANSFORD DIANNE. MATHEMATICAL PRINCIPLES FOR SCIENTIFIC COMPUTING AND VISUALIZATION. WELLESLEY A. K. PETERS C2008. […] 5. GODUNOV ALEXANDER KLEIN ANDI INTRODUCTORY COMPUTATIONAL PHYSICS CAMBRIDGE UNIVERSITY 2010",
  pre: ["VFI00053", "VMA00010"],
  co: [],
  view: {
    noGrafo: true,
    color: "#FFFFFF",
    x: 640,
    y: 220,
    arestas: {
      VFI00053: { saida: "E", entrada: "W", quinas: null },
      VMA00010: { saida: "E", entrada: "W", quinas: [[580, 90], [580, 220]] },
    },
  },
  student: { concluida: true, media: 8.8, notaVs: null, cursando: false, dificuldade: 2 },
};
const EXEMPLO_3_1_LITERAL = {
  curso: "Matemática Computacional",
  grade: "77.01.003",
  periodos: 8,
  maximoPeriodos: 12,
  disciplinas: { VFI00056 },
};
const EXEMPLO_3_1 = {
  ...EXEMPLO_3_1_LITERAL,
  disciplinas: {
    VFI00053: disc({ nome: "Pré-requisito 1", periodo: 1 }),
    VMA00010: disc({ nome: "Pré-requisito 2", periodo: 2 }),
    VFI00056,
  },
};

// Trecho de spec §3.1 com co-requisito (Física): a experimental declara a teoria.
const VFI00006 = {
  nome: "Física Experimental II", tipo: "obrigatoria", periodo: 3, cargaHoraria: 30,
  cargaHorariaMinima: 0, ementa: "", conteudo: "", bibBasica: "", bibComp: "",
  pre: [], co: ["VFI00005"],
  view: { noGrafo: true, color: "#C6E2FF", x: 640, y: 380,
    arestas: { VFI00005: { saida: "S", entrada: "N", quinas: null } } },
};

const congelar = (o) => {
  if (o !== null && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(congelar);
  }
  return o;
};

// Valida e exige sucesso, devolvendo a grade normalizada.
function aceita(entrada) {
  const r = validarGrade(entrada);
  assert.deepEqual(r.fatais, [], "não deveria haver fatais");
  assert.ok(r.grade, "grade deveria existir");
  return r;
}

// Valida e exige falha, conferindo que ALGUMA mensagem fatal casa com `padrao`.
function recusa(entrada, padrao) {
  const r = validarGrade(entrada);
  assert.equal(r.grade, null, "grade deveria ser null");
  assert.ok(r.fatais.length > 0, "deveria haver fatais");
  assert.ok(r.fatais.some((m) => padrao.test(m)),
    `nenhum fatal casa com ${padrao}:\n${r.fatais.join("\n")}`);
  return r;
}

// ================= Grupo 1: validarGrade =================

test("aceita o exemplo de spec §3.1 (completado com as duas disciplinas que ele referencia)", () => {
  const r = aceita(EXEMPLO_3_1);
  assert.deepEqual(r.descartes, []);
  assert.equal(r.studentDescartado, false);
  // A disciplina do exemplo sai igual à de entrada, campo por campo.
  assert.deepEqual(r.grade.disciplinas.VFI00056, VFI00056);
  // As duas que a completam ganham os defaults.
  assert.deepEqual(r.grade.disciplinas.VFI00053.student, alunoPadrao());
  assert.deepEqual(r.grade.disciplinas.VFI00053.view, { noGrafo: true, arestas: {} });
  assert.equal(r.grade.curso, "Matemática Computacional");
  assert.equal(r.grade.maximoPeriodos, 12);
});

test("o exemplo de spec §3.1, sozinho, é recusado exatamente por seus dois `pre` inexistentes", () => {
  const r = recusa(EXEMPLO_3_1_LITERAL, /VFI00053 não existe/);
  assert.equal(r.fatais.length, 2);
  assert.match(r.fatais[1], /VMA00010 não existe/);
});

test("aceita o trecho com co-requisito de spec §3.1 (Física Experimental II → teoria)", () => {
  const r = aceita(grade({
    VFI00005: disc({ nome: "Física II" }),
    VFI00006,
  }));
  assert.deepEqual(r.grade.disciplinas.VFI00006.co, ["VFI00005"]);
  assert.deepEqual(r.grade.disciplinas.VFI00006.view, VFI00006.view);
});

test("aceita texto JSON, com ou sem BOM, e objeto", () => {
  const texto = JSON.stringify(umaDisciplina());
  assert.deepEqual(aceita(texto).grade, aceita(umaDisciplina()).grade);
  assert.deepEqual(aceita(`﻿${texto}`).grade, aceita(texto).grade);
});

// ---------- erros fatais: raiz ----------

test("fatal: JSON inválido, raiz que não é objeto", () => {
  recusa("{ não é json", /JSON inválido/);
  recusa("", /JSON inválido/);
  for (const raiz of ["[]", "null", "3", '"texto"']) recusa(raiz, /raiz deve ser um objeto/);
  recusa(undefined, /raiz deve ser um objeto/);
});

test("fatal: curso, grade, periodos e maximoPeriodos", () => {
  const com = (extra) => umaDisciplina() && { ...umaDisciplina(), ...extra };
  recusa(com({ curso: "" }), /curso: não pode ser vazio/);
  recusa(com({ curso: "   " }), /curso: não pode ser vazio/);
  recusa(com({ curso: undefined }), /curso: esperado texto/);
  recusa(com({ curso: 3 }), /curso: esperado texto/);
  recusa(com({ grade: undefined }), /grade: esperado texto/);
  recusa(com({ grade: 77 }), /grade: esperado texto/);
  for (const ruim of [0, -1, 1.5, "8", null, undefined]) {
    recusa(com({ periodos: ruim }), /periodos: esperado inteiro ≥ 1/);
  }
  recusa(com({ maximoPeriodos: 7 }), /maximoPeriodos: esperado inteiro ≥ 8/);
  recusa(com({ maximoPeriodos: undefined }), /maximoPeriodos: esperado inteiro/);
  aceita(com({ maximoPeriodos: 8 })); // igual a periodos é permitido
});

test("fatal: disciplinas ausente, vazia ou do tipo errado", () => {
  recusa({ ...umaDisciplina(), disciplinas: undefined }, /disciplinas: esperado objeto não vazio, veio ausente/);
  recusa({ ...umaDisciplina(), disciplinas: {} }, /objeto vazio/);
  recusa({ ...umaDisciplina(), disciplinas: [] }, /disciplinas: esperado objeto/);
  recusa({ ...umaDisciplina(), disciplinas: "x" }, /disciplinas: esperado objeto/);
});

// ---------- erros fatais: disciplina ----------

test("fatal: código fora do padrão e disciplina que não é objeto", () => {
  for (const ruim of ["abc", "AAA0001", "AAA000001", "aaa00001", "AA100001", "AAA0000A", "AAA00001\n"]) {
    recusa({ ...umaDisciplina(), disciplinas: { [A]: disc(), [ruim]: disc() } }, /código fora do padrão/);
  }
  recusa(grade({ [A]: null }), new RegExp(`disciplinas.${A}: esperado objeto`));
  recusa(grade({ [A]: [] }), /esperado objeto/);
});

test("fatal: nome e tipo", () => {
  recusa(umaDisciplina({ nome: undefined }), /nome: esperado texto/);
  recusa(umaDisciplina({ nome: 7 }), /nome: esperado texto/);
  aceita(umaDisciplina({ nome: "" })); // só `curso` exige texto não vazio
  for (const ruim of ["Obrigatoria", "opcional", "", null, undefined, 1]) {
    recusa(umaDisciplina({ tipo: ruim }), /tipo: esperado obrigatoria, optativa, eletiva/);
  }
});

test("fatal: periodo incoerente com o tipo", () => {
  recusa(umaDisciplina({ periodo: 0 }), /obrigatória deve ter periodo entre 1 e 8/);
  recusa(umaDisciplina({ periodo: 9 }), /obrigatória deve ter periodo entre 1 e 8/);
  aceita(umaDisciplina({ periodo: 1 }));
  aceita(umaDisciplina({ periodo: 8 }));
  recusa(umaDisciplina({ tipo: "optativa", periodo: 1 }), /optativa não é periodizada e deve ter periodo 0/);
  recusa(umaDisciplina({ tipo: "eletiva", periodo: 3 }), /eletiva não é periodizada/);
  aceita(umaDisciplina({ tipo: "optativa", periodo: 0 }));
  aceita(umaDisciplina({ tipo: "eletiva", periodo: 0 }));
  for (const ruim of [-1, 1.5, "1", null, undefined]) recusa(umaDisciplina({ periodo: ruim }), /periodo: esperado inteiro/);
});

test("fatal: cargaHoraria e cargaHorariaMinima (ausente, negativa, fração, tipo errado)", () => {
  for (const campo of ["cargaHoraria", "cargaHorariaMinima"]) {
    aceita(umaDisciplina({ [campo]: 0 }));
    for (const ruim of [undefined, -1, 0.5, 10.1, "60", null, NaN, Infinity]) {
      recusa(umaDisciplina({ [campo]: ruim }), new RegExp(`${campo}: esperado inteiro ≥ 0`));
    }
  }
});

test("fatal: ementa, conteudo, bibBasica e bibComp ausentes ou de tipo errado (inclusive lista)", () => {
  for (const campo of ["ementa", "conteudo", "bibBasica", "bibComp"]) {
    aceita(umaDisciplina({ [campo]: "" }));
    for (const ruim of [undefined, null, 3, ["1. Livro", "2. Outro"], {}]) {
      recusa(umaDisciplina({ [campo]: ruim }), new RegExp(`${campo}: esperado texto`));
    }
  }
});

test("fatal: formato antigo, em qualquer das três formas, com mensagem própria", () => {
  const antiga = (extra) => ({ nome: "X", periodo: 1, cargaHoraria: 60, ...extra });
  // a raiz é o mapa código → disciplina
  const r1 = recusa({ [A]: antiga({ prerequisitos: [] }) }, /formato antigo.*prerequisitos/);
  assert.equal(r1.fatais.length, 1);
  // novo na raiz, antigo nas disciplinas
  recusa(grade({ [A]: antiga({ prerequisitos: [] }) }), /formato antigo.*prerequisitos/);
  // descricao e bibliografia no lugar dos quatro textos
  const semTextos = disc();
  for (const campo of ["ementa", "conteudo", "bibBasica", "bibComp"]) delete semTextos[campo];
  recusa(grade({ [A]: { ...semTextos, descricao: "x", bibliografia: ["a"] } }), /formato antigo.*descricao, bibliografia/);
  // texto JSON
  recusa(JSON.stringify({ [A]: antiga({ prerequisitos: [] }) }), /formato antigo/);
});

test("campo antigo ao lado do substituto é só campo desconhecido (descarte), não formato antigo", () => {
  const r = aceita(umaDisciplina({ descricao: "sobra", prerequisitos: [] }));
  assert.deepEqual(r.descartes.sort(), [
    `disciplinas.${A}.descricao: campo desconhecido, descartado`,
    `disciplinas.${A}.prerequisitos: campo desconhecido, descartado`,
  ]);
});

// ---------- erros fatais: requisitos ----------

test("fatal: pre e co com formato errado, código fora do padrão ou inexistente", () => {
  recusa(umaDisciplina({ pre: undefined }), /pre: esperado lista de códigos/);
  recusa(umaDisciplina({ co: undefined }), /co: esperado lista de códigos/);
  recusa(umaDisciplina({ pre: "AAA00002" }), /pre: esperado lista de códigos, veio texto/);
  recusa(umaDisciplina({ pre: [3] }), /pre\[0\]: código fora do padrão/);
  recusa(umaDisciplina({ co: ["abc"] }), /co\[0\]: código fora do padrão/);
  recusa(umaDisciplina({ pre: [B] }), new RegExp(`pre\\[0\\]: ${B} não existe`));
  recusa(umaDisciplina({ co: [B] }), new RegExp(`co\\[0\\]: ${B} não existe`));
});

test("fatal: auto-referência em pre e em co", () => {
  recusa(umaDisciplina({ pre: [A] }), /pre\[0\]: .* não pode exigir a si mesma/);
  recusa(umaDisciplina({ co: [A] }), /co\[0\]: .* não pode exigir a si mesma/);
});

test("fatal: o mesmo código em pre e em co da mesma disciplina", () => {
  recusa(grade({ [A]: disc({ pre: [B], co: [B] }), [B]: disc() }), /aparece em pre e em co/);
});

test("fatal: ciclo em pre, com o caminho na mensagem", () => {
  const g = grade({ [A]: disc({ pre: [B] }), [B]: disc({ pre: [C] }), [C]: disc({ pre: [A] }) });
  recusa(g, new RegExp(`ciclo em pre: ${A} → ${B} → ${C} → ${A}`));
});

test("fatal: co incompatível com pre (A co B, mas A é pré-requisito de B), direto e indireto", () => {
  recusa(grade({ [A]: disc({ co: [B] }), [B]: disc({ pre: [A] }) }),
    new RegExp(`${B} não pode ser co-requisito de ${A}`));
  const indireto = grade({
    [A]: disc({ co: [C] }), [B]: disc({ pre: [A] }), [C]: disc({ pre: [B] }),
  });
  recusa(indireto, new RegExp(`${C} → ${B} → ${A}`));
});

test("fatal: ciclo misto de pre e co (a regra geral, D27), que as duas regras da spec não pegam", () => {
  // A co B, B co C, C pre A
  const g = grade({ [A]: disc({ co: [B] }), [B]: disc({ co: [C] }), [C]: disc({ pre: [A] }) });
  const r = recusa(g, /requisitos impossíveis/);
  assert.equal(r.fatais.length, 1);
  assert.match(r.fatais[0], new RegExp(`${C} -pre-> ${A} -co-> ${B} -co-> ${C}`));
  // X pre Y, Y co Z, Z co X
  recusa(grade({ [A]: disc({ pre: [B] }), [B]: disc({ co: [C] }), [C]: disc({ co: [A] }) }),
    /requisitos impossíveis/);
});

test("aceita: co mútuo, ciclos só de co, e co para um ancestral indireto", () => {
  aceita(grade({ [A]: disc({ co: [B] }), [B]: disc({ co: [A] }) }));
  aceita(grade({ [A]: disc({ co: [B] }), [B]: disc({ co: [C] }), [C]: disc({ co: [A] }) }));
  // B é ancestral de A (A pre C, C pre B) e A também o declara como co: redundante mas legítimo.
  aceita(grade({ [A]: disc({ pre: [C], co: [B] }), [B]: disc(), [C]: disc({ pre: [B] }) }));
  // co mútuo com pre fora do par
  aceita(grade({ [A]: disc({ co: [B], pre: [C] }), [B]: disc({ co: [A], pre: [C] }), [C]: disc() }));
});

test("grafo: defeitos de campo e de grafo aparecem juntos, e o grafo não repete a auto-referência", () => {
  const g = grade({
    [A]: disc({ pre: [A], cargaHoraria: -1 }),   // auto-referência + CH inválida
    [B]: disc({ pre: [C] }), [C]: disc({ pre: [B] }), // ciclo
  });
  const r = validarGrade(g);
  assert.equal(r.grade, null);
  assert.ok(r.fatais.some((m) => /cargaHoraria/.test(m)));
  assert.ok(r.fatais.some((m) => /não pode exigir a si mesma/.test(m)));
  assert.ok(r.fatais.some((m) => /ciclo em pre: .*→/.test(m)));
  assert.equal(r.fatais.filter((m) => /ciclo em pre: A+00001 → A+00001/.test(m)).length, 0);
});

// ---------- teto de mensagens ----------

test("as listas têm teto, com a contagem do que ficou de fora", () => {
  const disciplinas = {};
  for (let i = 1; i <= LIMITE_MENSAGENS + 30; i++) disciplinas[codigo(i)] = disc({ nome: 1 });
  const r = validarGrade(grade(disciplinas));
  assert.equal(r.grade, null);
  assert.equal(r.fatais.length, LIMITE_MENSAGENS + 1);
  assert.equal(r.fatais[LIMITE_MENSAGENS], "… e mais 30 mensagem(ns) não mostrada(s)");

  const comSobras = {};
  for (let i = 1; i <= LIMITE_MENSAGENS + 5; i++) comSobras[codigo(i)] = disc({ sobra: i });
  const d = aceita(grade(comSobras)).descartes;
  assert.equal(d.length, LIMITE_MENSAGENS + 1);
  assert.match(d[LIMITE_MENSAGENS], /… e mais 5 mensagem/);
});

// ---------- descartes ----------

test("descarta campo desconhecido em qualquer nível, avisando o caminho", () => {
  const r = aceita({
    ...grade({
      [A]: disc({
        extra: 1,
        view: { noGrafo: true, x: 1, y: 2, nome: "x", arestas: {} },
        student: { vs: true },
      }),
    }),
    sobra: true,
  });
  assert.deepEqual(r.descartes, [
    "sobra: campo desconhecido, descartado",
    `disciplinas.${A}.extra: campo desconhecido, descartado`,
    `disciplinas.${A}.view.nome: campo desconhecido, descartado`,
    `disciplinas.${A}.student.vs: campo desconhecido, descartado`,
  ]);
  // e a saída realmente não os tem
  assert.deepEqual(Object.keys(r.grade), ["curso", "grade", "periodos", "maximoPeriodos", "disciplinas"]);
  assert.equal(Object.hasOwn(r.grade.disciplinas[A], "extra"), false);
});

test("descarta campo desconhecido dentro de uma aresta", () => {
  const r = aceita(grade({
    [A]: disc(),
    [B]: disc({ pre: [A], view: { arestas: { [A]: { saida: "E", entrada: "W", quinas: null, cor: "x" } } } }),
  }));
  assert.deepEqual(r.descartes, [`disciplinas.${B}.view.arestas.${A}.cor: campo desconhecido, descartado`]);
});

test("código repetido em pre ou co é descartado com aviso, não é fatal", () => {
  const r = aceita(grade({ [A]: disc(), [B]: disc({ pre: [A, A], co: [] }) }));
  assert.deepEqual(r.grade.disciplinas[B].pre, [A]);
  assert.match(r.descartes[0], new RegExp(`pre\\[1\\]: ${A} repetido`));
});

// ---------- student ----------

test("student inválido em UMA disciplina descarta o student de TODAS, com registro", () => {
  const ruim = { concluida: true, media: MEDIA_APROVACAO - 1 };
  const bom = { concluida: true, media: 9, dificuldade: 3 };
  const r = aceita(grade({ [A]: disc({ student: bom }), [B]: disc({ student: ruim }), [C]: disc() }));
  assert.equal(r.studentDescartado, true);
  for (const c of [A, B, C]) assert.deepEqual(r.grade.disciplinas[c].student, alunoPadrao());
  assert.match(r.descartes[0], /TODAS as disciplinas/);
  assert.ok(r.descartes.some((m) => m.startsWith(`disciplinas.${B}.student: concluida com nota`)));
  // O descarte do student não derruba o resto dos dados.
  assert.equal(r.grade.disciplinas[A].nome, "Disciplina");
});

test("student: cada regra de spec §3.4 vale na importação", () => {
  const ruins = [
    { concluida: "sim" },
    { media: 11 },
    { media: -1 },
    { notaVs: MEDIA_APROVACAO },                                  // VS sem média
    { media: MEDIA_MINIMA_VS - 1, notaVs: MEDIA_APROVACAO },      // média baixa demais
    { concluida: true, cursando: true },
    { dificuldade: 4 },
    null,
    "texto",
    [],
  ];
  for (const student of ruins) {
    const r = aceita(umaDisciplina({ student }));
    assert.equal(r.studentDescartado, true, JSON.stringify(student));
  }
});

test("student parcial é completado; ausente vira o padrão; descarte não é acionado", () => {
  const r = aceita(grade({ [A]: disc({ student: { concluida: true } }), [B]: disc() }));
  assert.equal(r.studentDescartado, false);
  assert.deepEqual(r.grade.disciplinas[A].student,
    { concluida: true, media: null, notaVs: null, cursando: false, dificuldade: null });
  assert.deepEqual(r.grade.disciplinas[B].student, alunoPadrao());
  assert.deepEqual(Object.keys(r.grade.disciplinas[A].student), CAMPOS_ALUNO);
});

// ---------- view ----------

test("view ausente: obrigatória entra no grafo, optativa e eletiva não; nada de posição, cor ou faces", () => {
  const r = aceita(grade({
    [A]: disc(),
    [B]: disc({ tipo: "optativa", periodo: 0 }),
    [C]: disc({ tipo: "eletiva", periodo: 0 }),
  }));
  assert.deepEqual(r.grade.disciplinas[A].view, { noGrafo: true, arestas: {} });
  assert.deepEqual(r.grade.disciplinas[B].view, { noGrafo: false, arestas: {} });
  assert.deepEqual(r.grade.disciplinas[C].view, { noGrafo: false, arestas: {} });
});

test("view sem noGrafo: a mesma regra por tipo, mantendo o resto", () => {
  const r = aceita(grade({
    [A]: disc({ view: { color: "#c6e2ff", x: 1, y: 2 } }),
    [B]: disc({ tipo: "optativa", periodo: 0, view: { color: "#C6E2FF", x: 3, y: 4 } }),
  }));
  assert.deepEqual(r.grade.disciplinas[A].view, { noGrafo: true, color: "#C6E2FF", x: 1, y: 2, arestas: {} });
  // optativa sem noGrafo é false mesmo com posição: quem a traz ao grafo é o usuário (spec §3.6)
  assert.equal(r.grade.disciplinas[B].view.noGrafo, false);
  assert.equal(r.grade.disciplinas[B].view.x, 3);
});

test("view: noGrafo=true sem posição fica sem posição (precisa de layout); a posição é tudo ou nada", () => {
  const r = aceita(umaDisciplina({ view: { noGrafo: true } }));
  assert.deepEqual(r.grade.disciplinas[A].view, { noGrafo: true, arestas: {} });
  // x sem y inválida o view
  const so = aceita(umaDisciplina({ view: { noGrafo: true, color: "#FF0000", x: 5 } }));
  assert.deepEqual(so.grade.disciplinas[A].view, { noGrafo: true, arestas: {} });
  assert.match(so.descartes[0], /view inválido, descartado \(x e y devem aparecer juntos\)/);
});

test("view: noGrafo=false conserva x, y e arestas se vierem válidos (quem os descarta é a operação de remover, na Etapa 10)", () => {
  const r = aceita(grade({
    [A]: disc(),
    [B]: disc({ pre: [A], view: { noGrafo: false, x: 1, y: 2, arestas: { [A]: { saida: "E", entrada: "W", quinas: null } } } }),
  }));
  const v = r.grade.disciplinas[B].view;
  assert.deepEqual([v.noGrafo, v.x, v.y, Object.keys(v.arestas)], [false, 1, 2, [A]]);
});

test("view inválido descarta SÓ o view daquela disciplina, que vira 'sem view'", () => {
  const variantes = {
    "cor mal formada": { color: "red" },
    "cor com 3 dígitos": { color: "#FFF" },
    "cor não texto": { color: 255 },
    "x não finito": { x: Infinity, y: 0 },
    "y NaN": { x: 0, y: NaN },
    "x texto": { x: "1", y: 2 },
    "noGrafo texto": { noGrafo: "sim" },
    "view texto": "x",
    "view null": null,
    "view lista": [],
  };
  for (const [nome, view] of Object.entries(variantes)) {
    const r = aceita(grade({
      [A]: disc({ view: { noGrafo: true, color: "#112233", x: 7, y: 8 } }),
      [B]: disc({ view }),
    }));
    assert.deepEqual(r.grade.disciplinas[B].view, { noGrafo: true, arestas: {} }, nome);
    assert.equal(r.grade.disciplinas[A].view.x, 7, `${nome}: o vizinho não pode ser afetado`);
    assert.equal(r.descartes.length, 1, nome);
    assert.match(r.descartes[0], new RegExp(`disciplinas.${B}.view: view inválido, descartado`), nome);
  }
});

test("view.arestas: metadados inválidos não descartam centros válidos", () => {
  const com = (aresta) => grade({
    [A]: disc(),
    [B]: disc({ pre: [A], view: { noGrafo: true, x: 1, y: 2, arestas: { [A]: aresta } } }),
  });
  const ruins = [
    { saida: "X", entrada: "W", quinas: null },
    { saida: "E", entrada: "w", quinas: null },
    { saida: "E", quinas: null },
    { saida: "E", entrada: "W", quinas: "x" },
    { saida: "E", entrada: "W", quinas: [[1]] },
    { saida: "E", entrada: "W", quinas: [[1, 2, 3]] },
    { saida: "E", entrada: "W", quinas: [[1, NaN]] },
    { saida: "E", entrada: "W", quinas: [[1, "2"]] },
    { saida: "E", entrada: "W", quinas: [1, 2] },
    "texto",
    null,
  ];
  for (const aresta of ruins) {
    const r = aceita(com(aresta));
    assert.deepEqual(r.grade.disciplinas[B].view, { noGrafo: true, x: 1, y: 2, arestas: {} }, JSON.stringify(aresta));
    assert.match(r.descartes[0], /metadado legado/);
  }
});

test("view.arestas: quinas ausente vale null, [] é mantido, chaves órfãs saem, ordem é pre e depois co", () => {
  const r = aceita(grade({
    [A]: disc(), [B]: disc(), [C]: disc(),
    [D]: disc({
      pre: [C, A], co: [B],
      view: {
        noGrafo: true,
        arestas: {
          [B]: { saida: "S", entrada: "N", quinas: [] },
          [A]: { saida: "E", entrada: "W" },
          [C]: { saida: "E", entrada: "W", quinas: [[10, 20]] },
          [codigo(99)]: { saida: "E", entrada: "W", quinas: null },  // órfã
        },
      },
    }),
  }));
  const arestas = r.grade.disciplinas[D].view.arestas;
  assert.deepEqual(Object.keys(arestas), [C, A, B]); // ordem de pre, depois de co
  assert.equal(arestas[A].quinas, null);
  assert.deepEqual(arestas[B].quinas, []);
  assert.deepEqual(arestas[C].quinas, [[10, 20]]);
  assert.deepEqual(r.descartes, [`disciplinas.${D}.view.arestas.${codigo(99)}: não está em pre nem em co, descartada`]);
});

test("view.color é normalizada para maiúsculas", () => {
  const r = aceita(umaDisciplina({ view: { noGrafo: true, color: "#c6e2ff" } }));
  assert.equal(r.grade.disciplinas[A].view.color, "#C6E2FF");
});

test("undefined vale como ausente (objetos montados por código), em todos os níveis", () => {
  const r = aceita({
    ...umaDisciplina({
      view: { noGrafo: true, color: undefined, x: undefined, y: undefined, arestas: undefined },
      student: { concluida: undefined, media: undefined },
    }),
    sobra: undefined,
  });
  assert.deepEqual(r.descartes, []);
  assert.deepEqual(r.grade.disciplinas[A].view, { noGrafo: true, arestas: {} });
  assert.deepEqual(r.grade.disciplinas[A].student, alunoPadrao());
  const sem = aceita(umaDisciplina({ view: undefined, student: undefined }));
  assert.deepEqual(sem.grade.disciplinas[A].view, { noGrafo: true, arestas: {} });
});

// ---------- pureza e robustez ----------

test("a entrada nunca é alterada, e a saída não compartilha estruturas com ela", () => {
  const entrada = structuredClone(EXEMPLO_3_1);
  const congelada = congelar(structuredClone(EXEMPLO_3_1));
  const r = aceita(congelada); // se tentasse escrever, um objeto congelado lançaria
  assert.deepEqual(entrada, EXEMPLO_3_1);

  const d = r.grade.disciplinas.VFI00056;
  d.pre.push("X");
  d.view.arestas.VMA00010.quinas[0][0] = -1;
  d.view.arestas.VMA00010.quinas.push([0, 0]);
  d.student.media = 0;
  assert.deepEqual(congelada.disciplinas.VFI00056, VFI00056);
});

test("chaves perigosas no JSON não poluem protótipos nem entram como código", () => {
  const texto = `{"curso":"C","grade":"g","periodos":8,"maximoPeriodos":12,
    "disciplinas":{"__proto__":{"polluted":true},"${A}":${JSON.stringify(disc({
      view: { noGrafo: true, arestas: { __proto__: { saida: "E" }, constructor: { saida: "E" } } },
      student: { __proto__: { concluida: true } },
    }))}}}`;
  const r = validarGrade(texto);
  assert.equal(r.grade, null);
  assert.match(r.fatais[0], /__proto__: código fora do padrão/);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(r.grade ?? {}), Object.prototype);

  // sem a chave problemática no nível de disciplinas, o resto passa pelo mesmo filtro
  const sem = JSON.parse(texto.replace('"__proto__":{"polluted":true},', ""));
  assert.equal(sem.disciplinas[A].nome, "Disciplina");
  const ok = aceita(JSON.stringify(sem));
  assert.equal({}.polluted, undefined);
  assert.deepEqual(ok.grade.disciplinas[A].view.arestas, {});
});

test("cadeias enormes não estouram a pilha (pre, e ciclo misto de ponta a ponta)", () => {
  const n = 30000;
  const cadeia = {};
  for (let i = 1; i <= n; i++) cadeia[codigo(i)] = disc({ pre: i > 1 ? [codigo(i - 1)] : [] });
  aceita(grade(cadeia));

  // co em cadeia e um único pre que fecha o ciclo
  const misto = {};
  for (let i = 1; i <= n; i++) misto[codigo(i)] = disc({ co: i < n ? [codigo(i + 1)] : [] });
  misto[codigo(n)] = disc({ pre: [codigo(1)] });
  recusa(grade(misto), /requisitos impossíveis/);
});

// ---------- fuzz: nunca lança, e o que passa é estável ----------

// mulberry32, como em graph.test.js: casos iguais a cada execução.
function prng(semente) {
  return () => {
    semente = (semente + 0x6D2B79F5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sortear = (rnd, lista) => lista[Math.floor(rnd() * lista.length)];

const STUDENTS_VALIDOS = [
  undefined, {}, { concluida: true }, { cursando: true, dificuldade: 2 }, { media: 3 },
  { concluida: true, media: 9.5, dificuldade: 1 },
  { concluida: true, media: MEDIA_APROVACAO - 1, notaVs: MEDIA_APROVACAO + 1 },
];
const FACES_TESTE = ["N", "E", "S", "W"];

// Uma grade VÁLIDA sorteada: requisitos só apontam para códigos de índice menor
// (nenhum ciclo possível), com views de todo tipo (ausente, parcial, completo).
function gradeValidaAleatoria(rnd) {
  const n = 1 + Math.floor(rnd() * 9);
  const disciplinas = {};
  for (let i = 1; i <= n; i++) {
    const anteriores = Array.from({ length: i - 1 }, (_, j) => codigo(j + 1));
    const escolher = (p) => anteriores.filter(() => rnd() < p);
    const pre = escolher(0.3);
    const co = anteriores.filter((c) => !pre.includes(c) && rnd() < 0.2);
    const obrigatoria = rnd() < 0.7;
    const d = disc({
      nome: `Disciplina ${i}`,
      tipo: obrigatoria ? "obrigatoria" : sortear(rnd, ["optativa", "eletiva"]),
      periodo: obrigatoria ? 1 + Math.floor(rnd() * 8) : 0,
      cargaHoraria: 15 * Math.floor(rnd() * 9),
      cargaHorariaMinima: rnd() < 0.2 ? 30 : 0,
      ementa: sortear(rnd, ["", "TEXTO DA EMENTA", "acentuação: ção ü"]),
      pre, co,
    });
    const student = sortear(rnd, STUDENTS_VALIDOS);
    if (student) d.student = student;
    const forma = Math.floor(rnd() * 4); // 0 ausente · 1 só noGrafo · 2 com cor · 3 completo
    if (forma > 0) {
      d.view = { noGrafo: rnd() < 0.7 };
      if (forma > 1) d.view.color = sortear(rnd, ["#c6e2ff", "#FFFFFF", "#0a0B0c"]);
      if (forma > 2) {
        d.view.x = Math.round(rnd() * 2000 - 1000);
        d.view.y = rnd() * 1000;
        d.view.arestas = {};
        for (const c of [...pre, ...co]) {
          if (rnd() < 0.7) {
            d.view.arestas[c] = {
              saida: sortear(rnd, FACES_TESTE), entrada: sortear(rnd, FACES_TESTE),
              quinas: rnd() < 0.5 ? null : Array.from({ length: Math.floor(rnd() * 3) }, () => [rnd() * 100, rnd() * 100]),
            };
          }
        }
      }
    }
    disciplinas[codigo(i)] = d;
  }
  return grade(disciplinas, { periodos: 8, maximoPeriodos: 8 + Math.floor(rnd() * 5) });
}

// ================= Grupo 2: normalização e serialização =================

test("serializar: indentação de 2 espaços, quebra de linha no fim, JSON válido", () => {
  const texto = serializar(aceita(umaDisciplina()).grade);
  assert.ok(texto.endsWith("}\n") && !texto.endsWith("\n\n"));
  assert.ok(texto.startsWith('{\n  "curso": "Curso",\n'));
  assert.equal(JSON.stringify(JSON.parse(texto), null, 2) + "\n", texto);
});

test("serializar: ordem canônica das chaves em todos os níveis", () => {
  // Entrada com as chaves embaralhadas de propósito.
  const embaralhada = {
    disciplinas: {
      [B]: { student: { dificuldade: 1, concluida: true, cursando: false, notaVs: null, media: null },
        view: { arestas: { [A]: { quinas: null, entrada: "W", saida: "E" } }, y: 2, x: 1, color: "#000000", noGrafo: true },
        co: [], pre: [A], bibComp: "", bibBasica: "", conteudo: "", ementa: "",
        cargaHorariaMinima: 0, cargaHoraria: 30, periodo: 2, tipo: "obrigatoria", nome: "B" },
      [A]: disc({ nome: "A" }),
    },
    maximoPeriodos: 12, periodos: 8, grade: "g", curso: "C",
  };
  const saida = JSON.parse(serializar(aceita(embaralhada).grade));
  assert.deepEqual(Object.keys(saida), ["curso", "grade", "periodos", "maximoPeriodos", "disciplinas"]);
  const d = saida.disciplinas[B];
  assert.deepEqual(Object.keys(d), [
    "nome", "tipo", "periodo", "cargaHoraria", "cargaHorariaMinima",
    "ementa", "conteudo", "bibBasica", "bibComp", "pre", "co", "view", "student",
  ]);
  assert.deepEqual(Object.keys(d.view), ["noGrafo", "color", "x", "y", "arestas"]);
  assert.deepEqual(Object.keys(d.view.arestas[A]), ["saida", "entrada", "quinas"]);
  assert.deepEqual(Object.keys(d.student), ["concluida", "media", "notaVs", "cursando", "dificuldade"]);
});

test("serializar: disciplinas por periodo e, dentro dele, na ordem original (periodo 0 no fim)", () => {
  const g = aceita(grade({
    [codigo(1)]: disc({ periodo: 3 }),
    [codigo(2)]: disc({ tipo: "optativa", periodo: 0 }),
    [codigo(3)]: disc({ periodo: 1 }),
    [codigo(4)]: disc({ periodo: 3 }),
    [codigo(5)]: disc({ periodo: 1 }),
    [codigo(6)]: disc({ tipo: "eletiva", periodo: 0 }),
  })).grade;
  const ordem = Object.keys(JSON.parse(serializar(g)).disciplinas);
  assert.deepEqual(ordem, [3, 5, 1, 4, 2, 6].map(codigo));
});

test("serializar: omite color, x e y ausentes e nunca emite campo desconhecido", () => {
  const g = aceita(umaDisciplina()).grade;
  g.disciplinas[A].segredo = "x";
  g.disciplinas[A].view.lixo = 1;
  g.lixo = 2;
  const d = JSON.parse(serializar(g)).disciplinas[A];
  assert.deepEqual(Object.keys(d.view), ["noGrafo", "arestas"]);
  assert.equal(Object.hasOwn(d, "segredo"), false);
  assert.equal(Object.hasOwn(d.view, "lixo"), false);
  assert.equal(Object.hasOwn(JSON.parse(serializar(g)), "lixo"), false);
});

test("normalização: todas as disciplinas saem com student completo e view com noGrafo e arestas", () => {
  const r = aceita(EXEMPLO_3_1);
  for (const d of Object.values(r.grade.disciplinas)) {
    assert.deepEqual(Object.keys(d.student), CAMPOS_ALUNO);
    assert.equal(typeof d.view.noGrafo, "boolean");
    assert.equal(typeof d.view.arestas, "object");
  }
});

test("round-trip: validar → serializar → validar → serializar é estável e idempotente", () => {
  const primeiro = serializar(aceita(EXEMPLO_3_1).grade);
  const volta = aceita(primeiro);
  assert.deepEqual(volta.descartes, []);
  assert.equal(volta.studentDescartado, false);
  assert.equal(serializar(volta.grade), primeiro);
  const esperado=aceita(EXEMPLO_3_1).grade; completarArestas(esperado);
  assert.deepEqual(volta.grade, esperado);
});

test("round-trip: descartes somem na segunda passada (o arquivo canônico não tem sobras)", () => {
  const suja = grade({
    [A]: disc({ extra: 1, student: { vs: true, concluida: true }, view: { color: "#abcdef", nome: "x" } }),
    [B]: disc({ pre: [A, A], view: { noGrafo: true, x: 1 } }),
  });
  const primeiro = aceita(suja);
  assert.ok(primeiro.descartes.length >= 4);
  const texto = serializar(primeiro.grade);
  const segundo = aceita(texto);
  assert.deepEqual(segundo.descartes, []);
  assert.equal(serializar(segundo.grade), texto);
});

test("round-trip por propriedade: 400 grades válidas sorteadas (semente fixa)", () => {
  const rnd = prng(20261213);
  for (let caso = 0; caso < 400; caso++) {
    const g = gradeValidaAleatoria(rnd);
    const msg = `caso ${caso}: ${JSON.stringify(g)}`;
    const r = validarGrade(g);
    assert.deepEqual(r.fatais, [], msg);
    assert.deepEqual(r.descartes, [], msg);
    const texto = serializar(r.grade);
    const r2 = validarGrade(texto);
    assert.deepEqual(r2.fatais, [], msg);
    assert.deepEqual(r2.descartes, [], msg);
    const esperado=structuredClone(r.grade); completarArestas(esperado);
    assert.deepEqual(r2.grade, esperado, msg);
    assert.equal(serializar(r2.grade), texto, msg);
    // o texto e o objeto de entrada produzem a mesma grade
    assert.deepEqual(validarGrade(JSON.stringify(g)).grade, r.grade, msg);
  }
});

// Troca um valor qualquer da árvore por lixo. `undefined` é omitido pelo
// JSON.stringify, então ele só entra via objeto.
const LIXO = [null, undefined, "x", "", 0, -1, 1.5, 1e21, NaN, Infinity, true, false, [], {}, [[1]], { a: 1 }, "#GGGGGG", "Z"];
function corromper(rnd, valor) {
  const caminhos = [];
  const varrer = (v, caminho) => {
    caminhos.push(caminho);
    if (v !== null && typeof v === "object") for (const k of Object.keys(v)) varrer(v[k], [...caminho, k]);
  };
  varrer(valor, []);
  const caminho = sortear(rnd, caminhos.filter((c) => c.length > 0));
  if (!caminho) return valor;
  let pai = valor;
  for (const k of caminho.slice(0, -1)) pai = pai[k];
  if (rnd() < 0.15) delete pai[caminho.at(-1)];
  else pai[caminho.at(-1)] = sortear(rnd, LIXO);
  return valor;
}

test("fuzz: validarGrade nunca lança; o que ela aceita sobrevive ao round-trip (1500 corrupções, semente fixa)", () => {
  const rnd = prng(424242);
  let aceitas = 0;
  let recusadas = 0;
  for (let caso = 0; caso < 1500; caso++) {
    const g = structuredClone(gradeValidaAleatoria(rnd));
    for (let i = 0, k = 1 + Math.floor(rnd() * 3); i < k; i++) corromper(rnd, g);
    const msg = `caso ${caso}: ${JSON.stringify(g)}`;
    let r;
    assert.doesNotThrow(() => { r = validarGrade(g); }, msg);
    assert.deepEqual(Object.keys(r), ["grade", "fatais", "descartes", "studentDescartado"], msg);
    assert.ok(r.fatais.every((m) => typeof m === "string"), msg);
    assert.equal(r.grade === null, r.fatais.length > 0, msg); // grade nula se, e só se, há fatal
    if (r.grade === null) { recusadas++; continue; }
    aceitas++;
    const texto = serializar(r.grade);
    const r2 = validarGrade(texto);
    assert.deepEqual(r2.fatais, [], msg);
    assert.deepEqual(r2.descartes, [], msg);
    assert.equal(serializar(r2.grade), texto, msg);
  }
  // sanidade do próprio fuzz: os dois ramos precisam ter sido exercitados
  assert.ok(aceitas > 100 && recusadas > 100, `aceitas=${aceitas} recusadas=${recusadas}`);
});

// ================= nomeArquivo =================

test("nomeArquivo: slug do curso, '-', slug da grade, '.json'", () => {
  const nome = (curso, g) => nomeArquivo({ curso, grade: g });
  assert.equal(nome("Matemática Computacional", "77.01.003"), "matematica-computacional-77.01.003.json");
  assert.equal(nome("Química (Volta Redonda)", "77.01.003"), "quimica-volta-redonda-77.01.003.json");
  assert.equal(nome("Física", "10.1"), "fisica-10.1.json");
  assert.equal(nome("  Ciência & Tecnologia!! ", "A/B"), "ciencia-tecnologia-a-b.json");
  assert.equal(nome("Engenharia_Civil", "1"), "engenharia_civil-1.json");
  assert.equal(nome("Ação-Ação", "x"), "acao-acao-x.json");
});

test("nomeArquivo: só caracteres permitidos, sem '-' ou '.' nas pontas, com reserva para slug vazio", () => {
  const nome = (curso, g) => nomeArquivo({ curso, grade: g });
  assert.equal(nome("日本語", "1.0"), "grade-1.0.json");
  assert.equal(nome("Curso", "日本語"), "curso.json");
  assert.equal(nome("!!!", "???"), "grade.json");
  assert.equal(nome("..oculto..", "..1.."), "oculto-1.json");
  for (const curso of ["a b", "ç/ã\\õ", "x\ny", "CON:?*", "Ünï©ode ✓"]) {
    assert.match(nome(curso, "1.2"), /^[a-z0-9._-]+\.json$/, curso);
    assert.doesNotMatch(nome(curso, "1.2"), /--|^[.-]/, curso);
  }
});

test("nomeArquivo usa a grade validada (o exemplo de spec §3.1)", () => {
  assert.equal(nomeArquivo(aceita(EXEMPLO_3_1).grade), "matematica-computacional-77.01.003.json");
});
