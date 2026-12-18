// Trilha 08: js/ui/visualizar-controle.js, a máquina de estados da seleção.
// Os colaboradores (grafo, popover, doc) são falsos e registram tudo o que
// recebem. No fim há testes com o `estado` REAL e `prepararGrade` real, para
// conferir que a aba entende os eventos de verdade de `aoMudar`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarControleVisualizar } from "../../js/ui/visualizar-controle.js";
import { calcularDestaque } from "../../js/core/leitura.js";
import { criarEstado, adaptadorMemoria } from "../../js/core/estado.js";
import { validarGrade } from "../../js/core/schema.js";
import { prepararGrade } from "../../js/core/preparar.js";

// ---------- fixtures ----------

const disc = (extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});
const A = "AAA00001", B = "AAA00002", C = "AAA00003";

const bruta = () => ({
  curso: "Curso", grade: "1.0", periodos: 3, maximoPeriodos: 6,
  disciplinas: {
    [A]: disc({ nome: "A" }),
    [B]: disc({ nome: "B", periodo: 2, pre: [A] }),
    [C]: disc({ nome: "C", periodo: 3, pre: [B] }),
  },
});

// A grade como o app a entrega: validada e preparada (layout/cores injetados
// com valores quaisquer: aqui só interessam `student` e `view.noGrafo`).
function gradePreparada() {
  const { grade, fatais } = validarGrade(bruta());
  assert.deepEqual(fatais, []);
  return prepararGrade(grade, {
    posicionar: (g) => new Map(Object.keys(g.disciplinas).map((c, i) => [c, { x: i * 300, y: 0 }])),
    corPadrao: () => "#FFFFFF",
    completarArestas: () => {},
    lado: 128,
    stub: 16,
  });
}

// ---------- colaboradores falsos ----------

function montar({ grade = gradePreparada(), aoFecharSincrono = false, nasceFechado = false } = {}) {
  const grafo = {
    modo: null,
    destaques: [],
    definirModo(m) { this.modo = m; },
    definirDestaque(d) { this.destaques.push(d); },
  };
  // Lista (e não Set): o `estado` real aceita o mesmo `cb` duas vezes e o entrega
  // duas vezes; um Set esconderia uma assinatura duplicada.
  const ouvintes = [];
  const estado = {
    grade,
    aoMudar(cb) {
      const registro = { cb };
      ouvintes.push(registro);
      return () => { const i = ouvintes.indexOf(registro); if (i >= 0) ouvintes.splice(i, 1); };
    },
  };
  const emitir = (origem, nova) => {
    if (nova !== undefined) estado.grade = nova;
    for (const { cb } of [...ouvintes]) cb({ origem, grade: estado.grade });
  };
  const popovers = [];
  const popover = {
    ancorar(op) {
      const p = { ...op, fechado: false, atualizacoes: 0 };
      popovers.push(p);
      // Casca que desiste de abrir (nó fora da tela, por exemplo): avisa
      // `aoFechar` ainda dentro de `ancorar`, antes de devolver o handle.
      if (nasceFechado) { p.fechado = true; op.aoFechar(); }
      return {
        fechar() {
          p.fechado = true;
          if (aoFecharSincrono) op.aoFechar();
        },
        atualizar() { p.atualizacoes++; },
      };
    },
  };
  const doc = new EventTarget();
  // Quem está escutando `keydown` agora (para conferir que `desativar` solta).
  const teclas = new Set();
  const adicionar = doc.addEventListener.bind(doc);
  const remover = doc.removeEventListener.bind(doc);
  doc.addEventListener = (tipo, fn) => { teclas.add(fn); adicionar(tipo, fn); };
  doc.removeEventListener = (tipo, fn) => { teclas.delete(fn); remover(tipo, fn); };
  const conteudo = {
    criar: () => ({ fichas: [] }),
    preencher: (raiz, ficha) => raiz.fichas.push(ficha),
  };
  const controle = criarControleVisualizar({ grafo, estado, popover, doc, conteudo });
  const tecla = (key) => doc.dispatchEvent(Object.assign(new Event("keydown"), { key }));
  const ultimo = () => grafo.destaques.at(-1);
  // O que a casca faz em `pointerdown` fora do popover: fecha e avisa.
  const fecharPeloUsuario = (p) => { p.fechado = true; p.aoFechar(); };
  return { controle, grafo, estado, emitir, popovers, popover, doc, tecla, teclas, ultimo, ouvintes, fecharPeloUsuario };
}

const conj = (s) => [...s].sort();

// ---------- ativar ----------

