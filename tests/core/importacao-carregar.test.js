import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {carregarEmbutida,carregarArquivo,atualizarEmentas} from "../../js/carregar.js";
import {criarEstado,adaptadorMemoria} from "../../js/core/estado.js";
import {serializar} from "../../js/core/schema.js";
import {calcularRotas} from "../../js/core/rota.js";
import {LIMITE_BYTES} from "../../js/core/importacao.js";
const local=async p=>new Response(await readFile(new URL("../../"+p,import.meta.url)));
const arquivo=(name,txt)=>({name,size:new TextEncoder().encode(txt).length,arrayBuffer:async()=>new TextEncoder().encode(txt).buffer});
function montar(){
  const log=[];
  const app={
    estado:criarEstado({adaptador:adaptadorMemoria(),agendar:()=>0,cancelar:()=>{}}),
    mensagens:{mostrar:c=>log.push(c),discreto:t=>log.push(t),confirmar:async()=>true},
    menu:{selecionarAba:id=>log.push(id)},
    grafo:{ajustarATela:()=>log.push("ajustou")},
  };
  return {app,log};
}
for(const nome of ["matematica.json","fisica.json","quimica_bacharelado.json","quimica_licenciatura.json","administracao.json","geografia.json"]){
  test(nome+": ementas, posições, rotas e round-trip",async()=>{
    const {app,log}=montar();
    assert.deepEqual(await carregarEmbutida(app,nome,{fetcher:local}),{ok:true});
    assert.ok(log.includes("visualizar"));assert.ok(log.includes("ajustou"));
    const g=app.estado.grade;
    const nos=Object.values(g.disciplinas).filter(d=>d.view.noGrafo);
    assert.ok(nos.every(d=>Number.isFinite(d.view.x)&&Number.isFinite(d.view.y)&&d.view.color));
    assert.equal(new Set(nos.map(d=>d.view.x+","+d.view.y)).size,nos.length);
    assert.equal(Object.values(g.disciplinas).some(d=>d.ementa),nome!=="administracao.json");
    assert.ok(calcularRotas(g).size);
    const texto=serializar(g);
    assert.deepEqual(await carregarArquivo(app,arquivo("grade.json",texto),{fetcher:async()=>{throw Error("Não deveria chamar fetch");}}),{ok:true});
    assert.equal(serializar(app.estado.grade),texto);
    assert.equal(app.estado.podeDesfazer,false);
  });
}
test("falha das ementas não impede abertura; JSON nunca carrega ementas",async()=>{
  const {app,log}=montar();
  const f=async p=>p.startsWith("data/ementas/")?new Response("",{status:404}):local(p);
  assert.equal((await carregarEmbutida(app,"matematica.json",{fetcher:f})).ok,true);
  assert.ok(log.some(c=>c?.linhas?.some(l=>l.includes("404"))));
  const bruto=await (await local("data/matriz-json/matematica.json")).text();
  assert.equal((await carregarArquivo(app,arquivo("x.json",bruto),{fetcher:()=>{throw Error("rede");}})).ok,true);
  const esperado=JSON.parse(bruto);
  for (const [codigo,d] of Object.entries(app.estado.grade.disciplinas)) {
    assert.equal(d.ementa,esperado.disciplinas[codigo].ementa);
    assert.equal(d.guiaDeEstudos,esperado.disciplinas[codigo].guiaDeEstudos);
  }
});
test("atualização uma entrada, segunda idempotente, desfazer restaura",async()=>{
  const {app}=montar();
  const bruto=await (await local("data/matriz-json/matematica.json")).text();
  await carregarArquivo(app,arquivo("x.json",bruto));
  const antes=serializar(app.estado.grade);
  assert.equal((await atualizarEmentas(app,{fetcher:local})).ok,true);
  const depois=serializar(app.estado.grade);assert.notEqual(depois,antes);
  assert.equal((await atualizarEmentas(app,{fetcher:local})).ok,true);
  assert.equal(serializar(app.estado.grade),depois);
  app.estado.desfazer();assert.equal(serializar(app.estado.grade),antes);
  assert.equal(app.estado.podeDesfazer,false);
});
test("cancelar substituição, fatal e limite deixam grade intacta",async()=>{
  const {app,log}=montar();await carregarEmbutida(app,"matematica.json",{fetcher:local});
  const original=app.estado.grade;
  app.mensagens.confirmar=async()=>false;
  assert.equal((await carregarEmbutida(app,"fisica.json",{fetcher:local})).ok,false);
  assert.equal(app.estado.grade,original);
  app.mensagens.confirmar=async()=>true;
  assert.equal((await carregarArquivo(app,arquivo("x.json","{}"))).ok,false);
  assert.equal((await carregarArquivo(app,{name:"x.pdf",size:LIMITE_BYTES+1,arrayBuffer:()=>assert.fail()})).ok,false);
  assert.equal(app.estado.grade,original);
  assert.ok(log.some(c=>c?.nivel==="erro"));
});
test("PDF: conversor injetado, avisos, ParseError, sem CDN real",async()=>{
  const {app,log}=montar();
  const bruto=await (await local("data/matriz-json/matematica.json")).json();
  const f=arquivo("m.pdf","%PDF-sintético");
  const pdfjs=async()=>({fake:true});
  const converter=async(lib,b)=>{assert.equal(lib.fake,true);assert.ok(b instanceof Uint8Array);return {json:bruto,warnings:["teste PDF"]};};
  assert.equal((await carregarArquivo(app,f,{fetcher:local,pdfjs,converter})).ok,true);
  assert.ok(log.some(c=>c?.linhas?.includes("PDF: teste PDF")));
  const original=app.estado.grade;
  assert.equal((await carregarArquivo(app,f,{pdfjs,converter:async()=>{throw Error("matriz inválida");}})).ok,false);
  assert.equal(app.estado.grade,original);
});
test("estado alterado durante fetch não é sobrescrito",async()=>{
  const {app}=montar();
  let liberar;
  const f=async p=>{
    if(p.startsWith("data/ementas/"))return new Response("",{status:404});
    await new Promise(r=>liberar=r);return local(p);
  };
  const p=carregarEmbutida(app,"matematica.json",{fetcher:f});
  while(!liberar)await new Promise(r=>setImmediate(r));
  const raw=await (await local("data/matriz-json/fisica.json")).json();
  app.estado.abrir(raw);
  const original=app.estado.grade;liberar();
  assert.equal((await p).ok,false);
  assert.equal(app.estado.grade,original);
});
