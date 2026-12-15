// Grupo 10 da spec (§8): js/core/iduff.js, as partes puras do conversor IdUFF.
// Sem PDF real: os cabeçalhos abaixo são o texto que o conversor de fato lê da
// 1ª página dos 4 PDFs de data/matriz-pdf/ (palavras juntadas por espaço, até o
// primeiro "1º período"); as disciplinas são linhas sintéticas.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ParseError, NAO_PERIODIZADA, extrairCabecalho, nomeDoCurso, mapearTipo, titleCase,
  lerChPreReq, lerRequisitos, finalizarLinhas, conferir, converter, serializarMatriz,
} from "../../js/core/iduff.js";
import { validarGrade } from "../../js/core/schema.js";

const lanca = (fn, padrao) =>
  assert.throws(fn, (e) => e instanceof ParseError && padrao.test(e.message), String(padrao));

// ---------------------------------------------------------------- cabeçalho

const CAB_MATEMATICA = "MATRIZ CURRICULAR GRAU - Graduação Curso: MATEMÁTICA(VOLTA REDONDA) Titulação: BACHAREL Habilitação: - Enfâse: MATEMÁTICA COMPUTACIONAL Linha de Formação: - Currículo: 77.01.003 Versão: 1 Turno: Integral (OB) Carga horária obrigatória: 1965 (O) Carga horária optativa: 180 (E) Carga horária obrigatória de escolha: 0 (ON) Carga horária optativa de ênfase: 0 (OL) Carga horária obrigatória livre: 0 (AC) Carga horária de atividade complementar: 295 (EL) Carga horária eletiva: 0 Carga horária total: 2440 TEMPO PARA INTEGRALIZAÇÃO EM SEMESTRES LETIVOS: PREVISTO - 8 MÁXIMO - 12 1º período C";
const CAB_FISICA = "MATRIZ CURRICULAR GRAU - Graduação Curso: FÍSICA(VOLTA REDONDA) Titulação: BACHAREL Habilitação: - Enfâse: FÍSICA COMPUTACIONAL Linha de Formação: - Currículo: 76.01.003 Versão: 1 Turno: Integral (OB) Carga horária obrigatória: 2145 (O) Carga horária optativa: 60 (E) Carga horária obrigatória de escolha: 0 (ON) Carga horária optativa de ênfase: 0 (OL) Carga horária obrigatória livre: 0 (AC) Carga horária de atividade complementar: 260 (EL) Carga horária eletiva: 0 Carga horária total: 2465 TEMPO PARA INTEGRALIZAÇÃO EM SEMESTRES LETIVOS: PREVISTO - 8 MÁXIMO - 12 1º período C";
const CAB_QUIMICA_BAC = "MATRIZ CURRICULAR GRAU - Graduação Curso: QUÍMICA(VOLTA REDONDA) Titulação: BACHAREL Habilitação: - Enfâse: QUÍMICA TECNOLÓGICA Linha de Formação: - Currículo: 78.01.002 Versão: 1 Turno: Integral (OB) Carga horária obrigatória: 2580 (O) Carga horária optativa: 60 (E) Carga horária obrigatória de escolha: 0 (ON) Carga horária optativa de ênfase: 30 (OL) Carga horária obrigatória livre: 0 (AC) Carga horária de atividade complementar: 110 (EL) Carga horária eletiva: 0 Carga horária total: 2780 TEMPO PARA INTEGRALIZAÇÃO EM SEMESTRES LETIVOS: PREVISTO - 8 MÁXIMO - 12 1º período C";
const CAB_QUIMICA_LIC = "MATRIZ CURRICULAR GRAU - Graduação Curso: QUÍMICA(VOLTA REDONDA) Titulação: LICENCIADO Habilitação: - Enfâse: - Linha de Formação: - Currículo: 78.02.005 Versão: 1 Turno: Integral (OB) Carga horária obrigatória: 2845 (O) Carga horária optativa: 60 (E) Carga horária obrigatória de escolha: 0 (ON) Carga horária optativa de ênfase: 120 (OL) Carga horária obrigatória livre: 0 (AC) Carga horária de atividade complementar: 200 (EL) Carga horária eletiva: 0 Carga horária total: 3225 TEMPO PARA INTEGRALIZAÇÃO EM SEMESTRES LETIVOS: PREVISTO - 8 MÁXIMO - 12 1º período C";

