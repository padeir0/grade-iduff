// Grupo 4 da spec (§8): js/core/graph.js, com grades montadas à mão.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ancestrais,
  descendentes,
  coDe,
  coPor,
  chConcluida,
  disponiveis,
  fechamentoCo,
  selecaoValida,
  encontrarCicloPre,
  coIncompativeis,
} from "../../js/core/graph.js";

// ---------- fixtures ----------

const disc = (extra = {}) =>
  ({ pre: [], co: [], cargaHoraria: 60, cargaHorariaMinima: 0, ...extra });
const grade = (disciplinas) => ({ disciplinas });
const FEITA = { student: { concluida: true } };
const CURSANDO = { student: { concluida: false, cursando: true } };

// Compara Sets (e listas) incluindo a ordem, que o módulo promete determinística.
const igual = (obtido, esperado) => assert.deepEqual([...obtido], esperado);

const congelar = (o) => {
  if (o !== null && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(congelar);
  }
  return o;
};

// A → B → D e A → C → D (a seta vai do pré-requisito para quem o exige).
const DIAMANTE = grade({
  A: disc(),
  B: disc({ pre: ["A"] }),
  C: disc({ pre: ["A"] }),
  D: disc({ pre: ["B", "C"] }),
});

// ---------- ancestrais e descendentes ----------

test("ancestrais e descendentes: transitivos, com diamante e sem repetição", () => {
  igual(ancestrais("D", DIAMANTE), ["B", "C", "A"]);
  igual(ancestrais("A", DIAMANTE), []);
  igual(descendentes("A", DIAMANTE), ["B", "C", "D"]);
  igual(descendentes("D", DIAMANTE), []);
});

test("ancestrais e descendentes: co não é dependência", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc() });
  igual(ancestrais("A", g), []);
  igual(descendentes("B", g), []);
});

test("ancestrais e descendentes: terminam num ciclo e não incluem o próprio nó", () => {
  const g = grade({ A: disc({ pre: ["B"] }), B: disc({ pre: ["A"] }) });
  igual(ancestrais("A", g), ["B"]);
  igual(descendentes("A", g), ["B"]);
});

// ---------- coDe e coPor ----------

test("coDe e coPor: diretos, cada um numa direção", () => {
  const g = grade({
    A: disc({ co: ["B"] }),
    B: disc({ co: ["C"] }),
    C: disc(),
    D: disc({ co: ["B"] }),
  });
  igual(coDe("A", g), ["B"]);
  igual(coDe("C", g), []);
  igual(coPor("B", g), ["A", "D"]);
  igual(coPor("A", g), []);
});

// ---------- tolerância ----------

test("tolerância: código desconhecido, referência inexistente e campos ausentes", () => {
  const g = grade({ A: { pre: ["ZZZ"], co: ["YYY"] }, B: {} });
  for (const codigo of ["ZZZ", "constructor", "toString", "__proto__"]) {
    igual(ancestrais(codigo, g), []);
    igual(descendentes(codigo, g), []);
    igual(coDe(codigo, g), []);
    igual(coPor(codigo, g), []);
  }
  igual(ancestrais("A", g), []);
  igual(coDe("A", g), []);
  igual(disponiveis(g), ["A", "B"]);
  assert.equal(chConcluida(g), 0);
  assert.equal(encontrarCicloPre(g), null);
  assert.deepEqual(coIncompativeis(g), []);
  assert.equal(selecaoValida(["A", "constructor"], g), true);
});

test("tolerância: requisito com nome herdado de Object é referência inexistente", () => {
  const g = grade({ A: disc({ pre: ["constructor"], co: ["toString"] }) });
  igual(disponiveis(g), ["A"]);
  igual(ancestrais("A", g), []);
  igual(descendentes("A", g), []);
  igual(coDe("A", g), []);
});

// ---------- chConcluida ----------

test("chConcluida: só concluídas, de qualquer tipo, desenhadas ou não", () => {
  const g = grade({
    A: disc({ ...FEITA, cargaHoraria: 30, tipo: "obrigatoria" }),
    B: disc({ ...FEITA, cargaHoraria: 45, tipo: "optativa", view: { noGrafo: false } }),
    C: disc({ ...CURSANDO, cargaHoraria: 60 }),
    D: disc({ cargaHoraria: 90 }),
  });
  assert.equal(chConcluida(g), 75);
});