test("ativar define o modo visualizar com os dois ganchos e não pinta nada", () => {
  const t = montar();
  t.controle.ativar();
  assert.equal(t.grafo.modo.nome, "visualizar");
  assert.equal(typeof t.grafo.modo.aoClicarNo, "function");
  assert.equal(typeof t.grafo.modo.aoClicarFundo, "function");
  assert.deepEqual(t.grafo.destaques, []);
  assert.equal(t.popovers.length, 0);
  assert.equal(t.controle.selecionado, null);
});

test("ativar duas vezes não duplica as assinaturas", () => {
  const t = montar();
  t.controle.ativar();
  t.controle.ativar();
  assert.equal(t.ouvintes.length, 1);
  assert.equal(t.teclas.size, 1);
});

// ---------- selecionar ----------

test("clicar num nó pinta o destaque e abre o popover com a ficha daquele nó", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  assert.equal(t.controle.selecionado, B);
  const d = t.ultimo();
  assert.equal(d.selecionado, B);
  assert.deepEqual(conj(d.pre), [A]);
  assert.deepEqual(conj(d.dependentes), [C]);
  assert.equal(t.popovers.length, 1);
  assert.equal(t.popovers[0].codigo, B);
  assert.equal(t.popovers[0].conteudo.fichas.length, 1);
  assert.equal(t.popovers[0].conteudo.fichas[0].codigo, B);
  assert.equal(t.controle.popoverAberto, true);
});

test("clicar em outro nó fecha o popover antigo e abre o novo", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.grafo.modo.aoClicarNo(C, {});
  assert.equal(t.popovers.length, 2);
  assert.equal(t.popovers[0].fechado, true);
  assert.equal(t.popovers[1].fechado, false);
  assert.equal(t.controle.selecionado, C);
  assert.equal(t.ultimo().selecionado, C);
});

test("o aoFechar tardio do popover antigo não apaga o registro do novo", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.grafo.modo.aoClicarNo(C, {});
  t.popovers[0].aoFechar(); // a casca avisa atrasada do popover que já foi trocado
  assert.equal(t.controle.popoverAberto, true);
  assert.equal(t.controle.selecionado, C);
  // E o novo continua sendo fechado normalmente depois.
  t.grafo.modo.aoClicarFundo({});
  assert.equal(t.popovers[1].fechado, true);
});

test("se a casca responde aoFechar de forma síncrona ao fechar, o estado continua coerente", () => {
  const t = montar({ aoFecharSincrono: true });
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.grafo.modo.aoClicarNo(C, {});
  assert.equal(t.controle.selecionado, C);
  assert.equal(t.controle.popoverAberto, true);
  t.tecla("Escape");
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.controle.popoverAberto, false);
});

test("popover que nasce fechado (aoFechar dentro de ancorar) não fica registrado como aberto", () => {
  const t = montar({ nasceFechado: true });
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  assert.equal(t.controle.popoverAberto, false);
  assert.equal(t.controle.selecionado, B, "o destaque fica, como no pan");
  // E um segundo toque no mesmo nó tenta abrir de novo.
  t.grafo.modo.aoClicarNo(B, {});
  assert.equal(t.popovers.length, 2);
});

test("nó que não está no grafo ou não existe não é selecionado", () => {
  const g = gradePreparada();
  const t = montar({ grade: g });
  t.controle.ativar();
  t.grafo.modo.aoClicarNo("ZZZ99999", {});
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.popovers.length, 0);
  assert.deepEqual(t.grafo.destaques, []);

  // Estado sem grade (nula): também não seleciona nem lança.
  const vazio = montar({ grade: null });
  vazio.controle.ativar();
  assert.doesNotThrow(() => vazio.grafo.modo.aoClicarNo(A, {}));
  assert.equal(vazio.controle.selecionado, null);
});

test("clicar num nó fora do grafo com outro selecionado limpa a seleção em vez de pintar o vazio", () => {
  const g = gradePreparada();
  g.disciplinas[C].view.noGrafo = false;
  const t = montar({ grade: g });
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.grafo.modo.aoClicarNo(C, {});
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.ultimo(), null);
  assert.equal(t.popovers[0].fechado, true);
});

// ---------- limpar ----------

test("clicar no fundo limpa o destaque e fecha o popover", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.grafo.modo.aoClicarFundo({});
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.ultimo(), null);
  assert.equal(t.popovers[0].fechado, true);
});

test("clicar no fundo sem seleção não faz nada (não força redesenho)", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarFundo({});
  assert.deepEqual(t.grafo.destaques, []);
});

test("Esc limpa a seleção e fecha o popover; sem seleção, Esc não faz nada", () => {
  const t = montar();
  t.controle.ativar();
  t.tecla("Escape");
  assert.deepEqual(t.grafo.destaques, []);
  t.grafo.modo.aoClicarNo(B, {});
  t.tecla("a"); // outra tecla não limpa
  assert.equal(t.controle.selecionado, B);
  t.tecla("Escape");
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.ultimo(), null);
  assert.equal(t.popovers[0].fechado, true);
});

