// Grupo 8 da spec (§8), parte dos GESTOS: `estado.iniciarGesto` (arrastar = uma
// entrada de histórico). Mesmo método do estado.test.js: adaptador e relógio
// falsos, sem arquivos, sem rede, sem DOM. (Fixtures repetidas de propósito: um
// arquivo de apoio compartilhado não é um dos caminhos permitidos à trilha.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarEstado } from "../../js/core/estado.js";
import { serializar, validarGrade } from "../../js/core/schema.js";

// ---------- fixtures ----------

const disc = (extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});
const A = "AAA00001";
const B = "AAA00002";
const gradeValida = () => {
  const r = validarGrade({
    curso: "Curso", grade: "1.0", periodos: 4, maximoPeriodos: 6,
    disciplinas: { [A]: disc({ nome: "A" }), [B]: disc({ nome: "B", periodo: 2, pre: [A] }) },
  });
  assert.deepEqual(r.fatais, []);
  return r.grade;
};

function adaptadorFalso() {
  const a = {
    texto: null, escritas: [], limpezas: 0,
    ler: () => a.texto,
    escrever(t) { a.escritas.push(t); a.texto = t; },
    limpar() { a.limpezas += 1; a.texto = null; },
  };
  return a;
}

function relogioFalso() {
  let proximo = 1;
  const tarefas = new Map();
  return {
    agendar(fn, ms) { const id = proximo++; tarefas.set(id, { fn, ms }); return id; },
    cancelar(id) { tarefas.delete(id); },
    get gravacoes() { return [...tarefas.values()].filter((t) => t.ms > 0); },
    dispararGravacoes() {
      for (const [id, t] of [...tarefas]) {
        if (t.ms > 0) { tarefas.delete(id); t.fn(); }
      }
    },
  };
}

// Estado com a grade aberta, a gravação do `abrir` já descarregada e os
// contadores zerados.
function montar(extra = {}) {
  const adaptador = adaptadorFalso();
  const relogio = relogioFalso();
  const estado = criarEstado({ adaptador, agendar: relogio.agendar, cancelar: relogio.cancelar, ...extra });
  estado.abrir(gradeValida());
  relogio.dispararGravacoes();
  adaptador.escritas.length = 0;
  const eventos = [];
  estado.aoMudar((e) => eventos.push(e));
  return { estado, adaptador, relogio, eventos };
}

// `x` e `y` andam juntos: o schema descarta um `view` com só um deles (D24b).
const mover = (dx) => (d) => {
  const v = d.disciplinas[A].view;
  v.x = (v.x ?? 0) + dx;
  v.y = v.y ?? 0;
};
const fases = (eventos) => eventos.map((e) => `${e.origem}:${e.fase ?? "-"}`);

// ---------- o ciclo normal ----------

test("gesto: `estado.grade` é o rascunho vivo (o mesmo objeto de `gesto.grade`) e muda a cada atualizar", () => {
  const { estado } = montar();
  const original = estado.grade;
  const gesto = estado.iniciarGesto("Mover disciplina");
  assert.equal(estado.emGesto, true);
  assert.notEqual(gesto.grade, original, "o rascunho é uma cópia");
  assert.equal(estado.grade, gesto.grade);
  const rascunho = gesto.grade;
  gesto.atualizar(mover(10));
  gesto.atualizar(mover(5));
  assert.equal(estado.grade, rascunho, "é o MESMO objeto vivo durante todo o gesto");
  assert.equal(estado.grade.disciplinas[A].view.x, 15);
  assert.equal(original.disciplinas[A].view.x, undefined, "a grade confirmada não é tocada");
  assert.equal(Object.isFrozen(rascunho), false, "o rascunho é mutável até `concluir`");
});

test("gesto: o mutador de `atualizar` recebe o próprio rascunho", () => {
  const { estado } = montar();
  const gesto = estado.iniciarGesto("g");
  let recebido;
  gesto.atualizar((d) => { recebido = d; });
  assert.equal(recebido, gesto.grade);
});

