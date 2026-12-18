// Grupo 6 da spec (§8): js/core/layout.js, com grades montadas à mão.
// As propriedades sobre muitas grades sorteadas e sobre os `.json` reais estão em
// layout-propriedades.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  posicionar,
  reorganizar,
  posicaoLivre,
  FOLGA_COLUNAS_STUBS,
  FOLGA_NOS_STUBS,
  PESO_CENTRALIZACAO,
  AMORTECIMENTO,
  LIMIAR_PARADA,
  ITERACOES_MAX,
  FOLGA_LIVRE_FRACAO,
  PASSO_ESPIRAL_FRACAO,
} from "../../js/core/layout.js";

// ---------- fixtures ----------

// Valores diferentes dos de produção (128 e 16), para provar que o módulo usa o
// que recebe e não números fixos.
const LADO = 100;
const STUB = 10;
const OPC = { lado: LADO, stub: STUB };
const PASSO_X = LADO + FOLGA_COLUNAS_STUBS * STUB;
const FOLGA = FOLGA_NOS_STUBS * STUB;
const PASSO_Y = LADO + FOLGA;
const TOL = 0.011; // a saída é arredondada em 2 casas

const disc = (periodo, extra = {}) => ({
  nome: "d",
  tipo: periodo === 0 ? "optativa" : "obrigatoria",
  periodo,
  cargaHoraria: 60,
  cargaHorariaMinima: 0,
  pre: [],
  co: [],
  ...extra,
});
// Optativa trazida ao grafo (sem posição).
const opt = (extra = {}) => disc(0, { view: { noGrafo: true }, ...extra });
const fixoEm = (periodo, x, y, extra = {}) =>
  disc(periodo, { view: { noGrafo: true, x, y, arestas: {} }, ...extra });
const grade = (disciplinas, periodos = 8) => ({
  curso: "Teste",
  grade: "1",
  periodos,
  maximoPeriodos: periodos + 2,
  disciplinas,
});

const entradas = (mapa) => [...mapa.entries()];
const sobrepoe = (a, b) => Math.abs(a.x - b.x) < LADO && Math.abs(a.y - b.y) < LADO;
function semSobreposicao(pontos) {
  for (let i = 0; i < pontos.length; i++) {
    for (let j = i + 1; j < pontos.length; j++) {
      assert.ok(!sobrepoe(pontos[i], pontos[j]), `sobrepõem: ${JSON.stringify(pontos[i])} e ${JSON.stringify(pontos[j])}`);
    }
  }
}
const quase = (obtido, esperado, tolerancia = TOL) =>
  assert.ok(Math.abs(obtido - esperado) <= tolerancia, `${obtido} != ${esperado}`);
const congelar = (o) => {
  if (o !== null && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(congelar);
  }
  return o;
};

// ---------- parâmetros e casos de borda ----------

test("lado e stub são obrigatórios nas três funções", () => {
  const g = grade({ A: disc(1) });
  for (const fn of [posicionar, reorganizar]) {
    assert.throws(() => fn(g), TypeError);
    assert.throws(() => fn(g, {}), TypeError);
    assert.throws(() => fn(g, { lado: LADO }), TypeError);
    assert.throws(() => fn(g, { stub: STUB }), TypeError);
    assert.throws(() => fn(g, { lado: 0, stub: STUB }), TypeError);
    assert.throws(() => fn(g, { lado: LADO, stub: -1 }), TypeError);
    assert.throws(() => fn(g, { lado: LADO, stub: NaN }), TypeError);
    assert.throws(() => fn(g, { lado: "100", stub: STUB }), TypeError);
  }
  assert.throws(() => posicaoLivre(g, { x: 0, y: 0 }), TypeError);
  assert.throws(() => posicaoLivre(g, { x: 0, y: 0 }, {}), TypeError);
  assert.throws(() => posicaoLivre(g, { x: 0, y: 0 }, { lado: Infinity }), TypeError);
});

