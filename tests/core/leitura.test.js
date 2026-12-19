// Trilha 08: js/core/leitura.js (destaque do modo Visualizar e ficha do popover).
// Sem DOM e sem rede. Os testes sobre os `.json` reais só leem arquivos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  calcularDestaque,
  estaNoGrafo,
  formatarNota,
  montarFicha,
} from "../../js/core/leitura.js";
import { ancestrais, descendentes, chConcluida } from "../../js/core/graph.js";
import { validarGrade } from "../../js/core/schema.js";

// ---------- fixtures ----------

const disc = (extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});

// Diamante A → B, C → D, com E depois de D (cadeia), um par teoria/laboratório
// (T e L, L declara T) e uma disciplina isolada (X).
const A = "AAA00001", B = "AAA00002", C = "AAA00003", D = "AAA00004", E = "AAA00005";
const T = "AAA00006", L = "AAA00007", X = "AAA00008";

const grade = () => ({
  curso: "Curso", grade: "1.0", periodos: 5, maximoPeriodos: 8,
  disciplinas: {
    [A]: disc({ nome: "A" }),
    [B]: disc({ nome: "B", periodo: 2, pre: [A] }),
    [C]: disc({ nome: "C", periodo: 2, pre: [A] }),
    [D]: disc({ nome: "D", periodo: 3, pre: [B, C] }),
    [E]: disc({ nome: "E", periodo: 4, pre: [D] }),
    [T]: disc({ nome: "Teoria", periodo: 2 }),
    [L]: disc({ nome: "Laboratório", periodo: 2, co: [T] }),
    [X]: disc({ nome: "Isolada", periodo: 5 }),
  },
});

const conj = (s) => [...s].sort();

// ---------- calcularDestaque ----------

test("diamante: pré transitivos e dependentes transitivos, sem a própria disciplina", () => {
  const g = grade();
  const d = calcularDestaque(g, B);
  assert.equal(d.selecionado, B);
  assert.deepEqual(conj(d.pre), [A]);
  assert.deepEqual(conj(d.dependentes), [D, E]);
  assert.deepEqual(conj(d.co), []);

  const topo = calcularDestaque(g, D);
  assert.deepEqual(conj(topo.pre), [A, B, C]);
  assert.deepEqual(conj(topo.dependentes), [E]);
});

test("cadeia: a ponta tem todos os anteriores como pré e a raiz, todos os seguintes", () => {
  const g = grade();
  assert.deepEqual(conj(calcularDestaque(g, E).pre), [A, B, C, D]);
  assert.deepEqual(conj(calcularDestaque(g, A).dependentes), [B, C, D, E]);
  assert.deepEqual(conj(calcularDestaque(g, A).pre), []);
});

test("co-requisito vale nos dois sentidos, mas não vira pré nem dependente", () => {
  const g = grade();
  // L declara T: selecionar L pinta T (coDe) e selecionar T pinta L (coPor).
  const deL = calcularDestaque(g, L);
  assert.deepEqual(conj(deL.co), [T]);
  assert.deepEqual(conj(deL.pre), []);
  assert.deepEqual(conj(deL.dependentes), []);
  const deT = calcularDestaque(g, T);
  assert.deepEqual(conj(deT.co), [L]);
  assert.deepEqual(conj(deT.pre), []);
  assert.deepEqual(conj(deT.dependentes), []);
});

test("co é direto: o co do co não entra", () => {
  const g = grade();
  g.disciplinas[T].co = [X]; // L → T → X
  assert.deepEqual(conj(calcularDestaque(g, L).co), [T]);
  assert.deepEqual(conj(calcularDestaque(g, T).co), [L, X].sort());
});

test("seleção sem relações: os três conjuntos vazios, e o selecionado devolvido", () => {
  const d = calcularDestaque(grade(), X);
  assert.equal(d.selecionado, X);
  assert.ok(d.pre instanceof Set && d.dependentes instanceof Set && d.co instanceof Set);
  assert.equal(d.pre.size + d.dependentes.size + d.co.size, 0);
});

test("código desconhecido (inclusive nome herdado de Object.prototype): conjuntos vazios, sem lançar", () => {
  const g = grade();
  for (const codigo of ["ZZZ99999", "constructor", "__proto__", "toString", ""]) {
    const d = calcularDestaque(g, codigo);
    assert.equal(d.selecionado, codigo);
    assert.equal(d.pre.size + d.dependentes.size + d.co.size, 0, codigo);
  }
});

