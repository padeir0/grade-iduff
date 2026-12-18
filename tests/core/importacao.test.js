import {test} from "node:test";
import assert from "node:assert/strict";
import * as i from "../../js/core/importacao.js";
const bytes=s=>new TextEncoder().encode(s);
test("limite inclusivo, detecção por conteúdo e extensão",()=>{
  assert.equal(i.excedeLimite(i.LIMITE_BYTES),false);
  assert.equal(i.excedeLimite(i.LIMITE_BYTES+1),true);
  assert.equal(i.formatarTamanho(i.LIMITE_BYTES),"5 MB");
  assert.equal(i.detectarTipo({nome:"x.bin",bytes:bytes("%PDF-1.7")}),"pdf");
  assert.equal(i.detectarTipo({nome:"x.JSON",bytes:bytes("inválido")}),"json");
  assert.equal(i.detectarTipo({nome:"x",bytes:bytes("\uFEFF \n {}")}),"json");
  assert.equal(i.detectarTipo({nome:"x.pdf",bytes:bytes("{}")}),null);
  assert.equal(i.detectarTipo({nome:"x.xls",bytes:bytes("CSV")}),null);
});
test("formatação de avisos: ordem, níveis e limite de códigos",()=>{
  const c=i.caixaAvisos({warnings:["x"],avisos:["y"],descartes:["z"],studentDescartado:true});
  assert.equal(c.nivel,"erro");assert.deepEqual(c.linhas.slice(1),["PDF: x","Ementas: y","Importação: z"]);
  assert.equal(i.caixaAvisos({}),null);
  assert.equal(i.caixaAvisos({avisos:["x"]}).nivel,"aviso");
  const sem=Array.from({length:8},(_,n)=>({codigo:"A"+n,nome:"N"}));
  assert.equal(i.resumoEmentas({preenchidas:2,total:10,sem}),"2/10 disciplinas com ementa (sem: A0, A1, A2, A3, A4, … +3)");
  assert.equal(i.caixaMuitoGrande().linhas.at(-1),"Nada foi alterado.");
});
test("só mudança dos quatro campos de ementas conta",()=>{
  const a={disciplinas:{X:{ementa:"x",nome:"Y"}}};
  assert.equal(i.alterouEmentas(a,structuredClone(a)),false);
  const b=structuredClone(a); b.disciplinas.X.nome="Z";
  assert.equal(i.alterouEmentas(a,b),false);
  b.disciplinas.X.ementa="z";assert.equal(i.alterouEmentas(a,b),true);
});