test("grade que não é objeto e ponto inválido lançam TypeError", () => {
  assert.throws(() => reorganizar(null, OPC), TypeError);
  assert.throws(() => posicionar(undefined, OPC), TypeError);
  assert.throws(() => posicaoLivre(null, { x: 0, y: 0 }, OPC), TypeError);
  const g = grade({});
  assert.throws(() => posicaoLivre(g, null, OPC), TypeError);
  assert.throws(() => posicaoLivre(g, { x: 0 }, OPC), TypeError);
  assert.throws(() => posicaoLivre(g, { x: NaN, y: 0 }, OPC), TypeError);
});

test("grafo vazio devolve Map vazio (sem disciplinas, nenhuma no grafo, ou tudo fixo)", () => {
  assert.equal(reorganizar(grade({}), OPC).size, 0);
  assert.equal(posicionar(grade({}), OPC).size, 0);
  assert.equal(reorganizar({ periodos: 8 }, OPC).size, 0);
  const foraDoGrafo = grade({
    A: disc(1, { view: { noGrafo: false } }),
    B: opt({ view: { noGrafo: false, x: 0, y: 0 } }),
    C: disc(0),
  });
  assert.equal(reorganizar(foraDoGrafo, OPC).size, 0);
  const tudoFixo = grade({ A: fixoEm(1, 0, 0), B: fixoEm(2, PASSO_X, 0) });
  assert.equal(posicionar(tudoFixo, OPC).size, 0);
  assert.equal(reorganizar(tudoFixo, OPC).size, 2);
});

test("não muta a grade (entrada congelada) nas três funções", () => {
  const g = congelar(
    grade({
      A: disc(1),
      B: disc(2, { pre: ["A"], co: ["C"] }),
      C: disc(2),
      O: opt({ pre: ["B"] }),
      F: fixoEm(3, 5, 5, { pre: ["B"] }),
    }),
  );
  reorganizar(g, OPC);
  posicionar(g, OPC);
  posicaoLivre(g, { x: 0, y: 0 }, OPC);
});

test("constantes da simulação têm valores sensatos (a centralização é leve; o amortecimento, parcial)", () => {
  assert.ok(PESO_CENTRALIZACAO > 0 && PESO_CENTRALIZACAO <= 0.2);
  assert.ok(AMORTECIMENTO > 0 && AMORTECIMENTO < 1);
  assert.ok(LIMIAR_PARADA > 0 && LIMIAR_PARADA <= 0.1);
  assert.ok(Number.isInteger(ITERACOES_MAX) && ITERACOES_MAX >= 100);
  assert.equal(FOLGA_LIVRE_FRACAO, 0.25);
  assert.equal(PASSO_ESPIRAL_FRACAO, 0.25);
});

test("a saída é arredondada em 2 casas decimais", () => {
  const g = grade({
    P1: fixoEm(1, 0, 333.3333333),
    P2: fixoEm(1, 0, -777.7777777),
    A: disc(2, { pre: ["P1", "P2"] }),
    B: disc(2, { pre: ["P1"] }),
  });
  for (const p of posicionar(g, OPC).values()) {
    for (const v of [p.x, p.y]) assert.ok(Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, `${v}`);
  }
});

// ---------- colunas ----------

test("todos do mesmo período têm o mesmo x, e o x é (período - 1) · passo", () => {
  const g = grade({
    A: disc(1),
    B: disc(1),
    C: disc(2, { pre: ["A"] }),
    D: disc(2),
    E: disc(3, { pre: ["C"] }),
    F: disc(3, { pre: ["D"] }),
    G: disc(3),
  });
  const m = reorganizar(g, OPC);
  for (const [codigo, periodo] of [["A", 1], ["B", 1], ["C", 2], ["D", 2], ["E", 3], ["F", 3], ["G", 3]]) {
    assert.equal(m.get(codigo).x, (periodo - 1) * PASSO_X, codigo);
  }
});

test("o espaço entre colunas cabe a rota (>= 4·stub, borda a borda) e os quadrados não se tocam", () => {
  assert.ok(PASSO_X - LADO >= 4 * STUB);
  assert.ok(FOLGA_COLUNAS_STUBS >= 4);
  assert.ok(PASSO_X > LADO);
});

test("período sem nenhuma obrigatória continua ocupando a sua coluna", () => {
  const g = grade({ A: disc(1), B: disc(3, { pre: ["A"] }) }, 4);
  const m = reorganizar(g, OPC);
  assert.equal(m.get("A").x, 0);
  assert.equal(m.get("B").x, 2 * PASSO_X);
});

