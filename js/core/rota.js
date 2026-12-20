// Relações visíveis, contatos distribuídos e roteamento automático.
import { caixa, caminho, stubLivre, atravessa, MARGEM_ROTA } from "./rota-entorno.js";
// ---------- constantes geométricas (únicas no app) ----------

export const LADO_NO = 128; // lado do nó quadrado
export const STUB = 16; // trecho reto mínimo junto a cada face
export const PASSO_CONTATO = 12; // deslocamento entre arestas na mesma face
export const MARGEM_CONTATO = 8; // distância mínima do canto
export const ESPESSURA_ARESTA = 4; // espessura visual; passo maior para distinguir contatos

// Abaixo desta distância horizontal entre centros, os nós contam como "mesma
// coluna": não há espaço para os dois stubs entre as faces E e W, e uma aresta
// lateral teria que dar uma volta.
export const DISTANCIA_MESMA_COLUNA = LADO_NO + 2 * STUB;

const DIRECOES = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

export const chaveAresta = (filho, mae) => `${filho}:${mae}`;

// ---------- faces ----------

// Faces escolhidas ao posicionar. No empate de altura na mesma coluna a mãe é
// tratada como se estivesse acima, só para o resultado ser determinístico.
export function facesIniciais(centroMae, centroFilho) {
  const dx = centroFilho.x - centroMae.x;
  if (Math.abs(dx) < DISTANCIA_MESMA_COLUNA) {
    return centroFilho.y >= centroMae.y
      ? { saida: "S", entrada: "N" }
      : { saida: "N", entrada: "S" };
  }
  return dx > 0 ? { saida: "E", entrada: "W" } : { saida: "W", entrada: "E" };
}

const disciplina = (grade, codigo) =>
  Object.hasOwn(grade.disciplinas, codigo) ? grade.disciplinas[codigo] : undefined;

const centro = (d) =>
  Number.isFinite(d?.view?.x) && Number.isFinite(d.view.y) ? { x: d.view.x, y: d.view.y } : null;


// Co mútuo é desenhado uma vez só, pela entrada da disciplina de menor código.
const coIgnorado = (grade, filho, mae) =>
  mae < filho
  && (disciplina(grade, filho)?.co?.includes(mae) ?? false)
  && (disciplina(grade, mae)?.co?.includes(filho) ?? false);

const comparar = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Arestas que aparecem no grafo, ainda sem pontos de contato.
function arestasDesenhadas(grade) {
  const arestas = new Map();
  const noGrafo = (d) => (d?.view?.noGrafo === true ? centro(d) : null);
  for (const [filho, d] of Object.entries(grade.disciplinas)) {
    const centroFilho = noGrafo(d);
    if (!centroFilho) continue;
    for (const tipo of ["pre", "co"]) {
      for (const mae of d[tipo] ?? []) {
        const chave = chaveAresta(filho, mae);
        const centroMae = noGrafo(disciplina(grade, mae));
        if (mae === filho || !centroMae || arestas.has(chave) || (tipo === "co" && coIgnorado(grade, filho, mae))) continue;
        const padrao = facesIniciais(centroMae, centroFilho);
        arestas.set(chave, {
          chave,
          filho,
          mae,
          tipo,
          saida: padrao.saida,
          entrada: padrao.entrada,
          mutua: tipo === "co" && (disciplina(grade, mae).co?.includes(filho) ?? false),
          centroMae,
          centroFilho,
        });
      }
    }
  }
  return arestas;
}

// Pontos de contato. Cada face junta as arestas que SAEM dela (o nó é mãe) e as
// que ENTRAM (o nó é filho), ordenadas pela posição da outra ponta ao longo da
// face, o que reduz cruzamentos, e deslocadas simetricamente em torno do centro.
function contatos(arestas) {
  const faces = new Map();
  const registrar = (codigo, face, item) => {
    const id = face + codigo;
    if (!faces.has(id)) faces.set(id, { face, itens: [] });
    faces.get(id).itens.push(item);
  };
  for (const a of arestas.values()) {
    registrar(a.mae, a.saida, { aresta: a, campo: "contatoMae", no: a.centroMae, outro: a.centroFilho, codigo: a.filho });
    registrar(a.filho, a.entrada, { aresta: a, campo: "contatoFilho", no: a.centroFilho, outro: a.centroMae, codigo: a.mae });
  }
  for (const { face, itens } of faces.values()) {
    const eixo = face === "N" || face === "S" ? "x" : "y";
    itens.sort((p, q) =>
      p.outro[eixo] - q.outro[eixo]
      || comparar(p.codigo, q.codigo)
      || comparar(p.aresta.chave, q.aresta.chave));
    // Mantém os contatos sobre a face mesmo em nós com muitos requisitos.
    const passo = Math.min(PASSO_CONTATO, (LADO_NO - 2 * MARGEM_CONTATO) / Math.max(1, itens.length - 1));
    itens.forEach(({ aresta, campo, no }, i) => {
      const [dx, dy] = DIRECOES[face];
      const ponto = { x: no.x + (dx * LADO_NO) / 2, y: no.y + (dy * LADO_NO) / 2, face };
      ponto[eixo] += (i - (itens.length - 1) / 2) * passo;
      aresta[campo] = ponto;
    });
  }
}


