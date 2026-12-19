// O `estado` sobre os DADOS reais do repositório (6 grades de 68 a 199 disciplinas,
// com as ementas dos .xls aplicadas). Lê arquivos; por isso fica separado dos
// testes de módulo. Não mede tempo (teste com relógio é frágil): os tempos e o
// peso medidos estão no relatório da trilha.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarEstado, adaptadorMemoria } from "../../js/core/estado.js";
import { serializar, validarGrade } from "../../js/core/schema.js";
import { lerEmentas, aplicarEmentas } from "../../js/core/ementas.js";

const DATA = new URL("../../data/", import.meta.url);
const ler = (rel) => readFileSync(new URL(rel, DATA), "utf8");

const ARQUIVOS = ["matematica.json", "fisica.json", "quimica_bacharelado.json", "quimica_licenciatura.json", "administracao.json", "geografia.json"];
const ementas = lerEmentas(JSON.parse(ler("ementas/index.json"))
  .map((nome) => ({ nome, texto: ler(`ementas/${nome}`) })));

// Grade real validada e com os textos das ementas (o que o app abre).
function gradeReal(arquivo) {
  const v = validarGrade(ler(`matriz-json/${arquivo}`));
  assert.deepEqual(v.fatais, [], arquivo);
  return aplicarEmentas(v.grade, ementas).grade;
}

// Compara duas grades serializadas (~180 KB cada). Não usa `assert.equal` de
// propósito: numa falha, o Node calcula o diff dessas duas strings enormes para
// montar a mensagem e trava por minutos.
function iguais(a, b, mensagem) {
  assert.ok(a === b, `${mensagem ?? "as grades serializadas diferem"} (${a.length} × ${b.length} caracteres)`);
}

// Relógio falso mínimo: o estado agenda a gravação aqui e o teste a dispara.
function relogio() {
  const tarefas = [];
  return {
    agendar: (fn) => tarefas.push(fn),
    cancelar: () => { tarefas.length = 0; },
    disparar: () => tarefas.splice(0).forEach((fn) => fn()),
  };
}

for (const arquivo of ARQUIVOS) {
  test(`${arquivo}: abrir → aplicar → gravar → carregarSalvo devolve a mesma grade`, () => {
    const g = gradeReal(arquivo);
    const adaptador = adaptadorMemoria();
    const r = relogio();
    const estado = criarEstado({ adaptador, agendar: r.agendar, cancelar: r.cancelar });
    estado.abrir(g);
    const codigo = Object.keys(g.disciplinas)[0];
    estado.aplicar("Marcar concluída", (d) => {
      d.disciplinas[codigo].student.concluida = true;
      d.disciplinas[codigo].student.media = 9;
    });
    r.disparar();
    assert.equal(estado.persistencia.ok, true);

    const outro = criarEstado({ adaptador });
    const carga = outro.carregarSalvo();
    assert.deepEqual(carga, { situacao: "aberta", mensagens: [], studentDescartado: false });
    iguais(serializar(outro.grade), serializar(estado.grade), "carregarSalvo devolveu outra grade");
    assert.equal(outro.grade.disciplinas[codigo].student.media, 9);

    // a gravação é pequena perto da cota do localStorage (~5 MB); o limite é folgado
    // de propósito (medido: ~160–180 KB com todas as disciplinas desenhadas)
    assert.ok(adaptador.ler().length < 1_000_000, `${adaptador.ler().length} caracteres`);
  });

  test(`${arquivo}: 120 ações ⇒ 100 desfazíveis; o instantâneo mais antigo alcançável é o certo`, () => {
    const g = gradeReal(arquivo);
    const codigos = Object.keys(g.disciplinas);
    const estado = criarEstado({ adaptador: adaptadorMemoria(), atrasoGravacaoMs: 1e9, agendar: () => 1, cancelar: () => {} });
    estado.abrir(g);
    const fotos = [serializar(estado.grade)];
    for (let i = 1; i <= 120; i++) {
      estado.aplicar(`ação ${i}`, (d) => { d.disciplinas[codigos[i % codigos.length]].student.dificuldade = (i % 3) + 1; });
      fotos.push(serializar(estado.grade));
    }
    let n = 0;
    while (estado.desfazer() !== null) n += 1;
    assert.equal(n, 100);
    iguais(serializar(estado.grade), fotos[20], "não voltou ao estado depois da ação 20");
    while (estado.refazer() !== null) n -= 1;
    assert.equal(n, 0);
    iguais(serializar(estado.grade), fotos[120], "refazer não chegou ao estado final");
  });

  test(`${arquivo}: um gesto com 300 atualizações é uma entrada só e o desfazer restaura o original`, () => {
    const g = gradeReal(arquivo);
    const estado = criarEstado({ adaptador: adaptadorMemoria(), atrasoGravacaoMs: 1e9, agendar: () => 1, cancelar: () => {} });
    estado.abrir(g);
    const antes = serializar(estado.grade);
    const codigo = Object.keys(g.disciplinas)[0];
    const gesto = estado.iniciarGesto("Mover disciplina");
    for (let i = 0; i < 300; i++) {
      gesto.atualizar((d) => {
        const v = d.disciplinas[codigo].view;
        v.x = i;
        v.y = -i;
      });
    }
    gesto.concluir();
    assert.equal(estado.grade.disciplinas[codigo].view.x, 299);
    assert.equal(estado.desfazer(), "Mover disciplina");
    iguais(serializar(estado.grade), antes, "desfazer não restaurou o original");
    assert.equal(estado.podeDesfazer, false);
  });
}