test("extrairCabecalho: os 4 cabeçalhos reais (curso, ênfase, currículo, previsto, máximo, CH obrigatória)", () => {
  assert.deepEqual(extrairCabecalho(CAB_MATEMATICA), {
    curriculo: "77.01.003", curso: "MATEMÁTICA(VOLTA REDONDA)", enfase: "MATEMÁTICA COMPUTACIONAL",
    previsto: 8, maximo: 12, obTotal: 1965,
  });
  assert.deepEqual(extrairCabecalho(CAB_FISICA), {
    curriculo: "76.01.003", curso: "FÍSICA(VOLTA REDONDA)", enfase: "FÍSICA COMPUTACIONAL",
    previsto: 8, maximo: 12, obTotal: 2145,
  });
  assert.deepEqual(extrairCabecalho(CAB_QUIMICA_BAC), {
    curriculo: "78.01.002", curso: "QUÍMICA(VOLTA REDONDA)", enfase: "QUÍMICA TECNOLÓGICA",
    previsto: 8, maximo: 12, obTotal: 2580,
  });
  // Licenciatura: a ênfase é "-". O curso NÃO pode engolir "Titulação: LICENCIADO ..."
  // (defeito real visto na primeira versão, que terminava o campo em "Versão:").
  assert.deepEqual(extrairCabecalho(CAB_QUIMICA_LIC), {
    curriculo: "78.02.005", curso: "QUÍMICA(VOLTA REDONDA)", enfase: "-",
    previsto: 8, maximo: 12, obTotal: 2845,
  });
});

test("extrairCabecalho: não depende da ordem dos campos nem da grafia do rótulo", () => {
  // Ordem do exemplo da spec §4.4 (MÁXIMO antes de PREVISTO) e campos em outra ordem.
  const texto = "Currículo: 77.01.003 Versão: 1 Curso: MATEMÁTICA(VOLTA REDONDA) Turno: Integral " +
    "(OB) Carga horária obrigatória: 1965 Ênfase: MATEMÁTICA COMPUTACIONAL Linha de Formação: - " +
    "TEMPO PARA INTEGRALIZAÇÃO EM SEMESTRES LETIVOS: MÁXIMO - 12 PREVISTO - 8 1º período";
  assert.deepEqual(extrairCabecalho(texto), {
    curriculo: "77.01.003", curso: "MATEMÁTICA(VOLTA REDONDA)", enfase: "MATEMÁTICA COMPUTACIONAL",
    previsto: 8, maximo: 12, obTotal: 1965,
  });
  // Ênfase no fim do cabeçalho, sem "Linha de Formação" depois.
  const sem = "Curso: X(Y) Currículo: 1.2.3 Enfâse: ABC DEF (OB) Carga horária obrigatória: 10 PREVISTO - 2 MÁXIMO - 3 1º período";
  assert.equal(extrairCabecalho(sem).enfase, "ABC DEF");
  // Texto depois do primeiro "Nº período" (a tabela) nunca é lido como cabeçalho.
  const cauda = CAB_FISICA + " Curso: OUTRO Currículo: 0 PREVISTO - 1 MÁXIMO - 1";
  assert.deepEqual(extrairCabecalho(cauda), extrairCabecalho(CAB_FISICA));
  // Espaços extras e acentos decompostos (NFD) não atrapalham.
  assert.deepEqual(extrairCabecalho(CAB_FISICA.replace(/ /g, "  ").normalize("NFD")), extrairCabecalho(CAB_FISICA));
});

test("extrairCabecalho: falta de campo, duração inválida ou texto que não é do IdUFF => ParseError", () => {
  lanca(() => extrairCabecalho(""), /Carga horária obrigatória/);
  lanca(() => extrairCabecalho("qualquer coisa"), /é uma matriz do IdUFF/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("Currículo:", "Curriculo:")), /Currículo/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("Curso:", "Cursinho:")), /'Curso'/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("Enfâse:", "Outro:")), /Enfâse/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("PREVISTO - 8", "")), /PREVISTO/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("MÁXIMO - 12", "")), /MÁXIMO/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("MÁXIMO - 12", "MÁXIMO - 6")), /menor que a prevista/);
  lanca(() => extrairCabecalho(CAB_FISICA.replace("PREVISTO - 8", "PREVISTO - 0")), /duração prevista inválida/);
});

