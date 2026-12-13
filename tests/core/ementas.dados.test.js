// TEMPORÁRIO (Etapa 1 -> Etapa 4): conferência de ementas.js com os arquivos reais
// do repositório. Lê os .json de data/matriz-json/ no FORMATO ANTIGO (raiz = código
// -> disciplina) e os .xls de data/ementas/. Na Etapa 4 os .json mudam de formato
// (e passam a vir sem os textos): este arquivo deve então ser ajustado ou removido,
// dando lugar à verificação sobre os .json regenerados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { lerEmentas, aplicarEmentas } from "../../js/core/ementas.js";

const DATA = new URL("../../data/", import.meta.url);
const ler = (rel) => readFileSync(new URL(rel, DATA), "utf8");

// Sem linha nos .xls (spec §3.10): monografias, projetos, extensão, Didática etc.
const SEM_ESPERADO = [
  "VGF00001", "VGF00002",
  "VGQ00011", "VGQ00012", "VGQ00013",
  "VGT00001", "VGT00002",
  "VLQ00001", "VLQ00002",
  "VMD00002", "VMD00003", "VMD00005",
];

const GRADES = [
  ["matematica.json", 34, 32],
  ["fisica.json", 39, 37],
  ["quimica_bacharelado.json", 47, 44],
  ["quimica_licenciatura.json", 47, 42],
];

function carregarEmentas() {
  const nomes = JSON.parse(ler("ementas/index.json"));
  return lerEmentas(nomes.map((nome) => ({ nome, texto: ler(`ementas/${nome}`) })));
}

test("data/ementas/index.json lista exatamente os .xls da pasta, na ordem Matemática, Física, Química", () => {
  const nomes = JSON.parse(ler("ementas/index.json"));
  assert.deepEqual(nomes, ["Matematica-Ementas.xls", "Fisica-Ementas.xls", "Quimica-Ementas.xls"]);
  const naPasta = readdirSync(new URL("ementas/", DATA)).filter((n) => n.endsWith(".xls")).sort();
  assert.deepEqual([...nomes].sort(), naPasta);
});

test("os três .xls reais são lidos sem erro (236 disciplinas)", () => {
  const m = carregarEmentas();
  assert.equal(m.size, 236);
});

test("ementas reais sobre os .json atuais: 155 de 167, sem avisos", () => {
  const m = carregarEmentas();
  let total = 0;
  let preenchidas = 0;
  const sem = [];
  for (const [arq, n, ok] of GRADES) {
    const disciplinas = JSON.parse(ler(`matriz-json/${arq}`));
    assert.equal(Object.keys(disciplinas).length, n, `${arq}: nº de disciplinas`);
    const r = aplicarEmentas({ disciplinas }, m);
    assert.equal(r.preenchidas, ok, `${arq}: preenchidas`);
    assert.deepEqual(r.avisos, [], `${arq}: avisos`);
    total += r.total;
    preenchidas += r.preenchidas;
    sem.push(...r.sem.map((s) => s.codigo));
  }
  assert.equal(total, 167);
  assert.equal(preenchidas, 155);
  assert.deepEqual(sem.sort(), SEM_ESPERADO);
});

test("ementas reais: aplicar de novo não muda nada (idempotente)", () => {
  const m = carregarEmentas();
  for (const [arq] of GRADES) {
    const disciplinas = JSON.parse(ler(`matriz-json/${arq}`));
    const r1 = aplicarEmentas({ disciplinas }, m);
    const r2 = aplicarEmentas(r1.grade, m);
    assert.deepEqual(r2.grade, r1.grade, arq);
    assert.equal(r2.resumo, r1.resumo, arq);
  }
});
