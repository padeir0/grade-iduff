// Grupo 8 da spec (§8): js/core/estado.js (sem gesto; os gestos estão em
// estado-gesto.test.js). Adaptador de persistência falso e `agendar`/`cancelar`
// falsos: o debounce é testado sem relógio. Sem arquivos, sem rede, sem DOM.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  criarEstado,
  adaptadorLocalStorage,
  adaptadorMemoria,
  ErroSemArmazenamento,
} from "../../js/core/estado.js";
import { serializar, validarGrade } from "../../js/core/schema.js";

// ---------- fixtures ----------

const disc = (extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});
const A = "AAA00001";
const B = "AAA00002";
const C = "AAA00003";
const bruta = () => ({
  curso: "Curso", grade: "1.0", periodos: 4, maximoPeriodos: 6,
  disciplinas: {
    [A]: disc({ nome: "A" }),
    [B]: disc({ nome: "B", periodo: 2, pre: [A] }),
    [C]: disc({ nome: "C", periodo: 2 }),
  },
});
// Uma grade como sai de `validarGrade` (com `student` e `view` completos).
function gradeValida() {
  const r = validarGrade(bruta());
  assert.deepEqual(r.fatais, []);
  return r.grade;
}
const textoValido = () => serializar(gradeValida());

// Adaptador falso que registra tudo e pode falhar sob comando.
function adaptadorFalso(texto = null) {
  const a = {
    texto, escritas: [], limpezas: 0, leituras: 0, falhaEscrita: null, falhaLeitura: null, falhaLimpeza: null,
    ler() {
      a.leituras += 1;
      if (a.falhaLeitura) throw a.falhaLeitura;
      return a.texto;
    },
    escrever(t) {
      if (a.falhaEscrita) throw a.falhaEscrita;
      a.escritas.push(t);
      a.texto = t;
    },
    limpar() {
      a.limpezas += 1;
      if (a.falhaLimpeza) throw a.falhaLimpeza;
      a.texto = null;
    },
  };
  return a;
}

// Relógio falso: `agendar`/`cancelar` guardam as tarefas; o teste as dispara.
function relogioFalso() {
  let proximo = 1;
  const tarefas = new Map();
  const r = {
    cancelados: 0,
    agendar(fn, ms) {
      const id = proximo++;
      tarefas.set(id, { fn, ms });
      return id;
    },
    cancelar(id) {
      if (tarefas.delete(id)) r.cancelados += 1;
    },
    // gravações agendadas (ms > 0) e relançamentos de erro de ouvinte (ms === 0)
    get gravacoes() { return [...tarefas.values()].filter((t) => t.ms > 0); },
    get relancamentos() { return [...tarefas.values()].filter((t) => t.ms === 0); },
    dispararGravacoes() {
      for (const [id, t] of [...tarefas]) {
        if (t.ms > 0) {
          tarefas.delete(id);
          t.fn();
        }
      }
    },
    dispararRelancamentos() {
      for (const [id, t] of [...tarefas]) {
        if (t.ms === 0) {
          tarefas.delete(id);
          t.fn();
        }
      }
    },
  };
  return r;
}

function montar(opcoes = {}) {
  const adaptador = opcoes.adaptador ?? adaptadorFalso();
  const relogio = relogioFalso();
  const estado = criarEstado({
    adaptador,
    agendar: relogio.agendar,
    cancelar: relogio.cancelar,
    ...opcoes.extra,
  });
  const eventos = [];
  estado.aoMudar((e) => eventos.push(e));
  return { estado, adaptador, relogio, eventos };
}

// Estado já com a grade A/B/C aberta e a gravação do `abrir` já descarregada.
function montarAberto(opcoes = {}) {
  const m = montar(opcoes);
  m.estado.abrir(gradeValida());
  m.relogio.dispararGravacoes();
  m.eventos.length = 0;
  m.adaptador.escritas.length = 0;
  return m;
}

const concluir = (d) => { d.disciplinas[A].student.concluida = true; };
const origens = (eventos) => eventos.map((e) => e.origem);
const erroNomeado = (nome, mensagem = nome) => Object.assign(new Error(mensagem), { name: nome });