test("nomeDoCurso: ênfase quando existe; senão o curso em title case com espaço antes do parêntese", () => {
  assert.equal(nomeDoCurso(extrairCabecalho(CAB_MATEMATICA)), "Matemática Computacional");
  assert.equal(nomeDoCurso(extrairCabecalho(CAB_FISICA)), "Física Computacional");
  assert.equal(nomeDoCurso(extrairCabecalho(CAB_QUIMICA_BAC)), "Química Tecnológica");
  assert.equal(nomeDoCurso(extrairCabecalho(CAB_QUIMICA_LIC)), "Química (Volta Redonda)");
  assert.equal(nomeDoCurso({ curso: "QUÍMICA (VOLTA REDONDA)", enfase: "" }), "Química (Volta Redonda)");
  assert.equal(nomeDoCurso({ curso: "ENGENHARIA", enfase: "-" }), "Engenharia");
  assert.equal(nomeDoCurso({ curso: "X(Y)", enfase: "  ABC  DE " }), "Abc de");
});

// ---------------------------------------------------------------- tipos

test("mapearTipo: OB, O, ON, EL; AC e qualquer outro => null (omitido)", () => {
  assert.equal(mapearTipo("OB"), "obrigatoria");
  assert.equal(mapearTipo("O"), "optativa");
  assert.equal(mapearTipo("ON"), "optativa");
  assert.equal(mapearTipo("EL"), "eletiva");
  assert.equal(mapearTipo(" OB "), "obrigatoria");
  for (const t of ["AC", "E", "OL", "", "ob", "obrigatoria", "toString", "constructor", "__proto__"])
    assert.equal(mapearTipo(t), null, t);
});

// ---------------------------------------------------------------- nomes

test("titleCase: preposições em minúscula, romanos intactos, primeira palavra sempre maiúscula", () => {
  const casos = {
    "ALGORITMOS": "Algoritmos",
    "INTRODUÇÃO À FÍSICA": "Introdução à Física",
    "ESTUDO DIRIGIDO DE FÍSICA II": "Estudo Dirigido de Física II",
    "A HISTÓRIA DA FÍSICA": "A História da Física",
    "EDUCAÇÃO, POLÍTICA E MEIO AMBIENTE": "Educação, Política e Meio Ambiente",
    "PROBABILIDADE E ESTATÍSTICA": "Probabilidade e Estatística",
    "  ESPAÇOS   EXTRAS  ": "Espaços Extras",
    "FÍSICA (I)": "Física (I)",
  };
  for (const [entrada, esperado] of Object.entries(casos)) assert.equal(titleCase(entrada), esperado, entrada);
});

test("titleCase: erros de acento do IdUFF corrigidos; palavras compostas com hífen", () => {
  assert.equal(titleCase("FISICA MATEMATICA I"), "Física Matemática I");
  assert.equal(titleCase("FISICO-QUÍMICA I"), "Físico-Química I");
  assert.equal(titleCase("FÍSICO-QUÍMICA II"), "Físico-Química II");
  assert.equal(titleCase("LABORATÓRIO DE FÍSICO-QUÍMICA"), "Laboratório de Físico-Química");
});

test("titleCase: pontuação nas pontas da palavra não esconde a letra (\"(Desativada)\")", () => {
  // Defeito da versão anterior: "(Desativada)" saía "(desativada)".
  assert.equal(titleCase("LEITURA E PRODUÇÃO DE TEXTOS (Desativada)"), "Leitura e Produção de Textos (Desativada)");
  assert.equal(titleCase("LEITURA (DESATIVADA)"), "Leitura (Desativada)");
});