test("gesto: muitos `atualizar` + concluir = UMA entrada; atualizar notifica e NÃO grava", () => {
  const { estado, adaptador, relogio, eventos } = montar();
  const gesto = estado.iniciarGesto("Mover disciplina");
  for (let i = 0; i < 50; i++) gesto.atualizar(mover(1));
  assert.equal(adaptador.escritas.length, 0);
  assert.equal(relogio.gravacoes.length, 0, "nem agenda gravação durante o gesto");
  assert.equal(estado.podeDesfazer, false, "ainda não há entrada");
  assert.deepEqual(fases(eventos), Array(50).fill("gesto:andamento"));

  eventos.length = 0;
  gesto.concluir();
  assert.deepEqual(fases(eventos), ["gesto:concluido"]);
  assert.equal(estado.emGesto, false);
  assert.equal(estado.podeDesfazer, true);
  assert.equal(estado.rotuloDesfazer, "Mover disciplina");
  assert.equal(relogio.gravacoes.length, 1, "agora sim: uma gravação agendada");
  relogio.dispararGravacoes();
  assert.equal(adaptador.escritas.length, 1);
  assert.equal(adaptador.texto, serializar(estado.grade));
  assert.equal(validarGrade(adaptador.texto).grade.disciplinas[A].view.x, 50);

  assert.equal(estado.desfazer(), "Mover disciplina");
  assert.equal(estado.grade.disciplinas[A].view.x, undefined, "um único desfazer volta o gesto inteiro");
  assert.equal(estado.podeDesfazer, false);
});

test("gesto: depois de concluir, a grade fica congelada e é a do estado; desfazer volta ao MESMO objeto de antes", () => {
  const { estado } = montar();
  const antes = estado.grade;
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(3));
  const rascunho = gesto.grade;
  gesto.concluir();
  assert.equal(estado.grade, rascunho);
  assert.equal(gesto.grade, estado.grade, "depois de encerrado, `gesto.grade` é a grade do estado");
  assert.throws(() => { rascunho.curso = "x"; }, TypeError);
  estado.desfazer();
  assert.equal(estado.grade, antes);
});

test("gesto com congelar:false: a grade concluída continua mutável", () => {
  const { estado } = montar({ congelar: false });
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(1));
  gesto.concluir();
  assert.doesNotThrow(() => { estado.grade.curso = "x"; });
});

test("gesto sem nenhum `atualizar`: concluir não cria entrada nem grava, mas notifica e volta à grade confirmada", () => {
  const { estado, adaptador, relogio, eventos } = montar();
  const original = estado.grade;
  const gesto = estado.iniciarGesto("Clique");
  assert.notEqual(estado.grade, original);
  gesto.concluir();
  assert.equal(estado.grade, original, "a identidade confirmada volta");
  assert.equal(estado.podeDesfazer, false);
  assert.equal(relogio.gravacoes.length, 0);
  assert.equal(adaptador.escritas.length, 0);
  assert.deepEqual(fases(eventos), ["gesto:concluido"]);
  assert.equal(eventos[0].grade, original);
});

test("gesto cancelado: restaura a grade confirmada, sem entrada, sem gravar; cancelar é idempotente", () => {
  const { estado, relogio, eventos } = montar();
  const original = estado.grade;
  const referencia = serializar(original);
  const gesto = estado.iniciarGesto("Mover");
  gesto.atualizar(mover(40));
  eventos.length = 0;
  gesto.cancelar();
  assert.equal(estado.grade, original);
  assert.equal(serializar(estado.grade), referencia);
  assert.equal(estado.emGesto, false);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(relogio.gravacoes.length, 0);
  assert.deepEqual(fases(eventos), ["gesto:cancelado"]);
  assert.equal(eventos[0].grade, original);

  eventos.length = 0;
  assert.doesNotThrow(() => gesto.cancelar());
  assert.equal(eventos.length, 0, "o segundo cancelar não notifica");
});

test("gesto encerrado: atualizar e concluir lançam Error", () => {
  const { estado } = montar();
  const concluido = estado.iniciarGesto("a");
  concluido.atualizar(mover(1));
  concluido.concluir();
  assert.throws(() => concluido.atualizar(mover(1)), /encerrado/);
  assert.throws(() => concluido.concluir(), /encerrado/);
  assert.doesNotThrow(() => concluido.cancelar());

  const cancelado = estado.iniciarGesto("b");
  cancelado.cancelar();
  assert.throws(() => cancelado.atualizar(mover(1)), /encerrado/);
  assert.throws(() => cancelado.concluir(), /encerrado/);
  assert.equal(estado.podeDesfazer, true, "só o 'a' ficou no histórico");
  estado.desfazer();
  assert.equal(estado.podeDesfazer, false);
});