// PRNG próprio, semente fixa (convenção da spec §8): mulberry32.
function prng(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- criarEstado ----------

test("criarEstado: exige adaptador com ler/escrever/limpar e parâmetros coerentes", () => {
  assert.throws(() => criarEstado(), TypeError);
  assert.throws(() => criarEstado({}), TypeError);
  assert.throws(() => criarEstado({ adaptador: { ler() {}, escrever() {} } }), TypeError);
  assert.throws(() => criarEstado({ adaptador: adaptadorFalso(), preparar: 3 }), TypeError);
  assert.throws(() => criarEstado({ adaptador: adaptadorFalso(), agendar: 1 }), TypeError);
  assert.throws(() => criarEstado({ adaptador: adaptadorFalso(), cancelar: 1 }), TypeError);
  assert.throws(() => criarEstado({ adaptador: adaptadorFalso(), atrasoGravacaoMs: NaN }), RangeError);
  assert.throws(() => criarEstado({ adaptador: adaptadorFalso(), atrasoGravacaoMs: "300" }), RangeError);
  assert.throws(() => criarEstado({ adaptador: adaptadorFalso(), profundidade: 0 }), RangeError);
  assert.doesNotThrow(() => criarEstado({ adaptador: adaptadorMemoria() }));
});

test("estado recém-criado: vazio, sem histórico, persistência ok", () => {
  const { estado, adaptador, relogio } = montar();
  assert.equal(estado.grade, null);
  assert.equal(estado.emGesto, false);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(estado.podeRefazer, false);
  assert.equal(estado.rotuloDesfazer, null);
  assert.equal(estado.rotuloRefazer, null);
  assert.deepEqual({ ...estado.persistencia }, { ok: true, erro: null, semArmazenamento: false });
  assert.equal(estado.desfazer(), null);
  assert.equal(estado.refazer(), null);
  assert.throws(() => estado.aplicar("x", () => {}), /não há grade aberta/);
  assert.throws(() => estado.iniciarGesto("x"), /não há grade aberta/);
  estado.gravarAgora();
  assert.equal(adaptador.escritas.length, 0, "sem grade não há o que gravar");
  assert.equal(relogio.gravacoes.length, 0);
  assert.equal(estado.persistencia.ok, true, "e isso não é uma falha de gravação");
  assert.equal(estado.persistencia.erro, null);
});

test("depois de limpar, gravarAgora não grava nem acusa falha", () => {
  const { estado, adaptador, eventos } = montarAberto();
  estado.limpar();
  eventos.length = 0;
  estado.gravarAgora();
  assert.equal(adaptador.escritas.length, 0);
  assert.equal(estado.persistencia.ok, true);
  assert.equal(eventos.length, 0);
});

// ---------- carregarSalvo ----------

test("carregarSalvo: nada salvo (null ou texto vazio) ⇒ 'vazio', sem notificar nem gravar", () => {
  for (const texto of [null, undefined, ""]) {
    const { estado, adaptador, relogio, eventos } = montar({ adaptador: adaptadorFalso(texto) });
    const r = estado.carregarSalvo();
    assert.deepEqual(r, { situacao: "vazio", mensagens: [], studentDescartado: false });
    assert.equal(estado.grade, null);
    assert.equal(eventos.length, 0);
    assert.equal(adaptador.escritas.length, 0);
    assert.equal(adaptador.limpezas, 0);
    assert.equal(relogio.gravacoes.length, 0);
  }
});

test("carregarSalvo: texto válido ⇒ 'aberta'; a grade é a salva, sem gravar de volta", () => {
  const original = gradeValida();
  const { estado, adaptador, relogio, eventos } = montar({ adaptador: adaptadorFalso(serializar(original)) });
  const r = estado.carregarSalvo();
  assert.deepEqual(r, { situacao: "aberta", mensagens: [], studentDescartado: false });
  assert.deepEqual(estado.grade, original);
  assert.equal(serializar(estado.grade), serializar(original));
  assert.deepEqual(origens(eventos), ["abrir"]);
  assert.equal(eventos[0].grade, estado.grade);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(adaptador.escritas.length, 0, "abrir o app não reescreve a chave");
  assert.equal(relogio.gravacoes.length, 0, "nem agenda gravação");
  assert.equal(adaptador.limpezas, 0);
});

test("carregarSalvo: passa a grade validada por `preparar` e usa o resultado", () => {
  const chamadas = [];
  const preparar = (g) => {
    chamadas.push(g);
    const c = structuredClone(g);
    c.curso = "Preparado";
    return c;
  };
  const { estado } = montar({ adaptador: adaptadorFalso(textoValido()), extra: { preparar } });
  const r = estado.carregarSalvo();
  assert.equal(r.situacao, "aberta");
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].curso, "Curso");
  assert.equal(estado.grade.curso, "Preparado");
});

test("carregarSalvo: descartes viram mensagens e studentDescartado fica verdadeiro", () => {
  const bom = JSON.parse(textoValido());
  bom.disciplinas[A].student.media = 11; // fora da faixa ⇒ todos os `student` são descartados
  bom.campoDesconhecido = 1;
  const { estado } = montar({ adaptador: adaptadorFalso(JSON.stringify(bom)) });
  const r = estado.carregarSalvo();
  assert.equal(r.situacao, "aberta");
  assert.equal(r.studentDescartado, true);
  assert.ok(r.mensagens.length >= 2, r.mensagens.join("\n"));
  assert.ok(r.mensagens.some((m) => m.includes("campoDesconhecido")));
  assert.equal(estado.grade.disciplinas[A].student.media, null, "student no padrão");
});

test("carregarSalvo: texto inválido ⇒ 'invalida', estado vazio e a chave NÃO é apagada nem sobrescrita", () => {
  for (const texto of ["{", "[]", JSON.stringify({ curso: "x" }), "lixo qualquer"]) {
    const { estado, adaptador, relogio, eventos } = montar({ adaptador: adaptadorFalso(texto) });
    const r = estado.carregarSalvo();
    assert.equal(r.situacao, "invalida", texto);
    assert.ok(r.mensagens.length >= 1, texto);
    assert.ok(r.mensagens.every((m) => typeof m === "string"));
    assert.equal(estado.grade, null);
    assert.equal(adaptador.limpezas, 0, "não apaga a chave");
    assert.equal(adaptador.escritas.length, 0, "não sobrescreve a chave");
    assert.equal(adaptador.texto, texto);
    assert.equal(relogio.gravacoes.length, 0);
    assert.equal(eventos.length, 0, "continuava vazio: nada a notificar");
  }
});

test("carregarSalvo: as mensagens de 'invalida' são os fatais do validarGrade", () => {
  const texto = JSON.stringify({ curso: "x" });
  const esperado = validarGrade(texto).fatais;
  const { estado } = montar({ adaptador: adaptadorFalso(texto) });
  assert.deepEqual(estado.carregarSalvo().mensagens, esperado);
});

