// Integração dos módulos REAIS de core/ para os dados entregues, sem DOM/rede.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validarGrade, serializar } from "../../js/core/schema.js";
import { lerEmentas, aplicarEmentas } from "../../js/core/ementas.js";
import { prepararGrade } from "../../js/core/preparar.js";
import { posicionar, posicaoLivre, reorganizar } from "../../js/core/layout.js";
import { corPadrao, corDoTexto, contraste } from "../../js/core/paleta.js";
import { calcularRotas, completarArestas, definirFace, inserirQuina, LADO_NO, STUB, MARGEM_CONTATO } from "../../js/core/rota.js";
import { limitesDosCentros, ajustarATela, mundoParaTela } from "../../js/core/viewport.js";
import { criarEstado } from "../../js/core/estado.js";
import { removerDoGrafo, adicionarAoGrafo } from "../../js/core/nografo.js";
import { dependentesDeOcultos } from "../../js/core/apresentacao.js";
import { criarGestosDoGrafo } from "../../js/core/apresentacao-gestos.js";
import { passouDoLimiar } from "../../js/core/gestos.js";

const ler = (p) => readFileSync(new URL("../../data/" + p, import.meta.url), "utf8");
const ementas = lerEmentas(JSON.parse(ler("ementas/index.json"))
  .map(nome => ({ nome, texto: ler("ementas/" + nome) })));
const deps = { posicionar, corPadrao, completarArestas, lado: LADO_NO, stub: STUB };
const preparar = (g) => prepararGrade(g, deps);
const direcoes = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const eps = 1e-8;

function conferirRotas(g) {
  for (const r of calcularRotas(g).values()) {
    const { pontos: p, contatoMae: a, contatoFilho: b } = r;
    assert.deepEqual(p[0], [a.x, a.y]);
    assert.deepEqual(p.at(-1), [b.x, b.y]);
    const eixos = p.slice(1).map(([x, y], i) => {
      const [ax, ay] = p[i];
      assert.ok((x === ax) !== (y === ay), r.chave + " I1/I2");
      return y === ay;
    });
    for (let i = 1; i < eixos.length; i++) assert.notEqual(eixos[i], eixos[i - 1], r.chave + " I2");
    const projecao = (p0, p1, face) => (p1[0]-p0[0])*direcoes[face][0] + (p1[1]-p0[1])*direcoes[face][1];
    assert.ok(projecao(p[0], p[1], a.face) >= STUB - eps, r.chave + " I3 saída");
    assert.ok(projecao(p.at(-1), p.at(-2), b.face) >= STUB - eps, r.chave + " I3 entrada");
    for (const [c, contato] of [[r.mae, a], [r.filho, b]]) {
      const v = g.disciplinas[c].view;
      assert.ok(v.noGrafo);
      const [dx, dy] = direcoes[contato.face];
      assert.ok(Math.abs((contato.x-v.x)*dx + (contato.y-v.y)*dy - LADO_NO/2) < eps);
      assert.ok(Math.abs((contato.x-v.x)*dy + (contato.y-v.y)*dx) <= LADO_NO/2 + eps);
    }
  }
}