test("sem arestas, a coluna fica na ordem do JSON, empilhada e centrada em y = 0", () => {
  const g = grade({ A: disc(1), B: disc(1), C: disc(1) });
  const m = reorganizar(g, OPC);
  assert.deepEqual(entradas(m).map(([c]) => c), ["A", "B", "C"]);
  quase(m.get("A").y, -PASSO_Y);
  quase(m.get("B").y, 0);
  quase(m.get("C").y, PASSO_Y);
  const unico = reorganizar(grade({ A: disc(1) }), OPC);
  assert.deepEqual(unico.get("A"), { x: 0, y: 0 });
});

test("nenhuma sobreposição, e folga vertical respeitada dentro da coluna", () => {
  const g = grade({
    A: disc(1), B: disc(1), C: disc(1), D: disc(1),
    E: disc(2, { pre: ["A", "D"] }),
    F: disc(2, { pre: ["A"] }),
    G: disc(2, { pre: ["A"] }),
    H: disc(2, { pre: ["A"] }),
    I: disc(3, { pre: ["E", "F", "G", "H"] }),
  });
  const m = reorganizar(g, OPC);
  semSobreposicao([...m.values()]);
  const coluna2 = ["E", "F", "G", "H"].map((c) => m.get(c).y).sort((a, b) => a - b);
  for (let i = 1; i < coluna2.length; i++) assert.ok(coluna2[i] - coluna2[i - 1] >= PASSO_Y - TOL);
});

test("o nó vai para o baricentro dos vizinhos que estão fixos (com a leve centralização)", () => {
  const g = grade({
    P: fixoEm(1, 0, 1000),
    C: disc(2, { pre: ["P"] }),
  });
  const m = posicionar(g, OPC);
  assert.deepEqual([...m.keys()], ["C"]);
  assert.equal(m.get("C").x, PASSO_X);
  // alvo = (1 - PESO) · 1000; a convergência para com erro < LIMIAR / AMORTECIMENTO
  quase(m.get("C").y, (1 - PESO_CENTRALIZACAO) * 1000, 0.5);
});

test("filhos de pais em alturas diferentes ficam entre os pais (baricentro), sem sair da ordem", () => {
  const g = grade({
    P1: fixoEm(1, 0, -600),
    P2: fixoEm(1, 0, 600),
    A: disc(2, { pre: ["P1"] }),
    B: disc(2, { pre: ["P2"] }),
  });
  const m = posicionar(g, OPC);
  assert.ok(m.get("A").y < m.get("B").y);
  assert.ok(m.get("A").y < -400 && m.get("B").y > 400);
});

test("é determinístico: duas execuções dão o mesmo resultado, na mesma ordem de chaves", () => {
  const monta = () =>
    grade({
      A: disc(1), B: disc(1), C: disc(1),
      D: disc(2, { pre: ["A", "C"], co: ["E"] }),
      E: disc(2, { pre: ["B"] }),
      F: disc(2),
      G: disc(3, { pre: ["D", "F"] }),
      O: opt({ pre: ["G"] }),
    });
  const a = entradas(reorganizar(monta(), OPC));
  const b = entradas(reorganizar(monta(), OPC));
  assert.deepEqual(a, b);
  assert.deepEqual(a.map(([c]) => c), ["A", "B", "C", "D", "E", "F", "G", "O"]);
});

// ---------- co-requisitos ----------

// Posições da coluna, de cima para baixo.
const colunaOrdenada = (m, codigos) =>
  codigos.map((c) => ({ c, ...m.get(c) })).sort((a, b) => a.y - b.y);

test("par co do mesmo período fica adjacente mesmo quando os pais puxam para lados opostos", () => {
  const g = grade({
    P1: disc(1), P2: disc(1), P3: disc(1), P4: disc(1),
    A: disc(2, { pre: ["P1"], co: ["B"] }),
    X: disc(2, { pre: ["P2"] }),
    Y: disc(2, { pre: ["P3"] }),
    B: disc(2, { pre: ["P4"] }),
  });
  const m = reorganizar(g, OPC);
  const col = colunaOrdenada(m, ["A", "X", "Y", "B"]);
  const iA = col.findIndex((p) => p.c === "A");
  const iB = col.findIndex((p) => p.c === "B");
  assert.equal(Math.abs(iA - iB), 1, "A e B têm de ser vizinhos na coluna");
  quase(Math.abs(m.get("A").y - m.get("B").y), PASSO_Y);
  semSobreposicao([...m.values()]);
});