// ---------- disponiveis ----------

test("disponiveis: exige os pré concluídos; concluídas ficam de fora", () => {
  igual(disponiveis(DIAMANTE), ["A"]);
  const g = grade({ ...DIAMANTE.disciplinas, A: disc(FEITA), B: disc({ ...FEITA, pre: ["A"] }) });
  igual(disponiveis(g), ["C"]);
});

test("disponiveis: cursando não conta como pré, mas continua candidata", () => {
  const g = grade({ A: disc(CURSANDO), B: disc({ pre: ["A"] }) });
  igual(disponiveis(g), ["A"]);
});

test("disponiveis: co não concluído mas disponível", () => {
  igual(disponiveis(grade({ A: disc({ co: ["B"] }), B: disc() })), ["A", "B"]);
});

test("disponiveis: co cujo parceiro é indisponível", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc({ pre: ["C"] }), C: disc() });
  igual(disponiveis(g), ["C"]);
});

test("disponiveis: co já concluído, mesmo que o parceiro tenha pré pendente", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc({ ...FEITA, pre: ["C"] }), C: disc() });
  igual(disponiveis(g), ["A", "C"]);
});

test("disponiveis: co mútuo entra junto ou sai junto, também com três", () => {
  const livres = { A: disc({ co: ["B"] }), B: disc({ co: ["C"] }), C: disc({ co: ["A"] }) };
  igual(disponiveis(grade(livres)), ["A", "B", "C"]);
  const travadas = { ...livres, C: disc({ co: ["A"], pre: ["X"] }), X: disc() };
  igual(disponiveis(grade(travadas)), ["X"]);
});

test("disponiveis: cadeia de co derruba todos quando o fim está indisponível", () => {
  const g = grade({
    A: disc({ co: ["B"] }),
    B: disc({ co: ["C"] }),
    C: disc({ co: ["D"] }),
    D: disc({ pre: ["E"] }),
    E: disc(),
  });
  igual(disponiveis(g), ["E"]);
});

test("disponiveis: carga horária mínima exata, insuficiente e sem contar cursando", () => {
  const com = (extraA, minima) => grade({
    A: disc({ ...extraA, cargaHoraria: 60 }),
    B: disc({ cargaHorariaMinima: minima }),
  });
  assert.ok(disponiveis(com(FEITA, 60)).has("B"));
  assert.ok(!disponiveis(com(FEITA, 61)).has("B"));
  assert.ok(!disponiveis(com(CURSANDO, 60)).has("B"));
  assert.ok(!disponiveis(com({}, 60)).has("B"));
});

// ---------- fechamentoCo e selecaoValida ----------

// A exige B junto, que exige C junto.
const CADEIA = grade({ A: disc({ co: ["B"] }), B: disc({ co: ["C"] }), C: disc() });

const conferir = (r, selecao, adicionadas, removidas) => {
  igual(r.selecao, selecao);
  igual(r.adicionadas, adicionadas);
  igual(r.removidas, removidas);
};

test("fechamentoCo: selecionar puxa os co, transitivamente", () => {
  conferir(fechamentoCo([], CADEIA, { adicionou: "A" }), ["A", "B", "C"], ["B", "C"], []);
});

test("fechamentoCo: remover o parceiro remove quem depende dele", () => {
  conferir(fechamentoCo(["A", "B", "C"], CADEIA, { removeu: "C" }), [], [], ["A", "B"]);
});

test("fechamentoCo: ida e volta (A puxa B; desmarcar A mantém B; desmarcar B derruba A)", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc() });
  const ida = fechamentoCo(new Set(), g, { adicionou: "A" });
  conferir(ida, ["A", "B"], ["B"], []);
  conferir(fechamentoCo(ida.selecao, g, { removeu: "A" }), ["B"], [], []);
  conferir(fechamentoCo(ida.selecao, g, { removeu: "B" }), [], [], ["A"]);
});

test("fechamentoCo: aceita a seleção de antes ou a de depois do clique", () => {
  assert.deepEqual(
    fechamentoCo(["A"], CADEIA, { adicionou: "A" }),
    fechamentoCo([], CADEIA, { adicionou: "A" }));
  assert.deepEqual(
    fechamentoCo(["A", "B"], CADEIA, { removeu: "C" }),
    fechamentoCo(["A", "B", "C"], CADEIA, { removeu: "C" }));
});