test("carregarSalvo: falha ao ler ⇒ 'erro', sem lançar", () => {
  const adaptador = adaptadorFalso();
  adaptador.falhaLeitura = new Error("disco pegou fogo");
  const { estado } = montar({ adaptador });
  const r = estado.carregarSalvo();
  assert.equal(r.situacao, "erro");
  assert.match(r.mensagens[0], /disco pegou fogo/);
  assert.equal(estado.grade, null);
  assert.equal(estado.persistencia.ok, true, "falha de leitura comum não é falha de gravação");
});

test("carregarSalvo: leitura num storage bloqueado marca semArmazenamento e notifica uma vez", () => {
  const adaptador = adaptadorFalso();
  adaptador.falhaLeitura = new ErroSemArmazenamento("bloqueado");
  const { estado, eventos } = montar({ adaptador });
  const r = estado.carregarSalvo();
  assert.equal(r.situacao, "erro");
  assert.equal(estado.persistencia.ok, false);
  assert.equal(estado.persistencia.semArmazenamento, true);
  assert.deepEqual(origens(eventos), ["persistencia"]);
});

test("carregarSalvo: o armazenamento devolver algo que não é texto ⇒ 'erro'", () => {
  const { estado } = montar({ adaptador: adaptadorFalso(42) });
  assert.equal(estado.carregarSalvo().situacao, "erro");
  assert.equal(estado.grade, null);
});

test("carregarSalvo: `preparar` que lança, ou devolve lixo ⇒ 'erro', estado vazio, chave intacta", () => {
  const texto = textoValido();
  for (const preparar of [
    () => { throw new Error("layout quebrou"); },
    () => null,
    () => ({ semDisciplinas: true }),
    () => ({ disciplinas: { [A]: { f() {} } } }), // não é JSON
  ]) {
    const { estado, adaptador } = montar({ adaptador: adaptadorFalso(texto), extra: { preparar } });
    const r = estado.carregarSalvo();
    assert.equal(r.situacao, "erro");
    assert.ok(r.mensagens[0].startsWith("falha ao preparar a grade salva"));
    assert.equal(estado.grade, null);
    assert.equal(adaptador.texto, texto);
    assert.equal(adaptador.limpezas, 0);
  }
});

test("carregarSalvo: cancela a gravação pendente, que sobrescreveria o que foi lido", () => {
  const { estado, adaptador, relogio } = montar({ adaptador: adaptadorFalso("{") });
  estado.abrir(gradeValida());
  assert.equal(relogio.gravacoes.length, 1);
  const r = estado.carregarSalvo();
  assert.equal(r.situacao, "invalida");
  assert.equal(relogio.gravacoes.length, 0);
  relogio.dispararGravacoes();
  assert.equal(adaptador.escritas.length, 0);
  assert.equal(adaptador.texto, "{");
});

test("carregarSalvo com grade já aberta: substitui o estado, zera o histórico e notifica 'abrir' ou 'limpar'", () => {
  const { estado, adaptador, eventos } = montarAberto();
  estado.aplicar("marcar", concluir);
  assert.equal(estado.podeDesfazer, true);
  eventos.length = 0;

  const outra = gradeValida();
  outra.curso = "Outro";
  adaptador.texto = serializar(outra);
  assert.equal(estado.carregarSalvo().situacao, "aberta");
  assert.equal(estado.grade.curso, "Outro");
  assert.equal(estado.podeDesfazer, false);
  assert.deepEqual(origens(eventos), ["abrir"]);

  eventos.length = 0;
  adaptador.texto = "{";
  assert.equal(estado.carregarSalvo().situacao, "invalida");
  assert.equal(estado.grade, null, "inválida deixa vazio (T03-D10)");
  assert.deepEqual(origens(eventos), ["limpar"]);
  assert.equal(adaptador.texto, "{", "e a chave continua como estava");
});

// ---------- abrir ----------

test("abrir: a grade do estado é uma CÓPIA do argumento", () => {
  const { estado } = montar();
  const g = gradeValida();
  const referencia = serializar(g);
  estado.abrir(g);
  assert.notEqual(estado.grade, g);
  assert.deepEqual(estado.grade, g);
  g.curso = "mexido pelo chamador";
  g.disciplinas[A].nome = "mexido";
  assert.equal(serializar(estado.grade), referencia, "mutar o argumento depois não altera o estado");
});

test("abrir: a grade fica congelada por padrão; congelar:false deixa mutável", () => {
  const { estado } = montar();
  estado.abrir(gradeValida());
  assert.throws(() => { estado.grade.curso = "x"; }, TypeError);
  assert.throws(() => { estado.grade.disciplinas[A].student.concluida = true; }, TypeError);
  assert.throws(() => { estado.grade.disciplinas[B].pre.push(C); }, TypeError);

  const livre = montar({ extra: { congelar: false } });
  livre.estado.abrir(gradeValida());
  assert.doesNotThrow(() => { livre.estado.grade.curso = "x"; });
});

test("abrir: zera o histórico, notifica 'abrir' e agenda UMA gravação", () => {
  const { estado, relogio, eventos } = montarAberto();
  estado.aplicar("marcar", concluir);
  estado.desfazer();
  assert.equal(estado.podeRefazer, true);
  eventos.length = 0;
  estado.abrir(gradeValida());
  assert.equal(estado.podeDesfazer, false);
  assert.equal(estado.podeRefazer, false);
  assert.deepEqual(origens(eventos), ["abrir"]);
  assert.equal(eventos[0].grade, estado.grade);
  assert.equal(relogio.gravacoes.length, 1);
  assert.equal(relogio.gravacoes[0].ms, 300);
});

