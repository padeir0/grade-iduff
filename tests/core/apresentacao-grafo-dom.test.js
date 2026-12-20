import {test} from "node:test";
import assert from "node:assert/strict";
import {LADO_NO} from "../../js/core/rota.js";
import {criarGrafo} from "../../js/ui/grafo.js";

// DOM mínimo de teste: só semântica dos elementos, nunca aparência ou layout CSS.
class No {
  constructor(tag){
    this.tag=tag;this.children=[];this.attrs=new Map();this.listeners=new Map();this.className="";
    this.style={setProperty(k,v){this[k]=v;}};
    this.classList={
      add:c=>{if(!this.tem(c))this.className+=" "+c;},
      remove:c=>{this.className=this.className.split(/\s+/).filter(x=>x!==c).join(" ");},
    };
    this.clientWidth=800;this.clientHeight=600;
  }
  tem(c){return this.className.split(/\s+/).includes(c);}
  get firstChild(){return this.children[0]??null;}
  appendChild(n){this.children.push(n);n.parentNode=this;return n;}
  removeChild(n){this.children.splice(this.children.indexOf(n),1);n.parentNode=null;}
  contains(n){return this===n||this.children.some(c=>c.contains(n));}
  setAttribute(k,v){this.attrs.set(k,String(v));if(k==="class")this.className=v;}
  getAttribute(k){return this.attrs.get(k)??null;}
  set innerHTML(v){throw Error("HTML proibido");}
  closest(s){const match=s===".aresta__area"?this.tem("aresta__area"):this.getAttribute("data-ui")==="no";return match?this:this.parentNode?.closest(s)??null;}
  addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,[]);this.listeners.get(k).push(f);}
  evento(k,ev){for(const f of this.listeners.get(k)??[])f(ev);}
  setPointerCapture(id){this.capturado=id;}
  getBoundingClientRect(){return {left:0,top:0,right:128,bottom:128};}
}
function montar(){
  const d=(nome,x,pre=[])=>({nome,tipo:"obrigatoria",periodo:1,pre,co:[],view:{noGrafo:true,x,y:0,color:"#FFFFFF",arestas:{}},student:{}});
  const estado={grade:{disciplinas:{A:d("<b>x</b>",0),B:d("B",300,["A"])}},aoMudar(cb){this.cb=cb;return ()=>{};}};
  let quadro=null;
  const grafo=criarGrafo({estado,documento:{createElement:t=>new No(t),createElementNS:(_,t)=>new No(t)},janela:{console},agendarQuadro:f=>(quadro=f,1),cancelarQuadro:()=>{quadro=null;}});
  const atualizar=()=>{estado.cb({origem:"gesto"});quadro?.();};
  return {estado,grafo,atualizar};
}
test("camadas, nó seguro, rota e atualização incremental do rascunho",()=>{
  const {estado,grafo,atualizar}=montar();
  assert.deepEqual(grafo.camadas.mundo.children,[grafo.camadas.arestas,grafo.camadas.nos,grafo.camadas.portas,grafo.camadas.ferramentas]);
  assert.equal(grafo.camadas.arestas.tag,"svg");
  const a=grafo.elementoDoNo("A"),b=grafo.elementoDoNo("B");
  assert.equal(a.children.find(n=>n.tem("no__nome")).textContent,"<b>x</b>");
  assert.equal(a.style.width,`${LADO_NO}px`);
  assert.equal(a.style.height,`${LADO_NO}px`);
  assert.equal(grafo.camadas.mundo.parentNode.style.touchAction,"none");
  assert.notEqual(grafo.elemento.style.touchAction,"none");
  const rota=grafo.camadas.arestas.firstChild;
  assert.ok(rota);
  const porta=grafo.camadas.portas.firstChild;
  assert.ok(porta);
  assert.equal(grafo.camadas.portas.style.pointerEvents,"none");
  const portaAntes=porta.children[1].getAttribute("d");
  assert.equal((portaAntes.match(/M/g)??[]).length,1);
  const transform=a.style.transform;
  estado.grade.disciplinas.A.view.x=30;atualizar();
  assert.equal(grafo.elementoDoNo("A"),a);assert.equal(grafo.elementoDoNo("B"),b);
  assert.notEqual(a.style.transform,transform);
  assert.equal(grafo.camadas.arestas.firstChild,rota);
  assert.equal(grafo.camadas.portas.firstChild,porta);
  assert.notEqual(porta.children[1].getAttribute("d"),portaAntes);
  grafo.definirDestaque({selecionado:"B",pre:new Set(["A"])});
  assert.ok(a.tem("no--destaque-pre"));assert.ok(rota.tem("aresta--destaque-pre"));assert.ok(porta.tem("aresta--destaque-pre"));
  grafo.definirDestaque(null);assert.equal(a.tem("no--destaque-pre"),false);
  estado.grade.disciplinas.A.view.noGrafo=false;atualizar();
  assert.ok(b.tem("no--pre-oculto")); assert.equal(grafo.rotas.size,0);assert.equal(grafo.camadas.portas.children.length,0);
  estado.grade.disciplinas.A.view.noGrafo=true;atualizar();
  assert.equal(grafo.elementoDoNo("B"),b); assert.ok(!b.tem("no--pre-oculto"));
  estado.grade=null;atualizar();
  assert.equal(grafo.camadas.nos.children.length,0);assert.equal(grafo.rotas.size,0);assert.equal(grafo.camadas.portas.children.length,0);
});
test("ganchos de clique, pan e zona de ferramenta excluída",()=>{
  const {grafo}=montar();
  const log=[];
  grafo.definirModo({nome:"visualizar",aoClicarNo:c=>log.push(c),aoClicarFundo:()=>log.push("fundo")});
  const a=grafo.elementoDoNo("A"), e=grafo.elemento;
  const evento=(tipo,target,x=0)=>e.evento(tipo,{target,clientX:x,clientY:0,pointerId:1,button:0});
  evento("pointerdown",a);evento("pointerup",a);assert.deepEqual(log,["A"]);
  evento("pointerdown",a);evento("pointermove",a,30);evento("pointerup",a,30);
  assert.equal(grafo.viewport.tx,30);assert.deepEqual(log,["A"]);
  evento("pointerdown",grafo.camadas.ferramentas);evento("pointerup",grafo.camadas.ferramentas);
  assert.deepEqual(log,["A"]);
  evento("pointerdown",e);evento("pointerup",e);assert.deepEqual(log,["A","fundo"]);
});

test("pré tem porta só na mãe, co conserva duas; recomendação não substitui destaque",()=>{
  const {estado,grafo,atualizar}=montar();
  const pre=grafo.camadas.portas.firstChild.children[1].getAttribute("d");
  assert.equal((pre.match(/M/g)??[]).length,1);
  grafo.definirRecomendadas(["A"]);
  grafo.definirDestaque({selecionado:"B",pre:new Set(["A"])});
  assert.ok(grafo.elementoDoNo("A").tem("no--recomendada"));
  assert.ok(grafo.elementoDoNo("A").tem("no--destaque-pre"));
  estado.grade.disciplinas.B.pre=[];
  estado.grade.disciplinas.B.co=["A"];
  atualizar();
  const co=grafo.camadas.portas.firstChild.children[1].getAttribute("d");
  assert.equal((co.match(/M/g)??[]).length,2);
  grafo.definirRecomendadas([]);
  assert.ok(!grafo.elementoDoNo("A").tem("no--recomendada"));
  assert.ok(grafo.elementoDoNo("A").tem("no--destaque-pre"));
});