test("titleCase: hífen de quebra de linha é junto; \" - \" separador é mantido", () => {
  assert.equal(titleCase("ATIVIDADES TEÓRICO- PRÁTICAS PARA O ENSINO"), "Atividades Teórico-Práticas para o Ensino");
  assert.equal(titleCase("PESQUISA E PRÁTICA EDUCATIVA I - QUÍMICA"), "Pesquisa e Prática Educativa I - Química");
});

test("titleCase é idempotente", () => {
  for (const n of ["INTRODUÇÃO À FÍSICA", "ATIVIDADES TEÓRICO- PRÁTICAS", "LEITURA (Desativada)", "FISICA MATEMATICA I"]) {
    const uma = titleCase(n);
    assert.equal(titleCase(uma), uma, n);
  }
});

// ---------------------------------------------------------------- colunas

test("lerChPreReq: vazio => 0; um inteiro; qualquer outra coisa => ParseError", () => {
  assert.equal(lerChPreReq([]), 0);
  assert.equal(lerChPreReq(["0"]), 0);
  assert.equal(lerChPreReq(["1600"]), 1600);
  assert.equal(lerChPreReq(["055"]), 55);
  lanca(() => lerChPreReq(["12", "3"], "VAA00001"), /VAA00001: CHPre-Req ilegível/);
  lanca(() => lerChPreReq(["abc"]), /CHPre-Req ilegível/);
  lanca(() => lerChPreReq(["1.5"]), /CHPre-Req ilegível/);
  lanca(() => lerChPreReq(["-3"]), /CHPre-Req ilegível/);
});

test("lerRequisitos: \"[N - CÓDIGO]\" e \"[Não periodizada - CÓDIGO]\" em palavras soltas", () => {
  assert.deepEqual(lerRequisitos([]), []);
  assert.deepEqual(lerRequisitos(["[1", "-", "VMA00001]"]), [["VMA00001", 1]]);
  assert.deepEqual(
    lerRequisitos(["[1", "-", "VMA00001]", "[12", "-", "VFI00002]", "[Não", "periodizada", "-", "VQI00003]"]),
    [["VMA00001", 1], ["VFI00002", 12], ["VQI00003", NAO_PERIODIZADA]]);
  assert.deepEqual(lerRequisitos(["[nÃo", "PERIODIZADA", "-", "VQI00003]"]), [["VQI00003", 0]]);
});

test("lerRequisitos: código sem o padrão \"[N - CÓDIGO]\" ou rótulo desconhecido => ParseError", () => {
  // O código aparece ("VMA00001]"), mas sem rótulo: ler isso como \"sem requisito\" criaria uma grade sem a dependência.
  lanca(() => lerRequisitos(["1", "VMA00001]"], "VAA00009"), /VAA00009: requisito mal lido/);
  lanca(() => lerRequisitos(["[1", "-", "VMA00001]", "VFI00002]"]), /requisito mal lido/);
  lanca(() => lerRequisitos(["[abc", "-", "VMA00001]"]), /rótulo de período desconhecido: "abc"/);
});

test("finalizarLinhas: palavras viram valores tipados", () => {
  const [r] = finalizarLinhas([{
    codigo: "VAA00001", periodo: 2, nome: ["ÁLGEBRA", "LINEAR", "I"], tipo: ["OB"],
    chtotal: ["60"], chprereq: ["120"], pre: ["[1", "-", "VAA00002]"], co: [],
  }]);
  assert.deepEqual(r, {
    codigo: "VAA00001", periodo: 2, nome: "ÁLGEBRA LINEAR I", tipo: "OB",
    chtotal: 60, chprereq: 120, pre: [["VAA00002", 1]], co: [],
  });
  const crua = { codigo: "VAA00001", periodo: 1, nome: ["X"], tipo: ["OB"], chtotal: ["30"], chprereq: [], pre: [], co: [] };
  assert.equal(finalizarLinhas([crua])[0].chprereq, 0);
  lanca(() => finalizarLinhas([{ ...crua, chtotal: [] }]), /VAA00001: CHTotal ilegível/);
  lanca(() => finalizarLinhas([{ ...crua, chtotal: ["3", "0"] }]), /CHTotal ilegível/);
  lanca(() => finalizarLinhas([{ ...crua, chtotal: ["x"] }]), /CHTotal ilegível/);
});

