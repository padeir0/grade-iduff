// Grupo 5 da spec (§8): js/core/rota.js, com grades montadas à mão.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LADO_NO, STUB, PASSO_CONTATO, ESPESSURA_ARESTA,
  chaveAresta, facesIniciais, rotear, calcularRotas, encaixarFace, completarArestas,
  materializarQuinas, inserirQuina, moverQuina, removerQuina, definirFace,
} from "../../js/core/rota.js";

// ---------- apoio ----------

const FACES = ["N", "E", "S", "W"];
const DIR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const EPS = 1e-9;

// PRNG de semente fixa (mulberry32): uma falha se repete em toda execução.
function prng(semente) {
  return () => {
    let t = (semente += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const escolher = (r, lista) => lista[Math.floor(r() * lista.length)];
// Mistura grade grossa (força alinhamentos e coincidências), reais e valores longe.
const coord = (r) => {
  const t = r();
  if (t < 0.6) return Math.floor(r() * 17 - 8) * 16;
  if (t < 0.95) return r() * 600 - 300;
  return r() * 2e6 - 1e6;
};

const no = (x, y, extra = {}) => ({
  pre: [], co: [], ...extra, view: { noGrafo: true, x, y, arestas: {}, ...extra.view },
});
const grade = (disciplinas) => ({ disciplinas });
const congelar = (o) => {
  if (o !== null && typeof o === "object") Object.values(o).forEach(congelar);
  return Object.freeze(o);
};

const noSegmento = ([x, y], [ax, ay], [bx, by]) =>
  x >= Math.min(ax, bx) - EPS && x <= Math.max(ax, bx) + EPS
  && y >= Math.min(ay, by) - EPS && y <= Math.max(ay, by) + EPS;

// I1, I2, I3 e a passagem, em ordem, por todos os waypoints.
function conferir(pontos, A, faceA, B, faceB, waypoints = []) {
  const contexto = JSON.stringify({ A, faceA, B, faceB, waypoints, pontos });
  assert.deepEqual(pontos[0], [A.x, A.y], contexto);
  assert.deepEqual(pontos.at(-1), [B.x, B.y], contexto);
  const horizontal = pontos.slice(1).map((q, i) => {
    const p = pontos[i];
    assert.ok((p[0] === q[0]) !== (p[1] === q[1]), `I1/I2 segmento ${i}: ${contexto}`);
    return p[1] === q[1];
  });
  // Alternar H/V exclui de uma vez colineares e retornos de 180°.
  horizontal.slice(1).forEach((h, i) => assert.notEqual(h, horizontal[i], `I2: ${contexto}`));
  const ponta = (p, q, [dx, dy]) => (q[0] - p[0]) * dx + (q[1] - p[1]) * dy;
  assert.ok(ponta(pontos[0], pontos[1], DIR[faceA]) >= STUB - EPS, `I3 saída: ${contexto}`);
  assert.ok(ponta(pontos.at(-1), pontos.at(-2), DIR[faceB]) >= STUB - EPS, `I3 chegada: ${contexto}`);
  let i = 0;
  for (const w of waypoints) {
    while (i < pontos.length - 1 && !noSegmento(w, pontos[i], pontos[i + 1])) i++;
    assert.ok(i < pontos.length - 1, `waypoint ${w} fora da rota: ${contexto}`);
  }
}

const conferirGrade = (g) => {
  for (const r of calcularRotas(g).values()) {
    conferir(r.pontos, r.contatoMae, r.contatoMae.face, r.contatoFilho, r.contatoFilho.face, r.quinas ?? []);
  }
};
const rota = (g, filho = "B", mae = "A") => calcularRotas(g).get(chaveAresta(filho, mae));
const par = (x = 400, y = 100, extra = {}) => grade({ A: no(0, 0), B: no(x, y, { pre: ["A"], ...extra }) });

// ---------- constantes e faces ----------

test("constantes e chave de aresta", () => {
  assert.deepEqual([LADO_NO, STUB, PASSO_CONTATO, ESPESSURA_ARESTA], [128, 16, 12, 4]);
  assert.equal(chaveAresta("B", "A"), "B:A");
});

test("facesIniciais: lateral a partir de 160 entre centros; antes disso, mesma coluna", () => {
  const f = (x, y) => Object.values(facesIniciais({ x: 0, y: 0 }, { x, y })).join("");
  assert.equal(f(160, 50), "EW");
  assert.equal(f(-160, 50), "WE");
  assert.equal(f(159, 50), "SN");
  assert.equal(f(-159, -50), "NS");
  assert.equal(f(0, 0), "SN");
});

test("encaixarFace: face mais próxima; na diagonal vence E/W", () => {
  const c = { x: 10, y: 10 };
  const f = (x, y) => encaixarFace(c, { x, y });
  assert.deepEqual([f(10, -90), f(90, 12), f(12, 90), f(-90, 12)], ["N", "E", "S", "W"]);
  assert.deepEqual([f(20, 20), f(0, 0), f(10, 10)], ["E", "W", "E"]);
});

// ---------- rotear ----------

test("rota padrão é meio-vertical-meio nas quatro direções, com null ou []", () => {
  const O = { x: 0, y: 0 };
  for (const vazio of [null, []]) {
    assert.deepEqual(rotear(O, "E", vazio, { x: 100, y: 60 }, "W"), [[0, 0], [50, 0], [50, 60], [100, 60]]);
    assert.deepEqual(rotear(O, "W", vazio, { x: -100, y: 60 }, "E"), [[0, 0], [-50, 0], [-50, 60], [-100, 60]]);
    assert.deepEqual(rotear(O, "S", vazio, { x: 60, y: 100 }, "N"), [[0, 0], [0, 50], [60, 50], [60, 100]]);
    assert.deepEqual(rotear(O, "N", vazio, { x: 60, y: -100 }, "S"), [[0, 0], [0, -50], [60, -50], [60, -100]]);
  }
  assert.deepEqual(rotear(O, "E", null, { x: 100, y: 0 }, "W"), [[0, 0], [100, 0]]);
});

test("faces não opostas usam o conector em L; face inválida lança TypeError", () => {
  assert.deepEqual(rotear({ x: 0, y: 0 }, "E", [], { x: 100, y: 100 }, "N"), [[0, 0], [100, 0], [100, 100]]);
  assert.throws(() => rotear({ x: 0, y: 0 }, "X", null, { x: 1, y: 1 }, "N"), TypeError);
});

test("propriedade: I1–I3 e waypoints em ordem, com quaisquer faces e posições", () => {
  const r = prng(1);
  for (let caso = 0; caso < 3000; caso++) {
    const A = { x: coord(r), y: coord(r) };
    const B = r() < 0.05 ? { ...A } : { x: coord(r), y: coord(r) };
    const [faceA, faceB] = [escolher(r, FACES), escolher(r, FACES)];
    const waypoints = [];
    for (let n = Math.floor(r() * 5); n > 0; n--) {
      const especiais = [[A.x, A.y], [B.x, B.y], waypoints.at(-1) ?? [A.x, B.y]];
      waypoints.push(r() < 0.2 ? [...escolher(r, especiais)] : [coord(r), coord(r)]);
    }
    conferir(rotear(A, faceA, waypoints, B, faceB), A, faceA, B, faceB, waypoints);
  }
});

// ---------- calcularRotas ----------

test("calcularRotas: formato da Rota, sem mutar a grade", () => {
  const g = congelar(par());
  const r = rota(g);
  assert.deepEqual(r, {
    chave: "B:A", filho: "B", mae: "A", tipo: "pre",
    pontos: [[64, 0], [200, 0], [200, 100], [336, 100]],
    contatoMae: { x: 64, y: 0, face: "E" },
    contatoFilho: { x: 336, y: 100, face: "W" },
    quinas: null, automatica: true, mutua: false,
  });
});

test("calcularRotas: só com as duas pontas no grafo e com posição", () => {
  const g = grade({
    A: no(0, 0),
    B: no(400, 0, { view: { noGrafo: false } }),
    C: { pre: [], co: [], view: { noGrafo: true, arestas: {} } },
    D: no(400, 300, { pre: ["A", "B", "C", "Z"] }),
  });
  assert.deepEqual([...calcularRotas(g).keys()], ["D:A"]);
});

test("acúmulo: n arestas geram n pontos distintos e simétricos, na ordem da outra ponta", () => {
  for (let n = 1; n <= 5; n++) {
    const disciplinas = { A: no(0, 0) };
    for (let i = 0; i < n; i++) disciplinas[`F${i}`] = no(400, -200 * i, { pre: ["A"] });
    const rotas = calcularRotas(grade(disciplinas));
    const ys = [...Array(n).keys()].map((i) => rotas.get(`F${i}:A`).contatoMae.y);
    // F0 é o mais baixo, então recebe o maior deslocamento.
    assert.deepEqual(ys, [...Array(n).keys()].map((i) => ((n - 1) / 2 - i) * PASSO_CONTATO));
  }
});

test("acúmulo: entradas e saídas da mesma face contam juntas; empate pelo código", () => {
  const g = grade({
    A: no(400, 0),
    M: no(0, 0, { view: { arestas: {} } }),
    X: no(400, 0, { pre: ["M"] }),
    Y: no(400, 0, { pre: ["M"] }),
  });
  g.disciplinas.M.pre = ["A"];
  g.disciplinas.M.view.arestas.A = { saida: "W", entrada: "E", quinas: null };
  const r = calcularRotas(g);
  const ys = [r.get("M:A").contatoFilho.y, r.get("X:M").contatoMae.y, r.get("Y:M").contatoMae.y];
  assert.deepEqual(ys, [-PASSO_CONTATO, 0, PASSO_CONTATO]);
});

test("co mútuo gera uma só rota, pela entrada do menor código", () => {
  const g = grade({
    A: no(0, 0, { co: ["B"], view: { arestas: { B: { saida: "N", entrada: "N", quinas: null } } } }),
    B: no(0, 300, { co: ["A"] }),
  });
  const r = [...calcularRotas(g).values()];
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].chave, r[0].tipo, r[0].mutua], ["A:B", "co", true]);
  assert.equal(r[0].contatoFilho.face, "N");
  assert.throws(() => definirFace(g, "B", "A", "saida", "E"), { name: "TypeError", message: /co mútuo/ });
});

