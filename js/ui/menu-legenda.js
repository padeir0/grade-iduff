// ui/menu-legenda.js
// Janela da legenda (decisão T06-D2: botão na mini-barra, em vez de um quadro
// fixo que gastaria tela no celular). Não é modal: o usuário a deixa aberta
// enquanto mexe no grafo. Fecha pelo botão da mini-barra, pelo [x] e por `Esc`.
//
// As cores de destaque vêm das variáveis de css/grafo.css (trilha do renderizador)
// com fallback, para a legenda e o desenho concordarem sempre que o CSS dela
// existir.

import { PRIORIDADE_LEGENDA } from "../core/menu-esc.js";

const NS = "http://www.w3.org/2000/svg";
const MARGEM = 8; // px entre a janela e o menu

// Fallbacks só para quando css/grafo.css não define a variável.
const DESTAQUES = [
  { variavel: "--g-destaque-pre", padrao: "#1e50c8", texto: "Azul: pré-requisitos (diretos e indiretos) da disciplina selecionada." },
  { variavel: "--g-destaque-dependente", padrao: "#d02020", texto: "Vermelho: disciplinas que dependem dela, direta ou indiretamente." },
  { variavel: "--g-destaque-co", padrao: "#f0a000", texto: "Âmbar: co-requisitos dela, nos dois sentidos." },
];

export function criarLegenda({ raiz, menu, pilhaEsc, documento = document }) {
  const ouvintes = new Set();
  let aberta = false;
  let removerEsc = null;

  function el(tag, classe, texto) {
    const e = documento.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function amostraDeLinha(co) {
    const svg = documento.createElementNS(NS, "svg");
    svg.setAttribute("class", `g-legenda__amostra${co ? " g-legenda__amostra--co" : ""}`);
    svg.setAttribute("viewBox", "0 0 56 14");
    svg.setAttribute("aria-hidden", "true");
    const linha = documento.createElementNS(NS, "line");
    linha.setAttribute("x1", "2");
    linha.setAttribute("y1", "7");
    linha.setAttribute("x2", co ? "54" : "44");
    linha.setAttribute("y2", "7");
    if (co) linha.setAttribute("stroke-dasharray", "7 5");
    svg.append(linha);
    if (!co) {
      // Seta na ponta do filho: só o pré-requisito tem (spec §5.4).
      const seta = documento.createElementNS(NS, "polygon");
      seta.setAttribute("points", "42,1 54,7 42,13");
      svg.append(seta);
    }
    return svg;
  }

  const janela = el("div", "g-janela g-legenda");
  janela.dataset.ui = "legenda";
  janela.hidden = true;
  janela.setAttribute("role", "dialog");
  janela.setAttribute("aria-label", "Legenda");

  const barra = el("div", "g-barra-titulo");
  const titulo = el("span", "g-caixa-mensagem__titulo", "Legenda");
  const x = el("button", "g-botao g-botao--icone", "×");
  x.type = "button";
  x.setAttribute("aria-label", "Fechar legenda");
  x.addEventListener("click", () => fechar());
  barra.append(titulo, x);

  const corpo = el("div", "g-legenda__corpo g-sulcado");
  const linhas = el("ul", "g-legenda__lista");
  const itemPre = el("li", "g-legenda__item");
  itemPre.append(amostraDeLinha(false), el("span", "", "Pré-requisito. A seta aponta para a disciplina que o exige."));
  const itemCo = el("li", "g-legenda__item");
  itemCo.append(amostraDeLinha(true), el("span", "", "Co-requisito: cursar junto."));
  const itemOculto = el("li", "g-legenda__item");
  itemOculto.append(el("strong", "", "!"), el("span", "", "Existe pré-requisito direto ou transitivo fora do grafo."));
  const itemRecomendada = el("li", "g-legenda__item");
  itemRecomendada.append(el("strong", "", "◆"),el("span","","Disciplina recomendada para o próximo período (planejamento)."));
  linhas.append(itemPre, itemCo, itemOculto, itemRecomendada);
  for(const {variavel,padrao,texto} of DESTAQUES){
    const li=el("li","g-legenda__item");
    const amostra=el("span","g-legenda__cor");
    amostra.style.background=`var(${variavel},${padrao})`;
    li.append(amostra,el("span","",texto)); linhas.append(li);
  }
  corpo.append(linhas); janela.append(barra,corpo); raiz.append(janela);
  function posicionar(){janela.style.bottom=`${menu.altura+MARGEM}px`;}
  function mudar(valor){
    if(aberta===valor)return;
    aberta=valor; janela.hidden=!valor;
    if(valor){posicionar();removerEsc=pilhaEsc.registrar(PRIORIDADE_LEGENDA,fechar);}
    else{removerEsc?.();removerEsc=null;}
    for(const cb of [...ouvintes])cb(aberta);
  }
  function fechar(){mudar(false);}
  menu.aoMudarAltura(posicionar);
  return {alternar:()=>mudar(!aberta),fechar,get aberta(){return aberta;},aoMudar(cb){ouvintes.add(cb);return ()=>ouvintes.delete(cb);}};
}
