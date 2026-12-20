// ui/grafo-desenho.js
// Criação e atualização dos elementos DOM de UM nó e de UMA aresta. Quem decide
// QUAIS nós e arestas criar, mudar ou remover é `grafo.js` (com as assinaturas
// de `core/apresentacao.js`); aqui só se sabe montar e atualizar cada peça.
//
// Segurança: todo texto vindo da grade (nome, nota, período) entra por
// `textContent`, nunca por `innerHTML` (o JSON importado não é confiável).
// Atributos recebem valores por `setAttribute`/`style.setProperty`, nunca por
// concatenação de HTML.

import { LADO_NO, ESPESSURA_ARESTA } from "../core/rota.js";
import {
  ALFA_CONCLUIDA, COR_CONCLUIDA, SETA_COMPRIMENTO, caminhoSvg, pontosDoPoligono,
  recuarFinal, trianguloDaSeta, caminhoDaPorta,
} from "../core/apresentacao.js";

const SVG_NS = "http://www.w3.org/2000/svg";

// Contorno escuro fino (spec §5.9): 1 unidade de cada lado da linha, para a
// aresta se separar do fundo verde-azulado e das cores pastel dos nós.
const FOLGA_CONTORNO = 1;
const COR_CONTORNO = "#000000";
const OPACIDADE_CONTORNO = 0.6;

function el(documento, tag, classe, pai) {
  const e = documento.createElement(tag);
  if (classe) e.className = classe;
  if (pai) pai.appendChild(e);
  return e;
}

function svg(documento, tag, classe, pai) {
  const e = documento.createElementNS(SVG_NS, tag);
  if (classe) e.setAttribute("class", classe);
  if (pai) pai.appendChild(e);
  return e;
}

// ---------- nó ----------

// Cria o elemento de um nó ainda vazio e devolve também as referências às
// partes que mudam, para a atualização não precisar procurar nada.
export function criarElementoNo(documento, codigo) {
  const raiz = el(documento, "div", "no");
  raiz.setAttribute("data-ui", "no");
  raiz.setAttribute("data-codigo", codigo);
  raiz.style.width = `${LADO_NO}px`;
  raiz.style.height = `${LADO_NO}px`;
  // Camada "inativa" da disciplina concluída: sempre presente, mostrada só com
  // `.no--concluida`. Fica ABAIXO do conteúdo (z-index no CSS), por isso o
  // texto continua nítido; a cor do texto já foi calculada sobre o fundo
  // misturado com ela (`modeloDoNo`).
  const camada = el(documento, "div", "no__concluida", raiz);
  camada.style.background = COR_CONCLUIDA;
  camada.style.opacity = String(ALFA_CONCLUIDA);
  const cabecalho = el(documento, "div", "no__cabecalho", raiz);
  const periodo = el(documento, "span", "no__periodo", cabecalho);
  const aviso = el(documento, "span", "no__aviso", cabecalho);
  aviso.textContent = "!";
  aviso.setAttribute("aria-label", "Pré-requisito direto ou transitivo fora do grafo");
  aviso.setAttribute("title", "Pré-requisito direto ou transitivo fora do grafo");
  const nome = el(documento, "span", "no__nome", raiz);
  const rodape = el(documento, "div", "no__rodape", raiz);
  const pontos = el(documento, "span", "no__pontos", rodape);
  const nota = el(documento, "span", "no__nota", rodape);
  return { raiz, periodo, nome, pontos, nota, aviso };
}

export function posicionarNo(partes, x, y) {
  // Canto superior esquerdo = centro - metade do lado. `translate` e não
  // `left/top`: mover um nó no arrasto não força relayout do resto.
  partes.raiz.style.transform = `translate(${x - LADO_NO / 2}px, ${y - LADO_NO / 2}px)`;
}

export function atualizarConteudoNo(documento, partes, m) {
  const { raiz } = partes;
  raiz.setAttribute("data-tipo", m.tipo);
  raiz.style.background = m.cor;
  raiz.style.color = m.corTexto;
  partes.periodo.textContent = m.periodo;
  partes.nome.textContent = m.nome;
  partes.nota.textContent = m.nota;
  // Pontinhos: recria os filhos só quando o conteúdo do nó muda (raro).
  while (partes.pontos.firstChild) partes.pontos.removeChild(partes.pontos.firstChild);
  for (let i = 0; i < m.pontos; i++) el(documento, "i", "no__ponto", partes.pontos);
  setClasse(raiz, "no--concluida", m.concluida);
  setClasse(raiz, "no--pre-oculto", m.preOculto);
}

export function setClasse(elemento, classe, ligada) {
  if (ligada) elemento.classList.add(classe);
  else elemento.classList.remove(classe);
}

