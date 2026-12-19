// Conferência dos DADOS reais do repositório (lê arquivos; por isso fica separada
// dos testes de módulo): data/matriz-json/ (gerado pelo conversor da Etapa 4),
// data/ementas/ e a aplicação das ementas sobre as grades.
// Substitui tests/core/ementas.dados.test.js (D19), que lia o formato antigo.
//
// Se um PDF ou um .xls for trocado, estes números mudam de propósito: o teste
// avisa que os dados mudaram, e o autor atualiza as constantes abaixo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { validarGrade } from "../../js/core/schema.js";
import { serializarMatriz } from "../../js/core/iduff.js";
import { lerEmentas, aplicarEmentas } from "../../js/core/ementas.js";

const DATA = new URL("../../data/", import.meta.url);
const ler = (rel) => readFileSync(new URL(rel, DATA), "utf8");

// arquivo, curso, grade, nº de obrigatórias, nº de optativas+eletivas
const GRADES = [
  ["matematica.json", "Matemática Computacional", "77.01.003", 34, 47],
  ["fisica.json", "Física Computacional", "76.01.003", 39, 29],
  ["quimica_bacharelado.json", "Química Tecnológica", "78.01.002", 47, 38],
  ["quimica_licenciatura.json", "Química (Volta Redonda)", "78.02.005", 47, 31],
  ["administracao.json", "Administração (Volta Redonda)", "53.01.002", 41, 158],
  ["geografia.json", "Geografia", "3.01.004", 33, 158],
];
const OBRIGATORIAS = 34 + 39 + 47 + 47 + 41 + 33; // 241
const EMENTAS_OB = 32 + 37 + 44 + 42 + 0 + 28; // 183

const carregar = (arq) => JSON.parse(ler(`matriz-json/${arq}`));

function carregarEmentas() {
  const nomes = JSON.parse(ler("ementas/index.json"));
  return lerEmentas(nomes.map((nome) => ({ nome, texto: ler(`ementas/${nome}`) })));
}

test("data/ementas/index.json lista exatamente os .xls da pasta, na ordem Matemática, Física, Química, ADM, Geografia", () => {
  const nomes = JSON.parse(ler("ementas/index.json"));
  assert.deepEqual(nomes, ["Matematica-Ementas.xls", "Fisica-Ementas.xls", "Quimica-Ementas.xls", "Adm-Ementas.xls", "geografia.xls"]);
  const naPasta = readdirSync(new URL("ementas/", DATA)).filter((n) => n.endsWith(".xls")).sort();
  assert.deepEqual([...nomes].sort(), naPasta);
});

test("os cinco .xls reais são lidos sem erro (466 códigos)", () => {
  assert.equal(carregarEmentas().size, 466);
});

test("data/matriz-json/index.json: {arquivo, curso, grade, campus} de cada curso, e nada além dos arquivos listados", () => {
  const indice = JSON.parse(ler("matriz-json/index.json"));
  assert.deepEqual(indice, GRADES.map(([arquivo, curso, grade]) => ({ arquivo, curso, grade, campus: arquivo === "geografia.json" ? "Niterói" : "Volta Redonda" })));
  for (const e of indice) {
    assert.deepEqual(Object.keys(e), ["arquivo", "curso", "grade", "campus"]);
    const g = carregar(e.arquivo);
    assert.equal(g.curso, e.curso, e.arquivo);
    assert.equal(g.grade, e.grade, e.arquivo);
  }
  const naPasta = readdirSync(new URL("matriz-json/", DATA)).sort();
  assert.deepEqual(naPasta, [...GRADES.map(([a]) => a), "index.json"].sort());
  assert.ok(ler("matriz-json/index.json").endsWith("]\n"));
});