// ---------- operações ----------

test("completarArestas: cria o que falta, é idempotente e refazer sobrescreve", () => {
  const manual = { saida: "N", entrada: "N", quinas: [[1, 2]] };
  const g = grade({
    A: no(0, 0),
    B: no(400, 0, { pre: ["A"], view: { arestas: { A: manual } } }),
    C: no(0, 400, { co: ["A"] }),
  });
  completarArestas(g);
  assert.deepEqual(g.disciplinas.B.view.arestas.A, manual);
  assert.deepEqual(g.disciplinas.C.view.arestas.A, { saida: "S", entrada: "N", quinas: null });
  const antes = structuredClone(g);
  completarArestas(g);
  assert.deepEqual(g, antes);
  completarArestas(g, { refazer: true });
  assert.deepEqual(g.disciplinas.B.view.arestas.A, { saida: "E", entrada: "W", quinas: null });
});

test("materializar e inserir quina: ordem ao longo da rota, desenho igual", () => {
  const g = par();
  const desenho = rota(g).pontos;
  materializarQuinas(g, "B", "A");
  assert.deepEqual(rota(g).quinas, [[200, 0], [200, 100]]);
  assert.deepEqual(rota(g).pontos, desenho);
  assert.equal(inserirQuina(g, "B", "A", { x: 205, y: 50 }), 1);
  assert.equal(inserirQuina(g, "B", "A", { x: 120, y: -7 }), 0);
  assert.equal(inserirQuina(g, "B", "A", { x: 300, y: 90 }), 4);
  assert.deepEqual(rota(g).quinas, [[120, 0], [200, 0], [200, 50], [200, 100], [300, 100]]);
  assert.deepEqual(rota(g).pontos, desenho);
  assert.equal(rota(g).automatica, false);
});