test("abrir: recusa o que não é grade (TypeError) e não altera o estado", () => {
  const { estado, eventos } = montarAberto();
  const antes = estado.grade;
  for (const ruim of [null, undefined, 3, "x", [], {}, { disciplinas: null }, { disciplinas: [] }]) {
    assert.throws(() => estado.abrir(ruim), TypeError);
  }
  const comFuncao = gradeValida();
  comFuncao.disciplinas[A].f = () => {};
  assert.throws(() => estado.abrir(comFuncao), TypeError);
  assert.equal(estado.grade, antes);
  assert.equal(eventos.length, 0);
});

// ---------- limpar ----------

test("limpar: grade nula, histórico zerado, chave apagada na hora, gravação pendente cancelada", () => {
  const { estado, adaptador, relogio, eventos } = montarAberto();
  estado.aplicar("marcar", concluir);
  assert.equal(relogio.gravacoes.length, 1);
  eventos.length = 0;
  estado.limpar();
  assert.equal(estado.grade, null);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(adaptador.limpezas, 1);
  assert.equal(relogio.gravacoes.length, 0);
  relogio.dispararGravacoes();
  assert.equal(adaptador.escritas.length, 0, "a gravação cancelada não ressuscita a grade");
  assert.deepEqual(origens(eventos), ["limpar"]);
  assert.equal(eventos[0].grade, null);
});

test("limpar: falha no adaptador não lança e vira persistência", () => {
  const adaptador = adaptadorFalso();
  const { estado, eventos } = montarAberto({ adaptador });
  adaptador.falhaLimpeza = erroNomeado("SecurityError");
  assert.doesNotThrow(() => estado.limpar());
  assert.equal(estado.grade, null);
  assert.equal(estado.persistencia.ok, false);
  assert.deepEqual(origens(eventos), ["limpar", "persistencia"]);
});

// ---------- aplicar ----------

test("aplicar: o mutador recebe uma cópia; só depois de ele terminar a grade muda", () => {
  const { estado } = montarAberto();
  const antes = estado.grade;
  const referencia = serializar(antes);
  let visto = null;
  estado.aplicar("Marcar A", (d) => {
    visto = d;
    assert.notEqual(d, estado.grade);
    assert.equal(estado.grade, antes, "durante o mutador a grade ainda é a antiga");
    concluir(d);
  });
  assert.notEqual(visto, antes);
  assert.equal(estado.grade, visto, "o rascunho vira a grade");
  assert.equal(estado.grade.disciplinas[A].student.concluida, true);
  assert.equal(serializar(antes), referencia, "a grade anterior não foi tocada");
});

test("aplicar: uma entrada por chamada, com o rótulo", () => {
  const { estado } = montarAberto();
  assert.equal(estado.podeDesfazer, false);
  estado.aplicar("Marcar A", concluir);
  assert.equal(estado.podeDesfazer, true);
  assert.equal(estado.rotuloDesfazer, "Marcar A");
  estado.aplicar("Renomear", (d) => { d.curso = "Novo"; });
  assert.equal(estado.rotuloDesfazer, "Renomear");
  assert.equal(estado.desfazer(), "Renomear");
  assert.equal(estado.desfazer(), "Marcar A");
  assert.equal(estado.desfazer(), null);
});

test("aplicar: notifica com origem 'aplicar' e a nova grade; a identidade muda", () => {
  const { estado, eventos } = montarAberto();
  const antes = estado.grade;
  estado.aplicar("Marcar A", concluir);
  assert.deepEqual(origens(eventos), ["aplicar"]);
  assert.equal(eventos[0].grade, estado.grade);
  assert.notEqual(estado.grade, antes);
  assert.equal("fase" in eventos[0], false, "`fase` só existe nos eventos de gesto");
});

test("aplicar: a nova grade fica congelada (e a retida pelo mutador também: mutar depois lança)", () => {
  const { estado } = montarAberto();
  let retido;
  estado.aplicar("Marcar A", (d) => { retido = d; concluir(d); });
  assert.throws(() => { estado.grade.curso = "x"; }, TypeError);
  assert.throws(() => { retido.disciplinas[A].student.concluida = false; }, TypeError);
  assert.equal(estado.grade.disciplinas[A].student.concluida, true);
});

test("aplicar: mutador que lança ⇒ nada muda (nem histórico, nem notificação, nem gravação) e a exceção sobe", () => {
  const { estado, relogio, eventos } = montarAberto();
  const antes = estado.grade;
  const referencia = serializar(antes);
  const boom = new Error("boom");
  assert.throws(() => estado.aplicar("x", (d) => {
    d.curso = "metade";
    d.disciplinas[A].nome = "metade";
    throw boom;
  }), (e) => e === boom);
  assert.equal(estado.grade, antes);
  assert.equal(serializar(estado.grade), referencia);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(eventos.length, 0);
  assert.equal(relogio.gravacoes.length, 0);
});

test("aplicar: mutador assíncrono é recusado (TypeError) e nada muda", () => {
  const { estado, eventos } = montarAberto();
  const antes = estado.grade;
  assert.throws(() => estado.aplicar("x", async (d) => { d.curso = "tarde"; }), TypeError);
  assert.equal(estado.grade, antes);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(eventos.length, 0);
});

test("aplicar: valida rótulo e mutador", () => {
  const { estado } = montarAberto();
  for (const rotulo of ["", "   ", null, undefined, 3, {}]) {
    assert.throws(() => estado.aplicar(rotulo, concluir), TypeError, String(rotulo));
  }
  assert.throws(() => estado.aplicar("x"), TypeError);
  assert.throws(() => estado.aplicar("x", "não é função"), TypeError);
  assert.equal(estado.podeDesfazer, false);
});

