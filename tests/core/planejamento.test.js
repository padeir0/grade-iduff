import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ordenarPrioridade, recomendar, planejar } from "../../js/core/planejamento.js";
import { chConcluida, disponiveis, selecaoValida } from "../../js/core/graph.js";
import { reorganizar, passoColunas } from "../../js/core/layout.js";
import { aplicarReorganizacao } from "../../js/core/edicao.js";
import { LADO_NO, STUB, completarArestas, calcularRotas } from "../../js/core/rota.js";
import { prepararGrade } from "../../js/core/preparar.js";
import { posicionar } from "../../js/core/layout.js";
import { corPadrao } from "../../js/core/paleta.js";
import { validarGrade } from "../../js/core/schema.js";

const d = (cargaHoraria, pre=[], props={}) => ({
  cargaHoraria, pre, co:[], tipo:"obrigatoria", periodo:1, cargaHorariaMinima:0,
  student:{concluida:false,cursando:false}, ...props,
});
const grade = disciplinas => ({periodos:8,maximoPeriodos:12,disciplinas});

test("prioridade estrutural: diamante conta uma só vez, co não trava, ocultas e concluídas contam",()=>{
  const g=grade({A:d(90),B:d(60,["A"]),C:d(30,["A"]),D:d(60,["B","C"],{student:{concluida:true}}),
    E:d(15,[],{co:["A"],tipo:"optativa",periodo:0,view:{noGrafo:false}})});
  const {ranking,prioridades}=ordenarPrioridade(g);
  assert.equal(prioridades.get("A"),3);
  assert.equal(prioridades.get("B"),1);
  assert.equal(prioridades.get("C"),1);
  assert.equal(prioridades.get("E"),0);
  assert.equal(ranking[0],"A");
  assert.ok(!recomendar(g,100).selecao.has("D"));
});
test("guloso pula candidata que não cabe, não usa horas do período corrente, entrada intacta",()=>{
  const g=grade({A:d(90),B:d(60),C:d(30),X:d(60,["A"]),Y:d(60,["A"]),Z:d(60,["A"]),W:d(60,["B"]),V:d(60,["C"]),
    M:d(0,[],{cargaHorariaMinima:30})});
  const antes=structuredClone(g);
  const r=recomendar(g,120);
  assert.deepEqual([...r.selecao],["A","C"]);
  assert.equal(r.total,120); assert.equal(r.saldo,0);
  assert.deepEqual(g,antes);
});
test("co mútuo, cadeia, co concluída, desconto de CH já selecionada e CH zero",()=>{
  const g=grade({A:d(60,[],{co:["B"]}),B:d(30,[],{co:["A","C"]}),C:d(0),
    D:d(60,[],{co:["E"]}),E:d(10,[],{student:{concluida:true}})});
  assert.deepEqual([...recomendar(g,90).selecao],["A","B","C"]);
  const r=recomendar(g,60);
  assert.deepEqual([...r.selecao],["C","D"]); assert.equal(r.total,60);
  assert.ok(selecaoValida(r.selecao,g));
});
test("optativa oculta excluída; empate obrigatória/período/código, cursando não libera pré",()=>{
  const g=grade({Z:d(60,[],{tipo:"optativa",periodo:0,view:{noGrafo:false}}),C:d(60,[],{periodo:2}),B:d(60,[],{periodo:1}),
    A:d(60,[],{periodo:1,student:{cursando:true}}),P:d(60,["A"])});
  assert.deepEqual([...recomendar(g,240).selecao],["A","B","C"]);
  assert.ok(!disponiveis(g).has("P"));
});
test("previsão atualiza conclusões e CH somente no período seguinte; override e impasse finito",()=>{
  const g=grade({A:d(50),B:d(50,["A"]),C:d(60,["B"],{cargaHorariaMinima:100}),D:d(500)});
  const antes=structuredClone(g);
  const p=planejar(g,50,new Map([[3,60]]));
  assert.deepEqual(p.periodos.map(r=>r.codigos),[["A"],["B"],["C"]]);
  assert.deepEqual(p.naoPlanejadas,["D"]);
  assert.deepEqual(g,antes);
  assert.equal(p.colunas.get("D"),4);
  assert.throws(()=>planejar(g,0),/carga horária/i);
  assert.throws(()=>planejar(g,60,new Map([[0,50]])),/inválido/);
});
test("período vazio até override maior e CH mínima impossível terminam",()=>{
  const g=grade({A:d(100),B:d(10,[],{cargaHorariaMinima:999})});
  const p=planejar(g,30,new Map([[3,100]]));
  assert.deepEqual(p.periodos.map(r=>r.codigos),[[],[],["A"]]);
  assert.deepEqual(p.naoPlanejadas,["B"]);
});
const medidas={lado:LADO_NO,stub:STUB};
for (const arquivo of ["matematica","fisica","quimica_bacharelado","quimica_licenciatura","administracao","geografia"]){
  test(`${arquivo}: previsão respeita CH, requisitos, layout e schema`,()=>{
    const raw=JSON.parse(fs.readFileSync(new URL(`../../data/matriz-json/${arquivo}.json`,import.meta.url)));
    const g=prepararGrade(validarGrade(raw).grade,{posicionar,corPadrao,completarArestas,...medidas});
    const antes=structuredClone(g);
    const plan=planejar(g,300);
    assert.deepEqual(plan.periodos[0]?.codigos??[],[...recomendar(g,300).selecao]);
    const copia=structuredClone(g);
    for(const r of plan.periodos){
      const S=new Set(r.codigos), D=disponiveis(copia);
      assert.ok(r.total<=r.limite);
      assert.equal(r.total,[...S].reduce((s,c)=>s+copia.disciplinas[c].cargaHoraria,0));
      assert.ok([...S].every(c=>D.has(c)));
      assert.ok(selecaoValida(S,copia));
      for(const c of S){copia.disciplinas[c].student.concluida=true;copia.disciplinas[c].student.cursando=false;}
    }
    const posicoes=reorganizar(g,{...medidas,colunasPorCodigo:plan.colunas});
    assert.deepEqual(posicoes,reorganizar(g,{...medidas,colunasPorCodigo:plan.colunas}));
    for(const [c,p] of posicoes) assert.equal(p.x,plan.colunas.get(c)*passoColunas(medidas));
    const ps=[...posicoes.values()];
    for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++)
      assert.ok(Math.abs(ps[i].x-ps[j].x)>=LADO_NO||Math.abs(ps[i].y-ps[j].y)>=LADO_NO);
    assert.deepEqual(g,antes);
    aplicarReorganizacao(g,posicoes,{completarArestas});
    for(const [c,x] of Object.entries(g.disciplinas)){
      assert.equal(x.periodo,antes.disciplinas[c].periodo);
      assert.deepEqual(x.student,antes.disciplinas[c].student);
      assert.equal(x.view.noGrafo,antes.disciplinas[c].view.noGrafo);
    }
    assert.ok(validarGrade(g).grade);
    const rotas=calcularRotas(g);
    assert.ok(rotas.size);
    const direcoes={N:[0,-1],E:[1,0],S:[0,1],W:[-1,0]};
    for(const r of rotas.values()){
      const ps=r.pontos;
      const eixos=ps.slice(1).map(([x,y],i)=>{
        const [a,b]=ps[i];
        assert.ok((x===a)!==(y===b),"I1/I2");
        return y===b;
      });
      for(let i=1;i<eixos.length;i++) assert.notEqual(eixos[i-1],eixos[i],"I2");
      for(const [a,b,c] of [[ps[0],ps[1],r.contatoMae],[ps.at(-1),ps.at(-2),r.contatoFilho]]){
        const [dx,dy]=direcoes[c.face];
        assert.deepEqual(a,[c.x,c.y]);
        assert.ok((b[0]-a[0])*dx+(b[1]-a[1])*dy>=STUB-1e-8,"I3");
      }
    }
    assert.ok(chConcluida(copia)>=chConcluida(g));
  });
}