test("inserir quina depois de outra, num trecho simples, acrescenta só ela", () => {
  const g = par();
  g.disciplinas.B.view.arestas.A = { saida: "E", entrada: "W", quinas: [[200, -80]] };
  const desenho = rota(g).pontos;
  assert.equal(inserirQuina(g, "B", "A", { x: 260, y: -75 }), 1);
  assert.deepEqual(rota(g).quinas, [[200, -80], [260, -80]]);
  assert.deepEqual(rota(g).pontos, desenho);
});

test("inserir quina: clique no stub é limitado; no empate vale o trecho junto à mãe", () => {
  const reta = par(400, 0);
  inserirQuina(reta, "B", "A", { x: 66, y: 0 });
  assert.deepEqual(rota(reta).quinas, [[64 + STUB, 0]]);
  inserirQuina(reta, "B", "A", { x: 900, y: 0 });
  assert.deepEqual(rota(reta).quinas, [[80, 0], [336 - STUB, 0]]);
  const g = par();
  assert.equal(inserirQuina(g, "B", "A", { x: 190, y: 10 }), 0); // a 10 dos dois trechos
  assert.deepEqual(rota(g).quinas, [[190, 0], [200, 0], [200, 100]]);
});

test("mover e remover quina; remover a última deixa [] com o desenho padrão", () => {
  const g = par();
  const desenho = rota(g).pontos;
  inserirQuina(g, "B", "A", { x: 200, y: 50 });
  moverQuina(g, "B", "A", 1, { x: -50, y: 500 });
  assert.deepEqual(rota(g).quinas[1], [-50, 500]);
  conferirGrade(g);
  while (rota(g).quinas.length) removerQuina(g, "B", "A", 0);
  assert.deepEqual(rota(g).quinas, []);
  assert.equal(rota(g).automatica, false);
  assert.deepEqual(rota(g).pontos, desenho);
  assert.throws(() => removerQuina(g, "B", "A", 0), RangeError);
});