test("aplicar: mutador que deixa a grade impossível de congelar (ciclo) ⇒ erro e nada muda", () => {
  const { estado, eventos } = montarAberto();
  const antes = estado.grade;
  assert.throws(() => estado.aplicar("ciclo", (d) => { d.eu = d; }), RangeError);
  assert.equal(estado.grade, antes);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(eventos.length, 0);
});

test("aplicar: um mutador que não altera nada também gera entrada (T03-D7)", () => {
  const { estado } = montarAberto();
  estado.aplicar("nada", () => {});
  assert.equal(estado.podeDesfazer, true);
});

test("aplicar com congelar:false: continua copiando (o mutador nunca recebe a grade viva)", () => {
  const { estado } = montarAberto({ extra: { congelar: false } });
  const antes = estado.grade;
  estado.aplicar("marcar", (d) => { assert.notEqual(d, antes); concluir(d); });
  assert.equal(antes.disciplinas[A].student.concluida, false);
  estado.desfazer();
  assert.equal(estado.grade.disciplinas[A].student.concluida, false);
});

// ---------- desfazer / refazer ----------

test("desfazer/refazer devolvem o rótulo e restauram a grade de antes/depois", () => {
  const { estado } = montarAberto();
  const g0 = estado.grade;
  estado.aplicar("Marcar A", concluir);
  const g1 = estado.grade;
  assert.equal(estado.desfazer(), "Marcar A");
  assert.equal(estado.grade, g0);
  assert.equal(estado.podeDesfazer, false);
  assert.equal(estado.podeRefazer, true);
  assert.equal(estado.rotuloRefazer, "Marcar A");
  assert.equal(estado.refazer(), "Marcar A");
  assert.equal(estado.grade, g1);
  assert.equal(estado.podeRefazer, false);
  assert.equal(estado.refazer(), null);
});

test("instantâneos independentes: ações seguintes não alteram o passado", () => {
  for (const congelar of [true, false]) {
    const { estado } = montarAberto({ extra: { congelar } });
    const fotos = [serializar(estado.grade)];
    estado.aplicar("a1", concluir);
    fotos.push(serializar(estado.grade));
    estado.aplicar("a2", (d) => { d.disciplinas[B].student.media = 7; d.curso = "Outro"; });
    fotos.push(serializar(estado.grade));
    estado.aplicar("a3", (d) => { d.disciplinas[C].view.noGrafo = false; });
    fotos.push(serializar(estado.grade));

    for (let i = fotos.length - 2; i >= 0; i--) {
      estado.desfazer();
      assert.equal(serializar(estado.grade), fotos[i], `congelar=${congelar}, voltando para ${i}`);
    }
    for (let i = 1; i < fotos.length; i++) {
      estado.refazer();
      assert.equal(serializar(estado.grade), fotos[i], `congelar=${congelar}, avançando para ${i}`);
    }
  }
});

test("ação nova invalida o refazer", () => {
  const { estado } = montarAberto();
  estado.aplicar("a1", concluir);
  estado.aplicar("a2", (d) => { d.curso = "X"; });
  estado.desfazer();
  assert.equal(estado.podeRefazer, true);
  estado.aplicar("a3", (d) => { d.curso = "Y"; });
  assert.equal(estado.podeRefazer, false);
  assert.equal(estado.rotuloRefazer, null);
  assert.equal(estado.refazer(), null);
  assert.equal(estado.grade.curso, "Y");
});

test("profundidade do histórico: só as últimas N ações são desfazíveis", () => {
  const { estado } = montarAberto({ extra: { profundidade: 3 } });
  for (let i = 1; i <= 5; i++) estado.aplicar(`passo ${i}`, (d) => { d.curso = `v${i}`; });
  const rotulos = [];
  for (let r; (r = estado.desfazer()) !== null;) rotulos.push(r);
  assert.deepEqual(rotulos, ["passo 5", "passo 4", "passo 3"]);
  assert.equal(estado.grade.curso, "v2");
});

test("a profundidade padrão guarda pelo menos 100 ações (spec §5.10)", () => {
  const { estado } = montarAberto();
  for (let i = 1; i <= 120; i++) estado.aplicar("x", (d) => { d.curso = `v${i}`; });
  let n = 0;
  while (estado.desfazer() !== null) n += 1;
  assert.equal(n, 100);
  assert.equal(estado.grade.curso, "v20");
});

test("desfazer/refazer notificam com a origem certa e a grade restaurada", () => {
  const { estado, eventos } = montarAberto();
  estado.aplicar("a", concluir);
  eventos.length = 0;
  estado.desfazer();
  estado.refazer();
  assert.deepEqual(origens(eventos), ["desfazer", "refazer"]);
  assert.equal(eventos[1].grade, estado.grade);
  assert.equal("fase" in eventos[0], false);
});

test("desfazer sem nada a desfazer não notifica nem grava", () => {
  const { estado, eventos, relogio } = montarAberto();
  assert.equal(estado.desfazer(), null);
  assert.equal(estado.refazer(), null);
  assert.equal(eventos.length, 0);
  assert.equal(relogio.gravacoes.length, 0);
});

test("desfazer e refazer também gravam", () => {
  const { estado, adaptador, relogio } = montarAberto();
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  estado.desfazer();
  relogio.dispararGravacoes();
  assert.equal(adaptador.texto, serializar(estado.grade));
  assert.equal(validarGrade(adaptador.texto).grade.disciplinas[A].student.concluida, false);
  estado.refazer();
  relogio.dispararGravacoes();
  assert.equal(validarGrade(adaptador.texto).grade.disciplinas[A].student.concluida, true);
});