// ---------- aresta ----------

// <g class="aresta aresta--pre|co" data-filho data-mae> com, de baixo para cima:
// contorno, linha, [seta com contorno] e a área de clique invisível. A área
// existe sempre; o CSS só a torna clicável no modo Editar (`data-modo`).
export function criarElementoAresta(documento, rota) {
  const g = svg(documento, "g", `aresta aresta--${rota.tipo}`);
  g.setAttribute("data-filho", rota.filho);
  g.setAttribute("data-mae", rota.mae);
  const contorno = svg(documento, "path", "aresta__contorno", g);
  const linha = svg(documento, "path", "aresta__linha", g);
  let setaContorno = null;
  let seta = null;
  if (rota.tipo === "pre") {
    setaContorno = svg(documento, "polygon", "aresta__seta-contorno", g);
    seta = svg(documento, "polygon", "aresta__seta", g);
  }
  const area = svg(documento, "path", "aresta__area", g);
  for (const caminho of [contorno, linha, area, setaContorno, seta]) {
    if (!caminho) continue;
    // Cantos vivos (I1: quinas de 90°, sem arredondar).
    caminho.setAttribute("stroke-linejoin", "miter");
    caminho.setAttribute("stroke-miterlimit", "10");
  }
  for (const p of [contorno, linha, area]) p.setAttribute("fill", "none");
  contorno.setAttribute("stroke", COR_CONTORNO);
  contorno.setAttribute("stroke-opacity", String(OPACIDADE_CONTORNO));
  contorno.setAttribute("stroke-width", String(ESPESSURA_ARESTA + 2 * FOLGA_CONTORNO));
  linha.setAttribute("stroke-width", String(ESPESSURA_ARESTA));
  if (seta) {
    seta.setAttribute("stroke", "none");
    setaContorno.setAttribute("fill", COR_CONTORNO);
    setaContorno.setAttribute("fill-opacity", String(OPACIDADE_CONTORNO));
    setaContorno.setAttribute("stroke", COR_CONTORNO);
    setaContorno.setAttribute("stroke-opacity", String(OPACIDADE_CONTORNO));
    setaContorno.setAttribute("stroke-width", String(2 * FOLGA_CONTORNO));
  }
  // As portas usam a mesma classe e destaque da aresta, mas vivem em SVG
  // separado, acima do bisel dos nós e abaixo das ferramentas de edição.
  const portas = svg(documento, "g", `aresta aresta--${rota.tipo} aresta__portas`);
  const portaContorno = svg(documento, "path", "aresta__porta-contorno", portas);
  const portaLinha = svg(documento, "path", "aresta__porta-linha", portas);
  for (const p of [portaContorno, portaLinha]) p.setAttribute("fill", "none");
  portaContorno.setAttribute("stroke", COR_CONTORNO);
  portaContorno.setAttribute("stroke-opacity", String(OPACIDADE_CONTORNO));
  portaContorno.setAttribute("stroke-width", String(ESPESSURA_ARESTA + 2 * FOLGA_CONTORNO));
  portaLinha.setAttribute("stroke-width", String(ESPESSURA_ARESTA));
  return { raiz: g, contorno, linha, seta, setaContorno, area, portas, portaContorno, portaLinha };
}

// Escreve a geometria e a cor. `cor` é a do filho (I4).
export function atualizarAresta(partes, rota, cor) {
  const { pontos } = rota;
  // A linha do pré-requisito termina na base da seta: ver `recuarFinal`.
  const comSeta = partes.seta !== null;
  const corpo = comSeta ? recuarFinal(pontos, SETA_COMPRIMENTO) : pontos;
  const d = caminhoSvg(corpo);
  partes.contorno.setAttribute("d", d);
  partes.linha.setAttribute("d", d);
  // A área de clique cobre a rota inteira, inclusive o trecho da seta.
  partes.area.setAttribute("d", caminhoSvg(pontos));
  partes.linha.setAttribute("stroke", cor);
  const portas = (comSeta ? [rota.contatoMae] : [rota.contatoMae, rota.contatoFilho]).map(caminhoDaPorta).join(" ");
  partes.portaContorno.setAttribute("d", portas);
  partes.portaLinha.setAttribute("d", portas);
  partes.portaLinha.setAttribute("stroke", cor);
  if (comSeta) {
    const triangulo = trianguloDaSeta(pontos);
    const poligono = triangulo ? pontosDoPoligono(triangulo) : "";
    partes.seta.setAttribute("points", poligono);
    partes.setaContorno.setAttribute("points", poligono);
    partes.seta.setAttribute("fill", cor);
  }
}