test("cadeia de co (A co B, B co C) forma um bloco contíguo, na ordem do JSON", () => {
  const g = grade({
    A: disc(1, { co: ["B"] }),
    Z: disc(1),
    B: disc(1, { co: ["C"] }),
    C: disc(1),
  });
  const m = reorganizar(g, OPC);
  const col = colunaOrdenada(m, ["A", "B", "C", "Z"]);
  assert.deepEqual(col.map((p) => p.c), ["A", "B", "C", "Z"]);
  quase(m.get("B").y - m.get("A").y, PASSO_Y);
  quase(m.get("C").y - m.get("B").y, PASSO_Y);
});

test("co mútuo (A em B.co e B em A.co) vale como um par só", () => {
  const g = grade({
    A: disc(1, { co: ["B"] }),
    C: disc(1),
    B: disc(1, { co: ["A"] }),
  });
  const m = reorganizar(g, OPC);
  quase(Math.abs(m.get("A").y - m.get("B").y), PASSO_Y);
  semSobreposicao([...m.values()]);
});

test("o bloco co anda junto: o vizinho externo de um membro leva o bloco inteiro", () => {
  const g = grade({
    F: fixoEm(1, 0, 1000),
    A: disc(2, { pre: ["F"], co: ["B"] }),
    B: disc(2),
  });
  const m = posicionar(g, OPC);
  // A leve centralização age sobre o centro do bloco: o centro quer ficar onde A
  // (meio passo acima do centro) cai em 1000, encolhido em direção a y = 0.
  const centro = (1 - PESO_CENTRALIZACAO) * (1000 + PASSO_Y / 2);
  quase(m.get("A").y, centro - PASSO_Y / 2, 0.5);
  quase(m.get("B").y - m.get("A").y, PASSO_Y);
});

test("co entre períodos diferentes não quebra, não força adjacência e cada nó fica na sua coluna", () => {
  const g = grade({
    A: disc(1, { co: ["B"] }),
    B: disc(2),
    C: disc(1), D: disc(1), E: disc(2),
  });
  const m = reorganizar(g, OPC);
  assert.equal(m.get("A").x, 0);
  assert.equal(m.get("B").x, PASSO_X);
  semSobreposicao([...m.values()]);
});

test("co com disciplina fora do grafo ou inexistente é ignorado", () => {
  const g = grade({
    A: disc(1, { co: ["F", "NAOEXISTE"] }),
    F: disc(1, { view: { noGrafo: false } }),
  });
  const m = reorganizar(g, OPC);
  assert.deepEqual([...m.keys()], ["A"]);
});

// ---------- nós já posicionados (fixos) ----------

test("posicionar devolve só os nós sem posição: os posicionados não entram no resultado", () => {
  const g = grade({
    A: fixoEm(1, 0, 0),
    B: disc(1),
    C: fixoEm(2, PASSO_X, 40, { pre: ["A"] }),
    D: disc(2, { pre: ["C"] }),
  });
  const m = posicionar(g, OPC);
  assert.deepEqual([...m.keys()], ["B", "D"]);
});

test("nó fixo no meio da coluna é obstáculo: os novos desviam dele, em cima ou embaixo", () => {
  const g = grade({
    B: disc(1),
    A: fixoEm(1, 0, 0),
    C: disc(1),
    D: disc(1),
  });
  const m = posicionar(g, OPC);
  const pontos = [{ x: 0, y: 0 }, ...m.values()];
  semSobreposicao(pontos);
  for (const [c, p] of m) {
    assert.equal(p.x, 0, c);
    assert.ok(Math.abs(p.y) >= PASSO_Y - TOL, `${c} fora da folga do fixo`);
  }
  // a ordem do JSON se mantém entre os livres
  assert.ok(m.get("B").y < m.get("C").y && m.get("C").y < m.get("D").y);
});

