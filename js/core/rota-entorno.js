// Geometria ortogonal em coordenadas de mundo. Os limites da caixa expandida
// são transitáveis; seu interior não é. Nenhuma amostragem de pixels.
export const MARGEM_ROTA = 8;
const CURVA = 24, CRUZAMENTO = 80, COINCIDENCIA = 2;
export const igual = (a,b)=>a[0]===b[0]&&a[1]===b[1];
const dir=(a,b)=>a[0]===b[0]?(a[1]<b[1]?2:0):(a[0]<b[0]?1:3);
const oposta=d=>(d+2)%4;
const manhattan=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);

export function caixa(codigo,x,y,meio,margem=0){
  return {codigo,l:x-meio-margem,r:x+meio+margem,t:y-meio-margem,b:y+meio+margem};
}
export function atravessa(a,b,r){
  if(a[0]===b[0])return a[0]>r.l&&a[0]<r.r&&Math.min(a[1],b[1])<r.b&&Math.max(a[1],b[1])>r.t;
  if(a[1]===b[1])return a[1]>r.t&&a[1]<r.b&&Math.min(a[0],b[0])<r.r&&Math.max(a[0],b[0])>r.l;
  return true;
}
const dentro=(p,r)=>p[0]>r.l&&p[0]<r.r&&p[1]>r.t&&p[1]<r.b;
const livre=(a,b,rs)=>!rs.some(r=>atravessa(a,b,r));
export function simplificar(pontos){
  const ps=[];
  for(const p of pontos){
    if(ps.length&&igual(ps.at(-1),p))continue;
    if(ps.length>1&&dir(ps.at(-2),ps.at(-1))===dir(ps.at(-1),p))ps.pop();
    ps.push(p);
  }
  return ps;
}
export function encontro(a,b,c,d){
  const h=a[1]===b[1], H=c[1]===d[1];
  const min=(a,b,k)=>Math.min(a[k],b[k]), max=(a,b,k)=>Math.max(a[k],b[k]);
  if(h===H){
    const k=h?0:1,v=1-k;
    if(a[v]!==c[v])return null;
    const l=Math.max(min(a,b,k),min(c,d,k)),r=Math.min(max(a,b,k),max(c,d,k));
    return r>l?{coincidencia:r-l}:r===l?{ponto:h?[l,a[v]]:[a[v],l],proprio:false}:null;
  }
  if(!h)return encontro(c,d,a,b);
  const x=c[0],y=a[1];
  if(x<min(a,b,0)||x>max(a,b,0)||y<min(c,d,1)||y>max(c,d,1))return null;
  return {ponto:[x,y],proprio:x>min(a,b,0)&&x<max(a,b,0)&&y>min(c,d,1)&&y<max(c,d,1)};
}
const penalidade=(a,b,anteriores)=>{
  let custo=0;
  for(const [c,d] of anteriores){
    if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||
       Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))continue;
    const e=encontro(a,b,c,d);
    if(e)custo+=e.proprio?CRUZAMENTO:(e.coincidencia??0)*COINCIDENCIA;
  }
  return custo;
};
const custoRota=(ps,anteriores)=>{
  let c=CURVA*(ps.length-2);
  for(let i=1;i<ps.length;i++)c+=manhattan(ps[i-1],ps[i])+penalidade(ps[i-1],ps[i],anteriores);
  return c;
};

// Fila mínima para A*. Empates pela ordem de inserção.
class Fila {
  a=[];
  push(e){
    let i=this.a.length;this.a.push(e);
    while(i){const p=(i-1)>>1;if(this.a[p][0]<=e[0])break;this.a[i]=this.a[p];i=p;this.a[i]=e;}
  }
  pop(){
    const a=this.a,r=a[0],v=a.pop();if(!a.length)return r;
    let i=0;a[0]=v;
    while(true){let j=i*2+1;if(j>=a.length)break;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;
      if(a[j][0]>=v[0])break;a[i]=a[j];i=j;a[i]=v;}
    return r;
  }
}

// Visibilidade ortogonal implícita: cada coordenada é um limite de obstáculo,
// um stub ou um canal externo. Só os estados alcançados são materializados.
function buscar(s,t,ds,dt,rs,anteriores,limite){
  const xs=[...new Set([s[0],t[0],...rs.flatMap(r=>[r.l,r.r])])].sort((a,b)=>a-b);
  const ys=[...new Set([s[1],t[1],...rs.flatMap(r=>[r.t,r.b])])].sort((a,b)=>a-b);
  xs.unshift(xs[0]-16);xs.push(xs.at(-1)+16);ys.unshift(ys[0]-16);ys.push(ys.at(-1)+16);
  const W=xs.length,H=ys.length;
  const id=(x,y,d)=>(y*W+x)*4+d;
  const ponto=k=>[xs[(k>>2)%W],ys[Math.floor((k>>2)/W)]];
  const inicio=id(xs.indexOf(s[0]),ys.indexOf(s[1]),ds), fila=new Fila();
  const custos=new Map([[inicio,0]]), pais=new Map();
  fila.push([manhattan(s,t),0,inicio]);let visitados=0;
  while(fila.a.length){
    if(++visitados>limite)return {limite:true};
    const [,g,k]=fila.pop();if(g!==custos.get(k))continue;
    const p=ponto(k), d=k%4;
    if(igual(p,t)&&d!==oposta(dt)){
      const caminho=[];let q=k;
      while(q!==undefined){caminho.push(ponto(q));q=pais.get(q);}
      return {pontos:caminho.reverse()};
    }
    const x=(k>>2)%W,y=Math.floor((k>>2)/W);
    for(let nd=0;nd<4;nd++){
      if(nd===oposta(d))continue;
      const nx=x+(nd===1?1:nd===3?-1:0),ny=y+(nd===2?1:nd===0?-1:0);
      if(nx<0||nx>=W||ny<0||ny>=H)continue;
      const q=[xs[nx],ys[ny]];
      if(!livre(p,q,rs)||rs.some(r=>dentro(q,r)))continue;
      const ng=g+manhattan(p,q)+(d===nd?0:CURVA)+penalidade(p,q,anteriores), nk=id(nx,ny,nd);
      if(ng>=(custos.get(nk)??Infinity))continue;
      custos.set(nk,ng);pais.set(nk,k);fila.push([ng+manhattan(q,t),ng,nk]);
    }
  }
  return {};
}