test("opcionais nunca selecionadas; pacote opcional impede obrigatória e CH real conta",()=>{
  const g=grade({O:d(60,[],{tipo:"optativa"}),E:d(60,[],{tipo:"eletiva"}),
    A:d(60,["O"]),B:d(60,[],{co:["E"]}),C:d(60,[],{cargaHorariaMinima:60}),
    D:d(60,[],{view:{noGrafo:false}})});
  const p=planejar(g,600);
  assert.deepEqual([...recomendar(g,600).selecao],["D"]);
  assert.deepEqual(p.naoPlanejadas,["A","B"]);
  assert.match(p.motivos.get("A"),/opcional/);assert.match(p.motivos.get("B"),/opcional/);
  assert.ok(!p.colunas.has("O")&&!p.colunas.has("E"));
  g.disciplinas.O.student.concluida=true;
  const r=recomendar(g,600);
  assert.ok(r.selecao.has("A")&&r.selecao.has("C")&&!r.selecao.has("E"));
});
test("fixos pessoais preservam exatos concluídas e opcionais, inclusive fora da malha",()=>{
  const v=(x,y)=>({noGrafo:true,x,y});
  const g=grade({A:d(60,[],{student:{concluida:true},view:v(-12.345,22.678)}),
    B:d(60,[],{tipo:"optativa",view:v(900.1,-200.4)}),
    C:d(60,["A"],{view:v(99,99)}),D:d(60,[],{tipo:"eletiva",student:{concluida:true},view:v(811.25,500.123)})});
  const p=planejar(g,120);
  const fixos=new Set(["A","B","D"]), origemX=811.25+passoColunas(medidas);
  const ps=reorganizar(g,{...medidas,fixos,origemX,colunasPorCodigo:new Map([...p.colunas].map(([c,k])=>[c,k-1]))});
  assert.deepEqual([...ps.keys()],["C"]);assert.equal(ps.get("C").x,origemX);
  const antes=structuredClone(g);aplicarReorganizacao(g,ps,{completarArestas});
  for(const c of fixos)assert.deepEqual([g.disciplinas[c].view.x,g.disciplinas[c].view.y],[antes.disciplinas[c].view.x,antes.disciplinas[c].view.y]);
});
