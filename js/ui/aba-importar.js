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

import { carregarEmbutida, carregarArquivo, atualizarEmentas } from "../carregar.js";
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
  let modalAberto = null;

  // ---------- elementos ----------

  const estadoLista = el("p", { class: "aba-importar__nota", role: "status" }, "Carregando a lista de grades…");
  const lista = el("ul", { class: "aba-importar__grades g-lista", "data-ui": "grades-embutidas" });
  const botaoRecarregar = el("button", { type: "button", class: "g-botao aba-importar__botao", hidden: true }, "Tentar de novo");

  const entrada = el("input", {
    type: "file", class: "g-campo aba-importar__arquivo", "data-ui": "importar-arquivo",
    accept: ".json,.pdf,application/json,application/pdf", "aria-label": "Escolher arquivo .json ou .pdf",
  });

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
    secao("Exportar",
      el("div", { class: "aba-importar__linha" }, botaoExportar, botaoCopiar)),
    secao("Dados",el("div",{class:"aba-importar__linha"},botaoAtualizar,botaoLimpar)),
    status);
  const soltar=el("div",{class:"aba-importar__soltar","aria-hidden":"true"},"Solte o arquivo para importar");
  document.body.append(soltar);
  let ativo=false;
  let botoesGrade=[];
  function fecharCatalogo({ restaurarFoco = false } = {}) {
    for (const grupo of lista.querySelectorAll("details[open]")) {
      if (restaurarFoco && grupo.contains(document.activeElement)) grupo.querySelector("summary").focus();
      grupo.open = false;
    }
  }
  function foraCatalogo(ev) {
    if (!lista.contains(ev.target)) fecharCatalogo();
  }
  function escCatalogo(ev) {
    if (ev.key !== "Escape" || app.mensagens.abertas || !lista.querySelector("details[open]")) return;
    fecharCatalogo({ restaurarFoco: true });
    ev.preventDefault();
    ev.stopPropagation();
  }
  function atualizar(){
    const tem=!!app.estado.grade;
    const bloqueado=ocupado||app.estado.emGesto;
    for(const b of [botaoExportar,botaoCopiar,botaoAtualizar,botaoLimpar])b.disabled=!tem||bloqueado;
    entrada.disabled=!!bloqueado;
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
      botoesGrade=[];
      const grupos = agruparGrades(itens).map(({ campus, grades }) => {
        const pasta = el("details", { class: "aba-importar__pasta", "data-campus": campus },
          el("summary", { class: "aba-importar__campus" }, campus));
        const cursos = el("ul", { class: "aba-importar__cursos" });
        for (const { arquivo, curso, grade } of grades) {
          const b = el("button", {type:"button",class:"g-botao aba-importar__grade","data-ui":"grade-embutida","data-arquivo":arquivo},
            el("span",{},curso),el("span",{class:"aba-importar__codigo"},grade));
          b.addEventListener("click", () => {
            fecharCatalogo({ restaurarFoco: true });
            executar(() => carregarEmbutida(app, arquivo), "Abrindo grade…");
          });
          botoesGrade.push(b);
          cursos.append(el("li", {}, b));
        }
        pasta.append(cursos);
        return el("li", {}, pasta);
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
  async function receber(file,escolher=false){
    if(!file)return;
    if(excedeLimite(file.size)){app.mensagens.mostrar(caixaMuitoGrande());return;}
    let tipo=null;
    if(escolher){
      const bytes=new Uint8Array(await file.slice(0,BYTES_PARA_SUGERIR).arrayBuffer());
      if(!ativo)return;
      modalAberto=escolherTipoArquivo({nome:file.name,tamanho:file.size,sugerido:detectarTipo({nome:file.name,bytes}),tipos:TIPOS_ARQUIVO});
      tipo=await modalAberto; modalAberto=null;
      if(!tipo||!ativo)return;
    }
    await carregarArquivo(app,file,{tipo});
  }
  entrada.addEventListener("change",()=>{
    const f=entrada.files[0];entrada.value="";
    executar(()=>receber(f),"Importando arquivo…");
  });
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
    executar(()=>receber(arquivos[0],!painel.contains(ev.target)),"Importando arquivo…");
  }
  atualizar();
  return {id:"importar",titulo:"Importar/Exportar",painel,get pronta(){return pronta??Promise.resolve();},
    async revelarGrade(arquivo) {
      await pronta;
      fecharCatalogo();
      const botao = botoesGrade.find(b => b.dataset.arquivo === arquivo);
      if (!botao) return;
      botao.closest("details").open = true;
      botao.scrollIntoView({block: "nearest", inline: "nearest"});
    },
    aoAtivar(){
      ativo=true;app.grafo.definirModo({nome:"fixo"});
      pronta??=carregarLista();
      desligarEstado=app.estado.aoMudar(atualizar);atualizar();
      document.addEventListener("pointerdown", foraCatalogo, true);
      document.addEventListener("keydown", escCatalogo, true);
      document.addEventListener("dragover",dragover);
      document.addEventListener("dragleave",dragleave);
      document.addEventListener("drop",drop);
    },
    aoDesativar(){
      ativo=false;desligarEstado?.();desligarEstado=null;
      fecharCatalogo();
      document.removeEventListener("pointerdown", foraCatalogo, true);
      document.removeEventListener("keydown", escCatalogo, true);
      modalAberto?.cancelar();soltar.classList.remove("aba-importar__soltar--ativo");
      document.removeEventListener("dragover",dragover);
      document.removeEventListener("dragleave",dragleave);
      document.removeEventListener("drop",drop);
      app.grafo.definirDestaque(null);
    }
  };
}