test("fechamentoCo: co concluído não é puxado; concluídas e desconhecidas são ignoradas", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc(FEITA) });
  conferir(fechamentoCo(["B", "ZZZ"], g, { adicionou: "A" }), ["A"], [], []);
  conferir(fechamentoCo(["A"], g, { removeu: "B" }), ["A"], [], []);
  conferir(fechamentoCo([], g, { adicionou: "ZZZ" }), [], [], []);
});

test("fechamentoCo: conserta uma seleção que já chegou inválida", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc(), C: disc() });
  conferir(fechamentoCo(["A"], g, { adicionou: "C" }), ["A", "C", "B"], ["B"], []);
  conferir(fechamentoCo(["A", "C"], g, { removeu: "C" }), [], [], ["A"]);
});

test("fechamentoCo: mudanca malformada é erro de programação", () => {
  for (const mudanca of [undefined, {}, { adicionou: "A", removeu: "B" }]) {
    assert.throws(() => fechamentoCo([], CADEIA, mudanca), TypeError);
  }
});

test("fechamentoCo: partindo de dentro de disponiveis, continua dentro", () => {
  const g = grade({ A: disc({ co: ["B"] }), B: disc(), C: disc({ pre: ["B"] }) });
  const livres = disponiveis(g);
  const { selecao } = fechamentoCo([], g, { adicionou: "A" });
  assert.ok([...selecao].every((c) => livres.has(c)));
});

test("selecaoValida: todo co na seleção ou concluído", () => {
  assert.equal(selecaoValida([], CADEIA), true);
  assert.equal(selecaoValida(["C"], CADEIA), true);
  assert.equal(selecaoValida(["B", "C"], CADEIA), true);
  assert.equal(selecaoValida(["A", "B"], CADEIA), false);
  const g = grade({ A: disc({ co: ["B"] }), B: disc(FEITA) });
  assert.equal(selecaoValida(["A"], g), true);
});

// ---------- ciclos e co incompatível ----------

test("encontrarCicloPre: null sem ciclo; ciclo em co não conta", () => {
  assert.equal(encontrarCicloPre(DIAMANTE), null);
  assert.equal(encontrarCicloPre(grade({ A: disc({ co: ["B"] }), B: disc({ co: ["A"] }) })), null);
});

test("encontrarCicloPre: cada código exige o seguinte e o primeiro se repete", () => {
  const g = grade({
    X: disc({ pre: ["A"] }), // leva ao ciclo, mas não faz parte dele
    A: disc({ pre: ["B"] }),
    B: disc({ pre: ["C"] }),
    C: disc({ pre: ["A"] }),
  });
  assert.deepEqual(encontrarCicloPre(g), ["A", "B", "C", "A"]);
  assert.deepEqual(encontrarCicloPre(grade({ A: disc({ pre: ["A"] }) })), ["A", "A"]);
});

test("encontrarCicloPre: cadeia muito longa não estoura a pilha", () => {
  const n = 50000;
  const disciplinas = {};
  for (let i = 0; i < n; i++) disciplinas[`D${i}`] = disc({ pre: i + 1 < n ? [`D${i + 1}`] : [] });
  assert.equal(encontrarCicloPre(grade(disciplinas)), null);
});

test("coIncompativeis: devolve todos os casos, com o caminho mais curto de B até A", () => {
  const g = grade({
    A: disc({ co: ["D", "B"] }),
    B: disc({ pre: ["A"] }),
    C: disc({ pre: ["B"] }),
    D: disc({ pre: ["C", "B"] }),
  });
  assert.deepEqual(coIncompativeis(g), [
    { a: "A", b: "D", caminho: ["D", "B", "A"] },
    { a: "A", b: "B", caminho: ["B", "A"] },
  ]);
});

test("coIncompativeis: co mútuo e B ancestral de A são aceitos", () => {
  assert.deepEqual(coIncompativeis(grade({ A: disc({ co: ["B"] }), B: disc({ co: ["A"] }) })), []);
  assert.deepEqual(coIncompativeis(grade({ A: disc({ pre: ["B"], co: ["B"] }), B: disc() })), []);
});