test("gestos não se aninham (Error), mas podem se suceder", () => {
  const { estado } = montar();
  const g1 = estado.iniciarGesto("um");
  assert.throws(() => estado.iniciarGesto("dois"), /não se aninham/);
  assert.equal(estado.emGesto, true);
  g1.atualizar(mover(1));
  g1.concluir();
  const g2 = estado.iniciarGesto("dois");
  g2.atualizar(mover(1));
  g2.concluir();
  assert.equal(estado.desfazer(), "dois");
  assert.equal(estado.desfazer(), "um");
});

test("iniciarGesto: valida rótulo e exige grade aberta; mutador de atualizar tem de ser função", () => {
  const { estado } = montar();
  for (const rotulo of ["", "  ", null, 3]) assert.throws(() => estado.iniciarGesto(rotulo), TypeError);
  assert.equal(estado.emGesto, false);
  const gesto = estado.iniciarGesto("g");
  assert.throws(() => gesto.atualizar("não é função"), TypeError);
  assert.equal(estado.emGesto, true, "um erro de uso não derruba o gesto");
  gesto.cancelar();

  const vazio = criarEstado({ adaptador: adaptadorFalso() });
  assert.throws(() => vazio.iniciarGesto("g"), /não há grade aberta/);
});

// ---------- desfazer/refazer/aplicar com gesto aberto ----------

test("gesto aberto: desfazer, refazer e aplicar lançam Error e não mudam nada", () => {
  const { estado, eventos } = montar();
  estado.aplicar("antes", (d) => { d.curso = "X"; });
  estado.desfazer();
  estado.aplicar("de novo", (d) => { d.curso = "Y"; });
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(1));
  const rascunho = estado.grade;
  eventos.length = 0;

  assert.throws(() => estado.desfazer(), /gesto aberto/);
  assert.throws(() => estado.refazer(), /gesto aberto/);
  assert.throws(() => estado.aplicar("x", () => {}), /gesto aberto/);
  assert.equal(estado.grade, rascunho);
  assert.equal(eventos.length, 0);
  assert.equal(estado.rotuloDesfazer, "de novo", "o histórico não foi tocado");
  gesto.concluir();
  assert.equal(estado.desfazer(), "g", "e funciona de novo depois do gesto");
});

test("podeDesfazer/rotuloDesfazer refletem só o histórico: iniciar um gesto não os muda (nem notifica)", () => {
  const { estado, eventos } = montar();
  estado.aplicar("a", (d) => { d.curso = "X"; });
  eventos.length = 0;
  const gesto = estado.iniciarGesto("g");
  assert.equal(eventos.length, 0, "iniciar não notifica: nada visível mudou");
  assert.equal(estado.podeDesfazer, true);
  assert.equal(estado.rotuloDesfazer, "a");
  gesto.cancelar();
});

// ---------- abrir/limpar/carregarSalvo cancelam o gesto ----------

for (const [nome, acao, origem] of [
  ["abrir", (estado) => estado.abrir(gradeValida()), "abrir"],
  ["limpar", (estado) => estado.limpar(), "limpar"],
  ["carregarSalvo", (estado, adaptador) => { adaptador.texto = serializar(gradeValida()); estado.carregarSalvo(); }, "abrir"],
]) {
  test(`gesto aberto + ${nome}: o gesto é cancelado (sem evento de gesto) e o handle fica inerte`, () => {
    const { estado, adaptador, eventos } = montar();
    const gesto = estado.iniciarGesto("g");
    gesto.atualizar(mover(9));
    eventos.length = 0;
    acao(estado, adaptador);
    assert.equal(estado.emGesto, false);
    assert.deepEqual(eventos.map((e) => e.origem), [origem], "só a substituição da grade é notificada");
    assert.equal(estado.podeDesfazer, false, "o gesto abortado não deixa entrada");
    assert.throws(() => gesto.atualizar(mover(1)), /encerrado/);
    assert.throws(() => gesto.concluir(), /encerrado/);
    assert.doesNotThrow(() => gesto.cancelar());
    assert.equal(eventos.length, 1);
    if (origem === "abrir") {
      assert.doesNotThrow(() => estado.iniciarGesto("novo").cancelar(), "dá para começar outro gesto");
    }
  });
}