// ---------------------------------------------------------------- conferir / converter

const L = (codigo, periodo, tipo, chtotal, extra = {}) => ({
  codigo, periodo, nome: `DISCIPLINA ${codigo}`, tipo, chtotal, chprereq: 0, pre: [], co: [], ...extra,
});
const CAB = { curriculo: "99.99.999", curso: "TESTE(ONDE QUER)", enfase: "-", previsto: 2, maximo: 4, obTotal: 120 };

// Matriz sintética completa: 4 obrigatórias (2 períodos), 3 optativas/eletiva, 2 AC.
function matriz() {
  return [
    L("VAA00001", 1, "OB", 30, { nome: "ÁLGEBRA I" }),
    L("VAA00002", 1, "OB", 30, { nome: "CÁLCULO I" }),
    L("VAA00003", 2, "OB", 30, { nome: "CÁLCULO II", pre: [["VAA00002", 1]], co: [["VAA00004", 2]] }),
    L("VAA00004", 2, "OB", 30, { nome: "ÁLGEBRA II", pre: [["VAA00001", 1]], chprereq: 60 }),
    L("VAA00010", 0, "O", 60, { nome: "TÓPICOS ESPECIAIS", pre: [["VAA00003", 2]], co: [["VAA00004", 2]], chprereq: 1000 }),
    L("VAA00011", 0, "ON", 45, { nome: "LEITURA (Desativada)", pre: [["VAA00010", 0]] }),
    L("VAA00012", 0, "EL", 30),
    L("VAA00020", 0, "AC", 150, { nome: "PESQUISA" }),
    L("VAA00021", 0, "AC", 100, { nome: "ENSINO" }),
  ];
}
const TOTAIS = { 1: "60", 2: "60", 0: "-" };

test("conferir: matriz coerente passa e não avisa de co de optativa para obrigatória", () => {
  // VAA00010 (optativa, período 0) declara co em VAA00004 (período 2): legítimo, sem aviso.
  assert.deepEqual(conferir(120, matriz(), TOTAIS), []);
});

test("conferir: avisos só para obrigatórias (pré do mesmo período ou posterior; co de outro período)", () => {
  const rows = matriz();
  rows[2] = L("VAA00003", 2, "OB", 30, { pre: [["VAA00004", 2]], co: [["VAA00001", 1]] });
  const avisos = conferir(120, rows, TOTAIS);
  assert.deepEqual(avisos, [
    "VAA00003 (2º) tem pré-requisito VAA00004 do 2º período",
    "VAA00003 (2º) tem co-requisito VAA00001 do 1º período",
  ]);
});

test("conferir: erros de leitura => ParseError", () => {
  lanca(() => conferir(120, [...matriz(), L("VAA00001", 1, "OB", 0)], TOTAIS), /código repetido: VAA00001/);
  lanca(() => conferir(120, matriz().map((r) => r.codigo === "VAA00001" ? { ...r, periodo: 0 } : r), TOTAIS), /obrigatória não periodizada/);
  lanca(() => conferir(120, matriz(), { 1: "60", 2: "90" }), /2º período: soma 60h, PDF diz 90h/);
  lanca(() => conferir(150, matriz(), TOTAIS), /carga obrigatória: soma 120h, cabeçalho diz 150h/);
  const sumida = matriz(); sumida[2] = L("VAA00003", 2, "OB", 30, { pre: [["VAA00099", 1]] });
  lanca(() => conferir(120, sumida, TOTAIS), /VAA00003: requisito VAA00099 não está na matriz/);
  const rotulo = matriz(); rotulo[2] = L("VAA00003", 2, "OB", 30, { pre: [["VAA00002", 2]] });
  lanca(() => conferir(120, rotulo, TOTAIS), /VAA00003: requisito VAA00002 rotulado 2º, mas lido no 1º/);
});

test("conferir: a conferência de carga horária ignora optativas, eletivas e AC", () => {
  const rows = matriz().map((r) => r.tipo !== "OB" ? { ...r, chtotal: r.chtotal + 7 } : r);
  assert.deepEqual(conferir(120, rows, TOTAIS), []);
});

