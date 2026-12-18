// js/core/menu-avisos.js: textos dos avisos da casca.
import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoDeCarga, avisoDePersistencia, textoAbaIndisponivel } from "../../js/core/menu-avisos.js";

test("carga vazia ou aberta sem descartes: nenhum aviso", () => {
  assert.equal(avisoDeCarga({ situacao: "vazio", mensagens: [] }), null);
  assert.equal(avisoDeCarga({ situacao: "aberta", mensagens: [] }), null);
  assert.equal(avisoDeCarga({ situacao: "aberta" }), null);
});

test("carga inválida: aviso discreto com a contagem e o que acontece com o dado", () => {
  const a = avisoDeCarga({ situacao: "invalida", mensagens: ["a", "b", "c"] });
  assert.equal(a.tipo, "discreto");
  assert.match(a.texto, /\(3 problemas\)/);
  assert.match(a.texto, /não foi aberta/);
  assert.match(a.texto, /só será substituída quando você abrir outra grade/);
});

test("carga inválida: singular para 1 problema e sem contagem se não há mensagens", () => {
  assert.match(avisoDeCarga({ situacao: "invalida", mensagens: ["a"] }).texto, /\(1 problema\)/);
  assert.doesNotMatch(avisoDeCarga({ situacao: "invalida", mensagens: [] }).texto, /\(/);
});

test("carga com erro: discreto com o motivo, sem ponto duplicado", () => {
  assert.equal(
    avisoDeCarga({ situacao: "erro", mensagens: ["leitura falhou."] }).texto,
    "Não foi possível ler a grade salva: leitura falhou.",
  );
  assert.equal(
    avisoDeCarga({ situacao: "erro", mensagens: [] }).texto,
    "Não foi possível ler a grade salva: erro desconhecido.",
  );
});

test("grade aberta com descartes: caixa de aviso com as linhas", () => {
  const a = avisoDeCarga({ situacao: "aberta", mensagens: ["descartado x", "descartado y"] });
  assert.equal(a.tipo, "mostrar");
  assert.equal(a.nivel, "aviso");
  assert.deepEqual(a.linhas, ["descartado x", "descartado y"]);
  assert.ok(a.titulo.length > 0);
});

test("grade aberta com student descartado e sem mensagens: linha própria", () => {
  const a = avisoDeCarga({ situacao: "aberta", mensagens: [], studentDescartado: true });
  assert.equal(a.tipo, "mostrar");
  assert.deepEqual(a.linhas, ["Os dados do aluno salvos eram inválidos e foram descartados."]);
});

test("mensagens que não são texto são convertidas (nada de [object Object] quebrando o aviso)", () => {
  const a = avisoDeCarga({ situacao: "aberta", mensagens: [42] });
  assert.deepEqual(a.linhas, ["42"]);
  assert.equal(avisoDeCarga({ situacao: "aberta", mensagens: "não é lista" }), null);
});

test("persistência ok ou ausente: nenhum aviso", () => {
  assert.equal(avisoDePersistencia({ ok: true, erro: null, semArmazenamento: false }), null);
  assert.equal(avisoDePersistencia(null), null);
  assert.equal(avisoDePersistencia(undefined), null);
});

test("persistência sem armazenamento: manda exportar", () => {
  const a = avisoDePersistencia({ ok: false, erro: new Error("x"), semArmazenamento: true });
  assert.equal(a.nivel, "aviso");
  assert.match(a.titulo, /Sem armazenamento/);
  assert.ok(a.linhas.some((l) => /Exportar JSON/.test(l)));
});

test("persistência com falha de gravação: inclui o motivo e manda exportar", () => {
  const erro = Object.assign(new Error("cota excedida."), { name: "QuotaExceededError" });
  const a=avisoDePersistencia({ok:false,erro,semArmazenamento:false});
  assert.match(a.linhas[0],/cota excedida\.$/);
  assert.ok(a.linhas.some(l=>l.includes("Exportar JSON")));
});
test("fallback de aba",()=>assert.equal(textoAbaIndisponivel(new Error("x")),"Esta aba não pôde ser carregada: x"));
