// Regras de altura, alça e histórico independentes de DOM/relógio.
export const ALTURA_MIN_MENU = 120, FRACAO_MAX_MENU = .6, FRACAO_INICIAL_MENU = .4, PASSO_TECLADO = 24;
export const CHAVE_PREFERENCIAS = "grade:v1:ui";
const alturaValida = (h) => Number.isFinite(h) && h > 0;
export function alturaMaxima(h) {
  return alturaValida(h) ? Math.min(h,Math.max(ALTURA_MIN_MENU,Math.floor(h*FRACAO_MAX_MENU))) : ALTURA_MIN_MENU;
}
export function alturaInicial(h) {
  return limitarAltura(alturaValida(h) ? Math.floor(h*FRACAO_INICIAL_MENU) : ALTURA_MIN_MENU,h);
}
export function limitarAltura(v,h) {
  if (!Number.isFinite(v)) return alturaInicial(h);
  const max=alturaMaxima(h);
  return Math.max(Math.min(ALTURA_MIN_MENU,max),Math.min(max,Math.round(v)));
}
export function novaAlturaPorArrasto({alturaInicial,yInicial,yAtual,alturaJanela}) {
  return limitarAltura(alturaInicial+yInicial-yAtual,alturaJanela);
}
export function alturaPorTecla(altura,tecla,alturaJanela) {
  return limitarAltura(altura+(tecla==="ArrowUp"?PASSO_TECLADO:tecla==="ArrowDown"?-PASSO_TECLADO:0),alturaJanela);
}
// Só altura persiste; valores ausentes ou inválidos não impedem abrir o app.
export function lerPreferencias(texto) {
  try { const {altura}=JSON.parse(texto); return alturaValida(altura)?altura:null; } catch { return null; }
}
export function serializarPreferencias(altura) { return JSON.stringify({altura}); }
// Estado da alça: só a ação secundária ou toque longo habilita redimensionar.
export function criarAlca({passouDoLimiar,aoAlternar,aoRedimensionar}) {
  let gesto=null;
  return {
    iniciar({id,x,y,altura,secundario=false}) {
      if (gesto) return false;
      gesto={id,x,y,altura,redimensiona:secundario,moveu:false};
      return true;
    },
    longo(id) { if(gesto?.id===id) gesto.redimensiona=true; },
    mover(id,x,y) {
      if(gesto?.id!==id)return;
      if(passouDoLimiar(gesto.x,gesto.y,x,y)) gesto.moveu=true;
      if(gesto.redimensiona && gesto.moveu) aoRedimensionar(gesto.altura,gesto.y,y);
    },
    terminar(id) {
      if(gesto?.id!==id)return;
      const g=gesto; gesto=null;
      if(!g.redimensiona&&!g.moveu) aoAlternar();
    },
    cancelar(id) { if(gesto?.id===id) gesto=null; },
  };
}
export function estadoBotoesHistorico({podeDesfazer,podeRefazer,rotuloDesfazer,rotuloRefazer,emGesto}) {
  return {
    desfazer:{habilitado:!!podeDesfazer&&!emGesto,dica:rotuloDesfazer?"Desfazer: "+rotuloDesfazer:"Desfazer"},
    refazer:{habilitado:!!podeRefazer&&!emGesto,dica:rotuloRefazer?"Refazer: "+rotuloRefazer:"Refazer"},
  };
}
export function ehCampoEditavel(alvo) {
  return !!(alvo?.isContentEditable || ["INPUT","TEXTAREA","SELECT"].includes(alvo?.tagName) || alvo?.closest?.('[contenteditable]:not([contenteditable="false"])'));
}
export function atalhoDeHistorico(ev) {
  if(ev.defaultPrevented||ev.isComposing||ev.altKey||!(ev.ctrlKey||ev.metaKey)||ev.key?.toLowerCase()!=="z"||ehCampoEditavel(ev.target))return null;
  return ev.shiftKey?"refazer":"desfazer";
}
export function decidirInicio({situacao}) {
  return situacao==="aberta"?{aberto:false,aba:"visualizar",ajustar:true}:{aberto:true,aba:"importar",ajustar:false};
}