test("argumentos trocados (código, grade) não fingem funcionar: grade primeiro", () => {
  const g = grade();
  assert.throws(() => calcularDestaque(B, g), TypeError);
});

test("o cálculo usa o grafo completo de dados, inclusive disciplina fora do grafo", () => {
  const g = grade();
  g.disciplinas[B].view = { noGrafo: false, arestas: {} };
  const d = calcularDestaque(g, D);
  // B está fora do grafo, mas continua sendo pré-requisito de D e A continua
  // sendo ancestral de D pelos dois caminhos. Quem esconde B é o renderizador.
  assert.deepEqual(conj(d.pre), [A, B, C]);
  assert.deepEqual(conj(calcularDestaque(g, A).dependentes), [B, C, D, E]);
});

test("sobreposição de pré e co não é resolvida aqui: o conjunto vem como a spec define", () => {
  const g = grade();
  // E exige D (e, por D, A); E também declara A como co-requisito: A é pré
  // transitivo e co direto ao mesmo tempo.
  g.disciplinas[E].co = [A];
  const d = calcularDestaque(g, E);
  assert.ok(d.pre.has(A));
  assert.ok(d.co.has(A));
});

test("uma disciplina nunca é co-requisito de si mesma, nem em grade montada por código", () => {
  const g = grade();
  g.disciplinas[L].co = [L, T]; // inválido para o schema, mas o cálculo é tolerante
  assert.deepEqual(conj(calcularDestaque(g, L).co), [T]);
});

test("calcularDestaque devolve Sets novos (não os internos de ninguém) e não muta a grade", () => {
  const g = grade();
  const antes = structuredClone(g);
  const d1 = calcularDestaque(g, D);
  d1.pre.add("QUALQUER");
  const d2 = calcularDestaque(g, D);
  assert.ok(!d2.pre.has("QUALQUER"));
  assert.deepEqual(g, antes);
});

test("grade congelada em profundidade (como a do estado) é aceita sem erro", () => {
  const congelar = (o) => { Object.values(o).forEach((v) => v && typeof v === "object" && congelar(v)); return Object.freeze(o); };
  const g = congelar(grade());
  assert.doesNotThrow(() => calcularDestaque(g, D));
  assert.doesNotThrow(() => montarFicha(g, D));
  assert.doesNotThrow(() => estaNoGrafo(g, D));
});

// ---------- estaNoGrafo ----------

test("estaNoGrafo: view.noGrafo manda; sem view, obrigatória sim e optativa/eletiva não; desconhecida não", () => {
  const g = grade();
  assert.equal(estaNoGrafo(g, A), true);
  g.disciplinas[B].view = { noGrafo: false, arestas: {} };
  assert.equal(estaNoGrafo(g, B), false);
  g.disciplinas[C].tipo = "optativa";
  g.disciplinas[C].periodo = 0;
  assert.equal(estaNoGrafo(g, C), false);
  g.disciplinas[C].view = { noGrafo: true, arestas: {} };
  assert.equal(estaNoGrafo(g, C), true);
  g.disciplinas[D].tipo = "eletiva";
  g.disciplinas[D].periodo = 0;
  assert.equal(estaNoGrafo(g, D), false);
  assert.equal(estaNoGrafo(g, "ZZZ99999"), false);
  assert.equal(estaNoGrafo(g, "constructor"), false);
  // view presente sem `noGrafo` (D24a): vale o padrão do tipo.
  g.disciplinas[E].view = { arestas: {} };
  assert.equal(estaNoGrafo(g, E), true);
});

// ---------- formatarNota ----------

test("formatarNota: vírgula decimal, sem arredondar, e null para o que não é nota", () => {
  assert.equal(formatarNota(8.8), "8,8");
  assert.equal(formatarNota(7.25), "7,25");
  assert.equal(formatarNota(8), "8");
  assert.equal(formatarNota(0), "0");
  assert.equal(formatarNota(10), "10");
  for (const v of [null, undefined, "8,8", "8.8", NaN, Infinity, {}, []]) {
    assert.equal(formatarNota(v), null, String(v));
  }
});

// ---------- montarFicha ----------

test("ficha de código desconhecido é null", () => {
  const g = grade();
  assert.equal(montarFicha(g, "ZZZ99999"), null);
  assert.equal(montarFicha(g, "constructor"), null);
});

