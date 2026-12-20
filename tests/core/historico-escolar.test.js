import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { interpretarHistorico, interpretarSituacao, proporHistorico } from "../../js/core/historico-escolar.js";
import { historico2json } from "../../js/pdf/historico2json.js";
import { carregarHistorico } from "../../js/carregar.js";
import { criarEstado, adaptadorMemoria } from "../../js/core/estado.js";
import { validarGrade, serializar } from "../../js/core/schema.js";
import { chConcluida } from "../../js/core/graph.js";
const A="VFI00053", B="VMA00001", C="VMA00005", X="ZZZ99999";
const raw=()=>JSON.parse(fs.readFileSync(new URL("../../data/matriz-json/matematica.json",import.meta.url)));
const grade=()=>validarGrade(raw()).grade;
const t=(str,x,y,width=12)=>({str,x,y,width});
// Fixture sintética: apenas esquema geométrico, sem dados pessoais.
const cab=(curr="77.01.003")=>[
  t("HISTÓRICO ESCOLAR",210,100,170),t("CURRÍCULO:",291,280,50),t(curr,352,280,35),
  t("CÓDIGO",34,319,32),t("NOME DA DISCIPLINA",203,319,84),t("NOTA",414,319,22),
  t("VS",442,319,11),t("HORAS",481,314,28),t("PERÍODO",537,319,37),
  t("( T - P - E )",475,323,40),
];
function row(c,y,nota="8.0",vs="",per="1º/2025",horas=["30","0","0"]){
  return [t(c,31,y,40),t("DISCIPLINA SINTÉTICA",91,y,100),t(nota,418,y,15),
    ...(vs?[t(vs,445,y,5)]:[]),
    t(horas[0],464,y+0.5,9),t(horas[1],491,y+0.5,9),t(horas[2],518,y+0.5,9),t(per,542,y,27)];
}
const fim=()=>[t("CARGA HORÁRIA CURSADA: 999",25,700,170),t("OBSERVAÇÕES:",25,720,70)];
const paginas=()=>[[...cab(),...row(A,340),...row(B,357,"7,0","*","2º/2025",["60","0","0"]),...fim()],
  [...cab(),...row(C,340,"DISP","","2º/2025",["60","0","0"]),...row(X,357,"CURS"),...fim()]];
