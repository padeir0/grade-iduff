// ui/popover.js
// `app.popover.ancorar({ codigo, conteudo, aoFechar })`: coloca o `conteudo` (um
// HTMLElement das abas Visualizar e Editar) numa janelinha ao lado do nó, em
// espaço de TELA (não escala com o zoom), ou como painel na parte de baixo em
// janela estreita (spec §5.6). A geometria é de `core/menu-popover.js`; aqui só
// se mede e se aplica.
//
// Só há um popover por vez: ancorar outro fecha o anterior (chamando o
// `aoFechar` dele), porque dois popovers abertos disputariam o mesmo nó.
//
// Fecha com Esc, com `pointerdown` fora dele, ao trocar de aba e quando a grade
// é substituída, ou no Editar quando a ação é desfeita (evita formulário
// obsoleto). No Visualizar, o controlador atualiza a ficha. Quem abriu é avisado por `aoFechar`, uma vez.

import { calcularPopover } from "../core/menu-popover.js";
import { PRIORIDADE_POPOVER } from "../core/menu-esc.js";

// Origens de `estado.aoMudar` que invalidam o conteúdo de um popover aberto.
const ORIGENS_QUE_FECHAM = new Set(["abrir", "limpar"]);

export function criarPopover({ grafo, menu, estado, pilhaEsc, janela = window, documento = document }) {
  let atual = null;

  function ancorar({ codigo, titulo = codigo, conteudo, aoFechar } = {}) {
    if (!conteudo || typeof conteudo !== "object" || conteudo.nodeType !== 1) {
      throw new TypeError("`conteudo` deve ser um HTMLElement");
    }
    if (atual) atual.fechar();

    const el = documento.createElement("div");
    el.className = "g-janela g-popover";
    el.dataset.ui = "popover";
    el.dataset.codigo = String(codigo);
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", String(titulo || codigo));
    const focoAnterior = documento.activeElement;
    const barra = documento.createElement("div");
    barra.className = "g-popover__barra g-barra-titulo";
    const fechar = documento.createElement("button");
    fechar.type = "button";
    fechar.className = "g-botao g-popover__fechar";
    fechar.dataset.ui = "fechar-popover";
    fechar.textContent = "×";
    fechar.setAttribute("aria-label", "Fechar janela da disciplina");
    const nome = documento.createElement("h2");
    nome.className = "g-popover__titulo";
    nome.textContent = titulo || codigo;
    barra.append(nome, fechar);
    el.append(barra, conteudo);
    grafo.camadas.tela.append(el);

    let primeira = true;
    let fechado = false;
    let quadro = 0;
    const limpezas = [];

    // Mede o nó e o conteúdo e aplica a caixa calculada.
    function posicionar() {
      if (fechado) return;
      const r = grafo.retanguloDoNo(codigo);
      const larguraJanela = janela.innerWidth;
      const alturaJanela = janela.innerHeight;
      let no;
      if (r) {
        no = { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
      } else if (primeira) {
        // Nó ainda não desenhado quando se ancora: centro da janela, sem fechar
        // na cara de quem acabou de abrir.
        no = { x0: larguraJanela / 2, y0: alturaJanela / 2, x1: larguraJanela / 2, y1: alturaJanela / 2 };
      } else {
        // O nó saiu do grafo (removido, grade trocada): não há mais a que ancorar.
        handle.fechar();
        return;
      }
      primeira = false;
      const caixa = calcularPopover({
        no,
        janela: { largura: larguraJanela, altura: alturaJanela },
        margemInferior: menu.altura,
        // A altura de um texto depende da largura: aplica a largura, libera a
        // altura e lê o tamanho natural.
        medir: (largura) => {
          el.style.width = `${largura}px`;
          el.style.maxHeight = "none";
          el.style.height = "auto";
          return el.offsetHeight;
        },
      });
      el.classList.toggle("g-popover--painel", caixa.modo === "painel");
      el.dataset.modo = caixa.modo;
      el.dataset.lado = caixa.lado;
      el.style.width = `${caixa.largura}px`;
      el.style.left=`${caixa.esquerda}px`;
      el.style.top=`${caixa.topo}px`;
      el.style.height=`${caixa.altura}px`;
      el.style.maxHeight=`${caixa.alturaMax}px`;
    }
    function atualizar(){
      if(fechado||quadro)return;
      quadro=janela.requestAnimationFrame(()=>{
        quadro=0; posicionar();
      });
    }
    const handle={
      fechar(){
        if(fechado)return;
        fechado=true;
        if(quadro)janela.cancelAnimationFrame(quadro);
        for(const limpar of limpezas)limpar();
        const devolverFoco = el.contains(documento.activeElement);
        el.remove();
        if (devolverFoco && focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
        if(atual===handle)atual=null;
        aoFechar?.();
      },atualizar,
    };
    atual=handle;
    fechar.addEventListener("click", handle.fechar);
    function fora(ev){if(!el.contains(ev.target))handle.fechar();}
    documento.addEventListener("pointerdown",fora,true);
    limpezas.push(()=>documento.removeEventListener("pointerdown",fora,true));
    limpezas.push(pilhaEsc.registrar(PRIORIDADE_POPOVER,handle.fechar));
    limpezas.push(menu.aoMudarAba(handle.fechar),menu.aoMudarAltura(atualizar),grafo.aoMudarViewport(atualizar),grafo.aoRenderizar(atualizar));
    limpezas.push(estado.aoMudar(ev=>{
      const edicaoObsoleta = (ev.origem === "desfazer" || ev.origem === "refazer")
        && grafo.elemento.getAttribute("data-modo") === "editar";
      if(ORIGENS_QUE_FECHAM.has(ev.origem) || edicaoObsoleta)handle.fechar();
      else if(ev.origem!=="persistencia")atualizar();
    }));
    janela.addEventListener("resize",atualizar);
    limpezas.push(()=>janela.removeEventListener("resize",atualizar));
    posicionar();
    return handle;
  }
  return {ancorar};
}