// ---------- gravação durante o gesto ----------

test("gravarAgora no meio do gesto grava a grade CONFIRMADA, nunca o rascunho", () => {
  const { estado, adaptador } = montar();
  const confirmada = serializar(estado.grade);
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(77));
  estado.gravarAgora();
  assert.equal(adaptador.texto, confirmada);
  assert.equal(validarGrade(adaptador.texto).grade.disciplinas[A].view.x, undefined);
  gesto.cancelar();
});

test("uma gravação pendente que dispara no meio do gesto também grava a grade confirmada", () => {
  const { estado, adaptador, relogio } = montar();
  estado.aplicar("a", (d) => { d.curso = "Confirmado"; });
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar((d) => { d.curso = "Rascunho"; });
  relogio.dispararGravacoes();
  assert.equal(validarGrade(adaptador.texto).grade.curso, "Confirmado");
  gesto.concluir();
  relogio.dispararGravacoes();
  assert.equal(validarGrade(adaptador.texto).grade.curso, "Rascunho");
});

// ---------- falhas dentro do gesto ----------

test("mutador que lança em `atualizar` cancela o gesto inteiro e a exceção sobe", () => {
  const { estado, relogio, eventos } = montar();
  const original = estado.grade;
  const referencia = serializar(original);
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(5));
  eventos.length = 0;
  const boom = new Error("boom");
  assert.throws(() => gesto.atualizar((d) => { d.curso = "metade"; throw boom; }), (e) => e === boom);
  assert.equal(estado.emGesto, false);
  assert.equal(estado.grade, original);
  assert.equal(serializar(estado.grade), referencia, "nem o 5 do primeiro atualizar sobrou");
  assert.equal(estado.podeDesfazer, false);
  assert.deepEqual(fases(eventos), ["gesto:cancelado"]);
  assert.equal(relogio.gravacoes.length, 0);
  assert.throws(() => gesto.concluir(), /encerrado/);
});

test("mutador assíncrono em `atualizar` é recusado (TypeError) e cancela o gesto", () => {
  const { estado } = montar();
  const original = estado.grade;
  const gesto = estado.iniciarGesto("g");
  assert.throws(() => gesto.atualizar(async () => {}), TypeError);
  assert.equal(estado.emGesto, false);
  assert.equal(estado.grade, original);
});

test("rascunho que não dá para congelar (ciclo): concluir lança, cancela o gesto e a grade confirmada fica intacta", () => {
  const { estado, relogio, eventos } = montar();
  const original = estado.grade;
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar((d) => { d.eu = d; });
  eventos.length = 0;
  assert.throws(() => gesto.concluir(), RangeError);
  assert.equal(estado.emGesto, false);
  assert.equal(estado.grade, original);
  assert.equal(estado.podeDesfazer, false);
  assert.deepEqual(fases(eventos), ["gesto:cancelado"]);
  assert.equal(relogio.gravacoes.length, 0);
});

// ---------- eventos ----------

test("só os eventos de gesto têm `fase`, e os outros são os do contrato", () => {
  const { estado, eventos } = montar();
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(1));
  gesto.concluir();
  estado.aplicar("a", (d) => { d.curso = "X"; });
  estado.desfazer();
  estado.refazer();
  estado.abrir(gradeValida());
  estado.limpar();
  assert.deepEqual(eventos.map((e) => e.origem), [
    "gesto", "gesto", "aplicar", "desfazer", "refazer", "abrir", "limpar",
  ]);
  assert.deepEqual(eventos.map((e) => e.fase), [
    "andamento", "concluido", undefined, undefined, undefined, undefined, undefined,
  ]);
});

test("evento de gesto em andamento traz o rascunho vivo", () => {
  const { estado, eventos } = montar();
  const gesto = estado.iniciarGesto("g");
  gesto.atualizar(mover(1));
  assert.equal(eventos[0].grade, gesto.grade);
  assert.equal(eventos[0].grade, estado.grade);
});