for (const [arq, curso, grade, nOb, nOutras] of GRADES) {
  test(`${arq}: formato canônico, valida sem fatais nem descartes, contagens e ordem`, () => {
    const texto = ler(`matriz-json/${arq}`);
    const g = JSON.parse(texto);
    // O arquivo é exatamente o texto que o conversor produz (diff estável ao regenerar).
    assert.equal(texto, serializarMatriz(g));
    const r = validarGrade(g);
    assert.deepEqual(r.fatais, []);
    assert.deepEqual(r.descartes, []);
    assert.notEqual(r.grade, null);

    assert.equal(g.curso, curso);
    assert.equal(g.grade, grade);
    assert.equal(g.periodos, 8);
    assert.equal(g.maximoPeriodos, 12);
    const ds = Object.values(g.disciplinas);
    assert.equal(ds.filter((d) => d.tipo === "obrigatoria").length, nOb);
    assert.equal(ds.filter((d) => d.tipo !== "obrigatoria").length, nOutras);

    // Enxuto (spec §4.6) e sem textos (quem os preenche é o app, spec §3.10).
    for (const d of ds) {
      if (arq === "matematica.json") {
        // Base 768e183: edição autoral já incluía textos, view, aluno e guia.
        assert.ok(d.view && d.student);
        assert.equal(typeof d.guiaDeEstudos, "string");
        assert.ok(d.guiaDeEstudos.trim());
      } else {
        assert.ok(!("view" in d) && !("student" in d));
        assert.deepEqual([d.ementa, d.conteudo, d.bibBasica, d.bibComp], ["", "", "", ""]);
        assert.ok(!("guiaDeEstudos" in d));
      }
      assert.ok(Array.isArray(d.co));
    }
    // Obrigatórias por período, depois as não periodizadas.
    const periodos = ds.map((d) => d.periodo);
    const primeiroZero = periodos.indexOf(0);
    assert.equal(primeiroZero, nOb);
    assert.ok(periodos.slice(0, nOb).every((p, i, a) => p >= 1 && (i === 0 || a[i - 1] <= p)));
    assert.ok(periodos.slice(nOb).every((p) => p === 0));
    // Nenhuma obrigatória depende de optativa/eletiva (seria erro do conversor).
    for (const d of ds.filter((x) => x.tipo === "obrigatoria"))
      for (const c of [...d.pre, ...d.co]) assert.equal(g.disciplinas[c].tipo, "obrigatoria", `${d.nome} -> ${c}`);
  });
}

test("CHPre-Req esperados (plano, Etapa 4): 1600 h Matemática, 120 h Álgebra Linear I (Bacharelado), 2055 h Licenciatura", () => {
  assert.equal(carregar("matematica.json").disciplinas.VGT00001.cargaHorariaMinima, 1600);
  assert.equal(carregar("quimica_bacharelado.json").disciplinas.VMA00006.cargaHorariaMinima, 120);
  const lic = carregar("quimica_licenciatura.json").disciplinas;
  assert.equal(lic.VLQ00001.cargaHorariaMinima, 2055);
  assert.equal(lic.VLQ00002.cargaHorariaMinima, 2055);
  // Vale também para optativas (spec §4.4: "para todos os tipos").
  assert.equal(carregar("fisica.json").disciplinas.VFI00038.cargaHorariaMinima, 1000);
});

test("co-requisitos reais: mantidos, inclusive o de optativa para obrigatória", () => {
  const fis = carregar("fisica.json").disciplinas;
  assert.deepEqual(fis.VFI00006.co.length, 1);
  const bac = carregar("quimica_bacharelado.json").disciplinas;
  assert.deepEqual(bac.VQI00036.co, ["VQI00027"]); // optativa -> obrigatória (7º período)
  assert.equal(bac.VQI00027.tipo, "obrigatoria");
});

test("nomes: (Desativada) preservado e hífen de quebra de linha corrigido", () => {
  assert.equal(carregar("quimica_bacharelado.json").disciplinas.VMD00055.nome, "Leitura e Produção de Textos (Desativada)");
  assert.match(carregar("quimica_licenciatura.json").disciplinas.VQI00084.nome, /Teórico-Práticas/);
});

test("ementas reais sobre as grades regeneradas: 183 das 241 obrigatórias, sem avisos, grade continua válida", () => {
  const m = carregarEmentas();
  let obrigatorias = 0;
  let obPreenchidas = 0;
  for (const [arq] of GRADES) {
    const g = carregar(arq);
    const r = aplicarEmentas(g, m);
    assert.deepEqual(r.avisos, [], `${arq}: avisos`);
    const sem = new Set(r.sem.map((s) => s.codigo));
    for (const [codigo, d] of Object.entries(g.disciplinas)) {
      if (d.tipo !== "obrigatoria") continue;
      obrigatorias++;
      if (!sem.has(codigo)) obPreenchidas++;
    }
    const v = validarGrade(r.grade);
    assert.deepEqual(v.fatais, [], arq);
    assert.deepEqual(v.descartes, [], arq);
  }
  assert.equal(obrigatorias, OBRIGATORIAS);
  assert.equal(obPreenchidas, EMENTAS_OB);
});

test("ementas reais: aplicar de novo não muda nada (idempotente)", () => {
  const m = carregarEmentas();
  for (const [arq] of GRADES) {
    const r1 = aplicarEmentas(carregar(arq), m);
    const r2 = aplicarEmentas(r1.grade, m);
    assert.deepEqual(r2.grade, r1.grade, arq);
    assert.equal(r2.resumo, r1.resumo, arq);
  }
});