// ---------- gravação com debounce ----------

test("debounce: várias ações seguidas ⇒ uma só gravação, com a última grade", () => {
  const { estado, adaptador, relogio } = montarAberto();
  estado.aplicar("a", concluir);
  estado.aplicar("b", (d) => { d.curso = "B"; });
  estado.aplicar("c", (d) => { d.curso = "C"; });
  assert.equal(adaptador.escritas.length, 0, "nada gravado antes do atraso");
  assert.equal(relogio.gravacoes.length, 1, "cada ação reinicia o temporizador (só um fica pendente)");
  assert.equal(relogio.gravacoes[0].ms, 300);
  assert.equal(relogio.cancelados, 2);
  relogio.dispararGravacoes();
  assert.equal(adaptador.escritas.length, 1);
  assert.equal(adaptador.texto, serializar(estado.grade));
  assert.equal(validarGrade(adaptador.texto).grade.curso, "C");
  relogio.dispararGravacoes();
  assert.equal(adaptador.escritas.length, 1, "depois de gravar não resta nada pendente");
});

test("debounce: atrasoGravacaoMs é respeitado e <= 0 grava na hora", () => {
  const um = montarAberto({ extra: { atrasoGravacaoMs: 1234 } });
  um.estado.aplicar("a", concluir);
  assert.equal(um.relogio.gravacoes[0].ms, 1234);

  for (const atraso of [0, -5]) {
    const { estado, adaptador, relogio } = montarAberto({ extra: { atrasoGravacaoMs: atraso } });
    estado.aplicar("a", concluir);
    assert.equal(relogio.gravacoes.length, 0);
    assert.equal(adaptador.escritas.length, 1);
    estado.aplicar("b", (d) => { d.curso = "B"; });
    assert.equal(adaptador.escritas.length, 2, "sem debounce, cada ação grava");
  }
});

test("o texto gravado é o de `serializar` e validarGrade o lê de volta igual", () => {
  const { estado, adaptador, relogio } = montarAberto();
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  const texto = adaptador.escritas[0];
  assert.equal(texto, serializar(estado.grade));
  const volta = validarGrade(texto);
  assert.deepEqual(volta.fatais, []);
  assert.equal(serializar(volta.grade), texto);
});

// Os padrões do contrato (`agendar = setTimeout`, `cancelar = clearTimeout`),
// sem injetar nada. Espera por polling (até 3 s) em vez de um tempo fixo, para
// não depender da velocidade da máquina.
test("com o relógio real (padrões setTimeout/clearTimeout): as ações seguidas viram uma gravação só", async () => {
  const adaptador = adaptadorFalso();
  const estado = criarEstado({ adaptador, atrasoGravacaoMs: 25 });
  estado.abrir(gradeValida());
  estado.aplicar("a", concluir);
  estado.aplicar("b", (d) => { d.curso = "B"; });
  estado.aplicar("c", (d) => { d.curso = "C"; });
  assert.equal(adaptador.escritas.length, 0, "nada gravado de imediato");
  const limite = Date.now() + 3000;
  while (adaptador.escritas.length === 0 && Date.now() < limite) {
    await new Promise((resolver) => setTimeout(resolver, 10));
  }
  await new Promise((resolver) => setTimeout(resolver, 80)); // e nada mais vem depois
  assert.equal(adaptador.escritas.length, 1);
  assert.equal(validarGrade(adaptador.texto).grade.curso, "C");

  // `limpar` cancela de verdade uma gravação ainda pendente
  estado.aplicar("d", (d) => { d.curso = "D"; });
  estado.limpar();
  await new Promise((resolver) => setTimeout(resolver, 120));
  assert.equal(adaptador.escritas.length, 1, "a gravação cancelada não ocorreu");
  assert.equal(adaptador.texto, null);
});

test("gravarAgora grava já, cancela a pendente e devolve persistencia", () => {
  const { estado, adaptador, relogio } = montarAberto();
  estado.aplicar("a", concluir);
  assert.equal(relogio.gravacoes.length, 1);
  const p = estado.gravarAgora();
  assert.equal(adaptador.escritas.length, 1);
  assert.equal(adaptador.texto, serializar(estado.grade));
  assert.equal(relogio.gravacoes.length, 0);
  assert.equal(p, estado.persistencia);
  relogio.dispararGravacoes();
  assert.equal(adaptador.escritas.length, 1, "a pendente foi cancelada");
});

// ---------- falhas de persistência ----------

test("falha de escrita não derruba: persistencia.ok = false e notifica 'persistencia' uma vez", () => {
  const { estado, adaptador, relogio, eventos } = montarAberto();
  const cota = erroNomeado("QuotaExceededError", "cota cheia");
  adaptador.falhaEscrita = cota;

  assert.doesNotThrow(() => estado.aplicar("a", concluir));
  assert.doesNotThrow(() => relogio.dispararGravacoes());
  assert.equal(estado.persistencia.ok, false);
  assert.equal(estado.persistencia.erro, cota);
  assert.equal(estado.persistencia.semArmazenamento, false);
  assert.deepEqual(origens(eventos), ["aplicar", "persistencia"]);
  assert.equal(eventos[1].grade, estado.grade);
  assert.ok(estado.grade, "a grade continua aberta e utilizável");

  // a mesma falha de novo não notifica de novo (a UI avisa uma vez)
  eventos.length = 0;
  estado.aplicar("b", (d) => { d.curso = "B"; });
  relogio.dispararGravacoes();
  assert.deepEqual(origens(eventos), ["aplicar"]);
  assert.equal(estado.persistencia.erro, cota);
});

