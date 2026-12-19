import {test} from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {listarGradesEmbutidas,lerGradeEmbutida,carregarEmentas} from "../js/dados.js";
const local=async caminho=>new Response(await readFile(new URL("../"+caminho,import.meta.url)));
test("lista real e cache; grade retornada não compartilha objetos",async()=>{
  let chamadas=0;const f=async p=>{chamadas++;return local(p);};
  const lista=await listarGradesEmbutidas(f);
  assert.equal(lista.length,6);
  await listarGradesEmbutidas(f);assert.equal(chamadas,1);
  const a=await lerGradeEmbutida(lista[0].arquivo,f);
  const b=await lerGradeEmbutida(lista[0].arquivo,f);
  assert.deepEqual(a,b);assert.notEqual(a,b);assert.equal(chamadas,2);
  a.curso="alterado";assert.notEqual(a.curso,b.curso);
});
test("ementas carregadas sob demanda e cache de sucesso",async()=>{
  const paths=[];const f=async p=>{paths.push(p);return local(p);};
  assert.equal(paths.length,0);
  const [a,b]=await Promise.all([carregarEmentas(f),carregarEmentas(f)]);
  assert.equal(a,b);assert.ok(a.size>200);
  assert.equal(paths.length,6);
});
test("falha de rede não entra em cache e pode ser repetida",async()=>{
  let falhar=true;
  const f=async p=>falhar?new Response("",{status:503}):local(p);
  await assert.rejects(carregarEmentas(f),/503/);
  falhar=false;assert.ok((await carregarEmentas(f)).size>0);
});
test("índice malformado, caminho arbitrário e CSV inválido não passam",async()=>{
  await assert.rejects(listarGradesEmbutidas(async()=>Response.json({})),/ndice/);
  for(const nome of ["../privado.json","a/b.json","a\\b.json","a%2fb.json","a.json?x","x.pdf"])
    await assert.rejects(lerGradeEmbutida(nome,local),/inválido/);
  const f=async p=>p.endsWith("index.json")?Response.json(["x.xls"]):new Response("não é CSV");
  await assert.rejects(carregarEmentas(f));
});
