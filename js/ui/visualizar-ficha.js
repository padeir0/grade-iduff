// ui/visualizar-ficha.js
// DOM do popover de leitura (spec §5.6) e do painel da aba Visualizar.
//
// Recebe o `document` por parâmetro em vez de usar o global: o que este arquivo
// decide (quais seções aparecem, em que ordem, o que é texto) é conferido em
// Node com um `document` falso, e nenhuma linha dele depende de um navegador.
//
// SEGURANÇA (spec §5.6): nome, ementa, conteúdo e bibliografias vêm de um JSON
// importável, portanto NÃO são confiáveis. Todo texto entra por `textContent`.
// Este arquivo não usa `innerHTML`, `outerHTML` nem `insertAdjacentHTML`, e um
// teste confere isso no código-fonte.

// O popover é "somente leitura": nada aqui é clicável. Por isso não há alvo de
// toque a dimensionar, e nada depende de hover (spec §5.11).

function el(doc, tag, classe, texto) {
  const e = doc.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

// O corpo rolável de cada raiz, para devolver a rolagem ao mesmo ponto quando o
// conteúdo é refeito (desfazer/refazer com o popover aberto). WeakMap: a raiz
// some, a entrada some junto.
const corpos = new WeakMap();

// O elemento que a casca recebe em `popover.ancorar({ conteudo })`. Nasce vazio
// e é preenchido por `preencherLeitura`: o MESMO elemento é refeito quando a
// grade muda, porque o popover da casca guarda a referência dele.
export function criarRaizLeitura(doc) {
  const raiz = el(doc, "div", "leitura");
  raiz.setAttribute("data-ui", "popover-leitura");
  // A roda sobre o popover rola o texto e não pode dar zoom no grafo por baixo:
  // o renderizador escuta `wheel` no elemento do grafo, e o popover vive dentro
  // dele (camada `tela`). Sem isto, ler uma ementa longa com o mouse mexeria no
  // zoom a cada volta da roda.
  raiz.addEventListener("wheel", (ev) => ev.stopPropagation());
  return raiz;
}

// "Código · Tipo · Período · 60 h", sem repetir palavra: para optativa o tipo e
// o "período" são o mesmo rótulo ("Optativa"), e escrever duas vezes seria ruído.
function linhaMeta(ficha) {
  const partes = [ficha.codigo, ficha.tipoRotulo, ficha.periodoRotulo, `${ficha.cargaHoraria} h`];
  return partes.filter((p, i) => p !== "" && partes.indexOf(p) === i).join(" · ");
}

function secao(doc, titulo) {
  const s = el(doc, "section", "leitura__secao");
  s.append(el(doc, "h3", "leitura__titulo-secao", titulo));
  return s;
}

function linhaDado(doc, rotulo, valor) {
  const linha = el(doc, "div", "leitura__dado");
  linha.append(el(doc, "dt", "leitura__rotulo", rotulo), el(doc, "dd", "leitura__valor", valor));
  return linha;
}

function listaRequisitos(doc, itens) {
  const ul = el(doc, "ul", "leitura__lista");
  for (const it of itens) {
    const li = el(doc, "li", "leitura__item");
    // Nome e código em elementos separados e o espaço vem do CSS (`gap`): assim
    // nenhum texto precisa ser concatenado com `+` ou com um template.
    li.append(el(doc, "span", "leitura__nome-requisito", it.nome === "" ? it.codigo : it.nome));
    if (it.nome !== "") li.append(el(doc, "span", "leitura__codigo", it.codigo));
    // Requisito removido do grafo não aparece pintado ao selecionar a
    // disciplina: o aviso explica o porquê.
    if (!it.noGrafo) li.append(el(doc, "span", "leitura__fora", "(fora do grafo)"));
    ul.append(li);
  }
  return ul;
}

function secaoSituacao(doc, situacao) {
  // Sem título de seção: a primeira linha do `dl` já se chama "Situação".
  const s = el(doc, "section", "leitura__secao");
  const dl = el(doc, "dl", "leitura__dados");
  // A linha de situação aparece SEMPRE (resposta 4 do usuário). As demais só
  // quando há o que dizer: "Média: —" não informa nada.
  dl.append(linhaDado(doc, "Situação", situacao.rotulo));
  if (situacao.media !== null) dl.append(linhaDado(doc, "Média", situacao.media));
  if (situacao.notaVs !== null) dl.append(linhaDado(doc, "Nota da VS", situacao.notaVs));
  if (situacao.dificuldade !== null) dl.append(linhaDado(doc, "Dificuldade", situacao.dificuldade.rotulo));
  s.append(dl);
  return s;
}

// Seções de texto: o texto vai num único nó com `white-space: pre-wrap` (CSS),
// que preserva as quebras de linha da string sem transformá-la em HTML.
function secaoTexto(doc, titulo, conteudo) {
  const s = secao(doc, titulo);
  s.append(el(doc, "div", "leitura__texto", conteudo));
  return s;
}

const TEXTOS = [
  ["ementa", "Ementa"],
  ["conteudo", "Conteúdo programático"],
  ["guiaDeEstudos", "Guia de estudos"],
  ["bibBasica", "Bibliografia básica"],
  ["bibComp", "Bibliografia complementar"],
];

// Refaz o conteúdo de `raiz` a partir da ficha de `core/leitura.js`.
//
// Ordem (resposta 2 do usuário): cabeçalho fixo (nome, meta) e, no corpo que
// rola, situação, requisitos, e os quatro textos.
//
// Seção de texto vazia é OCULTADA (resposta 1). Se as quatro estiverem vazias,
// uma linha só ("Sem ementa disponível."), para o popover não parecer quebrado.
export function preencherLeitura(doc, raiz, ficha) {
  const rolagemAnterior = corpos.get(raiz)?.scrollTop ?? 0;

  const cabecalho = el(doc, "header", "leitura__cabecalho");
  // Nome vazio num JSON importável: o código é o que sobra para identificar.
  const titulo = ficha.nome === "" ? ficha.codigo : ficha.nome;
  cabecalho.append(el(doc, "p", "leitura__meta", linhaMeta(ficha)));

  const corpo = el(doc, "div", "leitura__corpo");
  corpo.append(secaoSituacao(doc, ficha.situacao));

  const pre = secao(doc, "Pré-requisitos");
  if (ficha.pre.length === 0) pre.append(el(doc, "p", "leitura__vazio", "Nenhum."));
  else pre.append(listaRequisitos(doc, ficha.pre));
  corpo.append(pre);

  if (ficha.coDe.length > 0) {
    const s = secao(doc, "Cursar junto com");
    s.append(listaRequisitos(doc, ficha.coDe));
    corpo.append(s);
  }
  if (ficha.coPor.length > 0) {
    const s = secao(doc, "Exigida como co-requisito por");
    s.append(listaRequisitos(doc, ficha.coPor));
    corpo.append(s);
  }
  if (ficha.chMinima !== null) {
    const { exigida, atual } = ficha.chMinima;
    const s = secao(doc, "Carga horária mínima");
    s.append(el(doc, "p", "leitura__ch", `Exige ${exigida} h concluídas (você tem ${atual} h).`));
    corpo.append(s);
  }

  const comTexto = TEXTOS.filter(([campo]) => typeof ficha[campo] === "string" && ficha[campo] !== "");
  if (comTexto.length === 0) {
    corpo.append(el(doc, "p", "leitura__vazio", "Sem ementa disponível."));
  } else {
    for (const [campo, titulo2] of comTexto) corpo.append(secaoTexto(doc, titulo2, ficha[campo]));
  }

  raiz.setAttribute("aria-label", `Detalhes de ${titulo}`);
  raiz.replaceChildren(cabecalho, corpo);
  corpos.set(raiz, corpo);
  corpo.scrollTop = rolagemAnterior;
}

// ---------- painel da aba ----------

const LEGENDA = [
  ["pre", "Pré-requisitos (transitivos)"],
  ["dependente", "Dependentes (transitivos)"],
  ["co", "Co-requisitos (diretos)"],
];

// Instrução e legenda (textos aprovados na resposta 5). A cor da amostra vem do
// CSS, das mesmas variáveis do renderizador; a legenda também diz o significado
// em texto, para a cor não ser a única pista (daltonismo).
export function montarPainelVisualizar(doc) {
  const painel = el(doc, "div", "aba-visualizar");
  painel.append(el(doc, "p", "aba-visualizar__instrucao",
    "Toque numa disciplina para destacar seus requisitos e ver os detalhes."));
  const ul = el(doc, "ul", "aba-visualizar__legenda");
  for (const [tipo, rotulo] of LEGENDA) {
    const li = el(doc, "li", "aba-visualizar__item");
    const amostra = el(doc, "span", `aba-visualizar__amostra aba-visualizar__amostra--${tipo}`);
    amostra.setAttribute("aria-hidden", "true");
    li.append(amostra, el(doc, "span", "aba-visualizar__rotulo", rotulo));
    ul.append(li);
  }
  painel.append(ul);
  return painel;
}