// ---------- pureza ----------

test("nenhuma função altera a grade nem a seleção recebidas", () => {
  const g = congelar(structuredClone(CADEIA));
  const selecao = new Set(["A", "B", "C"]);
  ancestrais("A", g);
  descendentes("A", g);
  coDe("A", g);
  coPor("B", g);
  chConcluida(g);
  disponiveis(g);
  selecaoValida(selecao, g);
  fechamentoCo(selecao, g, { removeu: "C" });
  encontrarCicloPre(g);
  coIncompativeis(g);
  igual(selecao, ["A", "B", "C"]);
});

// ---------- oráculo: força bruta em grafos aleatórios pequenos ----------

// mulberry32: PRNG curto, para os casos serem os mesmos em toda execução.
function prng(semente) {
  return () => {
    semente = (semente + 0x6D2B79F5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Até 8 nós, com `pre` e `co` arbitrários (inclusive ciclos).
function gradeAleatoria(rnd) {
  const codigos = "ABCDEFGH".slice(0, 1 + Math.floor(rnd() * 8)).split("");
  const sortear = (eu, p) => codigos.filter((c) => c !== eu && rnd() < p);
  return grade(Object.fromEntries(codigos.map((c) => [c, disc({
    pre: sortear(c, 0.12),
    co: sortear(c, 0.18),
    cargaHoraria: 30,
    cargaHorariaMinima: rnd() < 0.2 ? 30 * Math.floor(rnd() * 4) : 0,
    student: { concluida: rnd() < 0.3 },
  })])));
}

const subconjuntos = (lista) => Array.from({ length: 1 << lista.length },
  (_, mascara) => lista.filter((_, i) => mascara & (1 << i)));

test("oráculo: disponiveis e fechamentoCo contra a enumeração de todos os subconjuntos", () => {
  const rnd = prng(20261212);
  for (let caso = 0; caso < 2000; caso++) {
    const g = gradeAleatoria(rnd);
    const d = g.disciplinas;
    const codigos = Object.keys(d);
    const feita = (c) => d[c].student.concluida;
    const pendentes = codigos.filter((c) => !feita(c));
    const horas = codigos.filter(feita).length * 30;
    const msg = `caso ${caso}: ${JSON.stringify(g)}`;

    // Definições reescritas aqui, sem usar nada do módulo.
    const coOk = (s) => s.every((a) => d[a].co.every((b) => feita(b) || s.includes(b)));
    const cursavel = (s) => coOk(s)
      && s.every((a) => d[a].pre.every(feita) && d[a].cargaHorariaMinima <= horas);

    // A união de conjuntos cursáveis é cursável, logo ela é o maior deles.
    const uniao = new Set(subconjuntos(pendentes).filter(cursavel).flat());
    assert.deepEqual(disponiveis(g), new Set(pendentes.filter((c) => uniao.has(c))), msg);

    const selecao = codigos.filter(() => rnd() < 0.4);
    const clicado = codigos[Math.floor(rnd() * codigos.length)];
    const adicionar = rnd() < 0.5;
    const mudanca = adicionar ? { adicionou: clicado } : { removeu: clicado };
    const r = fechamentoCo(selecao, g, mudanca);
    const final = [...r.selecao];

    assert.ok(selecaoValida(r.selecao, g) && coOk(final), msg);
    const denovo = fechamentoCo(r.selecao, g, mudanca);
    assert.deepEqual(denovo.selecao, r.selecao, msg);
    assert.equal(denovo.adicionadas.size + denovo.removidas.size, 0, msg);

    // Não mexe além do necessário: ao adicionar, é o menor conjunto válido que
    // contém a base; ao remover, o maior conjunto válido contido nela.
    const base = pendentes.filter((c) => adicionar
      ? selecao.includes(c) || c === clicado
      : selecao.includes(c) && c !== clicado);
    const validos = subconjuntos(pendentes).filter((s) => coOk(s) && (adicionar
      ? base.every((c) => s.includes(c))
      : s.every((c) => base.includes(c))));
    for (const s of validos) {
      const [dentro, fora] = adicionar ? [final, s] : [s, final];
      assert.ok(dentro.every((c) => fora.includes(c)), msg);
    }
  }
});
