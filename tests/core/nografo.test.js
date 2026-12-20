import { completarArestas as normalizarArestas } from "../../js/core/rota.js";
// Testes do contrato de presença no grafo. A geometria, paleta e roteamento
// são simulados: aqui verificamos a orquestração, não repetimos seus testes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { adicionarAoGrafo, listarForaDoGrafo, removerDoGrafo } from "../../js/core/nografo.js";
import { serializar, validarGrade } from "../../js/core/schema.js";

const [A, B, C, D, E, F, G] = Array.from({ length: 7 },
  (_, i) => `AAA${String(i + 1).padStart(5, "0")}`);
const COR = "#123456";
const PADRAO = "#AABBCC";
const rota = () => ({ saida: "E", entrada: "W", quinas: null });
const manual = () => ({ saida: "S", entrada: "N", quinas: [[30, 40]] });
const visivel = (x, y, arestas = {}) => ({ noGrafo: true, color: COR, x, y, arestas });
const fora = (extra = {}) => ({ noGrafo: false, arestas: {}, ...extra });

function disc(extra = {}) {
  const tipo = extra.tipo ?? "obrigatoria";
  return {
    nome: "Disciplina", tipo, periodo: tipo === "obrigatoria" ? 1 : 0,
    cargaHoraria: 60, cargaHorariaMinima: 0,
    ementa: "Ementa", conteudo: "Conteúdo", bibBasica: "Básica", bibComp: "Complementar",
    pre: [], co: [], student: {
      concluida: true, media: 8, notaVs: null, cursando: false, dificuldade: 3,
    }, ...extra,
  };
}

function normalizar(disciplinas) {
  const r = validarGrade({ curso: "Curso", grade: "1.0", periodos: 8, maximoPeriodos: 12, disciplinas });
  assert.deepEqual(r.fatais, []);
  assert.deepEqual(r.descartes, []);
  assert.ok(r.grade);
  return r.grade;
}

function congelar(o) {
  if (o && typeof o === "object") {
    Object.freeze(o);
    Object.values(o).forEach(congelar);
  }
  return o;
}

// A fake de completar Arestas é global, como no contrato: só materializa
// arestas ausentes entre centros presentes, sem refazer quinas manuais.
function dependencias(grade, codigo, ponto, lado = 128) {
  const chamadas = [];
  return {
    chamadas,
    lado,
    posicaoLivre(g, p, opcoes) {
      chamadas.push("posicaoLivre");
      assert.equal(g, grade);
      assert.deepEqual(p, ponto);
      assert.deepEqual(opcoes, { lado });
      assert.equal(g.disciplinas[codigo].view?.noGrafo ?? false, false,
        "o nó deve estar fora do grafo durante a busca da posição");
      return { x: p.x + lado, y: p.y - lado };
    },
    corPadrao(c) {
      chamadas.push("corPadrao");
      assert.equal(c, codigo);
      return PADRAO;
    },
    completarArestas(g) {
      chamadas.push("completarArestas");
      assert.equal(g, grade);
      assert.equal(g.disciplinas[codigo].view.noGrafo, true);
      assert.equal(g.disciplinas[codigo].view.x, ponto.x + lado);
      assert.equal(g.disciplinas[codigo].view.y, ponto.y - lado);
      assert.ok(g.disciplinas[codigo].view.color);
      const presente = (d) => d.view?.noGrafo
        && Number.isFinite(d.view.x) && Number.isFinite(d.view.y);
      for (const d of Object.values(g.disciplinas)) {
        if (!presente(d)) continue;
        for (const mae of [...d.pre, ...d.co]) {
          if (presente(g.disciplinas[mae])) d.view.arestas[mae] ??= rota();
        }
      }
    },
  };
}

test("lista vazia sem grade ou sem disciplinas", () => {
  for (const g of [null, {}, { disciplinas: {} }]) {
    assert.deepEqual(listarForaDoGrafo(g), { optativas: [], eletivas: [], removidas: [] });
  }
});

test("separa tipos e ordena por nome sem acentos/caixa, depois código; não muta a grade", () => {
  const g = congelar({ disciplinas: {
    [G]: disc({ tipo: "optativa", nome: "Zulu", view: fora() }),
    [D]: disc({ tipo: "optativa", nome: "álgebra", view: fora() }),
    [B]: disc({ tipo: "optativa", nome: "Algebra", cargaHoraria: 30, view: fora() }),
    [A]: disc({ tipo: "optativa", nome: "Álgebra", view: fora() }),
    [C]: disc({ tipo: "eletiva", nome: "Cálculo" }),
    [E]: disc({ nome: "Análise", view: fora() }),
    [F]: disc({ tipo: "optativa", view: visivel(0, 0) }),
  } });
  const esperado = { optativas: [
    { codigo: A, nome: "Álgebra", cargaHoraria: 60 },
    { codigo: B, nome: "Algebra", cargaHoraria: 30 },
    { codigo: D, nome: "álgebra", cargaHoraria: 60 },
    { codigo: G, nome: "Zulu", cargaHoraria: 60 },
  ], eletivas: [{ codigo: C, nome: "Cálculo", cargaHoraria: 60 }],
  removidas: [{ codigo: E, nome: "Análise", cargaHoraria: 60 }] };
  const resultado = listarForaDoGrafo(g);
  assert.deepEqual(resultado, esperado);
  resultado.optativas[0].nome = "Outro nome";
  resultado.optativas.pop();
  assert.deepEqual(listarForaDoGrafo(g), esperado);
});

