// Execute com o caminho de um checkout limpo da base como argumento.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { reorganizar, posicionar } from "../js/core/layout.js";
import { calcularRotas, completarArestas, LADO_NO, STUB } from "../js/core/rota.js";
import { medirDesenho } from "../js/core/metricas-desenho.js";
import { prepararGrade } from "../js/core/preparar.js";
import { corPadrao } from "../js/core/paleta.js";
import { validarGrade } from "../js/core/schema.js";
const base=path.resolve(process.argv[2]), importar=p=>import(pathToFileURL(path.join(base,"js/core",p)));
const antigo=await importar("layout.js"), rotaAntiga=await importar("rota.js");
const medidas={lado:LADO_NO,stub:STUB};
const visuais=[];
const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function diagrama(g,rotas,limites){
  const {x,y,w,h}=limites;
  return `<svg viewBox="${x} ${y} ${w} ${h}" role="img" aria-label="Grafo de ${esc(g.curso)}">`+
    [...rotas.values()].map(r=>`<polyline points="${r.pontos.map(p=>p.join(",")).join(" ")}" fill="none" stroke="#222" stroke-width="4" ${r.tipo==="co"?'stroke-dasharray="8 6"':""}/>`).join("")+
    Object.entries(g.disciplinas).filter(([,d])=>d.view?.noGrafo).map(([c,d])=>`<g><rect x="${d.view.x-64}" y="${d.view.y-64}" width="128" height="128" fill="${corPadrao(c)}" stroke="#333" stroke-width="2"/><text x="${d.view.x}" y="${d.view.y}" text-anchor="middle" font-size="13">${esc(c)}</text><title>${esc(d.nome)}</title></g>`).join("")+"</svg>";
}
function aplicar(g,ps,completar){
  const grade=structuredClone(g);
  for(const [c,p] of ps)Object.assign(grade.disciplinas[c].view,p);
  completar(grade,{refazer:true});return grade;
}
function tempo(fn,n=10){
  let valor;const ts=[];
  for(let i=0;i<n;i++){const t=performance.now();valor=fn(i);ts.push(performance.now()-t);}
  ts.sort((a,b)=>a-b);
  return {valor,ms:[ts[Math.floor(n*.5)],ts[Math.ceil(n*.95)-1],ts.at(-1)].map(x=>+x.toFixed(2))};
}
for(const arquivo of fs.readdirSync(new URL("../data/matriz-json/",import.meta.url)).filter(f=>f.endsWith(".json")&&f!=="index.json")){
  const raw=JSON.parse(fs.readFileSync(new URL("../data/matriz-json/"+arquivo,import.meta.url)));
  const g=prepararGrade(validarGrade(raw).grade,{posicionar,corPadrao,completarArestas,...medidas});
  const pro=tempo(()=>reorganizar(g,medidas)), ant=tempo(()=>antigo.reorganizar(g,{...medidas,algoritmo:"incremental"}));
  const novo=aplicar(g,pro.valor,completarArestas), velho=aplicar(g,ant.valor,rotaAntiga.completarArestas);
  const rr=tempo(()=>calcularRotas(novo)), aa=tempo(()=>rotaAntiga.calcularRotas(velho));
  const isolado=medirDesenho(velho,calcularRotas(velho));
  const mov=Object.values(novo.disciplinas).find(d=>d.view.noGrafo);
  const origem={...mov.view};
  const arrasto=tempo(i=>{mov.view.x=origem.x+i*35;mov.view.y=origem.y+Math.sin(i)*180;return calcularRotas(novo,{rapido:true});},20);
  Object.assign(mov.view,origem);
  if(process.argv[3]){
    const ps=[velho,novo].flatMap(g=>Object.values(g.disciplinas).filter(d=>d.view.noGrafo).map(d=>[d.view.x,d.view.y]));
    ps.push(...[...aa.valor.values(),...rr.valor.values()].flatMap(r=>r.pontos));
    const x=Math.min(...ps.map(p=>p[0]))-90,y=Math.min(...ps.map(p=>p[1]))-90;
    const w=Math.max(...ps.map(p=>p[0]))+90-x,h=Math.max(...ps.map(p=>p[1]))+90-y;
    const limites={x,y,w,h};
    visuais.push(`<h2>${esc(novo.curso)}</h2><section><figure><figcaption>Base — layout e roteador anteriores</figcaption>${diagrama(velho,aa.valor,limites)}</figure><figure><figcaption>Etapa 16 — hierárquico com entorno</figcaption>${diagrama(novo,rr.valor,limites)}</figure></section>`);
  }
  console.log(JSON.stringify({arquivo,antes:medirDesenho(velho,aa.valor),mesmoRoteador:isolado,depois:medirDesenho(novo,rr.valor),layoutAntes:ant.ms,layoutDepois:pro.ms,rotaAntes:aa.ms,rotaDepois:rr.ms,arrasto:arrasto.ms}));
}
const bruto=JSON.parse(fs.readFileSync(new URL("../data/matriz-json/administracao.json",import.meta.url)));
const stress=validarGrade(bruto).grade;
let n=0;
for(const d of Object.values(stress.disciplinas).sort((a,b)=>Number(b.tipo==="obrigatoria")-Number(a.tipo==="obrigatoria"))){
  d.view={noGrafo:n++<100};
}
const st=tempo(()=>reorganizar(stress,medidas),3);
const sg=aplicar(stress,st.valor,completarArestas), sr=tempo(()=>calcularRotas(sg),3);
const sm=Object.values(sg.disciplinas).find(d=>d.view.noGrafo), sv={...sm.view};
const sa=tempo(i=>{sm.view.x=sv.x+i*32;sm.view.y=sv.y+Math.sin(i)*100;return calcularRotas(sg,{rapido:true});},20);
Object.assign(sm.view,sv);
console.log(JSON.stringify({arquivo:"stress-administracao-100",depois:medirDesenho(sg,sr.valor),layoutDepois:st.ms,rotaDepois:sr.ms,arrasto:sa.ms}));
const sintetica={disciplinas:Object.fromEntries(Array.from({length:100},(_,i)=>{
  const periodo=1+Math.floor(i/10),pre=periodo===1?[]:[`N${i-10}`,`N${10*(periodo-2)+(i+3)%10}`];
  return [`N${i}`,{tipo:"obrigatoria",periodo,pre,co:[],view:{noGrafo:true}}];
}))};
const sl=tempo(()=>reorganizar(sintetica,medidas),3);
const ss=aplicar(sintetica,sl.valor,completarArestas), srr=tempo(()=>calcularRotas(ss),3);
const sn=ss.disciplinas.N44, sp={...sn.view};
const sar=tempo(i=>{sn.view.x=sp.x+i*20;sn.view.y=sp.y+Math.sin(i)*120;return calcularRotas(ss,{rapido:true});},20);
Object.assign(sn.view,sp);
console.log(JSON.stringify({arquivo:"stress-sintetica-100",depois:medirDesenho(ss,srr.valor),layoutDepois:sl.ms,rotaDepois:srr.ms,arrasto:sar.ms}));

if(process.argv[3])fs.writeFileSync(process.argv[3],`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Comparação geométrica — etapa 16</title><style>body{font:16px system-ui;margin:16px;background:#efefef;color:#222}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figure{margin:0;background:white;padding:8px}svg{display:block;width:100%;background:#008080}figcaption{margin:4px 0 8px}@media(max-width:700px){section{grid-template-columns:1fr}}</style><h1>Comparação geométrica das seis matrizes</h1><p>Diagramas estáticos gerados dos centros e rotas reais de cada versão, com a mesma escala por curso. Não são capturas de navegador nem reproduzem toda a UI.</p>${visuais.join("")}</html>`);
