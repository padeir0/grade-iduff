import { caixa, atravessa, encontro } from "./rota-entorno.js";
import { LADO_NO } from "./rota.js";

export function medirDesenho(grade,rotas){
  const nos=Object.entries(grade.disciplinas).filter(([,d])=>d.view?.noGrafo&&Number.isFinite(d.view.x)&&Number.isFinite(d.view.y))
    .map(([c,d])=>caixa(c,d.view.x,d.view.y,LADO_NO/2));
  const m={nos:nos.length,arestas:rotas.size+(rotas.indisponiveis?.size??0),cruzamentos:0,coincidencia:0,toques:0,comprimento:0,quinas:0,semCaminho:rotas.indisponiveis?.size??0,noAresta:0,nosSobrepostos:0};
  for(let i=0;i<nos.length;i++)for(let j=0;j<i;j++)if(nos[i].l<nos[j].r&&nos[i].r>nos[j].l&&nos[i].t<nos[j].b&&nos[i].b>nos[j].t)m.nosSobrepostos++;
  const rs=[...rotas.values()].map(r=>{
    const seg=r.pontos.slice(1).map((b,i)=>[r.pontos[i],b]);
    m.quinas+=r.pontos.length-2;
    for(const [a,b] of seg)m.comprimento+=Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
    for(const n of nos)if(seg.some(([a,b])=>atravessa(a,b,n)))m.noAresta++;
    return {seg,r};
  });
  for(let i=0;i<rs.length;i++)for(let j=0;j<i;j++){
    const cruz=new Set(),toques=new Set(),a=rs[i],b=rs[j];
    const contatos=r=>[r.contatoMae,r.contatoFilho].map(p=>JSON.stringify([p.x,p.y]));
    const compartilhados=new Set(contatos(a.r).filter(c=>contatos(b.r).includes(c)));
    for(const s of a.seg)for(const t of b.seg){
      const e=encontro(...s,...t);if(!e)continue;
      if(e.coincidencia)m.coincidencia+=e.coincidencia;
      else {const p=JSON.stringify(e.ponto);if(!compartilhados.has(p))(e.proprio?cruz:toques).add(p);}
    }
    m.cruzamentos+=cruz.size;m.toques+=[...toques].filter(p=>!cruz.has(p)).length;
  }
  return m;
}