test("ficha: identificação, período e carga horária", () => {
  const f = montarFicha(grade(), D);
  assert.equal(f.codigo, D);
  assert.equal(f.nome, "D");
  assert.equal(f.tipo, "obrigatoria");
  assert.equal(f.tipoRotulo, "Obrigatória");
  assert.equal(f.periodo, 3);
  assert.equal(f.periodoRotulo, "3º período");
  assert.equal(f.cargaHoraria, 60);
});

test("ficha de optativa e de eletiva sem período: o rótulo do período é o tipo", () => {
  const g = grade();
  g.disciplinas[B] = disc({ nome: "Opt", tipo: "optativa", periodo: 0 });
  g.disciplinas[C] = disc({ nome: "Ele", tipo: "eletiva", periodo: 0 });
  assert.equal(montarFicha(g, B).periodoRotulo, "Optativa");
  assert.equal(montarFicha(g, B).tipoRotulo, "Optativa");
  assert.equal(montarFicha(g, C).periodoRotulo, "Eletiva");
  assert.equal(montarFicha(g, C).tipoRotulo, "Eletiva");
  // Obrigatória sem período (inválido no schema) nunca vira "0º período".
  g.disciplinas[D].periodo = 0;
  assert.equal(montarFicha(g, D).periodoRotulo, "Sem período");
});

test("ficha: período ausente ou não inteiro vale como sem período", () => {
  const g = grade();
  for (const v of [undefined, null, "3", 2.5, NaN]) {
    g.disciplinas[D].periodo = v;
    const f = montarFicha(g, D);
    assert.equal(f.periodo, 0, String(v));
    assert.equal(f.periodoRotulo, "Sem período", String(v));
  }
});

test("ficha: pré diretos com nome e código, e co nos dois sentidos separados", () => {
  const g = grade();
  const fd = montarFicha(g, D);
  assert.deepEqual(fd.pre, [
    { codigo: B, nome: "B", noGrafo: true },
    { codigo: C, nome: "C", noGrafo: true },
  ]);
  assert.deepEqual(fd.coDe, []);
  assert.deepEqual(fd.coPor, []);

  const fl = montarFicha(g, L);
  assert.deepEqual(fl.coDe, [{ codigo: T, nome: "Teoria", noGrafo: true }]);
  assert.deepEqual(fl.coPor, []);
  const ft = montarFicha(g, T);
  assert.deepEqual(ft.coDe, []);
  assert.deepEqual(ft.coPor, [{ codigo: L, nome: "Laboratório", noGrafo: true }]);
});

test("ficha: requisito fora do grafo é marcado, e requisito inexistente é ignorado", () => {
  const g = grade();
  g.disciplinas[B].view = { noGrafo: false, arestas: {} };
  g.disciplinas[D].pre = [B, "ZZZ99999", C];
  const f = montarFicha(g, D);
  assert.deepEqual(f.pre.map((p) => [p.codigo, p.noGrafo]), [[B, false], [C, true]]);
});

test("ficha: pre malformado vale como vazio", () => {
  const g = grade();
  g.disciplinas[D].pre = "AAA00002";
  assert.deepEqual(montarFicha(g, D).pre, []);
});

test("ficha: os quatro textos vêm como estão, com quebras preservadas e CAIXA ALTA intacta", () => {
  const g = grade();
  g.disciplinas[A].ementa = "EMENTA LINHA UM\nLINHA DOIS\n\nOUTRO PARAGRAFO";
  g.disciplinas[A].conteudo = "CONTEUDO";
  g.disciplinas[A].bibBasica = "1. FULANO. LIVRO.\n2. CICLANO. OUTRO.";
  g.disciplinas[A].bibComp = "  com espaços nas pontas  ";
  const f = montarFicha(g, A);
  assert.equal(f.ementa, "EMENTA LINHA UM\nLINHA DOIS\n\nOUTRO PARAGRAFO");
  assert.equal(f.conteudo, "CONTEUDO");
  assert.equal(f.bibBasica, "1. FULANO. LIVRO.\n2. CICLANO. OUTRO.");
  assert.equal(f.bibComp, "  com espaços nas pontas  ");
});

test("ficha: texto ausente, vazio, só de espaços ou de outro tipo vira string vazia", () => {
  const g = grade();
  delete g.disciplinas[A].ementa;
  g.disciplinas[A].conteudo = "";
  g.disciplinas[A].bibBasica = " \n\t ";
  g.disciplinas[A].bibComp = 42;
  const f = montarFicha(g, A);
  assert.deepEqual([f.ementa, f.conteudo, f.bibBasica, f.bibComp], ["", "", "", ""]);
});

