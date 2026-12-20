// ui/aba-importar.js (trilha 07)
// Aba "Importar/Exportar" (spec §5.8): grades embutidas, importar arquivo
// (seleção e arrastar-e-soltar), exportar/copiar JSON, atualizar ementas e
// limpar tudo. Só orquestra: a pipeline está em `carregar.js`, as regras e os
// textos em `core/importacao*.js`.
//
// Contrato [abas]: `criarAba(app)` -> { id, titulo, painel, aoAtivar, aoDesativar }.
// Extra (aditivo): `pronta`, Promise que resolve quando a lista de grades
// embutidas terminou de carregar (com sucesso ou não); o tutorial pode aguardá-la
// antes de ancorar um balão em `grade-embutida`.

import { carregarEmbutida, carregarArquivo, carregarHistorico, atualizarEmentas } from "../carregar.js";
import { listarGradesEmbutidas } from "../dados.js";
import { agruparGrades } from "../core/catalogo.js";
import { nomeArquivo, serializar } from "../core/schema.js";
import {
  CONFIRMACAO_LIMPAR_TUDO, TIPOS_ARQUIVO, caixaFalhaCopiar, caixaFalhaExportar, caixaMuitoGrande,
  detectarTipo, excedeLimite, LIMITE_BYTES, formatarTamanho, textoDoErro,
} from "../core/importacao.js";
import { el } from "./aba-importar-dom.js";
import { escolherTipoArquivo } from "./aba-importar-modal.js";

// Quantos bytes do arquivo soltos na página bastam para sugerir o tipo no modal:
// `%PDF-` e o primeiro `{` estão no começo.
const BYTES_PARA_SUGERIR = 4096;

