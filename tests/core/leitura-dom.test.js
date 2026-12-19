// Trilha 08: js/ui/visualizar-ficha.js, o DOM do popover de leitura e do painel.
// Roda com um `document` FALSO e mínimo (sem navegador, sem jsdom). O que ele
// confere: quais seções aparecem e em que ordem, que tudo entra como texto, e
// que o código-fonte não tem como virar HTML. O que NÃO confere: aparência,
// rolagem real, posição do popover (isso é o checklist manual do relatório).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  criarRaizLeitura,
  montarPainelVisualizar,
  preencherLeitura,
} from "../../js/ui/visualizar-ficha.js";
import { montarFicha } from "../../js/core/leitura.js";

// ---------- document falso ----------

class No {
  constructor(tag) {
    this.tag = tag;
    this.filhos = [];
    this.className = "";
    this.atributos = new Map();
    this.ouvintes = new Map();
    this.texto = null;
    this.scrollTop = 0;
  }
  get textContent() {
    return this.texto ?? this.filhos.map((f) => f.textContent).join("");
  }
  set textContent(v) {
    this.texto = String(v);
    this.filhos = [];
  }
  append(...nos) {
    for (const n of nos) {
      // Uma string aqui seria um nó de texto no DOM real; o código não deve usar.
      assert.ok(n instanceof No, "append só aceita elementos");
      assert.equal(this.texto, null, "elemento com textContent não recebe filhos");
      this.filhos.push(n);
    }
  }
  replaceChildren(...nos) {
    this.filhos = [];
    this.texto = null;
    this.append(...nos);
  }
  setAttribute(nome, valor) { this.atributos.set(nome, String(valor)); }
  getAttribute(nome) { return this.atributos.get(nome) ?? null; }
  addEventListener(tipo, fn) {
    this.ouvintes.set(tipo, [...(this.ouvintes.get(tipo) ?? []), fn]);
  }
  disparar(tipo, ev) { for (const fn of this.ouvintes.get(tipo) ?? []) fn(ev); }
  tem(classe) { return this.className.split(/\s+/).includes(classe); }
  buscar(classe) {
    const achados = [];
    const visitar = (n) => {
      if (n.tem(classe)) achados.push(n);
      n.filhos.forEach(visitar);
    };
    visitar(this);
    return achados;
  }
  // Qualquer caminho que transforme texto em HTML é um defeito de segurança.
  set innerHTML(_) { throw new Error("innerHTML proibido"); }
  set outerHTML(_) { throw new Error("outerHTML proibido"); }
  insertAdjacentHTML() { throw new Error("insertAdjacentHTML proibido"); }
}
const doc = { createElement: (tag) => new No(tag) };

// ---------- fixture ----------

const disc = (extra = {}) => ({
  nome: "Disciplina", tipo: "obrigatoria", periodo: 3, cargaHoraria: 60, cargaHorariaMinima: 0,
  ementa: "", conteudo: "", bibBasica: "", bibComp: "", pre: [], co: [], ...extra,
});
const P = "AAA00001", Q = "AAA00002", F = "AAA00003", T = "AAA00004", L = "AAA00005";
const grade = () => ({
  disciplinas: {
    [P]: disc({ nome: "Prévia", periodo: 1 }),
    [Q]: disc({ nome: "Outra prévia", periodo: 2, view: { noGrafo: false, arestas: {} } }),
    [T]: disc({ nome: "Teoria", periodo: 3 }),
    [L]: disc({ nome: "Laboratório", periodo: 3, co: [T] }),
    [F]: disc({ nome: "Foco", periodo: 3, pre: [P, Q], co: [T] }),
  },
});

function renderizar(g, codigo) {
  const raiz = criarRaizLeitura(doc);
  preencherLeitura(doc, raiz, montarFicha(g, codigo));
  return raiz;
}
const titulos = (raiz) => raiz.buscar("leitura__titulo-secao").map((n) => n.textContent);

// ---------- raiz ----------

test("a raiz tem a âncora data-ui do tutorial e a roda não sobe para o grafo", () => {
  const raiz = criarRaizLeitura(doc);
  assert.equal(raiz.getAttribute("data-ui"), "popover-leitura");
  assert.ok(raiz.tem("leitura"));
  let parou = false;
  raiz.disparar("wheel", { stopPropagation() { parou = true; } });
  assert.equal(parou, true);
});