test("ficha de disciplina sem student, sem view e sem textos: valores padrão, sem lançar", () => {
  const g = {
    disciplinas: { [A]: { nome: "Mínima", tipo: "obrigatoria", periodo: 1, cargaHoraria: 30, pre: [], co: [] } },
  };
  const f = montarFicha(g, A);
  assert.equal(f.nome, "Mínima");
  assert.deepEqual([f.ementa, f.conteudo, f.bibBasica, f.bibComp], ["", "", "", ""]);
  assert.deepEqual(f.situacao, {
    rotulo: "Não concluída", concluida: false, cursando: false, passouNaVs: false,
    media: null, notaVs: null, dificuldade: null,
  });
  assert.equal(f.chMinima, null);
  assert.deepEqual([f.pre, f.coDe, f.coPor], [[], [], []]);
});

test("ficha: student null ou de outro tipo vale como o padrão", () => {
  const g = grade();
  g.disciplinas[A].student = null;
  assert.equal(montarFicha(g, A).situacao.rotulo, "Não concluída");
  g.disciplinas[A].student = "concluida";
  assert.equal(montarFicha(g, A).situacao.rotulo, "Não concluída");
});

test("situação: concluída com média, com vírgula", () => {
  const g = grade();
  g.disciplinas[A].student = { concluida: true, media: 8.8, notaVs: null, cursando: false, dificuldade: null };
  const s = montarFicha(g, A).situacao;
  assert.equal(s.rotulo, "Concluída");
  assert.equal(s.media, "8,8");
  assert.equal(s.notaVs, null);
  assert.equal(s.passouNaVs, false);
});

test("situação: passou na VS é derivado de notaVs com concluída", () => {
  const g = grade();
  g.disciplinas[A].student = { concluida: true, media: 5.5, notaVs: 6.5, cursando: false, dificuldade: 3 };
  const s = montarFicha(g, A).situacao;
  assert.equal(s.rotulo, "Concluída (passou na VS)");
  assert.equal(s.passouNaVs, true);
  assert.equal(s.media, "5,5");
  assert.equal(s.notaVs, "6,5");
  assert.deepEqual(s.dificuldade, { valor: 3, rotulo: "Difícil" });
});

test("situação: VS feita e reprovada continua não concluída, mostrando as duas notas", () => {
  const g = grade();
  g.disciplinas[A].student = { concluida: false, media: 5, notaVs: 4.5, cursando: false, dificuldade: null };
  const s = montarFicha(g, A).situacao;
  assert.equal(s.rotulo, "Não concluída");
  assert.equal(s.passouNaVs, false);
  assert.equal(s.media, "5");
  assert.equal(s.notaVs, "4,5");
});

test("situação: cursando, concluída sem nota, e concluída vence cursando se chegarem juntas", () => {
  const g = grade();
  g.disciplinas[A].student = { concluida: false, media: null, notaVs: null, cursando: true, dificuldade: 1 };
  let s = montarFicha(g, A).situacao;
  assert.equal(s.rotulo, "Cursando");
  assert.equal(s.cursando, true);
  assert.deepEqual(s.dificuldade, { valor: 1, rotulo: "Fácil" });

  g.disciplinas[A].student = { concluida: true, media: null, notaVs: null, cursando: false, dificuldade: 2 };
  s = montarFicha(g, A).situacao;
  assert.equal(s.rotulo, "Concluída");
  assert.equal(s.media, null);
  assert.deepEqual(s.dificuldade, { valor: 2, rotulo: "Média" });

  g.disciplinas[A].student = { concluida: true, cursando: true };
  s = montarFicha(g, A).situacao;
  assert.equal(s.rotulo, "Concluída");
  assert.equal(s.cursando, false);
});

test("situação: dificuldade fora de 1, 2 e 3 vale como não definida", () => {
  const g = grade();
  for (const v of [0, 4, "2", null, undefined, 1.5]) {
    g.disciplinas[A].student = { dificuldade: v };
    assert.equal(montarFicha(g, A).situacao.dificuldade, null, String(v));
  }
});