test("duas páginas, campos por posição, decimal, asterisco, currículo, código desconhecido",()=>{
  const p=interpretarHistorico(paginas());
  assert.equal(p.linhas.length,4); assert.equal(p.curriculo,"77.01.003");
  assert.equal(p.linhas[1].vs,"*"); assert.equal(p.linhas[1].nota,"7,0");
  const g=grade(), antes=structuredClone(g);
  const r=proporHistorico(g,p);
  assert.equal(r.mudancas.size,3); assert.equal(r.contagem.aprovadas,2);
  assert.equal(r.contagem.dispensas,1); assert.equal(r.contagem.desconhecidas,1);
  assert.equal(r.mudancas.get(B).media,7); assert.equal(r.mudancas.get(B).notaVs,null);
  assert.ok(r.avisos.some(a=>a.includes("VS marcada"))); assert.deepEqual(g,antes);
});
test("rejeita PDF de matriz, currículo errado, página sem tabela/fim, currículo divergente",()=>{
  assert.throws(()=>interpretarHistorico([[t("MATRIZ CURRICULAR",0,10)]]),/cabeçalho/);
  assert.throws(()=>interpretarHistorico([[...cab(),...row(A,340)]]),/final da tabela/);
  const ps=paginas();ps[1][2]=t("3.01.004",352,280,35);
  assert.throws(()=>interpretarHistorico(ps),/inconsistentes/);
  const p=interpretarHistorico(paginas()); p.curriculo="3.01.004";
  assert.throws(()=>proporHistorico(grade(),p),/corresponde/);
});
test("situações: aprovadas, reprovadas, CURS, DISP, VS numérica, inválidas",()=>{
  const sit=(nota,vs="")=>interpretarSituacao({nota,vs});
  assert.equal(sit("6").student.concluida,true);
  assert.equal(sit("5").student.concluida,false);
  assert.equal(sit("CURS").student.cursando,true);
  assert.equal(sit("DISP").student.concluida,true);
  assert.equal(sit("5","7").student.notaVs,7);
  assert.equal(sit("3","7"),null);
  assert.equal(sit("11"),null);
  assert.equal(sit("4","*"),null);
  assert.equal(sit("8","7"),null);
});
test("tentativas ordenadas, conflito de período, preserva VS manual e dificuldade",()=>{
  const g=grade(), p=interpretarHistorico(paginas());
  g.disciplinas[B].student={media:5,notaVs:7,concluida:true,cursando:false,dificuldade:2};
  p.linhas.push({...p.linhas[0],nota:"4",periodo:p.linhas[0].periodo+2});
  p.linhas.push({...p.linhas[2],nota:"CURS"});
  const r=proporHistorico(g,p);
  assert.ok(r.mudancas.get(A).concluida); assert.ok(!r.mudancas.has(B)); assert.ok(!r.mudancas.has(C));
  assert.equal(r.contagem.conflitos,1); assert.equal(g.disciplinas[B].student.dificuldade,2);
});
test("adaptador PDF.js lê todas as páginas e libera tarefa",async()=>{
  let destruiu=false;
  const lib={getDocument:()=>({promise:Promise.resolve({numPages:2,getPage:async i=>({
    getViewport:()=>({convertToViewportPoint:(x,y)=>[x,y]}),
    getTextContent:async()=>({items:paginas()[i-1].map(a=>({str:a.str,width:a.width,transform:[1,0,0,1,a.x,a.y]}))})
  })}),destroy:async()=>{destruiu=true;}})};
  const p=await historico2json(lib,new Uint8Array());
  assert.equal(p.linhas.length,4);assert.equal(destruiu,true);
});
const bytes=new TextEncoder().encode("%PDF-fixture");
const arquivo={name:"h.pdf",size:bytes.length,arrayBuffer:async()=>bytes.buffer};
const opts={pdfjs:async()=>({}),converter:async()=>interpretarHistorico(paginas())};
function app(){
  const estado=criarEstado({adaptador:adaptadorMemoria(),agendar:()=>0,cancelar:()=>{}});
  estado.abrir(raw());
  return {estado,mensagens:{confirmar:async()=>true,mostrar(){},discreto(){}}};
}
test("transação, idempotência, undo/redo e roundtrip, não altera apresentação",async()=>{
  const a=app(), antes=serializar(a.estado.grade);
  const antesObj=JSON.parse(antes);
  assert.equal((await carregarHistorico(a,arquivo,opts)).ok,true);
  const depois=serializar(a.estado.grade), depoisObj=JSON.parse(depois);
  assert.equal(chConcluida(a.estado.grade),150);
  for(const d of Object.values(antesObj.disciplinas)) delete d.student;
  for(const d of Object.values(depoisObj.disciplinas)) delete d.student;
  assert.deepEqual(depoisObj,antesObj);
  assert.equal((await carregarHistorico(a,arquivo,opts)).mudancas.size,0);
  assert.equal(serializar(a.estado.grade),depois);
  a.estado.desfazer();assert.equal(serializar(a.estado.grade),antes);
  assert.equal(a.estado.podeDesfazer,false);
  a.estado.refazer();assert.equal(serializar(a.estado.grade),depois);
  assert.equal(serializar(validarGrade(depois).grade),depois);
});
test("cancelamento, tamanho, assinatura, alteração concorrente e troca de aba não aplicam",async()=>{
  const a=app(), original=a.estado.grade;
  a.mensagens.confirmar=async()=>false;
  assert.equal((await carregarHistorico(a,arquivo,opts)).ok,false);
  assert.equal(a.estado.grade,original);
  assert.equal((await carregarHistorico(a,{size:6*1024*1024,arrayBuffer:()=>assert.fail()},opts)).ok,false);
  assert.equal((await carregarHistorico(a,{...arquivo,arrayBuffer:async()=>new Uint8Array([1,2]).buffer},opts)).ok,false);
  assert.equal((await carregarHistorico(a,arquivo,{...opts,aindaAtiva:()=>false})).ok,false);
  a.mensagens.confirmar=async()=>{a.estado.aplicar("outra",g=>{g.disciplinas[A].student.dificuldade=3;});return true;};
  assert.equal((await carregarHistorico(a,arquivo,opts)).ok,false);
  assert.equal(a.estado.grade.disciplinas[A].student.dificuldade,3);
  assert.equal(a.estado.grade.disciplinas[A].student.concluida,false);
});