function conferirPreparada(g) {
  const nos = Object.entries(g.disciplinas).filter(([,d]) => d.view.noGrafo);
  for (const [c,d] of Object.entries(g.disciplinas)) {
    assert.ok(d.view && d.student, c);
    if (!d.view.noGrafo) continue;
    const { x, y, color, arestas } = d.view;
    assert.ok(Number.isFinite(x) && Number.isFinite(y), c);
    assert.match(color, /^#[0-9A-F]{6}$/);
    assert.ok(contraste(color, corDoTexto(color)) >= 4.5, c);
    for (const mae of [...d.pre, ...d.co]) {
      if (g.disciplinas[mae].view.noGrafo) assert.ok(arestas[mae], c + ":" + mae);
    }
  }
  for (let i=0;i<nos.length;i++) for (let j=i+1;j<nos.length;j++) {
    const a=nos[i][1].view,b=nos[j][1].view;
    assert.ok(Math.abs(a.x-b.x)>=LADO_NO-eps || Math.abs(a.y-b.y)>=LADO_NO-eps, "sobreposição");
  }
  conferirRotas(g);
  const lim = limitesDosCentros(nos.map(([,d])=>d.view), LADO_NO);
  assert.equal(lim.x0, Math.min(...nos.map(([,d])=>d.view.x))-LADO_NO/2);
  assert.equal(lim.x1, Math.max(...nos.map(([,d])=>d.view.x))+LADO_NO/2);
  const vp = ajustarATela(lim, { largura: 4000, altura: 2400, margemInferior: 200 });
  const sup = mundoParaTela(vp,{x:lim.x0,y:lim.y0});
  const inf = mundoParaTela(vp,{x:lim.x1,y:lim.y1});
  assert.ok(sup.x>=0 && sup.y>=0 && inf.x<=4000 && inf.y<=2200);
}

for (const { arquivo } of JSON.parse(ler("matriz-json/index.json"))) {
  test(arquivo + ": dados, ementas, layout, paleta, rotas, serialização, histórico e reinserção", () => {
    const validada = validarGrade(ler("matriz-json/" + arquivo));
    assert.deepEqual(validada.fatais, []);
    assert.deepEqual(validada.descartes, []);
    const e = aplicarEmentas(validada.grade, ementas);
    // O XLS de ADM contém apenas códigos VGD de atividades complementares.
    if (arquivo === "administracao.json") assert.equal(e.preenchidas, 0);
    else assert.ok(e.preenchidas > 0);
    assert.deepEqual(e.avisos, []);
    const g = preparar(e.grade);
    assert.deepEqual(preparar(g), g);
    conferirPreparada(g);
    const texto = serializar(g);
    const volta = validarGrade(texto);
    assert.deepEqual(volta.fatais, []);
    assert.deepEqual(volta.descartes, []);
    assert.deepEqual(volta.grade, g);
    assert.equal(serializar(volta.grade), texto);

    let salvo = null;
    const adaptador = { ler: () => salvo, escrever: s => { salvo = s; }, limpar: () => { salvo = null; } };
    const estado = criarEstado({ adaptador, preparar, atrasoGravacaoMs: 0 });
    estado.abrir(g);
    const exemplo = [...calcularRotas(g).values()].find(r => r.tipo === "pre");
    const codigo = exemplo.mae;
    estado.aplicar("Remover", r => removerDoGrafo(r, codigo));
    const removida = estado.grade;
    assert.equal(removida.disciplinas[codigo].view.noGrafo, false);
    assert.ok(dependentesDeOcultos(removida).has(exemplo.filho));
    assert.equal(estado.desfazer(), "Remover");
    assert.deepEqual(estado.grade, g);
    assert.equal(estado.refazer(), "Remover");
    assert.deepEqual(estado.grade, removida);
    conferirPreparada(removida);
    estado.aplicar("Adicionar", r => adicionarAoGrafo(r, codigo, g.disciplinas[codigo].view, { ...deps, posicaoLivre }));
    conferirPreparada(estado.grade);
    assert.deepEqual(estado.grade.disciplinas[codigo].student, g.disciplinas[codigo].student);
    estado.aplicar("Editar", r => {
      r.disciplinas[codigo].student.concluida = true;
      const rota = calcularRotas(r).get(exemplo.chave);
      const novaFace = rota.contatoFilho.face === "N" ? "S" : "N";
      definirFace(r, exemplo.filho, codigo, "entrada", novaFace);
      const p = calcularRotas(r).get(exemplo.chave).pontos;
      inserirQuina(r, exemplo.filho, codigo, { x:(p[0][0]+p[1][0])/2, y:(p[0][1]+p[1][1])/2 });
    });
    conferirRotas(estado.grade);
    assert.ok(estado.grade.disciplinas[exemplo.filho].view.arestas[codigo].quinas.length);
    estado.gravarAgora();
    const recarga = criarEstado({ adaptador, preparar });
    assert.equal(recarga.carregarSalvo().situacao, "aberta");
    assert.deepEqual(recarga.grade, estado.grade);
    assert.ok(!recarga.podeDesfazer);
    // Layout reorganizado troca posições mas conserva dados.
    const pos = reorganizar(estado.grade, deps);
    assert.equal(pos.size, Object.values(estado.grade.disciplinas).filter(d => d.view.noGrafo).length);
  });
}

test("rotas ocultas importadas são preservadas sem criar novas; aviso transitivo só de pré", () => {
  const no = (x, pre=[], co=[], noGrafo=true) => ({ tipo:"obrigatoria", pre, co, view:{x,y:0,noGrafo,arestas:{}} });
  const g={ disciplinas:{ A:no(0,[],[],false), B:no(300,["A"]), C:no(600,["B"]), D:no(900,[],["A"]), E:no(1200,["A"]) }};
  const metadado={saida:"N",entrada:"S",quinas:[[12,34]]};
  g.disciplinas.B.view.arestas.A=metadado;
  completarArestas(g,{refazer:true});
  assert.deepEqual(g.disciplinas.B.view.arestas.A,metadado);
  assert.deepEqual(g.disciplinas.E.view.arestas,{});
  assert.deepEqual(g.disciplinas.D.view.arestas,{});
  assert.deepEqual(dependentesDeOcultos(g),new Set(["B","C","E"]));
  g.disciplinas.A.view.noGrafo=true;
  completarArestas(g);
  assert.ok(g.disciplinas.E.view.arestas.A);
  assert.equal(dependentesDeOcultos(g).size,0);
});

test("contatos muito numerosos cabem na face, espaçados e simétricos", () => {
  const disciplinas={ A:{ pre:[],co:[],view:{noGrafo:true,x:0,y:0,arestas:{}} } };
  for(let i=0;i<30;i++) disciplinas["B"+i]={pre:["A"],co:[],view:{noGrafo:true,x:300,y:200*i,arestas:{}}};
  const g={disciplinas};
  completarArestas(g);
  conferirRotas(g);
  const ys=[...calcularRotas(g).values()].map(r=>r.contatoMae.y);
  assert.equal(new Set(ys).size,ys.length);
  assert.ok(Math.max(...ys)<=LADO_NO/2-MARGEM_CONTATO+eps);
  assert.ok(Math.abs(Math.min(...ys)+Math.max(...ys))<eps);
});

test("transferência de edição para pinça usa as posições atuais, sem clique", () => {
  const chamadas=[];
  const g=criarGestosDoGrafo({passouDoLimiar,aoPan:(...v)=>chamadas.push(["pan",...v]),
    aoPinca:(...v)=>chamadas.push(["pinça",...v]),aoClicar:()=>chamadas.push(["clique"]),aoPressionarModo:()=>true});
  assert.equal(g.pressionar(1,0,0,{tipo:"no"},{}),"modo");
  g.iniciarPinca(new Map([[1,{x:5,y:0}],[2,{x:25,y:0}]]));
  g.mover(2,35,0);
  assert.deepEqual(chamadas[0],["pinça",{x:5,y:0},{x:25,y:0},{x:5,y:0},{x:35,y:0}]);
  g.soltar(2); g.soltar(1);
  assert.equal(g.estado,"livre"); assert.equal(chamadas.length,1);
});