test("cargaHorariaMinima > 0 traz a exigida e o total concluído atual da grade inteira", () => {
  const g = grade();
  g.disciplinas[E].cargaHorariaMinima = 150;
  g.disciplinas[A].student = { concluida: true };               // 60 h
  g.disciplinas[B].student = { concluida: true };               // 60 h
  g.disciplinas[C].student = { concluida: false, cursando: true }; // não conta
  g.disciplinas[X].view = { noGrafo: false, arestas: {} };
  g.disciplinas[X].student = { concluida: true };               // fora do grafo, conta: 60 h
  const f = montarFicha(g, E);
  assert.deepEqual(f.chMinima, { exigida: 150, atual: 180 });
  assert.equal(f.chMinima.atual, chConcluida(g));
});

test("cargaHorariaMinima zero, ausente ou inválida: chMinima é null", () => {
  const g = grade();
  assert.equal(montarFicha(g, A).chMinima, null);
  for (const v of [0, -5, NaN, "100", undefined, null]) {
    g.disciplinas[A].cargaHorariaMinima = v;
    assert.equal(montarFicha(g, A).chMinima, null, String(v));
  }
});

test("nome com HTML é devolvido como texto cru (quem escapa é o textContent da UI)", () => {
  const g = grade();
  g.disciplinas[A].nome = "<b>x</b> & <img src=x onerror=alert(1)>";
  assert.equal(montarFicha(g, A).nome, "<b>x</b> & <img src=x onerror=alert(1)>");
});

test("montarFicha não muta a grade e devolve estruturas novas a cada chamada", () => {
  const g = grade();
  g.disciplinas[D].ementa = "TEXTO";
  const antes = structuredClone(g);
  const f1 = montarFicha(g, D);
  f1.pre.push("lixo");
  f1.situacao.rotulo = "lixo";
  assert.deepEqual(g, antes);
  const f2 = montarFicha(g, D);
  assert.equal(f2.pre.length, 2);
  assert.equal(f2.situacao.rotulo, "Não concluída");
});

// ---------- isolamento do módulo ----------

test("leitura.js é puro: só importa graph.js, sem DOM nem APIs de Node", () => {
  const fonte = readFileSync(new URL("../../js/core/leitura.js", import.meta.url), "utf8");
  const imports = [...fonte.matchAll(/^import .* from "(.*)";$/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ["./graph.js"]);
  assert.doesNotMatch(fonte, /\b(document|window|process|require|innerHTML)\b/);
});

// ---------- sobre os `.json` reais ----------

const DIR = new URL("../../data/matriz-json/", import.meta.url);
const arquivos = readdirSync(DIR).filter((a) => a.endsWith(".json") && a !== "index.json");

test("há os 6 arquivos de grade reais", () => {
  assert.equal(arquivos.length, 6);
});

for (const arquivo of arquivos) {
  test(`${arquivo}: destaque coerente em todas as disciplinas (pré e dependentes são inversos)`, () => {
    const { grade: g, fatais } = validarGrade(JSON.parse(readFileSync(new URL(arquivo, DIR), "utf8")));
    assert.deepEqual(fatais, []);
    const codigos = Object.keys(g.disciplinas);
    const pre = new Map();
    const dep = new Map();
    for (const c of codigos) {
      const d = calcularDestaque(g, c);
      assert.deepEqual([...d.pre], [...ancestrais(c, g)], c);
      assert.deepEqual([...d.dependentes], [...descendentes(c, g)], c);
      assert.ok(!d.pre.has(c) && !d.dependentes.has(c) && !d.co.has(c), c);
      pre.set(c, d.pre);
      dep.set(c, d.dependentes);
    }
    // Y é dependente de X exatamente quando X é pré-requisito de Y.
    for (const x of codigos) {
      for (const y of codigos) {
        assert.equal(dep.get(x).has(y), pre.get(y).has(x), `${x} / ${y}`);
      }
    }
  });

  test(`${arquivo}: ficha de todas as disciplinas, sem lançar e coerente com o JSON`, () => {
    const { grade: g } = validarGrade(JSON.parse(readFileSync(new URL(arquivo, DIR), "utf8")));
    for (const [c, d] of Object.entries(g.disciplinas)) {
      const f = montarFicha(g, c);
      assert.equal(f.codigo, c);
      assert.equal(f.nome, d.nome);
      assert.deepEqual(f.pre.map((p) => p.codigo), d.pre, c);
      assert.deepEqual(f.coDe.map((p) => p.codigo), d.co, c);
      // Toda disciplina que aparece em `coPor` de c declara c como co.
      for (const p of f.coPor) assert.ok(g.disciplinas[p.codigo].co.includes(c), `${p.codigo} → ${c}`);
      assert.equal(f.chMinima !== null, d.cargaHorariaMinima > 0, c);
    }
  });
}