test("converter: tipos, ordem, campos e avisos da matriz sintética", () => {
  const { json, warnings } = converter(CAB, matriz(), TOTAIS);
  assert.deepEqual(Object.keys(json), ["curso", "grade", "periodos", "maximoPeriodos", "disciplinas"]);
  assert.equal(json.curso, "Teste (Onde Quer)");
  assert.equal(json.grade, "99.99.999");
  assert.equal(json.periodos, 2);
  assert.equal(json.maximoPeriodos, 4);
  // Obrigatórias por período, depois as não periodizadas; AC fora.
  assert.deepEqual(Object.keys(json.disciplinas),
    ["VAA00001", "VAA00002", "VAA00003", "VAA00004", "VAA00010", "VAA00011", "VAA00012"]);
  assert.deepEqual(
    Object.values(json.disciplinas).map((d) => [d.tipo, d.periodo]),
    [["obrigatoria", 1], ["obrigatoria", 1], ["obrigatoria", 2], ["obrigatoria", 2],
      ["optativa", 0], ["optativa", 0], ["eletiva", 0]]);
  // Ordem canônica das chaves da disciplina (spec §3.1), sem view/student, textos vazios.
  for (const d of Object.values(json.disciplinas)) {
    assert.deepEqual(Object.keys(d), ["nome", "tipo", "periodo", "cargaHoraria", "cargaHorariaMinima",
      "ementa", "conteudo", "bibBasica", "bibComp", "pre", "co"]);
    assert.deepEqual([d.ementa, d.conteudo, d.bibBasica, d.bibComp], ["", "", "", ""]);
  }
  const d = json.disciplinas;
  assert.equal(d.VAA00001.nome, "Álgebra I");
  assert.equal(d.VAA00011.nome, "Leitura (Desativada)");
  assert.deepEqual(d.VAA00003.pre, ["VAA00002"]);
  assert.deepEqual(d.VAA00003.co, ["VAA00004"]);
  assert.deepEqual(d.VAA00001.co, []); // `co` sempre presente
  assert.equal(d.VAA00004.cargaHorariaMinima, 60);
  assert.equal(d.VAA00001.cargaHorariaMinima, 0);
  assert.equal(d.VAA00010.cargaHorariaMinima, 1000); // vale também para optativas
  assert.equal(d.VAA00010.cargaHoraria, 60);
  assert.deepEqual(d.VAA00010.co, ["VAA00004"]); // co de optativa para obrigatória: mantido
  assert.deepEqual(warnings, ['tipo "AC" não é disciplina do grafo: 2 omitida(s): VAA00020, VAA00021']);
});

test("converter: a saída passa no validarGrade sem fatais nem descartes", () => {
  const { json } = converter(CAB, matriz(), TOTAIS);
  const r = validarGrade(json);
  assert.deepEqual(r.fatais, []);
  assert.deepEqual(r.descartes, []);
  assert.notEqual(r.grade, null);
});

test("converter: não depende da ordem das linhas de entrada (obrigatórias estáveis por período)", () => {
  const rows = matriz();
  const embaralhada = [rows[8], rows[4], rows[3], rows[6], rows[0], rows[7], rows[2], rows[5], rows[1]];
  const { json } = converter(CAB, embaralhada, TOTAIS);
  assert.deepEqual(Object.keys(json.disciplinas),
    ["VAA00001", "VAA00002", "VAA00004", "VAA00003", "VAA00010", "VAA00012", "VAA00011"]);
});

test("converter: requisito que aponta para tipo omitido é removido, com aviso", () => {
  const rows = matriz();
  rows.push(L("VAA00013", 0, "O", 30, { pre: [["VAA00020", 0]], co: [["VAA00021", 0]] }));
  const { json, warnings } = converter(CAB, rows, TOTAIS);
  assert.deepEqual(json.disciplinas.VAA00013.pre, []);
  assert.deepEqual(json.disciplinas.VAA00013.co, []);
  assert.deepEqual(warnings, [
    'tipo "AC" não é disciplina do grafo: 2 omitida(s): VAA00020, VAA00021',
    'VAA00013: pré-requisito VAA00020 removido (disciplina omitida, tipo "AC")',
    'VAA00013: co-requisito VAA00021 removido (disciplina omitida, tipo "AC")',
  ]);
  assert.equal(validarGrade(json).fatais.length, 0);
});

