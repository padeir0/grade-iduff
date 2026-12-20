import { caixa, atravessa } from "../../js/core/rota-entorno.js";
import { medirDesenho } from "../../js/core/metricas-desenho.js";
// Grupo 5 da spec (§8): js/core/rota.js, com grades montadas à mão.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LADO_NO, STUB, PASSO_CONTATO, ESPESSURA_ARESTA,
  chaveAresta, facesIniciais, calcularRotas, completarArestas,
} from "../../js/core/rota.js";

// ---------- apoio ----------

const FACES = ["N", "E", "S", "W"];
const DIR = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const EPS = 1e-9;

// PRNG de semente fixa (mulberry32): uma falha se repete em toda execução.
function prng(semente) {
  return () => {
    let t = (semente += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const escolher = (r, lista) => lista[Math.floor(r() * lista.length)];
// Mistura grade grossa (força alinhamentos e coincidências), reais e valores longe.
const coord = (r) => {
  const t = r();
  if (t < 0.6) return Math.floor(r() * 17 - 8) * 16;
  if (t < 0.95) return r() * 600 - 300;
  return r() * 2e6 - 1e6;
};

const no = (x, y, extra = {}) => ({
  pre: [], co: [], ...extra, view: { noGrafo: true, x, y, arestas: {}, ...extra.view },
});
const grade = (disciplinas) => ({ disciplinas });
const congelar = (o) => {
  if (o !== null && typeof o === "object") Object.values(o).forEach(congelar);
  return Object.freeze(o);
};

const noSegmento = ([x, y], [ax, ay], [bx, by]) =>
  x >= Math.min(ax, bx) - EPS && x <= Math.max(ax, bx) + EPS
  && y >= Math.min(ay, by) - EPS && y <= Math.max(ay, by) + EPS;

// I1, I2, I3 e a passagem, em ordem, por todos os waypoints.
function conferir(pontos, A, faceA, B, faceB, waypoints = []) {
  const contexto = JSON.stringify({ A, faceA, B, faceB, waypoints, pontos });
  assert.deepEqual(pontos[0], [A.x, A.y], contexto);
  assert.deepEqual(pontos.at(-1), [B.x, B.y], contexto);
  const horizontal = pontos.slice(1).map((q, i) => {
    const p = pontos[i];
    assert.ok((p[0] === q[0]) !== (p[1] === q[1]), `I1/I2 segmento ${i}: ${contexto}`);
    return p[1] === q[1];
  });
  // Alternar H/V exclui de uma vez colineares e retornos de 180°.
  horizontal.slice(1).forEach((h, i) => assert.notEqual(h, horizontal[i], `I2: ${contexto}`));
  const ponta = (p, q, [dx, dy]) => (q[0] - p[0]) * dx + (q[1] - p[1]) * dy;
  assert.ok(ponta(pontos[0], pontos[1], DIR[faceA]) >= STUB - EPS, `I3 saída: ${contexto}`);
  assert.ok(ponta(pontos.at(-1), pontos.at(-2), DIR[faceB]) >= STUB - EPS, `I3 chegada: ${contexto}`);
  let i = 0;
  for (const w of waypoints) {
    while (i < pontos.length - 1 && !noSegmento(w, pontos[i], pontos[i + 1])) i++;
    assert.ok(i < pontos.length - 1, `waypoint ${w} fora da rota: ${contexto}`);
  }
}

const conferirGrade = (g) => {
  for (const r of calcularRotas(g).values()) {
    conferir(r.pontos, r.contatoMae, r.contatoMae.face, r.contatoFilho, r.contatoFilho.face, r.quinas ?? []);
  }
};
const rota = (g, filho = "B", mae = "A") => calcularRotas(g).get(chaveAresta(filho, mae));
const par = (x = 400, y = 100, extra = {}) => grade({ A: no(0, 0), B: no(x, y, { pre: ["A"], ...extra }) });

// ---------- constantes e faces ----------

test("constantes e chave de aresta", () => {
  assert.deepEqual([LADO_NO, STUB, PASSO_CONTATO, ESPESSURA_ARESTA], [128, 16, 12, 4]);
  assert.equal(chaveAresta("B", "A"), "B:A");
});

test("facesIniciais: lateral a partir de 160 entre centros; antes disso, mesma coluna", () => {
  const f = (x, y) => Object.values(facesIniciais({ x: 0, y: 0 }, { x, y })).join("");
  assert.equal(f(160, 50), "EW");
  assert.equal(f(-160, 50), "WE");
  assert.equal(f(159, 50), "SN");
  assert.equal(f(-159, -50), "NS");
  assert.equal(f(0, 0), "SN");
});

// A geometria real deve satisfazer I1–I5 inclusive quando uma disciplina que
// não participa da relação é arrastada para o caminho.
function verificar(g,rs=calcularRotas(g)){
  for(const r of rs.values()){
    conferir(r.pontos,r.contatoMae,r.contatoMae.face,r.contatoFilho,r.contatoFilho.face);
    for(const [c,d] of Object.entries(g.disciplinas)){
      if(!d.view.noGrafo)continue;
      const box=caixa(c,d.view.x,d.view.y,LADO_NO/2);
      for(let i=1;i<r.pontos.length;i++)assert.ok(!atravessa(r.pontos[i-1],r.pontos[i],box),JSON.stringify({r,c,box}));
    }
  }
  return rs;
}
test("contorno de obstáculo não incidente, inclusive arrasto e dois obstáculos",()=>{
  const g=par(600,0);
  const antes=rota(g).pontos;
  g.disciplinas.C=no(300,0);
  assert.notDeepEqual(rota(g).pontos,antes);verificar(g);
  g.disciplinas.D=no(300,-140);verificar(g);
  assert.ok(rota(g));delete g.disciplinas.C;delete g.disciplinas.D;
  assert.deepEqual(rota(g).pontos,antes);
});
test("co mútuo único, ocultas, metadados antigos ignorados",()=>{
  const g=grade({A:no(0,0,{co:["B"]}),B:no(300,0,{co:["A"]}),C:no(600,0,{pre:["A"],view:{noGrafo:false}})});
  const r=verificar(g);assert.equal(r.size,1);assert.equal([...r.values()][0].mutua,true);
  g.disciplinas.A.view.arestas.B={saida:"N",entrada:"N",quinas:[[1e8,-1e8]]};
  assert.deepEqual(calcularRotas(g),r);
  completarArestas(g);assert.equal(g.disciplinas.A.view.arestas.B.quinas,null);
});
test("sobreposição impossível não fabrica rota",()=>{
  const g=par(0,0);const r=verificar(g);assert.equal(r.size,0);assert.ok(r.indisponiveis.has("B:A"));
});
test("margem estreita, retorno, stubs bloqueados e coordenadas negativas",()=>{
  for(const [x,y] of [[-300.1,-100.3],[0,250.4],[170,0],[132,0]]){
    const g=par(x,y);assert.ok(verificar(g).size);
    g.disciplinas.C=no(120,-100);verificar(g);
  }
});
test("2000 geometrias determinísticas, ortogonalidade, stubs e I5",()=>{
  const r=prng(818);for(let i=0;i<2000;i++){
    const g=par(coord(r),coord(r));
    g.disciplinas.C=no(coord(r),coord(r));
    if(i%2)g.disciplinas.D=no(coord(r),coord(r));
    const antes=structuredClone(g),rs=verificar(g);
    assert.deepEqual(g,antes);if(i%20===0)assert.deepEqual(calcularRotas(g),rs);
    assert.equal(rs.size+rs.indisponiveis.size,1);
  }
});
test("métrica distingue cruzamento, coincidência, quina e colisão",()=>{
  const contato=(x,y)=>({x,y});
  const r=(pontos)=>({pontos,contatoMae:contato(...pontos[0]),contatoFilho:contato(...pontos.at(-1))});
  const rotas=new Map([["a",r([[0,0],[100,0]])],["b",r([[50,-30],[50,30]])],["c",r([[0,0],[20,0]])]]);
  const m=medirDesenho(grade({}),rotas);
  assert.equal(m.cruzamentos,1);assert.equal(m.coincidencia,20);assert.equal(m.comprimento,180);
});

test("fase rápida nunca reutiliza rota bloqueada por nó não incidente",()=>{
  const g=par(600,0),antes=calcularRotas(g);
  g.disciplinas.C=no(300,0);
  const r=verificar(g,calcularRotas(g,{rapido:true,anterioresValidas:antes}));
  if(r.size)assert.notDeepEqual(r.get("B:A").pontos,antes.get("B:A").pontos);
  else assert.ok(r.indisponiveis.has("B:A"));
  const final=verificar(g);assert.ok(final.size);
  assert.deepEqual(calcularRotas(structuredClone(g)),final);
});
test("rotas impossíveis não impedem ligações separadas",()=>{
  const g=grade({A:no(0,0), B:no(0,0,{pre:["A"]}), C:no(400,300),D:no(800,300,{pre:["C"]})});
  const r=verificar(g);
  assert.equal(r.size,1);assert.ok(r.has("D:C"));assert.ok(r.indisponiveis.has("B:A"));
});
