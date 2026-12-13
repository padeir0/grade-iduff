// Grupo 12 da spec (§8): js/core/ementas.js, com fixtures em strings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  COLUNA_CODIGO,
  COLUNAS,
  CAMPOS,
  EmentasError,
  parseCsv,
  limpar,
  lerEmentas,
  aplicarEmentas,
} from "../../js/core/ementas.js";

// ---------- fixtures ----------

const CABECALHO = "Nome,Código,CH Total,Ementa,Conteúdo Programático,Bibliografia Básica,Bibliografia Complementar";

// Monta o texto de um .xls (CSV) a partir de linhas já escritas como CSV.
const csv = (...linhas) => [CABECALHO, ...linhas].join("\n") + "\n";

const arquivo = (nome, ...linhas) => ({ nome, texto: csv(...linhas) });

const LINHA_A = "Cálculo A,VMA00001,60,EMENTA A,CONTEUDO A,BASICA A,COMP A";
const LINHA_B = "Álgebra B,VMA00002,90,EMENTA B,CONTEUDO B,BASICA B,COMP B";

const congelar = (o) => {
  if (o !== null && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(congelar);
  }
  return o;
};

const vazias = { ementa: "", conteudo: "", bibBasica: "", bibComp: "" };

// ---------- constantes ----------

test("constantes: colunas e campos na ordem canônica", () => {
  assert.equal(COLUNA_CODIGO, "Código");
  assert.deepEqual(COLUNAS, {
    "Ementa": "ementa",
    "Conteúdo Programático": "conteudo",
    "Bibliografia Básica": "bibBasica",
    "Bibliografia Complementar": "bibComp",
  });
  assert.deepEqual(CAMPOS, ["ementa", "conteudo", "bibBasica", "bibComp"]);
});

test("EmentasError é um Error", () => {
  const e = new EmentasError("x");
  assert.ok(e instanceof Error);
  assert.equal(e.message, "x");
});

// ---------- parseCsv ----------

test("parseCsv: linhas e campos simples", () => {
  assert.deepEqual(parseCsv("a,b,c\n1,2,3\n"), [["a", "b", "c"], ["1", "2", "3"]]);
});

test("parseCsv: campo entre aspas com vírgula", () => {
  assert.deepEqual(parseCsv('a,"b,c",d\n'), [["a", "b,c", "d"]]);
});

test("parseCsv: aspas duplicadas viram aspa literal", () => {
  assert.deepEqual(parseCsv('"ele disse ""oi""",x\n'), [['ele disse "oi"', "x"]]);
});

test("parseCsv: quebra de linha dentro de campo entre aspas", () => {
  assert.deepEqual(parseCsv('a,"linha1\nlinha2",c\nx,y,z\n'), [["a", "linha1\nlinha2", "c"], ["x", "y", "z"]]);
  assert.deepEqual(parseCsv('"a\r\nb",c\r\n'), [["a\r\nb", "c"]]);
});

test("parseCsv: CRLF como fim de linha", () => {
  assert.deepEqual(parseCsv("a,b\r\n1,2\r\n"), [["a", "b"], ["1", "2"]]);
});

test("parseCsv: BOM no início é ignorado", () => {
  assert.deepEqual(parseCsv("\uFEFFa,b\n1,2\n"), [["a", "b"], ["1", "2"]]);
});

