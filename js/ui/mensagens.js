// ui/mensagens.js
// Caixas de mensagem no estilo do Windows 98 (spec §5.9) e o aviso discreto.
//
//   mostrar({ nivel, titulo, linhas }) -> { fechar() }    caixa modal com [OK]
//   confirmar({ titulo, texto, rotuloSim, rotuloNao })    -> Promise<boolean>
//   discreto(texto)                                       aviso que some sozinho
//
// Todo texto vai por `textContent`: mensagens trazem trechos do JSON importado
// (nome de disciplina, caminho de campo), que é conteúdo NÃO confiável.
//
// As caixas são MODAIS (um fundo cobre a tela, o foco fica preso nelas) porque o
// que dizem (erro de conversão, "limpar tudo?") deve ser lido antes de qualquer
// outra ação. Empilham-se: a mais nova fica por cima e é a primeira a fechar com
// `Esc` (prioridade na pilha do `core/menu-esc.js`).

import { PRIORIDADE_MENSAGEM } from "../core/menu-esc.js";

export const TEMPO_AVISO_MS = 6000;
export const MAX_AVISOS = 3;

const TITULO_PADRAO = { erro: "Erro", aviso: "Aviso", info: "Informação" };
const SIMBOLO = { erro: "X", aviso: "!", info: "i" };
const FOCAVEIS = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

let contador = 0;

export function criarMensagens({ raiz, pilhaEsc, documento = document, janela = window }) {
  const abertas = new Set();

  function el(tag, classe, texto) {
    const e = documento.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  const avisos = el("div", "g-avisos");
  avisos.dataset.ui = "avisos";
  avisos.setAttribute("aria-live", "polite");
  raiz.append(avisos);

  // Monta a caixa e devolve { fechar(valor) }. `valorEsc` é o que o Esc e o [x]
  // resolvem (undefined em `mostrar`, false em `confirmar`).
  function abrirCaixa({ nivel, titulo, paragrafos, botoes, valorEsc, aoFechar }) {
    const id = ++contador;
    const anterior = documento.activeElement;

    const fundo = el("div", "g-mensagem-fundo");
    fundo.dataset.ui = "mensagem-fundo";
    const caixa = el("div", `g-janela g-caixa-mensagem g-caixa-mensagem--${nivel}`);
    caixa.dataset.ui = "mensagem";
    caixa.dataset.nivel = nivel;
    caixa.setAttribute("role", nivel === "erro" ? "alertdialog" : "dialog");
    caixa.setAttribute("aria-modal", "true");
    caixa.setAttribute("aria-labelledby", `g-msg-titulo-${id}`);
    caixa.setAttribute("aria-describedby", `g-msg-texto-${id}`);

    const barra = el("div", "g-barra-titulo");
    const tituloEl = el("span", "g-caixa-mensagem__titulo", titulo);
    tituloEl.id = `g-msg-titulo-${id}`;
    const x = el("button", "g-botao g-botao--icone", "×");
    x.type = "button";
    x.setAttribute("aria-label", "Fechar");
    barra.append(tituloEl, x);

    const corpo = el("div", "g-caixa-mensagem__corpo");
    const icone = el("div", `g-caixa-mensagem__icone g-caixa-mensagem__icone--${nivel}`, SIMBOLO[nivel]);
    icone.setAttribute("aria-hidden", "true");
    const texto = el("div", "g-caixa-mensagem__texto");
    texto.id = `g-msg-texto-${id}`;
    for (const p of paragrafos) texto.append(el("p", "", p));
    corpo.append(icone, texto);

    const rodape = el("div", "g-caixa-mensagem__botoes");
    let fechado=false;
    let removerEsc;
    const foco=()=>[...caixa.querySelectorAll(FOCAVEIS)];
    function fechar(valor=valorEsc){
      if(fechado)return;
      fechado=true; removerEsc?.();
      documento.removeEventListener("keydown",teclar,true);
      fundo.remove(); abertas.delete(handle);
      const topo=[...abertas].at(-1);
      if(topo)topo.focar(); else anterior?.focus?.();
      aoFechar?.(valor);
    }
    function teclar(ev){
      if([...abertas].at(-1)!==handle)return;
      if(ev.key==="Escape"){ev.preventDefault();ev.stopImmediatePropagation();fechar();return;}
      if(ev.key!=="Tab")return;
      const fs=foco(), i=fs.indexOf(documento.activeElement);
      if(i<0||(!ev.shiftKey&&i===fs.length-1)||(ev.shiftKey&&i===0)){
        ev.preventDefault();fs[ev.shiftKey?fs.length-1:0]?.focus();
      }
    }
    for(const {rotulo,valor} of botoes){
      const b=el("button","g-botao",rotulo);b.type="button";
      b.addEventListener("click",()=>fechar(valor));rodape.append(b);
    }
    x.addEventListener("click",()=>fechar());
    caixa.append(barra,corpo,rodape); fundo.append(caixa); raiz.append(fundo);
    const handle={fechar,focar:()=>rodape.querySelector("button")?.focus()};
    abertas.add(handle); removerEsc=pilhaEsc.registrar(PRIORIDADE_MENSAGEM,()=>fechar());
    documento.addEventListener("keydown",teclar,true);
    handle.focar();
    return handle;
  }
  function mostrar({nivel="info",titulo,linhas=[]}){
    if(!(nivel in TITULO_PADRAO))nivel="info";
    return abrirCaixa({nivel,titulo:titulo??TITULO_PADRAO[nivel],paragrafos:linhas.map(String),botoes:[{rotulo:"OK",valor:undefined}]});
  }
  function confirmar({titulo,texto,rotuloSim="Sim",rotuloNao="Não"}){
    return new Promise(resolver=>abrirCaixa({nivel:"aviso",titulo,paragrafos:[texto],valorEsc:false,
      botoes:[{rotulo:rotuloNao,valor:false},{rotulo:rotuloSim,valor:true}],aoFechar:resolver}));
  }
  function discreto(texto){
    const b=el("button","g-janela g-aviso",texto);b.type="button";
    const timer=janela.setTimeout(()=>b.remove(),TEMPO_AVISO_MS);
    b.addEventListener("click",()=>{janela.clearTimeout(timer);b.remove();});
    avisos.append(b);
    while(avisos.children.length>MAX_AVISOS)avisos.firstElementChild.remove();
  }
  return {mostrar,confirmar,discreto,get abertas(){return abertas.size;}};
}