// ---------- tudo é texto ----------

test("nome e textos com HTML entram como texto, nunca como elementos", () => {
  const g = grade();
  g.disciplinas[F].nome = "<b>x</b>";
  g.disciplinas[F].ementa = "<script>alert(1)</script>\nsegunda linha";
  g.disciplinas[F].conteudo = "<img src=x onerror=alert(1)>";
  g.disciplinas[F].bibBasica = "&amp; <i>itálico</i>";
  g.disciplinas[F].bibComp = "</div><div>";
  g.disciplinas[P].nome = "<u>pré</u>";
  const raiz = renderizar(g, F);
  assert.equal(raiz.getAttribute("aria-label"), "Detalhes de <b>x</b>");
  assert.deepEqual(raiz.buscar("leitura__texto").map((n) => n.textContent), [
    "<script>alert(1)</script>\nsegunda linha",
    "<img src=x onerror=alert(1)>",
    "&amp; <i>itálico</i>",
    "</div><div>",
  ]);
  assert.equal(raiz.buscar("leitura__nome-requisito")[0].textContent, "<u>pré</u>");
  // Nenhum elemento além dos que o código cria (nada de <b>, <script>, <img>...).
  const tags = new Set();
  const visitar = (n) => { tags.add(n.tag); n.filhos.forEach(visitar); };
  visitar(raiz);
  assert.deepEqual([...tags].sort(), ["dd", "div", "dl", "h3", "header", "li", "p", "section", "span", "ul", "dt"].sort());
});

test("o texto das seções vai inteiro e sem alteração, com as quebras de linha", () => {
  const g = grade();
  g.disciplinas[F].ementa = "LINHA UM\nLINHA DOIS\n\nPARÁGRAFO  COM  ESPAÇOS";
  const raiz = renderizar(g, F);
  assert.equal(raiz.buscar("leitura__texto")[0].textContent, "LINHA UM\nLINHA DOIS\n\nPARÁGRAFO  COM  ESPAÇOS");
});

// ---------- seções ----------

test("ordem completa: pré, cursar junto com, exigida por, CH mínima, e os quatro textos", () => {
  const g = grade();
  Object.assign(g.disciplinas[T], { co: [F], pre: [], ementa: "e", conteudo: "c", bibBasica: "b", bibComp: "k", cargaHorariaMinima: 120 });
  // T declara F; F declara T: aparecem os dois sentidos. T tem pré vazio.
  g.disciplinas[T].pre = [P];
  const raiz = renderizar(g, T);
  assert.deepEqual(titulos(raiz), [
    "Pré-requisitos",
    "Cursar junto com",
    "Exigida como co-requisito por",
    "Carga horária mínima",
    "Ementa",
    "Conteúdo programático",
    "Bibliografia básica",
    "Bibliografia complementar",
  ]);
});

test("cabeçalho fixo e corpo rolável: a situação é a primeira coisa do corpo", () => {
  const raiz = renderizar(grade(), F);
  assert.equal(raiz.filhos.length, 2);
  assert.equal(raiz.filhos[0].tag, "header");
  assert.ok(raiz.filhos[0].tem("leitura__cabecalho"));
  assert.ok(raiz.filhos[1].tem("leitura__corpo"));
  assert.ok(raiz.filhos[1].filhos[0].buscar("leitura__dados").length === 1);
  // O nome fica na casca compartilhada, a meta fica no cabeçalho de leitura.
  assert.equal(raiz.filhos[0].buscar("leitura__nome").length, 0);
  assert.equal(raiz.filhos[0].buscar("leitura__meta").length, 1);
  assert.equal(raiz.filhos[1].buscar("leitura__nome").length, 0);
});

test("seção de texto vazia é ocultada; só aparecem as que têm conteúdo", () => {
  const g = grade();
  g.disciplinas[F].ementa = "E";
  g.disciplinas[F].bibComp = "K";
  const raiz = renderizar(g, F);
  const t = titulos(raiz);
  assert.ok(t.includes("Ementa") && t.includes("Bibliografia complementar"));
  assert.ok(!t.includes("Conteúdo programático") && !t.includes("Bibliografia básica"));
  assert.equal(raiz.buscar("leitura__texto").length, 2);
  assert.ok(!raiz.textContent.includes("Sem ementa disponível."));
});

