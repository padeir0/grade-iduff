// ui/app.js
// `montarApp({ modo })`: monta toda a UI e devolve o objeto `app` do contrato da
// casca, do qual dependem as abas e o tutorial:
//
//   app = { modo, estado, grafo, menu, mensagens, popover }
//
// É o ÚNICO lugar que conhece todos os módulos e os liga (a fiação); cada um só
// recebe o que precisa por parâmetro. Aqui entram, de outras trilhas, `criarGrafo`
// (trilha 05) e, por `import()` dinâmico em `abas.js` e `main.js`, as abas e o
// tutorial.
//
// Modos:
//   "normal"   persiste em `localStorage` (chave `grade:v1`); lê a grade salva.
//   "tutorial" SÓ memória: nunca lê nem grava `grade:v1` nem `grade:v1:ui`
//              (spec §7), e começa vazio como numa primeira visita.

import { criarEstado, adaptadorLocalStorage, adaptadorMemoria } from "../core/estado.js";
import { prepararGrade } from "../core/preparar.js";
import { posicionar } from "../core/layout.js";
import { corPadrao } from "../core/paleta.js";
import { completarArestas, LADO_NO, STUB } from "../core/rota.js";
import { criarPilhaEsc } from "../core/menu-esc.js";
import { decidirInicio, CHAVE_PREFERENCIAS } from "../core/menu.js";
import { avisoDeCarga, avisoDePersistencia } from "../core/menu-avisos.js";
import { criarGrafo } from "./grafo.js";
import { criarMenu } from "./menu.js";
import { criarMensagens } from "./mensagens.js";
import { criarPopover } from "./popover.js";
import { criarBarra } from "./barra.js";
import { criarLegenda } from "./menu-legenda.js";
import { instalarAtalhos } from "./atalhos.js";
import { ABAS, criarGerenciadorDeAbas } from "./abas.js";

// `localStorage` pode lançar só de ser ACESSADO (cookies bloqueados): `null`
// significa "sem armazenamento", e o `adaptadorLocalStorage(null)` o sinaliza ao
// estado, que avisa uma vez (T03, pedido 2).
function obterStorage(janela) {
  try {
    return janela.localStorage ?? null;
  } catch {
    return null;
  }
}

export async function montarApp({ modo, raiz, janela = window, documento = document } = {}) {
  modo = modo === "tutorial" ? "tutorial" : "normal";
  raiz ??= documento.getElementById("raiz");
  if (!raiz) throw new Error("elemento #raiz não encontrado");
  raiz.replaceChildren();

  const pilhaEsc = criarPilhaEsc();

  // ---------- estado ----------
  const storage = modo === "normal" ? obterStorage(janela) : null;
  const adaptador = modo === "tutorial" ? adaptadorMemoria() : adaptadorLocalStorage(storage);
  const estado = criarEstado({
    adaptador,
    // `prepararGrade` com as dependências reais (D33): completa cor, posição e
    // arestas da grade que vem do armazenamento.
    preparar: (grade) => prepararGrade(grade, { posicionar, corPadrao, completarArestas, lado: LADO_NO, stub: STUB }),
  });

  // ---------- UI ----------
  const grafo = criarGrafo({ estado });
  raiz.append(grafo.elemento);

  const mensagens = criarMensagens({ raiz, pilhaEsc, documento, janela });

  // Preferências de UI (só a altura do menu), fora do `.json`; no tutorial e sem
  // armazenamento, nenhuma.
  const preferencias = storage
    ? { ler: () => storage.getItem(CHAVE_PREFERENCIAS), escrever: (t) => storage.setItem(CHAVE_PREFERENCIAS, t) }
    : null;
  const menu=criarMenu({raiz,abas:ABAS,preferencias,janela,documento});
  grafo.definirMargemInferior(menu.altura);
  menu.aoMudarAltura(px=>grafo.definirMargemInferior(px));
  const popover=criarPopover({grafo,menu,estado,pilhaEsc,janela,documento});
  const legenda=criarLegenda({raiz,menu,pilhaEsc,documento});
  criarBarra({container:menu.minibarra,estado,grafo,legenda,documento});
  instalarAtalhos({estado,mensagens,pilhaEsc,documento});
  const app={modo,estado,grafo,menu,mensagens,popover};
  const abas=criarGerenciadorDeAbas({app,menu,documento});
  app.revelarGradeEmbutida = (arquivo) => abas.revelarGradeEmbutida(arquivo);
  app.abrirPopover = (codigo) => abas.abrirPopover(codigo);
  let falhou=false;
  let semStorageAvisado=false;
  function verificarPersistencia(){
    const aviso=avisoDePersistencia(estado.persistencia);
    if (aviso && estado.persistencia.semArmazenamento) {
      if (!semStorageAvisado) mensagens.mostrar(aviso);
      semStorageAvisado=true;
    } else if(aviso&&!falhou)mensagens.mostrar(aviso);
    falhou=!!aviso;
  }
  estado.aoMudar(ev=>{if(ev.origem==="persistencia")verificarPersistencia();});
  const resultado=modo==="tutorial"?{situacao:"vazio"}:estado.carregarSalvo();
  const inicio=decidirInicio(resultado);
  menu.selecionarAba(inicio.aba);
  if(inicio.aberto)menu.abrir();else menu.recolher();
  if(inicio.ajustar)grafo.ajustarATela();
  await abas.carregar();
  const aviso=avisoDeCarga(resultado);
  if(aviso?.tipo==="discreto")mensagens.discreto(aviso.texto);
  else if(aviso)mensagens.mostrar(aviso);
  if(modo==="normal"&&!storage&&!semStorageAvisado){
    mensagens.mostrar(avisoDePersistencia({ok:false,semArmazenamento:true}));
    semStorageAvisado=true;
  }
  verificarPersistencia();
  if(modo==="normal"){
    // Só há debounce a drenar se houve atividade desde a restauração. Assim
    // uma grade restaurada com descartes não é sobrescrita só por visitar o site.
    let houveAlteracao = false;
    estado.aoMudar(ev => {
      if (ev.origem !== "persistencia") houveAlteracao = true;
    });
    const drenar = () => { if (houveAlteracao) estado.gravarAgora(); };
    janela.addEventListener("pagehide", drenar);
    documento.addEventListener("visibilitychange",()=>{if(documento.hidden)drenar();});
  }
  return app;
}