test("persistência: recuperação (falha → ok) e erro diferente notificam", () => {
  const { estado, adaptador, relogio, eventos } = montarAberto();
  adaptador.falhaEscrita = erroNomeado("QuotaExceededError", "cota");
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  eventos.length = 0;

  adaptador.falhaEscrita = erroNomeado("Error", "outro problema");
  estado.aplicar("b", (d) => { d.curso = "B"; });
  relogio.dispararGravacoes();
  assert.deepEqual(origens(eventos), ["aplicar", "persistencia"], "erro diferente é outra transição");
  assert.equal(estado.persistencia.erro.message, "outro problema");

  eventos.length = 0;
  adaptador.falhaEscrita = null;
  estado.aplicar("c", (d) => { d.curso = "C"; });
  relogio.dispararGravacoes();
  assert.deepEqual(origens(eventos), ["aplicar", "persistencia"]);
  assert.deepEqual({ ...estado.persistencia }, { ok: true, erro: null, semArmazenamento: false });
  assert.equal(adaptador.texto, serializar(estado.grade), "e a gravação voltou a funcionar");
});

test("persistência: erro com semArmazenamento (ou lançar algo que não é Error) é tratado sem lançar", () => {
  const { estado, adaptador, relogio } = montarAberto();
  adaptador.falhaEscrita = new ErroSemArmazenamento("sem storage");
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  assert.equal(estado.persistencia.ok, false);
  assert.equal(estado.persistencia.semArmazenamento, true);

  adaptador.falhaEscrita = "texto solto";
  estado.aplicar("b", (d) => { d.curso = "B"; });
  assert.doesNotThrow(() => relogio.dispararGravacoes());
  assert.equal(estado.persistencia.ok, false);
  assert.equal(estado.persistencia.semArmazenamento, false);
  assert.equal(estado.persistencia.erro, "texto solto");
});

test("persistência: gravarAgora com falha também não lança", () => {
  const { estado, adaptador } = montarAberto();
  adaptador.falhaEscrita = new Error("x");
  estado.aplicar("a", concluir);
  assert.doesNotThrow(() => estado.gravarAgora());
  assert.equal(estado.persistencia.ok, false);
});

test("persistencia é um objeto novo e congelado a cada transição", () => {
  const { estado, adaptador, relogio } = montarAberto();
  const antes = estado.persistencia;
  assert.ok(Object.isFrozen(antes));
  adaptador.falhaEscrita = new Error("x");
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  assert.notEqual(estado.persistencia, antes);
  assert.equal(antes.ok, true, "o objeto antigo não foi alterado");
});

test("sem localStorage (adaptadorLocalStorage(null)): abre, funciona e marca semArmazenamento", () => {
  const relogio = relogioFalso();
  const estado = criarEstado({
    adaptador: adaptadorLocalStorage(null), agendar: relogio.agendar, cancelar: relogio.cancelar,
  });
  const eventos = [];
  estado.aoMudar((e) => eventos.push(e.origem));
  assert.equal(estado.carregarSalvo().situacao, "vazio");
  estado.abrir(gradeValida());
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  assert.equal(estado.grade.disciplinas[A].student.concluida, true);
  assert.equal(estado.persistencia.semArmazenamento, true);
  assert.equal(estado.persistencia.ok, false);
  assert.deepEqual(eventos, ["abrir", "aplicar", "persistencia"]);
  assert.doesNotThrow(() => estado.limpar());
});

// ---------- notificações ----------

test("aoMudar: não chama ao assinar; o cancelador funciona; eventos são congelados", () => {
  const { estado } = montar();
  const vistos = [];
  const cancela = estado.aoMudar((e) => vistos.push(e));
  assert.equal(vistos.length, 0);
  estado.abrir(gradeValida());
  assert.equal(vistos.length, 1);
  assert.ok(Object.isFrozen(vistos[0]));
  cancela();
  cancela(); // idempotente
  estado.aplicar("a", concluir);
  assert.equal(vistos.length, 1);
  assert.throws(() => estado.aoMudar("nao"), TypeError);
});

test("aoMudar: o mesmo evento chega a todos, na ordem de assinatura", () => {
  const { estado } = montar();
  const ordem = [];
  estado.aoMudar((e) => ordem.push(["1", e]));
  estado.aoMudar((e) => ordem.push(["2", e]));
  estado.abrir(gradeValida());
  assert.deepEqual(ordem.map(([n]) => n), ["1", "2"]);
  assert.equal(ordem[0][1], ordem[1][1]);
});

test("aoMudar: ouvinte que lança não impede os outros nem desfaz a ação; o erro sobe depois por `agendar`", () => {
  const { estado, relogio } = montar();
  const boom = new Error("ouvinte quebrado");
  const vistos = [];
  estado.aoMudar(() => { throw boom; });
  estado.aoMudar((e) => vistos.push(e.origem));
  assert.doesNotThrow(() => estado.abrir(gradeValida()));
  assert.deepEqual(vistos, ["abrir"]);
  assert.ok(estado.grade);
  assert.equal(relogio.relancamentos.length, 1);
  assert.throws(() => relogio.dispararRelancamentos(), (e) => e === boom);
});