// ---------- o popover fecha sozinho (pan) ----------

test("quando o popover fecha sozinho (pan), o destaque FICA e a seleção continua", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  const antes = t.grafo.destaques.length;
  t.fecharPeloUsuario(t.popovers[0]);
  assert.equal(t.controle.popoverAberto, false);
  assert.equal(t.controle.selecionado, B);
  assert.equal(t.grafo.destaques.length, antes, "não despinta");
});

test("tocar de novo no nó selecionado reabre o popover sem repintar", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.fecharPeloUsuario(t.popovers[0]);
  const pinturas = t.grafo.destaques.length;
  t.grafo.modo.aoClicarNo(B, {});
  assert.equal(t.popovers.length, 2);
  assert.equal(t.controle.popoverAberto, true);
  assert.equal(t.grafo.destaques.length, pinturas);
});

test("tocar no nó selecionado com o popover aberto não abre um segundo", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.grafo.modo.aoClicarNo(B, {});
  assert.equal(t.popovers.length, 1);
});

test("com o popover fechado por pan, Esc ainda limpa a seleção e clicar no fundo também", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.fecharPeloUsuario(t.popovers[0]);
  t.tecla("Escape");
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.ultimo(), null);

  t.grafo.modo.aoClicarNo(C, {});
  t.fecharPeloUsuario(t.popovers[1]);
  t.grafo.modo.aoClicarFundo({});
  assert.equal(t.controle.selecionado, null);
});

// ---------- desativar ----------

test("desativar limpa o destaque, fecha o popover e para de ouvir estado e teclado", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.controle.desativar();
  assert.equal(t.ultimo(), null);
  assert.equal(t.popovers[0].fechado, true);
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.ouvintes.length, 0);
  assert.equal(t.teclas.size, 0, "soltou o keydown do document");
  const pinturas = t.grafo.destaques.length;
  t.tecla("Escape");
  t.emitir("aplicar");
  assert.equal(t.grafo.destaques.length, pinturas);
});

test("desativar sem seleção ainda manda definirDestaque(null): a próxima aba não herda esmaecimento", () => {
  const t = montar();
  t.controle.ativar();
  t.controle.desativar();
  assert.deepEqual(t.grafo.destaques, [null]);
});

test("desativar sem ter ativado não faz nada, e dá para ativar de novo depois", () => {
  const t = montar();
  t.controle.desativar();
  assert.deepEqual(t.grafo.destaques, []);
  t.controle.ativar();
  t.controle.desativar();
  t.controle.ativar();
  assert.equal(t.ouvintes.length, 1);
  t.grafo.modo.aoClicarNo(A, {});
  assert.equal(t.controle.selecionado, A);
});

// ---------- mudanças no estado ----------

test("o nó selecionado sai do grafo: limpa a seleção e fecha o popover", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  const nova = structuredClone(t.estado.grade);
  nova.disciplinas[B].view.noGrafo = false;
  t.emitir("aplicar", nova);
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.ultimo(), null);
  assert.equal(t.popovers[0].fechado, true);
});

test("o nó selecionado deixa de existir na grade: limpa", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  const nova = structuredClone(t.estado.grade);
  delete nova.disciplinas[B];
  t.emitir("desfazer", nova);
  assert.equal(t.controle.selecionado, null);
  assert.equal(t.popovers[0].fechado, true);
});

test("outra grade aberta ou a grade apagada limpam, mesmo se o código existir na nova", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.emitir("abrir", gradePreparada());
  assert.equal(t.controle.selecionado, null);

  t.grafo.modo.aoClicarNo(B, {});
  t.emitir("limpar", null);
  assert.equal(t.controle.selecionado, null);
});

test("grade mudou mas o nó continua: refaz o destaque, refaz o conteúdo e manda reposicionar", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  const nova = structuredClone(t.estado.grade);
  nova.disciplinas[B].student.concluida = true;
  nova.disciplinas[B].student.media = 7.5;
  nova.disciplinas[C].pre = [];           // C deixa de depender de B
  t.emitir("desfazer", nova);
  assert.equal(t.controle.selecionado, B);
  assert.deepEqual(conj(t.ultimo().dependentes), []);
  assert.equal(t.popovers.length, 1, "o mesmo popover, sem abrir outro");
  const fichas = t.popovers[0].conteudo.fichas;
  assert.equal(fichas.length, 2);
  assert.equal(fichas[1].situacao.rotulo, "Concluída");
  assert.equal(fichas[1].situacao.media, "7,5");
  assert.equal(t.popovers[0].atualizacoes, 1);
});

