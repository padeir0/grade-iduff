import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validarGrade, serializar, PADRAO_CODIGO } from "../../js/core/schema.js";
import { lerRequisitos, FIM_DE_REQUISITO, ParseError } from "../../js/core/iduff.js";
import { agruparGrades } from "../../js/core/catalogo.js";
import { listarGradesEmbutidas } from "../../js/dados.js";
import { listarForaDoGrafo, filtrarForaDoGrafo } from "../../js/core/nografo.js";
import { montarFicha } from "../../js/core/leitura.js";
import { criarEstado, adaptadorMemoria } from "../../js/core/estado.js";
import { aplicarEmentas, lerEmentas } from "../../js/core/ementas.js";
import { caminhoDaPorta } from "../../js/core/apresentacao.js";
import { criarPassos } from "../../js/ui/tutorial-passos.js";

const ler = (p) => readFileSync(new URL("../../data/" + p, import.meta.url), "utf8");
const A = "VMA00001", B = "GGE00149", C = "GGO00081";
const d = (extra = {}) => ({
  nome: "Álgebra Linear", tipo: "obrigatoria", periodo: 1, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});
const grade = (disciplinas) => ({ curso: "Teste", grade: "1", periodos: 2, maximoPeriodos: 2, disciplinas });

test("guia opcional: ausente continua ausente; texto integral e vazio sobrevivem; inválido gera descarte local", () => {
  const texto = "  Guia <b>literal</b>\n\nparágrafo  ";
  const g = grade({ [A]: d({ guiaDeEstudos: texto }), [B]: d(), [C]: d({ guiaDeEstudos: "" }) });
  const v = validarGrade(g);
  assert.deepEqual(v.descartes, []);
  assert.deepEqual(v.fatais, []);
  const volta = validarGrade(serializar(v.grade)).grade;
  assert.equal(volta.disciplinas[A].guiaDeEstudos, texto);
  assert.ok(!Object.hasOwn(volta.disciplinas[B], "guiaDeEstudos"));
  assert.equal(volta.disciplinas[C].guiaDeEstudos, "");
  assert.equal(montarFicha(volta, B).guiaDeEstudos, "");
  assert.equal(montarFicha(volta, A).guiaDeEstudos, texto);
  g.disciplinas[A].guiaDeEstudos = ["errado"];
  const invalido = validarGrade(g);
  assert.deepEqual(invalido.fatais, []);
  assert.match(invalido.descartes[0], /VMA00001.guiaDeEstudos/);
  assert.ok(!Object.hasOwn(invalido.grade.disciplinas[A], "guiaDeEstudos"));
  assert.equal(invalido.grade.disciplinas[C].guiaDeEstudos, "");
});

test("81 guias reais preservados após ementas, histórico, persistência e exportação", () => {
  const original = JSON.parse(ler("matriz-json/matematica.json"));
  const { grade: validada, descartes, fatais } = validarGrade(original);
  assert.deepEqual([fatais, descartes], [[], []]);
  const guias = g => Object.fromEntries(Object.entries(g.disciplinas).map(([c, d]) => [c, d.guiaDeEstudos]));
  const esperados = guias(original);
  assert.equal(Object.keys(esperados).length, 81);
  assert.ok(Object.values(esperados).every(texto => typeof texto === "string"));
  const e = lerEmentas(JSON.parse(ler("ementas/index.json")).map(nome => ({ nome, texto: ler("ementas/" + nome) })));
  const aplicada = aplicarEmentas(validada, e).grade;
  assert.deepEqual(guias(aplicada), esperados);
  const adaptador = adaptadorMemoria();
  const estado = criarEstado({ adaptador, agendar: () => 0, cancelar: () => {} });
  estado.abrir(aplicada);
  estado.aplicar("Concluir", g => { g.disciplinas[A].student.concluida = true; g.disciplinas[A].student.cursando = false; });
  estado.desfazer(); estado.refazer(); estado.gravarAgora();
  const outro = criarEstado({ adaptador });
  assert.equal(outro.carregarSalvo().situacao, "aberta");
  assert.deepEqual(guias(validarGrade(serializar(outro.grade)).grade), esperados);
});