test("aoMudar: ouvinte que se cancela durante a entrega não corta os demais; um cancelado por outro não é chamado", () => {
  const { estado } = montar();
  const chamadas = [];
  let cancelaTerceiro;
  const cancelaPrimeiro = estado.aoMudar(() => { chamadas.push("1"); cancelaPrimeiro(); cancelaTerceiro(); });
  estado.aoMudar(() => chamadas.push("2"));
  cancelaTerceiro = estado.aoMudar(() => chamadas.push("3"));
  estado.abrir(gradeValida());
  assert.deepEqual(chamadas, ["1", "2"], "o 3º foi cancelado antes da sua vez");
  estado.aplicar("a", concluir);
  assert.deepEqual(chamadas, ["1", "2", "2"]);
});

test("aoMudar: um ouvinte pode chamar o estado (a grade já está consistente na entrega)", () => {
  const { estado } = montar();
  let lida = null;
  estado.aoMudar((e) => {
    if (e.origem === "abrir") lida = [estado.grade, estado.podeDesfazer, e.grade];
  });
  estado.abrir(gradeValida());
  assert.equal(lida[0], lida[2]);
  assert.equal(lida[1], false);
});

// ---------- round-trip ----------

test("round-trip: abrir → aplicar → gravar → carregarSalvo (outro estado, mesmo adaptador)", () => {
  const adaptador = adaptadorFalso();
  const a = montar({ adaptador });
  a.estado.abrir(gradeValida());
  a.estado.aplicar("marcar", concluir);
  a.estado.aplicar("nota", (d) => { d.disciplinas[B].student.media = 8.5; });
  a.relogio.dispararGravacoes();

  const b = montar({ adaptador });
  const r = b.estado.carregarSalvo();
  assert.deepEqual(r, { situacao: "aberta", mensagens: [], studentDescartado: false });
  assert.equal(serializar(b.estado.grade), serializar(a.estado.grade));
  assert.equal(b.estado.grade.disciplinas[B].student.media, 8.5);
  assert.equal(b.estado.podeDesfazer, false, "o histórico não é persistido");
});

test("round-trip com adaptadorLocalStorage sobre um Storage falso e a chave grade:v1", () => {
  const mapa = new Map();
  const storage = {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => { mapa.set(k, v); },
    removeItem: (k) => { mapa.delete(k); },
  };
  const relogio = relogioFalso();
  const e1 = criarEstado({ adaptador: adaptadorLocalStorage(storage), agendar: relogio.agendar, cancelar: relogio.cancelar });
  e1.abrir(gradeValida());
  e1.aplicar("marcar", concluir);
  relogio.dispararGravacoes();
  assert.deepEqual([...mapa.keys()], ["grade:v1"]);

  const e2 = criarEstado({ adaptador: adaptadorLocalStorage(storage), agendar: relogio.agendar, cancelar: relogio.cancelar });
  assert.equal(e2.carregarSalvo().situacao, "aberta");
  assert.equal(serializar(e2.grade), serializar(e1.grade));

  e2.limpar();
  assert.equal(mapa.size, 0);
});

test("tutorial: com adaptadorMemoria nada vai para fora; carregarSalvo lê o texto inicial", () => {
  const relogio = relogioFalso();
  const estado = criarEstado({
    adaptador: adaptadorMemoria(textoValido()), agendar: relogio.agendar, cancelar: relogio.cancelar,
  });
  assert.equal(estado.carregarSalvo().situacao, "aberta");
  estado.aplicar("a", concluir);
  relogio.dispararGravacoes();
  assert.equal(estado.persistencia.ok, true);
});

// ---------- propriedade ----------

// Contra um modelo ingênuo (lista de estados + cursor): sequências aleatórias de
// aplicar/desfazer/refazer/abrir, conferindo grade, rótulos e disponibilidade.
test("propriedade: o estado bate com um modelo de lista + cursor (200 sequências, semente fixa)", () => {
  const aleatorio = prng(7_654_321);
  for (let caso = 0; caso < 200; caso++) {
    const profundidade = 1 + Math.floor(aleatorio() * 5);
    const { estado } = montar({ extra: { profundidade, atrasoGravacaoMs: 0 } });
    estado.abrir(gradeValida());
    let estados = ["Curso"];
    let rotulos = [null];
    let cursor = 0;
    let n = 0;
    for (let passo = 0; passo < 30; passo++) {
      const dado = aleatorio();
      if (dado < 0.5) {
        n += 1;
        const nome = `v${n}`;
        estado.aplicar(`a${n}`, (d) => { d.curso = nome; });
        estados = [...estados.slice(0, cursor + 1), nome];
        rotulos = [...rotulos.slice(0, cursor + 1), `a${n}`];
        cursor += 1;
        if (estados.length > profundidade + 1) {
          estados.shift();
          rotulos.shift();
          cursor -= 1;
        }
      } else if (dado < 0.75) {
        const r = estado.desfazer();
        if (cursor === 0) {
          assert.equal(r, null);
        } else {
          assert.equal(r, rotulos[cursor]);
          cursor -= 1;
        }
      } else if (dado < 0.95) {
        const r = estado.refazer();
        if (cursor === estados.length - 1) {
          assert.equal(r, null);
        } else {
          cursor += 1;
          assert.equal(r, rotulos[cursor]);
        }
      } else {
        estado.abrir(gradeValida());
        estados = ["Curso"];
        rotulos = [null];
        cursor = 0;
      }
      assert.equal(estado.grade.curso, estados[cursor], `caso ${caso} passo ${passo}`);
      assert.equal(estado.podeDesfazer, cursor > 0);
      assert.equal(estado.podeRefazer, cursor < estados.length - 1);
      assert.equal(estado.rotuloDesfazer, cursor > 0 ? rotulos[cursor] : null);
    }
  }
});