test("vão entre dois fixos: cabe o que cabe, o resto vai para fora e nada se sobrepõe", () => {
  // fixos em y = -100 e y = 100 (distância 200): entre eles, uma "vaga" de 80 de
  // folga livre, que não cabe um nó de 100 + folga. Os três livres ficam fora.
  const g = grade({
    F1: fixoEm(1, 0, -100),
    F2: fixoEm(1, 0, 100),
    A: disc(1), B: disc(1), C: disc(1),
  });
  const m = posicionar(g, OPC);
  semSobreposicao([{ x: 0, y: -100 }, { x: 0, y: 100 }, ...m.values()]);
  assert.equal(m.size, 3);
  // Nenhum cabe entre os fixos, então vão todos juntos para o vão de cima (empate
  // com o de baixo: o de cima ganha), empilhados e na ordem do JSON, sem que a
  // rede de segurança precise reposicionar ninguém.
  quase(m.get("A").y, -460);
  quase(m.get("B").y, -340);
  quase(m.get("C").y, -220);
});

test("vão entre dois fixos com espaço de sobra recebe um nó livre no meio", () => {
  const g = grade({
    F1: fixoEm(1, 0, -300),
    F2: fixoEm(1, 0, 300),
    A: disc(1),
  });
  const m = posicionar(g, OPC);
  quase(m.get("A").y, 0, 0.5);
});

test("nós novos usam o x dos fixos do mesmo período (mediana), não a fórmula", () => {
  const g = grade({
    F: fixoEm(2, 777, 0),
    Y: disc(2),
  });
  const m = posicionar(g, OPC);
  assert.equal(m.get("Y").x, 777);
  assert.ok(Math.abs(m.get("Y").y) >= PASSO_Y - TOL);
});

test("x da coluna com vários fixos: mediana (no número par, a do meio de baixo)", () => {
  const impar = grade({
    F1: fixoEm(2, 10, 0), F2: fixoEm(2, 30, 400), F3: fixoEm(2, 20, 800),
    Y: disc(2),
  });
  assert.equal(posicionar(impar, OPC).get("Y").x, 20);
  const par = grade({
    F1: fixoEm(2, 10, 0), F2: fixoEm(2, 40, 400), F3: fixoEm(2, 20, 800), F4: fixoEm(2, 30, 1200),
    Y: disc(2),
  });
  assert.equal(posicionar(par, OPC).get("Y").x, 20);
});

test("fixos empilhados no mesmo y (grade importada torta) não travam nem recebem sobreposição", () => {
  const g = grade({
    F1: fixoEm(1, 0, 0), F2: fixoEm(1, 0, 0), F3: fixoEm(1, 0, 50),
    A: disc(1), B: disc(1),
  });
  const m = posicionar(g, OPC);
  semSobreposicao([...m.values()]); // entre os fixos já há sobreposição de origem; só os novos são checados
  for (const p of m.values()) {
    for (const f of [{ x: 0, y: 0 }, { x: 0, y: 50 }]) assert.ok(!sobrepoe(p, f));
  }
});

test("fixo de outra coluna que invade a faixa horizontal também é obstáculo", () => {
  const g = grade({
    Z: fixoEm(5, 0, 0), // período 5, mas parado em cima da coluna do período 1
    A: disc(1),
    B: disc(1),
  });
  const m = posicionar(g, OPC);
  semSobreposicao([{ x: 0, y: 0 }, ...m.values()]);
  for (const p of m.values()) assert.ok(Math.abs(p.y) >= PASSO_Y - TOL);
});

test("rede de segurança: coluna deslocada pela mediana dos fixos não pode cair em cima de outra", () => {
  const g = grade({
    K: fixoEm(2, 40, 5000), // fixo longe, mas puxa o x do período 2 para 40
    A: disc(1),
    B: disc(2),
  });
  const m = posicionar(g, OPC);
  semSobreposicao([{ x: 40, y: 5000 }, ...m.values()]);
  for (const p of m.values()) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
});