test("mover um nó depois de materializar não dá volta na rota", () => {
  const g = par();
  materializarQuinas(g, "B", "A");
  g.disciplinas.A.view.y = 1; // afasta a mãe da quina: antes virava um laço
  assert.deepEqual(rota(g).pontos, [[64, 1], [80, 1], [80, 0], [200, 0], [200, 100], [336, 100]]);
});

test("definirFace cria a entrada se faltar e troca só uma ponta", () => {
  const g = par();
  definirFace(g, "B", "A", "entrada", "N");
  assert.deepEqual(g.disciplinas.B.view.arestas.A, { saida: "E", entrada: "N", quinas: null });
  assert.equal(rota(g).contatoFilho.face, "N");
  assert.throws(() => definirFace(g, "B", "A", "meio", "N"), TypeError);
  assert.throws(() => definirFace(g, "B", "A", "saida", "X"), TypeError);
});

test("as operações lançam TypeError se não há o requisito", () => {
  const g = par();
  const p = { x: 0, y: 0 };
  for (const op of [
    () => materializarQuinas(g, "A", "B"),
    () => inserirQuina(g, "A", "B", p),
    () => moverQuina(g, "A", "B", 0, p),
    () => removerQuina(g, "A", "B", 0),
    () => definirFace(g, "A", "B", "saida", "E"),
  ]) assert.throws(op, TypeError);
});

test("propriedade: edições em grades aleatórias mantêm I1–I3; inserir não muda o desenho", () => {
  const r = prng(2);
  for (let caso = 0; caso < 300; caso++) {
    const ponto = () => ({ x: coord(r), y: coord(r) });
    const g = grade({ A: no(0, 0), B: no(coord(r), coord(r), { pre: ["A"] }) });
    definirFace(g, "B", "A", "saida", escolher(r, FACES));
    definirFace(g, "B", "A", "entrada", escolher(r, FACES));
    for (let passo = 0; passo < 8; passo++) {
      const n = rota(g).quinas?.length ?? 0;
      const acao = r();
      if (acao < 0.5) {
        const antes = rota(g).pontos;
        const perto = escolher(r, antes);
        const clique = r() < 0.5 ? ponto() : { x: perto[0] + r() * 20 - 10, y: perto[1] + r() * 20 - 10 };
        const i = inserirQuina(g, "B", "A", clique);
        assert.deepEqual(rota(g).pontos, antes, `caso ${caso}, passo ${passo}`);
        assert.ok(i >= 0 && i < rota(g).quinas.length);
      } else if (acao < 0.7 && n) {
        moverQuina(g, "B", "A", Math.floor(r() * n), ponto());
      } else if (acao < 0.8 && n) {
        removerQuina(g, "B", "A", Math.floor(r() * n));
      } else if (acao < 0.9) {
        definirFace(g, "B", "A", escolher(r, ["saida", "entrada"]), escolher(r, FACES));
      } else {
        Object.assign(g.disciplinas.B.view, ponto()); // arrasta o nó
      }
      conferirGrade(g);
    }
  }
});
