import { reorganizar } from "../js/core/layout.js";
import { calcularRotas, completarArestas, LADO_NO, STUB } from "../js/core/rota.js";
import { medirDesenho } from "../js/core/metricas-desenho.js";

export function compararLayout(grade, modo, repeticoes=10) {
  const g=structuredClone(grade);
  const tempos=[];
  let posicoes;
  for(let i=0;i<repeticoes;i++){
    const t=performance.now();
    posicoes=modo==="importado"?new Map(Object.entries(g.disciplinas).filter(([,d])=>d.view?.noGrafo&&Number.isFinite(d.view.x)&&Number.isFinite(d.view.y)).map(([c,d])=>[c,{x:d.view.x,y:d.view.y}])):
      reorganizar(g,{lado:LADO_NO,stub:STUB});
    tempos.push(performance.now()-t);
  }
  for(const [c,p] of posicoes){const d=g.disciplinas[c];d.view??={noGrafo:true};Object.assign(d.view,p);}
  completarArestas(g);
  const rotas=calcularRotas(g);
  const ys=[...posicoes.values()].map(p=>p.y);
  return {grade:g,posicoes,rotas:[...rotas.values()],metricas:{...medirDesenho(g,rotas),
    altura:ys.length?Math.max(...ys)-Math.min(...ys)+LADO_NO:0,ms:tempos.sort((a,b)=>a-b)[Math.floor(tempos.length/2)]}};
}