test("reorganizar ignora as posições atuais: o resultado é o mesmo de uma grade sem view", () => {
  const base = () => ({
    A: disc(1), B: disc(1),
    C: disc(2, { pre: ["A"] }),
    D: disc(2, { pre: ["B"] }),
  });
  const limpa = reorganizar(grade(base()), OPC);
  const suja = base();
  suja.A = fixoEm(1, 9999, -9999);
  suja.C = fixoEm(2, -5, 7, { pre: ["A"] });
  const m = reorganizar(grade(suja), OPC);
  assert.deepEqual(entradas(m), entradas(limpa));
  assert.equal(m.size, 4);
});

// ---------- tolerância a grade não preparada (D24c) ----------

test("view ausente: obrigatória entra no grafo; optativa e eletiva ficam de fora", () => {
  const g = grade({
    A: disc(1),
    B: { ...disc(0), tipo: "eletiva" },
    C: disc(0),
  });
  assert.deepEqual([...reorganizar(g, OPC).keys()], ["A"]);
  assert.deepEqual([...posicionar(g, OPC).keys()], ["A"]);
});

test("noGrafo explícito sempre vale, inclusive false numa obrigatória e true numa optativa", () => {
  const g = grade({
    A: disc(1, { view: { noGrafo: false } }),
    B: disc(1, { view: { noGrafo: true } }),
    C: opt(),
    D: disc(0, { view: { noGrafo: false } }),
  });
  assert.deepEqual([...reorganizar(g, OPC).keys()].sort(), ["B", "C"]);
});

test("posição pela metade ou não finita conta como sem posição", () => {
  const g = grade({
    A: disc(1, { view: { noGrafo: true, x: 10 } }),
    B: disc(1, { view: { noGrafo: true, y: 10 } }),
    C: disc(1, { view: { noGrafo: true, x: NaN, y: 0 } }),
    D: disc(1, { view: { noGrafo: true, x: 0, y: Infinity } }),
    E: disc(1, { view: { noGrafo: true, x: "0", y: "0" } }),
    F: fixoEm(1, 0, 0),
  });
  assert.deepEqual([...posicionar(g, OPC).keys()], ["A", "B", "C", "D", "E"]);
});

test("pre e co com código inexistente, campos ausentes e período estranho não derrubam", () => {
  const g = grade({
    A: disc(1, { pre: ["NAO"], co: ["NAO2"] }),
    B: { tipo: "obrigatoria", periodo: 2 }, // sem pre, co nem nada
    C: { tipo: "obrigatoria", periodo: 2.5, pre: "A" }, // período não inteiro e pre malformado
    D: disc(1, { pre: ["D"] }), // auto-referência
  });
  const m = reorganizar(g, OPC);
  assert.equal(m.size, 4);
  for (const p of m.values()) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
});

test("período acima de `periodos` e `periodos` ausente: sem erro, x segue o número do período", () => {
  const g = grade({ A: disc(1), B: disc(5, { pre: ["A"] }) }, 2);
  assert.equal(reorganizar(g, OPC).get("B").x, 4 * PASSO_X);
  const sem = { disciplinas: { A: disc(1), O: opt({ pre: ["A"] }) } };
  assert.equal(reorganizar(sem, OPC).get("O").x, PASSO_X);
});

// ---------- optativas e eletivas no grafo (período 0), T02-D5 ----------

test("optativa sem pré-requisito vai para a coluna depois da última, mesmo com períodos finais vazios", () => {
  const g = grade({ A: disc(1), B: disc(2, { pre: ["A"] }), O: opt() }, 4);
  assert.equal(reorganizar(g, OPC).get("O").x, 4 * PASSO_X);
});

test("optativa vai para a coluna logo à direita do seu último pré-requisito desenhado", () => {
  const g = grade({
    A: disc(1), B: disc(2), C: disc(3),
    O: opt({ pre: ["A", "C"] }),
  });
  assert.equal(reorganizar(g, OPC).get("O").x, 3 * PASSO_X); // C está na coluna 2
});

test("optativa que exige optativa fica uma coluna depois dela", () => {
  const g = grade({
    A: disc(1),
    O1: opt({ pre: ["A"] }),
    O2: opt({ pre: ["O1"] }),
    O3: opt({ pre: ["O2"] }),
  });
  const m = reorganizar(g, OPC);
  assert.equal(m.get("O1").x, 1 * PASSO_X);
  assert.equal(m.get("O2").x, 2 * PASSO_X);
  assert.equal(m.get("O3").x, 3 * PASSO_X);
});

