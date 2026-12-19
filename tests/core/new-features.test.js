import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encaixarColuna, passoColunas, distribuir, FATOR_DISTRIBUICAO, reorganizar } from "../../js/core/layout.js";
import { aplicarDistribuicao, moverNo, aplicarReorganizacao } from "../../js/core/edicao.js";
import { LADO_NO, STUB, calcularRotas, completarArestas } from "../../js/core/rota.js";
import { criarEstado, adaptadorMemoria } from "../../js/core/estado.js";
import { serializar, validarGrade } from "../../js/core/schema.js";
import { telaParaMundo, mundoParaTela } from "../../js/core/viewport.js";

const medidas = { lado: LADO_NO, stub: STUB };
const passo = passoColunas(medidas);
const A = "AAA00001", B = "BBB00002", C = "CCC00003";
const no = (x, y, extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [],
  ...extra, view: { x, y, noGrafo: true, color: "#FFFFFF", arestas: {}, ...extra.view },
});
function exemplo() {
  return validarGrade({ curso: "Teste", grade: "1", periodos: 2, maximoPeriodos: 2,
    disciplinas: {
      [A]: no(0, 0), [B]: no(passo, 180, { periodo: 2, pre: [A],
        view: { arestas: { [A]: { saida: "E", entrada: "W", quinas: [[85, 40], [110, 90]] } } } }),
      [C]: no(800, 100, { tipo: "optativa", periodo: 0, view: { noGrafo: false } }),
    } }).grade;
}
const estadoExemplo = () => {
  const estado = criarEstado({ adaptador: adaptadorMemoria() });
  estado.abrir(exemplo());
  return estado;
};
const DIR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
function conferirRotas(grade) {
  for (const r of calcularRotas(grade).values()) {
    const ps = r.pontos, h = [];
    for (let i = 1; i < ps.length; i++) {
      const [a, b] = [ps[i-1], ps[i]];
      assert.ok((a[0] === b[0]) !== (a[1] === b[1]), "I1/I2");
      h.push(a[1] === b[1]);
    }
    for (let i = 1; i < h.length; i++) assert.notEqual(h[i], h[i-1], "I2");
    for (const [a, b, c] of [[ps[0], ps[1], r.contatoMae], [ps.at(-1), ps.at(-2), r.contatoFilho]]) {
      const [dx, dy] = DIR[c.face];
      assert.deepEqual(a, [c.x, c.y]);
      assert.ok((b[0]-a[0])*dx + (b[1]-a[1])*dy >= STUB - 1e-8, "I3");
    }
  }
}

test("snap: origem canônica, meia coluna, colunas 10, 20, 1000, sem teto acadêmico", () => {
  for (const indice of [1, 2, 10, 20, 1000]) {
    const x = (indice-1)*passo;
    assert.deepEqual(encaixarColuna(x, medidas), { indice, x });
    assert.deepEqual(encaixarColuna(x + passo*.49, medidas), { indice, x });
  }
  assert.equal(encaixarColuna(-5000, medidas).indice, 1);
  assert.equal(encaixarColuna(passo / 2, medidas).indice, 2);
  assert.throws(() => encaixarColuna(Infinity, medidas));
});

test("snap: coordenadas de mundo independentes do zoom e pan", () => {
  const ponto = { x: passo * 18.9, y: -30 };
  for (const k of [.15, 1, 3]) {
    const v = { k, tx: 42, ty: -139 };
    const p = telaParaMundo(v, mundoParaTela(v, ponto));
    assert.deepEqual(encaixarColuna(p.x, medidas), encaixarColuna(ponto.x, medidas));
  }
});

test("snap: histórico único, cancelamento, round-trip, dados acadêmicos intactos", () => {
  const estado = estadoExemplo();
  const antes = estado.grade;
  const atualizar = (gesto, x, y) => gesto.atualizar((g) => moverNo(g, B, { x: encaixarColuna(x, medidas).x, y }));
  let gesto = estado.iniciarGesto("Mover");
  atualizar(gesto, passo*19, 88);
  gesto.cancelar();
  assert.equal(estado.grade, antes);
  assert.equal(estado.podeDesfazer, false);
  gesto = estado.iniciarGesto("Mover");
  for (let i = 1; i <= 19; i++) {
    atualizar(gesto, passo*i, 88+i);
    conferirRotas(estado.grade);
  }
  gesto.concluir();
  const depois = estado.grade;
  assert.equal(depois.disciplinas[B].view.x, passo*19);
  assert.equal(depois.disciplinas[B].view.y, 107);
  assert.equal(depois.disciplinas[B].periodo, 2);
  assert.deepEqual(depois.disciplinas[B].pre, antes.disciplinas[B].pre);
  assert.deepEqual(depois.disciplinas[B].student, antes.disciplinas[B].student);
  assert.deepEqual(depois.disciplinas[B].view.arestas, antes.disciplinas[B].view.arestas);
  assert.equal(serializar(validarGrade(serializar(depois)).grade), serializar(depois));
  estado.desfazer(); assert.equal(estado.grade, antes); assert.equal(estado.podeDesfazer, false);
  estado.refazer(); assert.equal(estado.grade, depois);
});