// Assinatura de geometria isolada de cor, aluno, ementa e metadados legados.
export function assinaturaGeometria(grade) {
  return JSON.stringify(Object.entries(grade?.disciplinas??{}).filter(([,d])=>d.view?.noGrafo&&centro(d))
    .map(([c,d])=>[c,d.view.x,d.view.y,d.pre,d.co]));
}
const faces=["N","E","S","W"];
function contatoCentral(c,face){
  const [x,y]=DIRECOES[face];return {x:c.x+x*LADO_NO/2,y:c.y+y*LADO_NO/2,face};
}
function escolhas(a,rs){
  const preferidas=facesIniciais(a.centroMae,a.centroFilho);
  const ordenar=(c,outro,p,codigo)=>faces.map(f=>{
    const [dx,dy]=DIRECOES[f];
    return {f,livre:stubLivre(contatoCentral(c,f),codigo,rs,STUB),score:dx*(outro.x-c.x)+dy*(outro.y-c.y)};
  }).sort((a,b)=>Number(b.livre)-Number(a.livre)||Number(b.f===p)-Number(a.f===p)||b.score-a.score)
    .map(a=>a.f);
  const as=ordenar(a.centroMae,a.centroFilho,preferidas.saida,a.mae),
    bs=ordenar(a.centroFilho,a.centroMae,preferidas.entrada,a.filho);
  return as.flatMap((saida,i)=>bs.map((entrada,j)=>({saida,entrada,peso:i+j}))).sort((a,b)=>a.peso-b.peso);
}

// Map contém somente rotas válidas. O Map rotas.indisponiveis contém razões
// separadas por chave, sem polilinhas fictícias. A ordem é estável.
export function calcularRotas(grade,{rapido=false,anterioresValidas=null}={}) {
  const arestas=arestasDesenhadas(grade), ordenadas=[...arestas.values()].sort((a,b)=>comparar(a.chave,b.chave));
  const caixas=m=>Object.entries(grade.disciplinas).filter(([,d])=>d.view?.noGrafo&&centro(d))
    .map(([c,d])=>caixa(c,d.view.x,d.view.y,LADO_NO/2,m));
  const conforto=caixas(MARGEM_ROTA), estreito=caixas(3);
  for(const a of ordenadas){
    a.opcoes=escolhas(a,conforto);a.indice=0;Object.assign(a,a.opcoes[0]);
  }
  let rotas;
  // Uma redistribuição pode bloquear stubs de outras arestas: em cada rodada
  // todos os contatos são reavaliados. Cada aresta avança monotonamente na lista.
  const rodadas=rapido?1:16;
  for(let rodada=0;rodada<rodadas;rodada++){
    contatos(arestas);
    rotas=new Map();rotas.indisponiveis=new Map();const anteriores=[];
    let mudou=false;
    for(const a of ordenadas){
      const {chave,filho,mae,tipo,mutua,contatoMae,contatoFilho}=a;
      const tentar=rs=>caminho(contatoMae,contatoFilho,mae,filho,rs,STUB,anteriores,{busca:!rapido,limite:50000});
      const r=tentar(conforto);const q=r.pontos?r:tentar(estreito);
      a.limitado ||= Boolean(r.limite||q.limite);
      // Durante o gesto, reutilizar uma rota difícil apenas se os contatos
      // continuarem iguais e sua geometria for livre nas caixas atuais.
      if(rapido&&!q.pontos){
        const antiga=anterioresValidas?.get(chave);
        const mesmo=(a,b)=>a.x===b.x&&a.y===b.y&&a.face===b.face;
        if(antiga&&mesmo(antiga.contatoMae,contatoMae)&&mesmo(antiga.contatoFilho,contatoFilho)){
          const ps=antiga.pontos;
          const vedado=ps.slice(1).some((b,i)=>estreito.some(box=>{
            if(i===0&&box.codigo===mae||i===ps.length-2&&box.codigo===filho)return false;
            return atravessa(ps[i],b,box);
          }));
          if(!vedado)q.pontos=ps;
        }
      }
      if(q.pontos){
        rotas.set(chave,{chave,filho,mae,tipo,mutua,contatoMae,contatoFilho,pontos:q.pontos});
        for(let i=1;i<q.pontos.length;i++)anteriores.push([q.pontos[i-1],q.pontos[i]]);
      }else{
        if(rodada<rodadas-1&&a.indice+1<a.opcoes.length){Object.assign(a,a.opcoes[++a.indice]);mudou=true;}
        rotas.indisponiveis.set(chave,rapido?"Busca refinada pendente":a.limitado?"Limite computacional de busca":"Sem caminho com folga e stubs mínimos");
      }
    }
    if(!mudou)break;
  }
  return rotas;
}

// Campos antigos sobrevivem apenas como placeholders de exportação.
export function completarArestas(grade) {
  for(const [filho,d] of Object.entries(grade.disciplinas)){
    const cf=d.view?.noGrafo===true?centro(d):null;
    const novas = {};
    for(const mae of [...(d.pre??[]),...(d.co??[])]){
      const m=disciplina(grade,mae),cm=m?.view?.noGrafo===true?centro(m):null;
      if(mae!==filho&&cf&&cm){
        novas[mae]={...facesIniciais(cm,cf),quinas:null};
      }else if(d.view?.arestas?.[mae])novas[mae]={...d.view.arestas[mae],quinas:null};
    }
    if(d.view)d.view.arestas=novas;
  }
}