test("mudança com o popover fechado por pan refaz só o destaque", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  t.fecharPeloUsuario(t.popovers[0]);
  const nova = structuredClone(t.estado.grade);
  nova.disciplinas[C].pre = [];
  t.emitir("aplicar", nova);
  assert.equal(t.controle.selecionado, B);
  assert.deepEqual(conj(t.ultimo().dependentes), []);
  assert.equal(t.popovers.length, 1);
  assert.equal(t.popovers[0].atualizacoes, 0);
});

test("evento de persistência não repinta nem refaz o popover", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  const pinturas = t.grafo.destaques.length;
  t.emitir("persistencia");
  assert.equal(t.grafo.destaques.length, pinturas);
  assert.equal(t.popovers[0].conteudo.fichas.length, 1);
  assert.equal(t.popovers[0].atualizacoes, 0);
});

test("aviso de mudança que chega depois de desativar é ignorado", () => {
  const t = montar();
  t.controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  const atrasado = t.ouvintes[0].cb; // o `estado` já tinha separado a lista para entregar
  t.controle.desativar();
  const pinturas = t.grafo.destaques.length;
  atrasado({ origem: "aplicar", grade: t.estado.grade });
  assert.equal(t.grafo.destaques.length, pinturas);
});

test("mudança sem seleção é ignorada", () => {
  const t = montar();
  t.controle.ativar();
  t.emitir("aplicar");
  assert.deepEqual(t.grafo.destaques, []);
});

// ---------- com o estado e o `prepararGrade` reais ----------

function estadoReal() {
  const estado = criarEstado({ adaptador: adaptadorMemoria(), agendar: () => 0, cancelar: () => {} });
  estado.abrir(gradePreparada());
  return estado;
}

test("[estado real] a aba segue aplicar, desfazer e refazer sob a seleção", () => {
  const estado = estadoReal();
  const t = montar({ grade: estado.grade });
  // Troca o `estado` falso pelo real, mantendo os outros falsos.
  const controle = criarControleVisualizar({
    grafo: t.grafo, estado, popover: t.popover, doc: t.doc,
    conteudo: { criar: () => ({ fichas: [] }), preencher: (r, f) => r.fichas.push(f) },
  });
  controle.ativar();
  t.grafo.modo.aoClicarNo(B, {});
  assert.equal(controle.selecionado, B);

  estado.aplicar("concluir B", (g) => { g.disciplinas[B].student.concluida = true; });
  assert.equal(controle.selecionado, B);
  assert.equal(t.popovers[0].conteudo.fichas.at(-1).situacao.rotulo, "Concluída");

  estado.aplicar("tirar B do grafo", (g) => { g.disciplinas[B].view.noGrafo = false; });
  assert.equal(controle.selecionado, null);
  assert.equal(t.popovers[0].fechado, true);

  // Desfazer devolve o B ao grafo, mas a seleção não ressuscita sozinha.
  estado.desfazer();
  assert.equal(controle.selecionado, null);
  controle.desativar();
});

test("[estado real] abrir outra grade e limpar tudo limpam a seleção", () => {
  const estado = estadoReal();
  const t = montar({ grade: estado.grade });
  const controle = criarControleVisualizar({
    grafo: t.grafo, estado, popover: t.popover, doc: t.doc,
    conteudo: { criar: () => ({ fichas: [] }), preencher: (r, f) => r.fichas.push(f) },
  });
  controle.ativar();
  t.grafo.modo.aoClicarNo(A, {});
  estado.abrir(gradePreparada());
  assert.equal(controle.selecionado, null);

  t.grafo.modo.aoClicarNo(A, {});
  assert.equal(controle.selecionado, A);
  estado.limpar();
  assert.equal(controle.selecionado, null);
  assert.equal(estado.grade, null);
  controle.desativar();
});

test("[estado real] o destaque pintado é o de calcularDestaque sobre a grade congelada do estado", () => {
  const estado = estadoReal();
  const t = montar({ grade: estado.grade });
  const controle = criarControleVisualizar({
    grafo: t.grafo, estado, popover: t.popover, doc: t.doc,
    conteudo: { criar: () => ({ fichas: [] }), preencher: (r, f) => r.fichas.push(f) },
  });
  controle.ativar();
  t.grafo.modo.aoClicarNo(C, {});
  const esperado = calcularDestaque(estado.grade, C);
  assert.deepEqual(conj(t.ultimo().pre), conj(esperado.pre));
  assert.deepEqual(conj(t.ultimo().pre), [A, B]);
  assert.deepEqual(conj(t.ultimo().dependentes), []);
  controle.desativar();
});