test("pré-requisito fora do grafo não conta para a coluna da optativa", () => {
  const g = grade(
    {
      A: disc(1, { view: { noGrafo: false } }),
      O: opt({ pre: ["A"] }),
    },
    4,
  );
  assert.equal(reorganizar(g, OPC).get("O").x, 4 * PASSO_X);
});

test("optativa com co-requisito obrigatório fica na coluna dele, ao lado, como par adjacente", () => {
  const g = grade({
    A: disc(1), B: disc(2), C: disc(3),
    O: opt({ co: ["C"] }),
    D: disc(3),
  });
  const m = reorganizar(g, OPC);
  assert.equal(m.get("O").x, 2 * PASSO_X);
  quase(Math.abs(m.get("O").y - m.get("C").y), PASSO_Y);
  semSobreposicao([...m.values()]);
});

test("optativa declarada como co por uma obrigatória fica na coluna dela", () => {
  const g = grade({
    A: disc(1), B: disc(2),
    M: disc(3, { co: ["O"] }),
    O: opt(),
  });
  const m = reorganizar(g, OPC);
  assert.equal(m.get("O").x, 2 * PASSO_X);
  quase(Math.abs(m.get("O").y - m.get("M").y), PASSO_Y);
});

test("co mútuo entre optativas as põe na mesma coluna", () => {
  const g = grade({
    A: disc(1), B: disc(2),
    O1: opt({ pre: ["A"], co: ["O2"] }),
    O2: opt({ pre: ["B"], co: ["O1"] }),
  });
  const m = reorganizar(g, OPC);
  assert.equal(m.get("O1").x, m.get("O2").x);
  assert.equal(m.get("O1").x, 2 * PASSO_X); // o maior dos dois: depois de B (coluna 1)
});

test("a coluna da optativa não depende da ordem do JSON", () => {
  const dados = {
    O2: opt({ pre: ["O1"] }),
    O1: opt({ pre: ["A"] }),
    A: disc(2),
  };
  const m = reorganizar(grade(dados), OPC);
  assert.equal(m.get("O1").x, 2 * PASSO_X);
  assert.equal(m.get("O2").x, 3 * PASSO_X);
});

test("ciclo de pre (grade inválida) não trava e devolve posições finitas", () => {
  const g = grade({ O1: opt({ pre: ["O2"] }), O2: opt({ pre: ["O1"] }) });
  const m = reorganizar(g, OPC);
  assert.equal(m.size, 2);
  for (const p of m.values()) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  semSobreposicao([...m.values()]);
});

// ---------- posicaoLivre ----------

// Valores do contrato escritos por extenso (e não derivados das constantes do
// módulo): se alguém mudar a folga ou o passo da espiral, estes testes avisam.
const FOLGA_LIVRE = 2 * STUB;
const LIMITE_LIVRE = LADO + FOLGA_LIVRE;
const PASSO_ESPIRAL = LADO / 4;
const livreDe = (p, nos) =>
  nos.every((n) => Math.abs(n.x - p.x) >= LIMITE_LIVRE || Math.abs(n.y - p.y) >= LIMITE_LIVRE);
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("posicaoLivre devolve o próprio ponto, como objeto novo, se está livre", () => {
  const g = grade({ A: fixoEm(1, 0, 0) });
  const ponto = { x: 500, y: -40 };
  const r = posicaoLivre(g, ponto, OPC);
  assert.deepEqual(r, { x: 500, y: -40 });
  assert.notEqual(r, ponto);
  assert.deepEqual(posicaoLivre(grade({}), { x: 3, y: 4 }, OPC), { x: 3, y: 4 });
});

test("posicaoLivre: ponto sobre um nó vai para o ponto livre mais próximo (precisão de um passo da espiral)", () => {
  const g = grade({ A: fixoEm(1, 0, 0) });
  const r = posicaoLivre(g, { x: 10, y: 10 }, OPC);
  assert.ok(livreDe(r, [{ x: 0, y: 0 }]));
  const minimo = LIMITE_LIVRE - 10; // sair pelo eixo mais próximo
  assert.ok(distancia(r, { x: 10, y: 10 }) >= minimo - 1e-9);
  assert.ok(distancia(r, { x: 10, y: 10 }) <= minimo + 2 * PASSO_ESPIRAL);
});

