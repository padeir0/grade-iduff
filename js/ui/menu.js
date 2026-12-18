// ui/menu.js
// O menu inferior: janela sobreposta ao grafo (spec §5.1, §5.8) com alça (a barra
// de título), mini-barra, abas em estilo de folha de propriedades e um painel por
// aba. Este módulo só cuida da MOLDURA: o conteúdo de cada painel é de cada
// trilha (carregado por `abas.js`).
//
// Regras de decisão (limites de altura, clique × arrasto da alça, preferências)
// estão em `core/menu.js`, testadas; aqui se traduzem PointerEvents para elas.
//
// Alça:
//   clique / toque curto          expande ou recolhe
//   botão direito + arrastar      redimensiona
//   segurar (~500 ms) + arrastar  redimensiona (toque; usa `criarToqueLongo`)
//   teclado: Enter/Espaço alterna; setas ↑/↓ redimensionam
//
// O menu SOBREPÕE o grafo e não o redimensiona: o grafo sabe só a margem inferior
// (`grafo.definirMargemInferior`), usada para "ajustar à tela" e para o popover.

import {
  CHAVE_PREFERENCIAS, alturaInicial, limitarAltura, novaAlturaPorArrasto, alturaPorTecla,
  lerPreferencias, serializarPreferencias, criarAlca,
} from "../core/menu.js";
import { criarToqueLongo, passouDoLimiar, TOQUE_LONGO_TOLERANCIA } from "../core/gestos.js";

export { CHAVE_PREFERENCIAS };