test("ordenação por nome vale também para eletivas e removidas", () => {
  const g = { disciplinas: {
    [A]: disc({ nome: "Zoologia", tipo: "eletiva", view: fora() }),
    [B]: disc({ nome: "Álgebra", tipo: "eletiva", view: fora() }),
    [C]: disc({ nome: "Zoologia", view: fora() }),
    [D]: disc({ nome: "álgebra", view: fora() }),
  } };
  const listas = listarForaDoGrafo(g);
  assert.deepEqual(listas.eletivas.map(d => d.codigo), [B, A]);
  assert.deepEqual(listas.removidas.map(d => d.codigo), [D, C]);
});

test("fallback D24: obrigatória sem flag fica dentro; optativa/eletiva sem flag ficam fora", () => {
  const g = { disciplinas: {
    [A]: disc(),
    [B]: disc({ view: { arestas: {} } }),
    [C]: disc({ tipo: "optativa" }),
    [D]: disc({ tipo: "eletiva", view: { arestas: {} } }),
    [E]: disc({ view: fora() }),
    [F]: disc({ tipo: "eletiva", view: visivel(1, 2) }),
  } };
  const listas = listarForaDoGrafo(g);
  assert.deepEqual(listas.optativas.map(d => d.codigo), [C]);
  assert.deepEqual(listas.eletivas.map(d => d.codigo), [D]);
  assert.deepEqual(listas.removidas.map(d => d.codigo), [E]);
});

function gradeComRequisitos() {
  return normalizar({
    [A]: disc({ view: visivel(0, 0) }),
    [B]: disc({ tipo: "optativa", pre: [A, C], co: [D], view: fora() }),
    [C]: disc({ tipo: "eletiva", view: fora() }),
    [D]: disc({ view: visivel(0, 200) }),
    [E]: disc({ tipo: "optativa", co: [B], pre: [A], view: visivel(400, 0, { [A]: manual() }) }),
    [F]: disc({ tipo: "optativa", pre: [B], view: visivel(400, 200) }),
  });
}

test("adicionar usa posição livre e cor padrão; completa pre/co e arestas de quem o exige", () => {
  const g = gradeComRequisitos();
  const antes = structuredClone(g);
  const ponto = { x: 100, y: 200 };
  const deps = dependencias(g, B, ponto, 90);
  assert.equal(adicionarAoGrafo(g, B, ponto, deps), undefined);
  assert.deepEqual(deps.chamadas, ["posicaoLivre", "corPadrao", "completarArestas"]);
  assert.deepEqual(g.disciplinas[B].view, {
    noGrafo: true, x: 190, y: 110, color: PADRAO,
    arestas: { [A]: rota(), [D]: rota() },
  });
  assert.ok(!Object.hasOwn(g.disciplinas[B].view.arestas, C));
  assert.deepEqual(g.disciplinas[E].view.arestas, { [A]: manual(), [B]: rota() });
  assert.deepEqual(g.disciplinas[F].view.arestas, { [B]: rota() });
  assert.deepEqual(g.disciplinas[A], antes.disciplinas[A]);
  assert.deepEqual(g.disciplinas[C], antes.disciplinas[C]);
  assert.deepEqual(g.disciplinas[D], antes.disciplinas[D]);
  for (const codigo of Object.keys(g.disciplinas)) {
    const { view, ...academico } = g.disciplinas[codigo];
    const { view: anterior, ...esperado } = antes.disciplinas[codigo];
    assert.deepEqual(academico, esperado);
  }
  assert.deepEqual(listarForaDoGrafo(g).optativas, []);
  assert.deepEqual(ponto, { x: 100, y: 200 });
});

test("quando a outra ponta chega depois, gera a aresta que antes faltava", () => {
  const g = gradeComRequisitos();
  const p = { x: 500, y: 100 };
  adicionarAoGrafo(g, B, p, dependencias(g, B, p));
  assert.ok(!Object.hasOwn(g.disciplinas[B].view.arestas, C));
  adicionarAoGrafo(g, C, p, dependencias(g, C, p));
  assert.deepEqual(g.disciplinas[B].view.arestas[C], rota());
});

test("adicionar preserva cor personalizada e ignora uma posição antiga importada", () => {
  const g = normalizar({
    [A]: disc({ tipo: "optativa", view: fora({ x: 999, y: 999, color: COR }) }),
  });
  const p = { x: 1, y: 2 };
  const deps = dependencias(g, A, p);
  adicionarAoGrafo(g, A, p, deps);
  assert.deepEqual(deps.chamadas, ["posicaoLivre", "completarArestas"]);
  assert.deepEqual(g.disciplinas[A].view, visivel(129, -126));
});