test("posicaoLivre sai pelo lado mais próximo, qualquer que seja (não só para a direita)", () => {
  const g = grade({ A: fixoEm(1, 0, 0) });
  const r = posicaoLivre(g, { x: -60, y: 0 }, OPC);
  assert.ok(livreDe(r, [{ x: 0, y: 0 }]));
  const minimo = LIMITE_LIVRE - 60; // a borda livre é x = -120
  assert.ok(distancia(r, { x: -60, y: 0 }) >= minimo - 1e-9);
  assert.ok(distancia(r, { x: -60, y: 0 }) <= minimo + 2 * PASSO_ESPIRAL);
  assert.ok(r.x < 0);
});

test("posicaoLivre respeita a folga: encostar não vale", () => {
  const g = grade({ A: fixoEm(1, 0, 0) });
  // a 110 de distância os quadrados (lado 100) não se tocam, mas a folga (20) é violada
  const r = posicaoLivre(g, { x: LADO + 10, y: 0 }, OPC);
  assert.ok(livreDe(r, [{ x: 0, y: 0 }]));
  assert.notDeepEqual(r, { x: LADO + 10, y: 0 });
});

test("posicaoLivre só considera nós desenhados: fora do grafo ou sem posição não contam", () => {
  const g = grade({
    A: disc(1, { view: { noGrafo: false, x: 0, y: 0 } }),
    B: disc(1, { view: { noGrafo: true } }),
    C: disc(1),
    D: disc(1, { view: { noGrafo: true, x: 5 } }),
  });
  assert.deepEqual(posicaoLivre(g, { x: 0, y: 0 }, OPC), { x: 0, y: 0 });
});

test("posicaoLivre sai de dentro de um anel de nós e acha lugar livre", () => {
  const anel = [];
  for (const dx of [-100, 0, 100]) for (const dy of [-100, 0, 100]) anel.push({ x: dx, y: dy });
  const g = grade(Object.fromEntries(anel.map((p, i) => [`N${i}`, fixoEm(1, p.x, p.y)])));
  const r = posicaoLivre(g, { x: 0, y: 0 }, OPC);
  assert.ok(livreDe(r, anel));
  const minimo = 100 + LIMITE_LIVRE; // do centro à borda livre
  assert.ok(distancia(r, { x: 0, y: 0 }) >= minimo - 1e-9);
  assert.ok(distancia(r, { x: 0, y: 0 }) <= minimo + 2 * PASSO_ESPIRAL);
});

test("posicaoLivre é determinística e não muta a grade", () => {
  const g = congelar(grade({ A: fixoEm(1, 0, 0), B: fixoEm(1, 90, 30) }));
  const a = posicaoLivre(g, { x: 20, y: 0 }, OPC);
  const b = posicaoLivre(g, { x: 20, y: 0 }, OPC);
  assert.deepEqual(a, b);
});

test("posicaoLivre com muitos nós ainda termina e não sobrepõe ninguém", () => {
  const nos = {};
  const pontos = [];
  for (let i = 0; i < 15; i++) {
    for (let j = 0; j < 15; j++) {
      nos[`N${i}_${j}`] = fixoEm(1, i * LIMITE_LIVRE, j * LIMITE_LIVRE);
      pontos.push({ x: i * LIMITE_LIVRE, y: j * LIMITE_LIVRE });
    }
  }
  const r = posicaoLivre(grade(nos), { x: 7 * LIMITE_LIVRE, y: 7 * LIMITE_LIVRE }, OPC);
  assert.ok(livreDe(r, pontos));
});

test("posicaoLivre usa stub opcional e preserva a folga antiga sem stub", () => {
  const g = grade({ A: fixoEm(1, 0, 0) });
  const p = { x: 121, y: 0 };
  assert.deepEqual(posicaoLivre(g, p, OPC), p);
  assert.notDeepEqual(posicaoLivre(g, p, { lado: LADO }), p);
  assert.notDeepEqual(posicaoLivre(g, p, { lado: LADO, stub: 20 }), p);
});