const FACES=["N","E","S","W"], V=[[0,-1],[1,0],[0,1],[-1,0]];
export function stub(contato,tamanho){
  const d=V[FACES.indexOf(contato.face)];
  return [contato.x+d[0]*tamanho,contato.y+d[1]*tamanho];
}
export function stubLivre(contato,codigo,rs,tamanho){
  return livre([contato.x,contato.y],stub(contato,tamanho),rs.filter(r=>r.codigo!==codigo));
}

// Caminhos rápidos (reta, L, Z pelas duas orientações e canais de entorno).
// Testa stubs reais e todos os segmentos antes de comparar custos.
export function caminho(a,b,mae,filho,rs,tamanho,anteriores,{busca=true,limite=50000}={}){
  const A=[a.x,a.y],B=[b.x,b.y],s=stub(a,tamanho),t=stub(b,tamanho);
  const ds=FACES.indexOf(a.face),dt=oposta(FACES.indexOf(b.face));
  if(!stubLivre(a,mae,rs,tamanho)||!stubLivre(b,filho,rs,tamanho))return {};
  const validar=meio=>{
    const interno=meio.filter((p,i)=>!i||!igual(p,meio[i-1]));
    for(let i=1;i<interno.length;i++)if(!livre(interno[i-1],interno[i],rs))return null;
    const ps=simplificar([A,...interno,B]);
    if(ps.length<2||dir(ps[0],ps[1])!==ds||dir(ps.at(-2),ps.at(-1))!==dt)return null;
    if(manhattan(ps[0],ps[1])<tamanho-1e-9||manhattan(ps.at(-2),ps.at(-1))<tamanho-1e-9)return null;
    for(let i=2;i<ps.length;i++)if(dir(ps[i-2],ps[i-1])===oposta(dir(ps[i-1],ps[i])))return null;
    // Com stubs coincidentes, ainda é preciso que a área de cada ponta esteja livre.
    return ps;
  };
  let melhor=null,valor=Infinity;
  const tentar=m=>{
    const ps=validar(m);
    if(!ps)return;
    const c=custoRota(ps,anteriores);
    if(c<valor){valor=c;melhor=ps;}
  };
  if(s[0]===t[0]||s[1]===t[1])tentar([s,t]);
  const mx=(s[0]+t[0])/2,my=(s[1]+t[1])/2;
  tentar([s,[mx,s[1]],[mx,t[1]],t]);
  tentar([s,[s[0],my],[t[0],my],t]);
  tentar([s,[s[0],t[1]],t]);tentar([s,[t[0],s[1]],t]);
  // Alternativas próximas e limites das caixas que interceptam a região.
  // Não varrer canais distantes se já há uma alternativa curta sem conflito.
  if(valor<=manhattan(A,B)+CURVA*2)return {pontos:melhor};
  const margem=32;
  const relevantes=rs.filter(r=>r.l<=Math.max(s[0],t[0])+margem&&r.r>=Math.min(s[0],t[0])-margem&&r.t<=Math.max(s[1],t[1])+margem&&r.b>=Math.min(s[1],t[1])-margem);
  const xx=[mx-8,mx+8,...relevantes.flatMap(r=>[r.l,r.r])];
  const yy=[my-8,my+8,...relevantes.flatMap(r=>[r.t,r.b])];
  for(const x of new Set(xx))tentar([s,[x,s[1]],[x,t[1]],t]);
  for(const y of new Set(yy))tentar([s,[s[0],y],[t[0],y],t]);
  if(melhor||!busca)return {pontos:melhor};
  // Primeiro busca local. Se falhar, usa todos os obstáculos, incluindo
  // canais externos; não confunde esgotamento do orçamento com impossibilidade.
  const R=buscar(s,t,ds,dt,relevantes,anteriores,limite);
  if(R.pontos){const ps=validar(R.pontos);if(ps)return {pontos:ps};}
  const G=buscar(s,t,ds,dt,rs,anteriores,limite);
  return G.pontos?{pontos:validar(G.pontos)}:G;
}