// `abas`: [{ id, titulo }] na ordem de exibição.
// `preferencias`: { ler() -> string|null, escrever(texto) } ou null (tutorial, ou
// sem armazenamento). Qualquer método pode lançar: tudo em try/catch.
export function criarMenu({ raiz, abas, preferencias = null, janela = window, documento = document }) {
  const ouvintesAltura = new Set();
  const ouvintesAba = new Set();
  let aberto = false;
  let abaAtiva = null;
  let alturaDesejada = null; // altura pedida pelo usuário, antes de limitar à janela
  let alturaMedida = 0;

  function el(tag, classe, texto) {
    const e = documento.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  // ---------- DOM ----------

  const menu = el("div", "g-janela g-menu");
  menu.dataset.ui = "menu";
  menu.dataset.aberto = "false";

  const barra = el("div", "g-barra-titulo g-menu__barra");
  const alca = el("div", "g-menu__alca");
  alca.dataset.ui = "menu-alca";
  alca.setAttribute("role", "button");
  alca.tabIndex = 0;
  alca.setAttribute("aria-expanded", "false");
  alca.setAttribute("aria-label", "Menu");
  alca.title = "Clique para abrir ou recolher. Botão direito, ou segurar e arrastar, muda a altura.";
  const seta = el("span", "g-menu__seta");
  seta.setAttribute("aria-hidden", "true");
  const titulo = el("span", "g-menu__titulo", "Grade UFF");
  alca.append(seta, titulo);
  const minibarra = el("div", "g-menu__minibarra");
  minibarra.dataset.ui = "minibarra";
  minibarra.setAttribute("role", "toolbar");
  minibarra.setAttribute("aria-label", "Ações rápidas");
  barra.append(alca, minibarra);

  const corpo = el("div", "g-menu__corpo");
  const listaAbas = el("div", "g-menu__abas");
  listaAbas.dataset.ui = "menu-abas";
  listaAbas.setAttribute("role", "tablist");
  const paineis = el("div", "g-menu__paineis");

  const botoesAba = new Map();
  const paineisAba = new Map();
  for (const { id, titulo: rotulo } of abas) {
    const b=el("button","g-menu__aba",rotulo);
    b.type="button"; b.dataset.ui=`aba-${id}`;
    b.setAttribute("role","tab"); b.id=`g-aba-${id}`;
    b.setAttribute("aria-controls",`g-painel-${id}`);
    b.addEventListener("click",()=>selecionarAba(id));
    const p=el("div","g-menu__painel");
    p.id=`g-painel-${id}`; p.dataset.ui=`painel-${id}`;
    p.setAttribute("role","tabpanel"); p.setAttribute("aria-labelledby",b.id); p.hidden=true;
    listaAbas.append(b); paineis.append(p);
    botoesAba.set(id,b); paineisAba.set(id,p);
  }
  corpo.append(listaAbas,paineis);
  menu.append(barra,corpo); raiz.append(menu);
  try { alturaDesejada=lerPreferencias(preferencias?.ler()); } catch {}
  const alturaJanela=()=>janela.innerHeight;
  const alturaExpandida=()=>limitarAltura(alturaDesejada,alturaJanela());
  function medir() {
    const h=menu.getBoundingClientRect().height;
    if(h===alturaMedida)return;
    alturaMedida=h;
    for(const cb of [...ouvintesAltura]) cb(h);
  }
  function atualizar() {
    menu.dataset.aberto=String(aberto);
    alca.setAttribute("aria-expanded",String(aberto));
    menu.style.height=aberto?`${alturaExpandida()}px`:"auto";
    medir();
  }
  function abrir(){aberto=true; atualizar();}
  function recolher(){aberto=false; atualizar();}
  function alternar(){aberto?recolher():abrir();}
  function selecionarAba(id) {
    if(!botoesAba.has(id)||abaAtiva===id)return;
    const antes=abaAtiva; abaAtiva=id;
    for(const [chave,b] of botoesAba){
      b.setAttribute("aria-selected",String(chave===id));
      paineisAba.get(chave).hidden=chave!==id;
    }
    for(const cb of [...ouvintesAba])cb(id,antes);
  }
  function salvarAltura(h) {
    alturaDesejada=h; abrir();
    try{preferencias?.escrever(serializarPreferencias(h));}catch{}
  }
  const gesto=criarAlca({passouDoLimiar,aoAlternar:alternar,
    aoRedimensionar:(h,y0,y)=>salvarAltura(novaAlturaPorArrasto({alturaInicial:h,yInicial:y0,yAtual:y,alturaJanela:alturaJanela()}))});
  let idPonteiro=null;
  const longo=criarToqueLongo({aoDisparar:()=>gesto.longo(idPonteiro),tolerancia:TOQUE_LONGO_TOLERANCIA});
  alca.addEventListener("pointerdown",ev=>{
    if(ev.button!==0&&ev.button!==2)return;
    if (ev.pointerType === "touch" && idPonteiro !== null && ev.pointerId !== idPonteiro) {
      const anterior = idPonteiro;
      longo.cancelar(); idPonteiro = null; gesto.cancelar(anterior);
      if (alca.hasPointerCapture(anterior)) alca.releasePointerCapture(anterior);
      return;
    }
    if(!gesto.iniciar({id:ev.pointerId,x:ev.clientX,y:ev.clientY,altura:alturaExpandida(),secundario:ev.button===2}))return;
    idPonteiro=ev.pointerId;
    if(ev.pointerType==="touch"&&ev.button===0)longo.iniciar(ev.clientX,ev.clientY);
    try{alca.setPointerCapture(ev.pointerId);}catch{}
    ev.preventDefault();
  });
  alca.addEventListener("pointermove",ev=>{
    if(ev.pointerId!==idPonteiro)return;
    longo.mover(ev.clientX,ev.clientY); gesto.mover(ev.pointerId,ev.clientX,ev.clientY);
  });
  function finalizar(ev,cancelado){
    if(ev.pointerId!==idPonteiro)return;
    longo.cancelar(); idPonteiro=null;
    if(cancelado)gesto.cancelar(ev.pointerId);else gesto.terminar(ev.pointerId);
  }
  alca.addEventListener("pointerup",ev=>finalizar(ev,false));
  alca.addEventListener("pointercancel",ev=>finalizar(ev,true));
  alca.addEventListener("lostpointercapture",ev=>finalizar(ev,true));
  alca.addEventListener("contextmenu",ev=>ev.preventDefault());
  alca.addEventListener("keydown",ev=>{
    if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();alternar();}
    else if(ev.key==="ArrowUp"||ev.key==="ArrowDown"){ev.preventDefault();salvarAltura(alturaPorTecla(alturaExpandida(),ev.key,alturaJanela()));}
  });
  janela.addEventListener("resize",atualizar);
  if(janela.ResizeObserver) new janela.ResizeObserver(medir).observe(menu);
  if(abas.length)selecionarAba(abas[0].id);
  atualizar();
  function assinar(set,cb){set.add(cb);return ()=>set.delete(cb);}
  return {elemento:menu,minibarra,painel:id=>paineisAba.get(id),abrir,recolher,alternar,selecionarAba,
    get aberto(){return aberto;}, get altura(){return alturaMedida;}, get abaAtiva(){return abaAtiva;},
    aoMudarAltura:cb=>assinar(ouvintesAltura,cb),aoMudarAba:cb=>assinar(ouvintesAba,cb)};
}