test("distribuição: função pura, fatores recíprocos, transformação de quinas e histórico", () => {
  const estado = estadoExemplo();
  const antes = estado.grade, texto = serializar(antes);
  const plano = distribuir(antes, FATOR_DISTRIBUICAO, medidas);
  assert.deepEqual(distribuir(antes, FATOR_DISTRIBUICAO, medidas), plano);
  assert.equal(serializar(antes), texto);
  estado.aplicar("Expandir", (g) => aplicarDistribuicao(g, plano));
  const depois = estado.grade;
  assert.equal(depois.disciplinas[B].view.x, passo*FATOR_DISTRIBUICAO);
  const aresta = depois.disciplinas[B].view.arestas[A];
  assert.deepEqual(aresta.quinas, [[85*FATOR_DISTRIBUICAO,40*FATOR_DISTRIBUICAO],[110*FATOR_DISTRIBUICAO,90*FATOR_DISTRIBUICAO]]);
  assert.equal(aresta.saida, "E"); assert.equal(aresta.entrada, "W");
  assert.deepEqual(depois.disciplinas[C], antes.disciplinas[C]);
  conferirRotas(depois);
  assert.equal(serializar(validarGrade(serializar(depois)).grade), serializar(depois));
  estado.desfazer(); assert.equal(estado.grade, antes);
  estado.refazer(); assert.equal(estado.grade, depois);
  const inverso = distribuir(depois, 1/FATOR_DISTRIBUICAO, medidas);
  estado.aplicar("Contrair", (g) => aplicarDistribuicao(g, inverso));
  assert.ok(Math.abs(estado.grade.disciplinas[B].view.x - passo) < 1e-9);
  conferirRotas(estado.grade);
});

test("contração não cria nova interseção nem expande sobreposição preexistente", () => {
  const g = exemplo(), d = g.disciplinas;
  d[B].view.x = 135; d[B].view.y = 0;
  assert.ok(distribuir(g, .8, medidas).posicoes.get(B).x >= LADO_NO);
  d[B].view.x = LADO_NO;
  assert.equal(distribuir(g, .8, medidas).fator, 1);
  d[B].view.x = 50;
  assert.equal(distribuir(g, .8, medidas).fator, .8);
});

test("incremental: acrescentar futuro não muda colunas anteriores, e reorganização mantém I1–I3", () => {
  const g = exemplo();
  const opcoes = { ...medidas, algoritmo: "incremental" };
  const anterior = reorganizar(g, opcoes);
  g.disciplinas.CCC00004 = no(0,0,{ periodo: 3, pre: [B] });
  g.periodos = g.maximoPeriodos = 3;
  const novo = reorganizar(g, opcoes);
  for (const [c, p] of anterior) assert.deepEqual(novo.get(c), p);
  assert.equal(novo.get(A).y, 0);
  aplicarReorganizacao(g, novo, { completarArestas });
  conferirRotas(g);
});

for (const arquivo of ["matematica", "fisica", "quimica_bacharelado", "quimica_licenciatura", "administracao", "geografia"]) {
  test(`rotas I1–I3 em ${arquivo}: ambos os layouts e distribuição`, () => {
    const grade = validarGrade(readFileSync(new URL(`../../data/matriz-json/${arquivo}.json`, import.meta.url), "utf8")).grade;
    for (const algoritmo of ["simultaneo", "incremental"]) {
      const g = structuredClone(grade);
      aplicarReorganizacao(g, reorganizar(g, { ...medidas, algoritmo }), { completarArestas });
      conferirRotas(g);
      aplicarDistribuicao(g, distribuir(g, FATOR_DISTRIBUICAO, medidas));
      conferirRotas(g);
      aplicarDistribuicao(g, distribuir(g, 1/FATOR_DISTRIBUICAO, medidas));
      conferirRotas(g);
    }
  });
}