test("adicionar tolera view ausente e não move disciplina já desenhada", () => {
  const g = { disciplinas: { [A]: disc({ tipo: "eletiva" }), [B]: disc({ view: visivel(0, 0) }) } };
  const p = { x: -2, y: 8 };
  adicionarAoGrafo(g, A, p, dependencias(g, A, p));
  assert.deepEqual(g.disciplinas[A].view, { noGrafo: true, x: 126, y: -120, color: PADRAO, arestas: {} });
  const anterior = structuredClone(g);
  const deps = dependencias(g, B, p);
  adicionarAoGrafo(g, B, p, deps);
  assert.deepEqual(deps.chamadas, []);
  assert.deepEqual(g, anterior);
});

test("adicionar completa arestas de view parcial sem alterar cor presente", () => {
  const g = { disciplinas: {
    [A]: disc({ tipo: "optativa", view: { color: COR } }),
  } };
  const p = { x: 15, y: 80 };
  adicionarAoGrafo(g, A, p, dependencias(g, A, p));
  assert.deepEqual(g.disciplinas[A].view, visivel(143, -48));
});

test("remover limpa posição e todas as arestas incidentes, preservando as demais e os dados", () => {
  const g = gradeComRequisitos();
  const p = { x: 100, y: 200 };
  adicionarAoGrafo(g, B, p, dependencias(g, B, p));
  g.disciplinas[B].view.arestas[A] = manual();
  g.disciplinas[F].view.arestas[B] = manual();
  const esperado = structuredClone(g);
  esperado.disciplinas[B].view = { noGrafo: false, color: PADRAO, arestas: {} };
  delete esperado.disciplinas[E].view.arestas[B];
  delete esperado.disciplinas[F].view.arestas[B];
  assert.equal(removerDoGrafo(g, B), undefined);
  assert.deepEqual(g, esperado);
  assert.deepEqual(listarForaDoGrafo(g).optativas.map(d => d.codigo), [B]);
});

test("remover obrigatória a põe em Removidas do grafo, tolerando view ausente", () => {
  const g = { disciplinas: {
    [A]: disc(),
    [B]: disc({ tipo: "eletiva", pre: [A], view: fora() }),
  } };
  removerDoGrafo(g, A);
  assert.deepEqual(g.disciplinas[A].view, fora());
  assert.deepEqual(listarForaDoGrafo(g).removidas.map(d => d.codigo), [A]);
  const antes = structuredClone(g);
  removerDoGrafo(g, A);
  assert.deepEqual(g, antes);
});

test("remover e readicionar restaura rotas automáticas, sem quinas/posição antigas", () => {
  const g = normalizar({
    [A]: disc({ view: visivel(0, 0) }),
    [B]: disc({ pre: [A], view: visivel(200, 0, { [A]: manual() }) }),
    [C]: disc({ pre: [B], view: visivel(400, 0, { [B]: manual() }) }),
  });
  const { student } = g.disciplinas[B];
  removerDoGrafo(g, B);
  assert.deepEqual(g.disciplinas[B].view, fora({ color: COR }));
  assert.deepEqual(g.disciplinas[C].view.arestas, {});
  const p = { x: 10, y: -20 };
  const deps = dependencias(g, B, p);
  adicionarAoGrafo(g, B, p, deps);
  assert.deepEqual(g.disciplinas[B].view, visivel(138, -148, { [A]: rota() }));
  assert.deepEqual(g.disciplinas[C].view.arestas, { [B]: rota() });
  assert.equal(g.disciplinas[B].student, student);
  assert.deepEqual(deps.chamadas, ["posicaoLivre", "completarArestas"]);
  assert.deepEqual(listarForaDoGrafo(g).removidas, []);
});

test("round-trip real da grade após adicionar, remover e readicionar", () => {
  const g = gradeComRequisitos();
  function conferir() {
    const r = validarGrade(serializar(g));
    assert.deepEqual(r.fatais, []);
    assert.deepEqual(r.descartes, []);
    assert.equal(r.studentDescartado, false);
    const normalizada=structuredClone(g); normalizarArestas(normalizada);
    assert.deepEqual(r.grade, normalizada);
  }
  const p = { x: 8, y: -10 };
  adicionarAoGrafo(g, B, p, dependencias(g, B, p));
  conferir();
  removerDoGrafo(g, B);
  conferir();
  adicionarAoGrafo(g, B, p, dependencias(g, B, p));
  conferir();
});

test("código desconhecido lança sem alterar o rascunho", () => {
  const g = gradeComRequisitos();
  const anterior = structuredClone(g);
  for (const codigo of [G, "__proto__"]) {
    assert.throws(() => removerDoGrafo(g, codigo), TypeError);
    assert.throws(() => adicionarAoGrafo(g, codigo, { x: 0, y: 0 }, {}), TypeError);
  }
  assert.deepEqual(g, anterior);
});