test("parseCsv: sem newline final", () => {
  assert.deepEqual(parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a,b"), [["a", "b"]]);
});

test("parseCsv: campos vazios são preservados", () => {
  assert.deepEqual(parseCsv("a,,c\n,,\n"), [["a", "", "c"], ["", "", ""]]);
  assert.deepEqual(parseCsv('a,""\n'), [["a", ""]]);
  assert.deepEqual(parseCsv("a,b,"), [["a", "b", ""]]);
});

test("parseCsv: texto vazio não tem linhas", () => {
  assert.deepEqual(parseCsv(""), []);
});

test("parseCsv: aspas não fechadas lançam EmentasError", () => {
  assert.throws(() => parseCsv('a,"b\nc,d\n'), EmentasError);
  assert.throws(() => parseCsv('"a'), (e) => e instanceof EmentasError && /aspas/.test(e.message));
});

// ---------- limpar ----------

test("limpar: normaliza para NFC", () => {
  const decomposto = "Ca\u0301lculo"; // a + acento agudo combinante
  assert.notEqual(decomposto, "C\u00E1lculo");
  assert.equal(limpar(decomposto), "C\u00E1lculo");
  assert.equal(limpar("e\u0301"), "\u00E9");
});

test("limpar: sequências de espaço em branco viram um espaço e as pontas são aparadas", () => {
  assert.equal(limpar("  a   b\t\tc \n d  "), "a b c d");
  assert.equal(limpar("a\u00A0\u00A0b"), "a b");
  assert.equal(limpar("   "), "");
  assert.equal(limpar(""), "");
});

test("limpar: placeholders de 'não informado' viram vazio (qualquer caixa, ponto opcional)", () => {
  for (const p of [
    "EMENTA NÃO INFORMADA",
    "ementa não informada",
    "Ementa Não Informada.",
    "CONTEÚDO PROGRAMÁTICO NÃO INFORMADO",
    "conteúdo programático não informado.",
    "BIBLIOGRAFIA NÃO INFORMADA",
    "  BIBLIOGRAFIA   NÃO   INFORMADA.  ",
  ]) {
    assert.equal(limpar(p), "", p);
  }
});

test("limpar: o placeholder só vale para o campo inteiro", () => {
  assert.equal(limpar("EMENTA NÃO INFORMADA NO SISTEMA"), "EMENTA NÃO INFORMADA NO SISTEMA");
  assert.equal(limpar("VER EMENTA NÃO INFORMADA"), "VER EMENTA NÃO INFORMADA");
});

test("limpar: textos que informam algo são preservados (caixa e pontuação intactas)", () => {
  for (const t of [
    "VARIÁVEL DEPENDE DO TÓPICO ESCOLHIDO",
    "A EMENTA SERÁ DEFINIDA…",
    "Limites e derivadas. Integrais / séries",
    "ABC AMP DEF",
  ]) {
    assert.equal(limpar(t), t);
  }
});

// ---------- lerEmentas ----------

test("lerEmentas: lê um arquivo e devolve Map código -> { campos, ch, arquivo }", () => {
  const m = lerEmentas([arquivo("a.xls", LINHA_A, LINHA_B)]);
  assert.ok(m instanceof Map);
  assert.deepEqual([...m.keys()], ["VMA00001", "VMA00002"]);
  assert.deepEqual(m.get("VMA00001"), {
    campos: { ementa: "EMENTA A", conteudo: "CONTEUDO A", bibBasica: "BASICA A", bibComp: "COMP A" },
    ch: 60,
    arquivo: "a.xls",
  });
  assert.equal(m.get("VMA00002").ch, 90);
});

test("lerEmentas: lê vários arquivos juntos, ligando só pelo código", () => {
  const m = lerEmentas([
    arquivo("mat.xls", LINHA_A),
    arquivo("fis.xls", "Física C,VFI00003,30,E C,C C,B C,K C"),
  ]);
  assert.deepEqual([...m.keys()], ["VMA00001", "VFI00003"]);
  assert.equal(m.get("VMA00001").arquivo, "mat.xls");
  assert.equal(m.get("VFI00003").arquivo, "fis.xls");
});

test("lerEmentas: ordem das colunas não importa e colunas extras são ignoradas", () => {
  const texto = [
    "Bibliografia Complementar,Extra,Ementa,Código,Bibliografia Básica,Conteúdo Programático",
    "COMP,xx,EM,VMA00009,BAS,CON",
  ].join("\n");
  const m = lerEmentas([{ nome: "x.xls", texto }]);
  assert.deepEqual(m.get("VMA00009"), {
    campos: { ementa: "EM", conteudo: "CON", bibBasica: "BAS", bibComp: "COMP" },
    ch: null, // sem a coluna CH Total
    arquivo: "x.xls",
  });
});

test("lerEmentas: campos entre aspas com vírgula, aspas e espaços são limpos", () => {
  const m = lerEmentas([
    arquivo("a.xls", 'Nome,VMA00001,60,"LIMITES, DERIVADAS  E ""INTEGRAIS""",CON,BAS,COMP'),
  ]);
  assert.equal(m.get("VMA00001").campos.ementa, 'LIMITES, DERIVADAS E "INTEGRAIS"');
});

test("lerEmentas: placeholders viram string vazia", () => {
  const m = lerEmentas([
    arquivo("a.xls", "Nome,VMA00001,60,EMENTA NÃO INFORMADA,CONTEÚDO PROGRAMÁTICO NÃO INFORMADO.,BIBLIOGRAFIA NÃO INFORMADA,"),
  ]);
  assert.deepEqual(m.get("VMA00001").campos, vazias);
});

test("lerEmentas: ignora BOM, CRLF, linhas em branco e apara o código", () => {
  const texto = "\uFEFF" + CABECALHO + "\r\n" + "Nome,  VMA00001 ,60,E,C,B,K\r\n" + "\r\n" + ",,,,,,\r\n";
  const m = lerEmentas([{ nome: "a.xls", texto }]);
  assert.deepEqual([...m.keys()], ["VMA00001"]);
});

test("lerEmentas: nomes de coluna são comparados em NFC", () => {
  const cab = CABECALHO.replace("Código", "Co\u0301digo").replace("Conteúdo", "Conteu\u0301do");
  assert.notEqual(cab, CABECALHO);
  const m = lerEmentas([{ nome: "a.xls", texto: cab + "\n" + LINHA_A + "\n" }]);
  assert.equal(m.get("VMA00001").campos.ementa, "EMENTA A");
});

test("lerEmentas: CH Total não numérica vira null", () => {
  const m = lerEmentas([arquivo("a.xls", "N,VMA00001,sessenta,E,C,B,K", "N,VMA00002,,E,C,B,K")]);
  assert.equal(m.get("VMA00001").ch, null);
  assert.equal(m.get("VMA00002").ch, null);
});

test("lerEmentas: sem arquivos lança EmentasError", () => {
  assert.throws(() => lerEmentas([]), EmentasError);
  assert.throws(() => lerEmentas(null), EmentasError);
  assert.throws(() => lerEmentas(undefined), EmentasError);
});

test("lerEmentas: coluna faltando lança EmentasError citando a coluna e o arquivo", () => {
  const texto = "Nome,Código,Ementa,Conteúdo Programático,Bibliografia Básica\nN,VMA00001,E,C,B\n";
  assert.throws(
    () => lerEmentas([{ nome: "ruim.xls", texto }]),
    (e) => e instanceof EmentasError && e.message.includes("ruim.xls") && e.message.includes("Bibliografia Complementar"),
  );
});

test("lerEmentas: arquivo vazio (sem cabeçalho) lança EmentasError", () => {
  assert.throws(() => lerEmentas([{ nome: "vazio.xls", texto: "" }]), EmentasError);
});

test("lerEmentas: número de colunas errado lança EmentasError com a linha", () => {
  assert.throws(
    () => lerEmentas([arquivo("a.xls", LINHA_A, "N,VMA00002,90,E,C,B")]),
    (e) => e instanceof EmentasError && e.message.includes("a.xls") && e.message.includes("linha 3"),
  );
  assert.throws(
    () => lerEmentas([arquivo("a.xls", LINHA_A + ",sobra")]),
    (e) => e instanceof EmentasError && e.message.includes("linha 2"),
  );
});

test("lerEmentas: linha sem código lança EmentasError", () => {
  assert.throws(
    () => lerEmentas([arquivo("a.xls", "N,  ,60,E,C,B,K")]),
    (e) => e instanceof EmentasError && /sem código/.test(e.message),
  );
});

test("lerEmentas: U+FFFD (bytes inválidos decodificados) lança EmentasError", () => {
  const texto = csv("N,VMA00001,60,EMENTA \uFFFD\uFFFD,C,B,K");
  assert.throws(
    () => lerEmentas([{ nome: "binario.xls", texto }]),
    (e) => e instanceof EmentasError && e.message.includes("binario.xls") && /UTF-8/.test(e.message),
  );
});

test("lerEmentas: mesmo código com conteúdo igual é aceito (vale o primeiro arquivo)", () => {
  const m = lerEmentas([arquivo("um.xls", LINHA_A), arquivo("dois.xls", LINHA_A)]);
  assert.equal(m.size, 1);
  assert.equal(m.get("VMA00001").arquivo, "um.xls");
});

test("lerEmentas: conteúdo igual depois da limpeza também conta como igual", () => {
  const m = lerEmentas([
    arquivo("um.xls", "N,VMA00001,60,EMENTA A,C,B,K"),
    arquivo("dois.xls", "N,VMA00001,60,  EMENTA   A ,C,B,K"),
  ]);
  assert.equal(m.size, 1);
});

test("lerEmentas: mesmo código com conteúdo diferente lança EmentasError citando os dois arquivos", () => {
  assert.throws(
    () => lerEmentas([arquivo("um.xls", LINHA_A), arquivo("dois.xls", "Cálculo A,VMA00001,60,OUTRA EMENTA,CONTEUDO A,BASICA A,COMP A")]),
    (e) => e instanceof EmentasError && e.message.includes("VMA00001") && e.message.includes("um.xls") && e.message.includes("dois.xls"),
  );
  // repetição dentro do mesmo arquivo também conta
  assert.throws(
    () => lerEmentas([arquivo("um.xls", LINHA_A, "Cálculo A,VMA00001,60,EMENTA A,CONTEUDO A,BASICA A,DIFERENTE")]),
    EmentasError,
  );
});

// ---------- aplicarEmentas ----------

const grade = () => ({
  curso: "Matemática Computacional",
  grade: "77.01.003",
  periodos: 8,
  maximoPeriodos: 12,
  disciplinas: {
    VMA00001: { nome: "Cálculo A", periodo: 1, cargaHoraria: 60, pre: [], ementa: "", conteudo: "", bibBasica: "", bibComp: "" },
    VMA00002: { nome: "Álgebra B", periodo: 1, cargaHoraria: 90, pre: ["VMA00001"], ementa: "", conteudo: "", bibBasica: "", bibComp: "" },
    VXX99999: { nome: "Sem Linha", periodo: 2, cargaHoraria: 30, pre: [], ementa: "ANTIGA", conteudo: "", bibBasica: "", bibComp: "" },
  },
});

const ementasAB = () => lerEmentas([arquivo("a.xls", LINHA_A, LINHA_B)]);

test("aplicarEmentas: sobrescreve quem tem linha e mantém quem não tem", () => {
  const r = aplicarEmentas(grade(), ementasAB());
  const d = r.grade.disciplinas;
  assert.equal(d.VMA00001.ementa, "EMENTA A");
  assert.equal(d.VMA00001.conteudo, "CONTEUDO A");
  assert.equal(d.VMA00001.bibBasica, "BASICA A");
  assert.equal(d.VMA00001.bibComp, "COMP A");
  assert.equal(d.VMA00002.ementa, "EMENTA B");
  assert.equal(d.VXX99999.ementa, "ANTIGA");
});

test("aplicarEmentas: sobrescreve também com vazio (placeholder) e com texto novo", () => {
  const g = grade();
  g.disciplinas.VMA00001.ementa = "TEXTO ANTIGO";
  const m = lerEmentas([arquivo("a.xls", "Cálculo A,VMA00001,60,EMENTA NÃO INFORMADA,CONTEUDO A,BASICA A,COMP A")]);
  const r = aplicarEmentas(g, m);
  assert.equal(r.grade.disciplinas.VMA00001.ementa, "");
  assert.equal(r.grade.disciplinas.VMA00001.conteudo, "CONTEUDO A");
});

test("aplicarEmentas: total, preenchidas, sem e resumo", () => {
  const r = aplicarEmentas(grade(), ementasAB());
  assert.equal(r.total, 3);
  assert.equal(r.preenchidas, 2);
  assert.deepEqual(r.sem, [{ codigo: "VXX99999", nome: "Sem Linha" }]);
  assert.equal(r.resumo, "2/3 disciplinas com ementa; sem ementa: VXX99999 (Sem Linha)");
});

test("aplicarEmentas: resumo sem pendências não lista 'sem ementa'", () => {
  const g = grade();
  delete g.disciplinas.VXX99999;
  const r = aplicarEmentas(g, ementasAB());
  assert.deepEqual(r.sem, []);
  assert.equal(r.resumo, "2/2 disciplinas com ementa");
});

test("aplicarEmentas: disciplina sem nome aparece como '?' em sem", () => {
  const r = aplicarEmentas({ disciplinas: { VXX00001: { cargaHoraria: 30 } } }, ementasAB());
  assert.deepEqual(r.sem, [{ codigo: "VXX00001", nome: "?" }]);
});

test("aplicarEmentas: não muta a grade recebida", () => {
  const g = congelar(grade()); // qualquer escrita lançaria TypeError (módulo é estrito)
  const antes = JSON.stringify(g);
  const r = aplicarEmentas(g, ementasAB());
  assert.equal(JSON.stringify(g), antes);
  assert.notEqual(r.grade, g);
  assert.notEqual(r.grade.disciplinas, g.disciplinas);
  assert.equal(g.disciplinas.VMA00001.ementa, "");
});

test("aplicarEmentas: só toca nos quatro campos de texto", () => {
  const g = grade();
  g.disciplinas.VMA00002.view = { x: 1, y: 2 };
  g.disciplinas.VMA00002.student = { concluida: true };
  const r = aplicarEmentas(g, ementasAB());
  const antes = g.disciplinas.VMA00002;
  const depois = r.grade.disciplinas.VMA00002;
  for (const k of Object.keys(antes)) {
    if (!CAMPOS.includes(k)) assert.deepEqual(depois[k], antes[k], k);
  }
  assert.deepEqual(Object.keys(depois).sort(), Object.keys(antes).sort());
  // campos da raiz também ficam como estavam
  assert.equal(r.grade.curso, "Matemática Computacional");
  assert.equal(r.grade.grade, "77.01.003");
  assert.equal(r.grade.periodos, 8);
  assert.equal(r.grade.maximoPeriodos, 12);
});

test("aplicarEmentas: só as disciplinas alteradas são objetos novos", () => {
  const g = grade();
  const r = aplicarEmentas(g, ementasAB());
  assert.notEqual(r.grade.disciplinas.VMA00001, g.disciplinas.VMA00001);
  assert.equal(r.grade.disciplinas.VXX99999, g.disciplinas.VXX99999); // sem linha: o mesmo objeto
});

test("aplicarEmentas: é idempotente", () => {
  const m = ementasAB();
  const r1 = aplicarEmentas(grade(), m);
  const r2 = aplicarEmentas(r1.grade, m);
  assert.deepEqual(r2.grade, r1.grade);
  assert.equal(r2.resumo, r1.resumo);
  // e nada vira objeto novo na segunda aplicação
  for (const [cod, d] of Object.entries(r1.grade.disciplinas)) {
    assert.equal(r2.grade.disciplinas[cod], d, cod);
  }
});

test("aplicarEmentas: avisa quando cargaHoraria diverge de CH Total", () => {
  const g = grade();
  g.disciplinas.VMA00002.cargaHoraria = 60; // arquivo diz 90
  const r = aplicarEmentas(g, ementasAB());
  assert.deepEqual(r.avisos, ["VMA00002: cargaHoraria 60 na grade e CH Total 90 em a.xls"]);
});

test("aplicarEmentas: sem divergência ou sem CH Total numérica, não há aviso", () => {
  assert.deepEqual(aplicarEmentas(grade(), ementasAB()).avisos, []);
  const m = lerEmentas([arquivo("a.xls", "N,VMA00001,?,E,C,B,K")]);
  assert.deepEqual(aplicarEmentas(grade(), m).avisos, []);
});

test("aplicarEmentas: grade sem `disciplinas` lança EmentasError", () => {
  const m = ementasAB();
  assert.throws(() => aplicarEmentas({}, m), EmentasError);
  assert.throws(() => aplicarEmentas(null, m), EmentasError);
  assert.throws(() => aplicarEmentas([], m), EmentasError);
  assert.throws(() => aplicarEmentas({ disciplinas: [] }, m), EmentasError);
});

test("aplicarEmentas: com Map vazio nada muda", () => {
  const g = grade();
  const r = aplicarEmentas(g, new Map());
  assert.deepEqual(r.grade, g);
  assert.equal(r.preenchidas, 0);
  assert.equal(r.sem.length, 3);
});

// ---------- isolamento ----------

test("o módulo roda sem nenhum global de Node ou do DOM (executado num vm isolado)", () => {
  const url = new URL("../../js/core/ementas.js", import.meta.url);
  const fonte = readFileSync(url, "utf8");

  // Sem imports; `export` só como prefixo de declaração (para virar script).
  assert.doesNotMatch(fonte, /^\s*import\b/m, "o módulo não pode ter import");
  assert.doesNotMatch(fonte, /\bimport\s*\(/, "o módulo não pode ter import()");
  assert.doesNotMatch(fonte, /^\s*export\s*[{*]|^\s*export\s+default\b/m, "só `export` de declarações");
  const script = fonte.replace(/^export /gm, "");
  assert.doesNotMatch(script, /^\s*export\b/m);

  // Contexto vazio: só os intrínsecos da linguagem (nada de process, require, document, fetch…).
  const contexto = vm.createContext({});
  const ausentes = vm.runInContext(
    `["process", "require", "module", "Buffer", "document", "window", "fetch", "TextDecoder"]
       .filter((n) => typeof globalThis[n] !== "undefined")`,
    contexto,
  );
  assert.deepEqual([...ausentes], [], "o contexto de teste deveria estar vazio");

  // Roda um caso completo lá dentro e compara o resultado com o do módulo importado.
  const arquivos = [arquivo("a.xls", LINHA_A, LINHA_B)];
  const entrada = grade();
  const dentro = vm.runInContext(
    `${script}
;(() => {
  const m = lerEmentas(${JSON.stringify(arquivos)});
  const r = aplicarEmentas(${JSON.stringify(entrada)}, m);
  let erro = null;
  try { lerEmentas([]); } catch (e) { erro = [e.constructor.name, e instanceof Error, e instanceof EmentasError]; }
  return JSON.stringify({ ementas: [...m], r, erro, linhas: parseCsv('a,"b,c"\\n'), limpo: limpar("  X   Y ") });
})()`,
    contexto,
  );

  const m = lerEmentas(arquivos);
  const esperado = JSON.stringify({
    ementas: [...m],
    r: aplicarEmentas(entrada, m),
    erro: ["EmentasError", true, true],
    linhas: [["a", "b,c"]],
    limpo: "X Y",
  });
  assert.equal(dentro, esperado);
});