test("as quatro vazias: uma linha só, 'Sem ementa disponível.', sem títulos de seção de texto", () => {
  const raiz = renderizar(grade(), P);
  const vazios = raiz.buscar("leitura__vazio").map((n) => n.textContent);
  // "Nenhum." é do pré-requisito (P não tem pré); a outra é a linha única.
  assert.deepEqual(vazios, ["Nenhum.", "Sem ementa disponível."]);
  assert.equal(raiz.buscar("leitura__texto").length, 0);
  assert.deepEqual(titulos(raiz), ["Pré-requisitos"]);
});

test("co-requisitos e carga mínima só aparecem quando existem", () => {
  const raiz = renderizar(grade(), P);
  assert.ok(!titulos(raiz).includes("Cursar junto com"));
  assert.ok(!titulos(raiz).includes("Exigida como co-requisito por"));
  assert.ok(!titulos(raiz).includes("Carga horária mínima"));
});

test("carga mínima: exigida e total atual do aluno", () => {
  const g = grade();
  g.disciplinas[F].cargaHorariaMinima = 150;
  g.disciplinas[P].student = { concluida: true };
  g.disciplinas[Q].student = { concluida: true };
  const raiz = renderizar(g, F);
  assert.equal(raiz.buscar("leitura__ch")[0].textContent, "Exige 150 h concluídas (você tem 120 h).");
});

// ---------- requisitos ----------

test("requisito mostra nome e código, e marca '(fora do grafo)' só o que está fora", () => {
  const raiz = renderizar(grade(), F);
  const itens = raiz.buscar("leitura__item");
  // pré: P (no grafo) e Q (fora do grafo); depois o co T.
  assert.equal(itens.length, 3);
  const [p, q, t] = itens;
  assert.deepEqual(p.filhos.map((n) => n.textContent), ["Prévia", P]);
  assert.deepEqual(q.filhos.map((n) => n.textContent), ["Outra prévia", Q, "(fora do grafo)"]);
  assert.deepEqual(t.filhos.map((n) => n.textContent), ["Teoria", T]);
});

test("requisito de nome vazio mostra só o código, sem repeti-lo", () => {
  const g = grade();
  g.disciplinas[P].nome = "";
  const li = renderizar(g, F).buscar("leitura__item")[0];
  assert.deepEqual(li.filhos.map((n) => n.textContent), [P]);
});

// ---------- situação ----------

const linhas = (raiz) => raiz.buscar("leitura__dado").map((d) => [d.filhos[0].textContent, d.filhos[1].textContent]);

test("a linha de situação aparece sempre, mesmo sem nenhum dado do aluno", () => {
  assert.deepEqual(linhas(renderizar(grade(), F)), [["Situação", "Não concluída"]]);
});

test("média, nota da VS e dificuldade aparecem só quando existem, com vírgula", () => {
  const g = grade();
  g.disciplinas[F].student = { concluida: true, media: 5.5, notaVs: 6.5, cursando: false, dificuldade: 3 };
  assert.deepEqual(linhas(renderizar(g, F)), [
    ["Situação", "Concluída (passou na VS)"],
    ["Média", "5,5"],
    ["Nota da VS", "6,5"],
    ["Dificuldade", "Difícil"],
  ]);
  g.disciplinas[F].student = { concluida: false, cursando: true, media: null, notaVs: null, dificuldade: null };
  assert.deepEqual(linhas(renderizar(g, F)), [["Situação", "Cursando"]]);
});

// ---------- cabeçalho ----------

test("meta: código, tipo, período e carga; optativa não repete 'Optativa'", () => {
  const g = grade();
  assert.equal(renderizar(g, F).buscar("leitura__meta")[0].textContent, `${F} · Obrigatória · 3º período · 60 h`);
  g.disciplinas[F] = disc({ nome: "Opt", tipo: "optativa", periodo: 0, cargaHoraria: 45 });
  assert.equal(renderizar(g, F).buscar("leitura__meta")[0].textContent, `${F} · Optativa · 45 h`);
});