test("converter: tipos desconhecidos são omitidos e agrupados por tipo", () => {
  const rows = [...matriz(), L("VAA00030", 0, "XX", 10), L("VAA00031", 0, "XX", 10), L("VAA00032", 0, "E", 10)];
  const { json, warnings } = converter(CAB, rows, TOTAIS);
  assert.ok(!("VAA00030" in json.disciplinas));
  assert.deepEqual(warnings.filter((w) => !w.includes('"AC"')), [
    'tipo "XX" não é disciplina do grafo: 2 omitida(s): VAA00030, VAA00031',
    'tipo "E" não é disciplina do grafo: 1 omitida(s): VAA00032',
  ]);
});

test("converter: optativa/eletiva em período numerado sai com período 0 e aviso (EL como O)", () => {
  const rows = [...matriz(), L("VAA00014", 3, "O", 30), L("VAA00015", 1, "EL", 30)];
  const { json, warnings } = converter(CAB, rows, TOTAIS);
  assert.equal(json.disciplinas.VAA00014.periodo, 0);
  assert.equal(json.disciplinas.VAA00014.tipo, "optativa");
  assert.equal(json.disciplinas.VAA00015.periodo, 0);
  assert.equal(json.disciplinas.VAA00015.tipo, "eletiva");
  assert.ok(warnings.includes("VAA00014 (optativa) veio no 3º período; ajustado para não periodizada (0)"));
  assert.ok(warnings.includes("VAA00015 (eletiva) veio no 1º período; ajustado para não periodizada (0)"));
  assert.equal(validarGrade(json).fatais.length, 0);
});

test("converter: obrigatória com optativa/eletiva como pré ou co-requisito => ParseError com todos os casos", () => {
  const rows = matriz();
  rows[2] = L("VAA00003", 2, "OB", 30, { pre: [["VAA00010", 0]], co: [["VAA00012", 0]] });
  rows[3] = L("VAA00004", 2, "OB", 30, { pre: [["VAA00011", 0]] });
  assert.throws(() => converter(CAB, rows, TOTAIS), (e) => {
    assert.ok(e instanceof ParseError);
    assert.deepEqual(e.message.split("\n"), [
      "disciplina obrigatória (VAA00003) não pode ter como pré-requisito uma disciplina optativa (VAA00010)",
      "disciplina obrigatória (VAA00003) não pode ter como co-requisito uma disciplina eletiva (VAA00012)",
      "disciplina obrigatória (VAA00004) não pode ter como pré-requisito uma disciplina optativa (VAA00011)",
    ]);
    return true;
  });
});

test("converter: obrigatória em período além do previsto => ParseError", () => {
  lanca(() => converter({ ...CAB, previsto: 1, maximo: 1 }, matriz(), TOTAIS),
    /VAA00003: obrigatória no 2º período, mas o curso prevê 1/);
});

test("converter: erros de conferir também propagam", () => {
  lanca(() => converter(CAB, matriz(), { 1: "999" }), /1º período: soma 60h, PDF diz 999h/);
});

test("converter: não altera as linhas de entrada", () => {
  const rows = matriz();
  const copia = structuredClone(rows);
  converter(CAB, rows, TOTAIS);
  assert.deepEqual(rows, copia);
});

// ---------------------------------------------------------------- texto do arquivo

test("serializarMatriz: 2 espaços, ordem das chaves, newline final, um item de pre/co por linha", () => {
  const { json } = converter(CAB, matriz(), TOTAIS);
  const texto = serializarMatriz(json);
  assert.ok(texto.endsWith("}\n") && !texto.endsWith("\n\n"));
  assert.deepEqual(JSON.parse(texto), json);
  assert.equal(serializarMatriz(JSON.parse(texto)), texto); // estável
  assert.match(texto, /^\{\n  "curso": "Teste \(Onde Quer\)",\n  "grade": "99\.99\.999",\n/);
  assert.match(texto, /"pre": \[\],/);
  assert.match(texto, /"co": \[\n {8}"VAA00004"\n {6}\]/);
});