export function criarAba(app) {
  let ocupado = false;
  let desligarEstado = null;
  let desligarAltura = null;
  let modalAberto = null;

  // ---------- elementos ----------

  const estadoLista = el("p", { class: "aba-importar__nota", role: "status" }, "Carregando a lista de grades…");
  const lista = el("div", { class: "aba-importar__grades", "data-ui": "grades-embutidas", role:"group", "aria-label":"Campi" });
  const botaoRecarregar = el("button", { type: "button", class: "g-botao aba-importar__botao", hidden: true }, "Tentar de novo");

  const entrada = el("input", {
    type: "file", class: "g-campo aba-importar__arquivo", "data-ui": "importar-arquivo",
    accept: ".json,.pdf,application/json,application/pdf", "aria-label": "Escolher arquivo .json ou .pdf",
  });

  const entradaHistorico = el("input", {
    type:"file", class:"g-campo aba-importar__arquivo", "data-ui":"importar-historico",
    accept:".pdf,application/pdf", "aria-label":"Escolher histórico escolar PDF",
  });
  const secaoHistorico = el("section",{class:"aba-importar__secao","data-ui":"secao-historico"},
    el("h3",{class:"aba-importar__titulo"},"Importar histórico escolar"),
    el("p",{class:"aba-importar__nota"},"Abra primeiro a grade do mesmo currículo. O PDF atualiza apenas as notas e conclusões; fica no navegador."),
    entradaHistorico);

  const botaoExportar = el("button", { type: "button", class: "g-botao aba-importar__botao", "data-ui": "exportar-json" }, "Exportar JSON");
  const botaoCopiar = el("button", { type: "button", class: "g-botao aba-importar__botao", "data-ui": "copiar-json" }, "Copiar JSON");
  const botaoAtualizar = el("button", { type: "button", class: "g-botao aba-importar__botao", "data-ui": "atualizar-ementas" }, "Atualizar ementas");
  const botaoLimpar = el("button", { type: "button", class: "g-botao aba-importar__botao aba-importar__botao--perigo", "data-ui": "limpar-tudo" }, "Limpar tudo");
  const status = el("p", { class: "aba-importar__nota", role: "status", "aria-live": "polite" });

  const secao = (titulo, ...filhos) => el("section", { class: "aba-importar__secao" }, el("h3", { class: "aba-importar__titulo" }, titulo), ...filhos);

  const painel = el("div", { class: "aba-importar" },
    secao("Grades embutidas", estadoLista, lista, botaoRecarregar),
    secao("Importar arquivo",
      el("p", { class: "aba-importar__nota" },
        `Envie o .json de uma grade ou o PDF da Matriz Curricular do IdUFF (até ${formatarTamanho(LIMITE_BYTES)}). `,
        "Você também pode arrastar o arquivo para cá. O PDF não sai do seu navegador."),
      entrada),
    secaoHistorico,
    secao("Exportar",
      el("div", { class: "aba-importar__linha" }, botaoExportar, botaoCopiar)),
    secao("Dados",el("div",{class:"aba-importar__linha"},botaoAtualizar,botaoLimpar)),
    status);
  const soltar=el("div",{class:"aba-importar__soltar","aria-hidden":"true"},"Solte o arquivo para importar");
  document.body.append(soltar);
  let ativo=false;
  let geracao=0;
  let botoesGrade=[];
  const menus = [];
  let aberto = null;
  function fecharCatalogo({ restaurarFoco = false } = {}) {
    if (!aberto) return;
    const { botao, cursos } = aberto;
    aberto = null;
    botao.setAttribute("aria-expanded","false");
    cursos.remove();
    if (restaurarFoco) botao.focus({preventScroll:true});
  }
  function posicionarCatalogo() {
    if (!aberto) return;
    const {botao,cursos}=aberto, r=botao.getBoundingClientRect();
    const area=painel.closest(".g-menu__painel").getBoundingClientRect();
    if (!r.height || r.bottom <= 0 || r.top >= innerHeight || r.bottom <= area.top || r.top >= area.bottom) { fecharCatalogo(); return; }
    const largura=Math.min(Math.max(r.width,280),innerWidth-12);
    const baixo=innerHeight-r.bottom-6, cima=r.top-6;
    const altura=Math.max(44,Math.min(300,Math.max(baixo,cima)));
    Object.assign(cursos.style,{left:`${Math.max(6,Math.min(r.left,innerWidth-largura-6))}px`,
      width:`${largura}px`,maxHeight:`${altura}px`,top:"auto",bottom:"auto"});
    if (baixo>=Math.min(cursos.scrollHeight,altura) || baixo>=cima) cursos.style.top=`${r.bottom}px`;
    else cursos.style.bottom=`${innerHeight-r.top}px`;
  }
  function abrirCatalogo(grupo,{foco=false}={}) {
    if (aberto === grupo) { if(foco)grupo.cursos.querySelector("button")?.focus(); return; }
    fecharCatalogo(); aberto=grupo;
    grupo.botao.setAttribute("aria-expanded","true");
    document.body.append(grupo.cursos);
    posicionarCatalogo();
    if(foco)grupo.cursos.querySelector("button")?.focus({preventScroll:true});
  }
  function foraCatalogo(ev) {
    if (!lista.contains(ev.target) && !aberto?.cursos.contains(ev.target)) fecharCatalogo();
  }
  function escCatalogo(ev) {
    if (ev.key !== "Escape" || app.mensagens.abertas || !aberto) return;
    fecharCatalogo({ restaurarFoco: true });
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }
  function tecladoMenu(ev,grupo) {
    const i=menus.indexOf(grupo);
    if (["ArrowRight","ArrowLeft"].includes(ev.key)) {
      ev.preventDefault();
      const prox=menus[(i+(ev.key==="ArrowRight"?1:menus.length-1))%menus.length];
      if (aberto) abrirCatalogo(prox);
      prox.botao.focus();
    } else if (ev.key==="Tab" && aberto===grupo && ev.target===grupo.botao && !ev.shiftKey) {
      ev.preventDefault(); grupo.cursos.querySelector("button")?.focus();
    } else if (ev.key==="ArrowDown" || ev.key==="ArrowUp") {
      ev.preventDefault(); abrirCatalogo(grupo,{foco:true});
      if(ev.key==="ArrowUp")grupo.cursos.querySelector("li:last-child button")?.focus();
    }
  }
  function atualizar(){
    const tem=!!app.estado.grade;
    const bloqueado=ocupado||app.estado.emGesto;
    for(const b of [botaoExportar,botaoCopiar,botaoAtualizar,botaoLimpar])b.disabled=!tem||bloqueado;
    entrada.disabled=!!bloqueado;
    entradaHistorico.disabled=!tem||bloqueado;
    for(const g of menus)g.botao.disabled=!!bloqueado;
    botaoRecarregar.disabled=!!bloqueado;
    for(const b of botoesGrade)b.disabled=!!bloqueado;
  }
  async function executar(fn,texto="Aguarde…"){
    if(ocupado||app.estado.emGesto)return;
    ocupado=true;status.textContent=texto;atualizar();
    try{await fn();}
    catch(e){app.mensagens.mostrar({nivel:"erro",titulo:"Não foi possível concluir",linhas:[textoDoErro(e)]});}
    finally{ocupado=false;status.textContent="";atualizar();}
  }
  async function carregarLista(){
    estadoLista.textContent="Carregando a lista de grades…";
    botaoRecarregar.hidden=true;
    try{
      const itens=await listarGradesEmbutidas();
      fecharCatalogo();
      botoesGrade=[]; menus.length=0;
      const grupos = agruparGrades(itens).map(({ campus, grades },i) => {
        const botao = el("button", { type:"button",class:"aba-importar__campus","aria-expanded":"false",
          "aria-controls":`catalogo-campus-${i}`,"data-campus":campus }, campus);
        const cursos = el("ul", { id:`catalogo-campus-${i}`, class:"aba-importar__cursos g-janela" });
        const grupo={botao,cursos}; menus.push(grupo);
        botao.addEventListener("click",ev=>aberto===grupo?fecharCatalogo():abrirCatalogo(grupo,{foco:ev.detail===0}));
        botao.addEventListener("keydown",ev=>tecladoMenu(ev,grupo));
        for (const { arquivo, curso, grade } of grades) {
          const b = el("button", {type:"button",class:"aba-importar__grade","data-ui":"grade-embutida","data-arquivo":arquivo},
            el("span",{},curso),el("span",{class:"aba-importar__codigo"},grade));
          b.addEventListener("click", () => {
            fecharCatalogo({ restaurarFoco: true });
            executar(() => carregarEmbutida(app, arquivo), "Abrindo grade…");
          });
          botoesGrade.push(b);
          cursos.append(el("li", {}, b));
        }
        cursos.addEventListener("keydown",ev=>{
          if (ev.key==="ArrowRight"||ev.key==="ArrowLeft"){tecladoMenu(ev,grupo);return;}
          if(!["ArrowDown","ArrowUp","Home","End","Tab"].includes(ev.key))return;
          const bs=[...cursos.querySelectorAll("button")];
          const j=bs.indexOf(document.activeElement);
          if(ev.key==="Tab"){
            if((ev.shiftKey&&j===0)||(!ev.shiftKey&&j===bs.length-1)){fecharCatalogo({restaurarFoco:true});}
            return;
          }
          ev.preventDefault();
          bs[ev.key==="Home"?0:ev.key==="End"?bs.length-1:(j+(ev.key==="ArrowDown"?1:bs.length-1))%bs.length]?.focus();
        });
        return botao;
      });
      lista.replaceChildren(...grupos);
      estadoLista.textContent=itens.length?"":"Nenhuma grade embutida.";
      atualizar();
    }catch(e){
      estadoLista.textContent=`Não foi possível listar as grades: ${textoDoErro(e)}`;
      botaoRecarregar.hidden=false;
    }
  }
  let pronta=null;
  botaoRecarregar.addEventListener("click",()=>executar(carregarLista));
  async function receber(file,escolher=false,tipoInicial=null){
    if(!file)return;
    if(excedeLimite(file.size)){app.mensagens.mostrar(caixaMuitoGrande());return;}
    let tipo=tipoInicial;
    if(escolher){
      const bytes=new Uint8Array(await file.slice(0,BYTES_PARA_SUGERIR).arrayBuffer());
      if(!ativo)return;
      modalAberto=escolherTipoArquivo({nome:file.name,tamanho:file.size,sugerido:detectarTipo({nome:file.name,bytes}),tipos:TIPOS_ARQUIVO});
      tipo=await modalAberto; modalAberto=null;
      if(!tipo||!ativo)return;
    }
    if(tipo==="historico"){if(!app.estado.grade){app.mensagens.discreto("Abra a grade correspondente antes de importar o histórico.");return;}
      const token=geracao; await carregarHistorico(app,file,{aindaAtiva:()=>ativo&&token===geracao});
    }else await carregarArquivo(app,file,{tipo});
  }
  entrada.addEventListener("change",()=>{
    const f=entrada.files[0];entrada.value="";
    executar(()=>receber(f),"Importando arquivo…");
  });
  entradaHistorico.addEventListener("change",()=>{const f=entradaHistorico.files[0];entradaHistorico.value="";executar(()=>receber(f,false,"historico"),"Lendo histórico escolar…");});
  botaoExportar.addEventListener("click",()=>executar(async()=>{
    try{
      const g=app.estado.grade;
      const url=URL.createObjectURL(new Blob([serializar(g)],{type:"application/json"}));
      const a=el("a",{href:url,download:nomeArquivo(g)});
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){app.mensagens.mostrar(caixaFalhaExportar(e));}
  }));
  botaoCopiar.addEventListener("click",()=>executar(async()=>{
    try{await navigator.clipboard.writeText(serializar(app.estado.grade));app.mensagens.discreto("JSON copiado.");}
    catch(e){app.mensagens.mostrar(caixaFalhaCopiar(e));}
  }));
  botaoAtualizar.addEventListener("click",()=>executar(()=>atualizarEmentas(app),"Atualizando ementas…"));
  botaoLimpar.addEventListener("click",()=>executar(async()=>{
    const original=app.estado.grade;
    if(await app.mensagens.confirmar(CONFIRMACAO_LIMPAR_TUDO)&&app.estado.grade===original&&!app.estado.emGesto){
      app.estado.limpar();app.grafo.ajustarATela();
    }
  }));
  const temArquivo=ev=>Array.from(ev.dataTransfer?.types??[]).includes("Files");
  function dragover(ev){
    if(!temArquivo(ev))return;
    ev.preventDefault();ev.dataTransfer.dropEffect=ocupado?"none":"copy";
    if(!ocupado)soltar.classList.add("aba-importar__soltar--ativo");
  }
  function dragleave(ev){if(!ev.relatedTarget)soltar.classList.remove("aba-importar__soltar--ativo");}
  function drop(ev){
    if(!temArquivo(ev))return;
    ev.preventDefault();soltar.classList.remove("aba-importar__soltar--ativo");
    const arquivos=ev.dataTransfer.files;
    if(arquivos.length!==1){app.mensagens.discreto("Importe um arquivo por vez.");return;}
    const arquivo=arquivos[0];
    if(secaoHistorico.contains(ev.target)) executar(()=>receber(arquivo,false,"historico"),"Lendo histórico escolar…");
    else executar(()=>receber(arquivo,true),"Importando arquivo…");
  }
  atualizar();
  return {id:"importar",titulo:"Importar/Exportar",painel,get pronta(){return pronta??Promise.resolve();},
    async revelarGrade(arquivo) {
      await pronta;
      fecharCatalogo();
      const botao = botoesGrade.find(b => b.dataset.arquivo === arquivo);
      if (!botao) return;
      const grupo=menus.find(g=>g.cursos.contains(botao));
      if(!grupo)return;
      grupo.botao.scrollIntoView({block:"nearest",inline:"nearest"});
      abrirCatalogo(grupo);
      botao.scrollIntoView({block:"nearest",inline:"nearest"});
    },
    aoAtivar(){
      ativo=true;geracao++;
      pronta??=carregarLista();
      desligarEstado=app.estado.aoMudar(atualizar);atualizar();
      document.addEventListener("pointerdown", foraCatalogo, true);
      document.addEventListener("focusin", foraCatalogo, true);
      document.addEventListener("keydown", escCatalogo, true);
      document.addEventListener("scroll",posicionarCatalogo,true);
      window.addEventListener("resize",posicionarCatalogo);
      desligarAltura=app.menu.aoMudarAltura(posicionarCatalogo);
      document.addEventListener("dragover",dragover);
      document.addEventListener("dragleave",dragleave);
      document.addEventListener("drop",drop);
    },
    aoDesativar(){
      ativo=false;geracao++;desligarEstado?.();desligarEstado=null;
      fecharCatalogo();
      document.removeEventListener("pointerdown", foraCatalogo, true);
      document.removeEventListener("focusin", foraCatalogo, true);
      document.removeEventListener("keydown", escCatalogo, true);
      document.removeEventListener("scroll",posicionarCatalogo,true);
      window.removeEventListener("resize",posicionarCatalogo);
      desligarAltura?.(); desligarAltura=null;
      modalAberto?.cancelar();soltar.classList.remove("aba-importar__soltar--ativo");
      document.removeEventListener("dragover",dragover);
      document.removeEventListener("dragleave",dragleave);
      document.removeEventListener("drop",drop);
    }
  };
}