test("nome vazio: o título é o código", () => {
  const g = grade();
  g.disciplinas[F].nome = "";
  assert.equal(renderizar(g, F).getAttribute("aria-label"), `Detalhes de ${F}`);
});

// ---------- refazer o conteúdo ----------

test("preencher de novo na mesma raiz troca o conteúdo e devolve a rolagem ao mesmo ponto", () => {
  const g = grade();
  g.disciplinas[F].ementa = "E";
  const raiz = renderizar(g, F);
  const corpo1 = raiz.filhos[1];
  corpo1.scrollTop = 137;
  g.disciplinas[F].student = { concluida: true, media: 9 };
  preencherLeitura(doc, raiz, montarFicha(g, F));
  assert.equal(raiz.filhos.length, 2, "não acumula filhos");
  assert.notEqual(raiz.filhos[1], corpo1);
  assert.equal(raiz.filhos[1].scrollTop, 137);
  assert.deepEqual(linhas(raiz)[0], ["Situação", "Concluída"]);
});

test("uma raiz nova começa com a rolagem em zero", () => {
  const g = grade();
  const raiz = renderizar(g, F);
  assert.equal(raiz.filhos[1].scrollTop, 0);
});

// ---------- painel da aba ----------

test("painel: instrução curta e a legenda com as três cores e o significado em texto", () => {
  const painel = montarPainelVisualizar(doc);
  assert.equal(
    painel.buscar("aba-visualizar__instrucao")[0].textContent,
    "Toque numa disciplina para destacar seus requisitos e ver os detalhes.",
  );
  const itens = painel.buscar("aba-visualizar__item");
  assert.deepEqual(itens.map((i) => i.buscar("aba-visualizar__rotulo")[0].textContent), [
    "Pré-requisitos (transitivos)",
    "Dependentes (transitivos)",
    "Co-requisitos (diretos)",
  ]);
  assert.deepEqual(
    itens.map((i) => ["pre", "dependente", "co"].find((t) => i.buscar(`aba-visualizar__amostra--${t}`).length === 1)),
    ["pre", "dependente", "co"],
  );
  // A amostra de cor é decorativa: o texto ao lado já diz o que ela significa.
  for (const a of painel.buscar("aba-visualizar__amostra")) assert.equal(a.getAttribute("aria-hidden"), "true");
});

// ---------- código-fonte ----------

const ARQUIVOS_UI = [
  "js/ui/aba-visualizar.js",
  "js/ui/visualizar-controle.js",
  "js/ui/visualizar-ficha.js",
];

test("nenhum arquivo de UI da trilha usa uma forma de gerar HTML a partir de texto", () => {
  for (const arquivo of ARQUIVOS_UI) {
    const fonte = readFileSync(new URL(`../../${arquivo}`, import.meta.url), "utf8");
    // Comentários podem citar os nomes proibidos; o que conta é o código.
    const codigo = fonte.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codigo, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|\beval\b|new Function/, arquivo);
  }
});

test("só aba-visualizar.js toca o document global; o resto recebe `doc` por parâmetro", () => {
  for (const arquivo of ARQUIVOS_UI.slice(1)) {
    const fonte = readFileSync(new URL(`../../${arquivo}`, import.meta.url), "utf8");
    const codigo = fonte.replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codigo, /\b(document|window|globalThis)\b/, arquivo);
  }
});

test("guia de estudos em seção própria após conteúdo, texto literal e oculto quando vazio", () => {
  const g = grade();
  Object.assign(g.disciplinas[F], { conteudo: "C", guiaDeEstudos: "<b>guia</b>\n\ntexto", bibBasica: "B" });
  const raiz = renderizar(g, F);
  assert.deepEqual(titulos(raiz).slice(-3), ["Conteúdo programático", "Guia de estudos", "Bibliografia básica"]);
  assert.equal(raiz.buscar("leitura__texto")[1].textContent, "<b>guia</b>\n\ntexto");
  g.disciplinas[F].guiaDeEstudos = " \n ";
  assert.ok(!titulos(renderizar(g, F)).includes("Guia de estudos"));
});