test("código IdUFF compartilhado: V e não V, requisitos completos e rejeição de truncados", () => {
  for (const c of [A, B, C, "GLC00292", "DEI00025"]) {
    assert.ok(PADRAO_CODIGO.test(c)); assert.ok(FIM_DE_REQUISITO.test(c + "]"));
    assert.deepEqual(lerRequisitos(["[1", "-", c + "]", "NOME", "DA", "DISCIPLINA"]), [[c, 1]]);
  }
  for (const tokens of [["[1", "-", "GGE0014]"], ["[1", "-", "GGE00149"], ["GGE00149]"], ["incompleto"]])
    assert.throws(() => lerRequisitos(tokens), ParseError);
  assert.throws(() => lerRequisitos(["[1", "-", A + "]", "[2", "-", "GGE0014]"]), ParseError);
  const g = grade({ [B]: d({ periodo: 2, pre: [C] }), [C]: d() });
  assert.deepEqual(validarGrade(g).fatais, []);
  g.disciplinas[B].pre = ["GLC00292"];
  assert.equal(validarGrade(g).grade, null);
});

test("catálogo de dezenas de grades ordena campi e cursos sem mutar índice; fallback", () => {
  const itens = Array.from({ length: 70 }, (_, i) => ({ arquivo: `${i}.json`, curso: `Curso ${i}`, grade: "1", campus: i % 2 ? "Volta Redonda" : "Niterói" }));
  itens.push({ arquivo: "x.json", curso: "X", grade: "2" }, { arquivo: "y.json", curso: "Y", grade: "3", campus: " " });
  const antes = structuredClone(itens);
  const grupos = agruparGrades(itens);
  assert.deepEqual(grupos.map(g => g.campus), ["Niterói", "Outros", "Volta Redonda"]);
  assert.equal(grupos.flatMap(g => g.grades).length, 72);
  assert.deepEqual(agruparGrades([...itens].reverse()), grupos);
  assert.deepEqual(itens, antes);
});

test("entrada de catálogo inválida recusa campus não textual, duplicata e caminho inseguro", async () => {
  const item = { arquivo: "a.json", curso: "A", grade: "1" };
  for (const lista of [[{ ...item, campus: 42 }], [item, item], [{ ...item, arquivo: "../a.json" }]])
    await assert.rejects(listarGradesEmbutidas(async () => Response.json(lista)));
  assert.deepEqual(await listarGradesEmbutidas(async () => Response.json([item])), [item]);
});

test("filtro optativas: nome/código, acento, caixa, espaços, sem alterar lista integral ou ordem", () => {
  const g = grade({
    [A]: d({ tipo: "optativa", periodo: 0, pre: [B] }),
    [B]: d({ tipo: "eletiva", periodo: 0, nome: "Geologia" }),
    [C]: d({ nome: "Álgebra Abstrata", view: { noGrafo: false } }),
  });
  const listas = listarForaDoGrafo(g);
  assert.deepEqual(filtrarForaDoGrafo(listas, " "), listas);
  const r = filtrarForaDoGrafo(listas, "  ALgEbRA ");
  assert.deepEqual(r.optativas.map(d => d.codigo), [A]);
  assert.deepEqual(r.removidas.map(d => d.codigo), [C]);
  assert.equal(r.eletivas.length, 0);
  assert.equal(listas.eletivas[0].codigo, B); // pré fora do grafo permanece conhecido
  assert.equal(filtrarForaDoGrafo(listas, "gGe00149").eletivas[0].codigo, B);
  assert.ok(Object.values(filtrarForaDoGrafo(listas, "inexistente")).every(l => !l.length));
  assert.ok(Object.values(filtrarForaDoGrafo(listarForaDoGrafo(null), "a")).every(l => !l.length));
});

test("porta visual: normal correta em todas as faces, sem mudar coordenada de contato", () => {
  assert.equal(caminhoDaPorta({ x: 10, y: 20, face: "N" }), "M10 19 L10 24");
  assert.equal(caminhoDaPorta({ x: 10, y: 20, face: "E" }), "M11 20 L6 20");
  assert.equal(caminhoDaPorta({ x: 10, y: 20, face: "S" }), "M10 21 L10 16");
  assert.equal(caminhoDaPorta({ x: 10, y: 20, face: "W" }), "M9 20 L14 20");
});

test("links do tutorial são dados declarativos, exclusivamente os dois destinos aprovados", () => {
  const links = criarPassos().passos.flatMap(p => p.links ?? []);
  assert.deepEqual(links.map(l => l.url), [
    "https://app.uff.br/iduff/consultaMatrizCurricular.uff",
    "https://app.uff.br/graduacao/quadrodehorarios/relatorios",
  ]);
});
