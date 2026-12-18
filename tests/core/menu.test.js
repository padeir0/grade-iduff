// js/core/menu.js (spec §5.8, §5.10, §5.11): altura, preferências, alça, botões
// de histórico, atalhos e início. Sem DOM nem relógio: a UI traduz eventos.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALTURA_MIN_MENU, FRACAO_MAX_MENU, FRACAO_INICIAL_MENU, PASSO_TECLADO, CHAVE_PREFERENCIAS,
  alturaMaxima, limitarAltura, alturaInicial, novaAlturaPorArrasto, alturaPorTecla,
  lerPreferencias, serializarPreferencias,
  criarAlca, estadoBotoesHistorico, ehCampoEditavel, atalhoDeHistorico, decidirInicio,
} from "../../js/core/menu.js";

test("constantes: 120 px, 60 %, 40 % e a chave de preferências com prefixo grade:", () => {
  assert.deepEqual([ALTURA_MIN_MENU, FRACAO_MAX_MENU, FRACAO_INICIAL_MENU, PASSO_TECLADO], [120, 0.6, 0.4, 24]);
  assert.equal(CHAVE_PREFERENCIAS, "grade:v1:ui");
});

// ---------- altura ----------

test("alturaMaxima: 60 % da janela, arredondado para baixo", () => {
  assert.equal(alturaMaxima(1000), 600);
  assert.equal(alturaMaxima(801), 480); // 480,6 -> 480
});

test("alturaMaxima: nunca menos que o mínimo, exceto se a janela for menor ainda", () => {
  assert.equal(alturaMaxima(360), 216); // celular em paisagem: 60 % > 120
  assert.equal(alturaMaxima(150), 120); // 60 % = 90, vale o mínimo
  assert.equal(alturaMaxima(100), 100); // a janela é o teto absoluto
});

test("alturaMaxima: janela de tamanho desconhecido devolve o mínimo", () => {
  for (const h of [0, -5, NaN, Infinity, undefined, null, "800"]) {
    assert.equal(alturaMaxima(h), ALTURA_MIN_MENU, String(h));
  }
});

test("limitarAltura: prende ao intervalo [120, 60 %]", () => {
  assert.equal(limitarAltura(50, 1000), 120);
  assert.equal(limitarAltura(120, 1000), 120);
  assert.equal(limitarAltura(300, 1000), 300);
  assert.equal(limitarAltura(600, 1000), 600);
  assert.equal(limitarAltura(9999, 1000), 600);
});

test("limitarAltura: janela pequena prende ao tamanho dela", () => {
  assert.equal(limitarAltura(500, 100), 100);
  assert.equal(limitarAltura(10, 100), 100); // mínimo efetivo = min(120, janela)
});

test("limitarAltura: valor que não é número vira a altura inicial, não o mínimo", () => {
  for (const v of [NaN, undefined, null, "300", Infinity]) {
    assert.equal(limitarAltura(v, 1000), alturaInicial(1000), String(v));
  }
});

test("alturaInicial: 40 % da janela, dentro dos limites", () => {
  assert.equal(alturaInicial(1000), 400);
  assert.equal(alturaInicial(200), 120); // 80 < 120
  assert.equal(alturaInicial(100), 100); // limitada pela janela
  assert.equal(alturaInicial(NaN), ALTURA_MIN_MENU);
});

test("novaAlturaPorArrasto: puxar para cima aumenta, para baixo diminui", () => {
  const base = { alturaInicial: 300, yInicial: 500, alturaJanela: 1000 };
  assert.equal(novaAlturaPorArrasto({ ...base, yAtual: 450 }), 350);
  assert.equal(novaAlturaPorArrasto({ ...base, yAtual: 560 }), 240);
});

test("novaAlturaPorArrasto: respeita os limites e volta exatamente ao ponto de partida", () => {
  const base = { alturaInicial: 300, yInicial: 500, alturaJanela: 1000 };
  assert.equal(novaAlturaPorArrasto({ ...base, yAtual: -5000 }), 600);
  assert.equal(novaAlturaPorArrasto({ ...base, yAtual: 5000 }), 120);
  assert.equal(novaAlturaPorArrasto({...base,yAtual:500}),300);
});
test("preferências apenas altura; entrada inválida é ignorada",()=>{
  assert.equal(lerPreferencias(serializarPreferencias(256)),256);
  assert.equal(lerPreferencias("inválido"),null);
  assert.equal(lerPreferencias('{"altura":-2}'),null);
});
test("atalhos ignoram edição nativa, respeitam Ctrl/Cmd e Shift",()=>{
  assert.equal(atalhoDeHistorico({ctrlKey:true,key:"z"}),"desfazer");
  assert.equal(atalhoDeHistorico({metaKey:true,shiftKey:true,key:"Z"}),"refazer");
  assert.equal(atalhoDeHistorico({ctrlKey:true,key:"z",target:{tagName:"INPUT"}}),null);
  assert.equal(ehCampoEditavel({isContentEditable:true}),true);
  assert.equal(atalhoDeHistorico({key:"z"}),null);
});
test("início e botões de histórico",()=>{
  assert.deepEqual(decidirInicio({situacao:"aberta"}),{aberto:false,aba:"visualizar",ajustar:true});
  assert.equal(decidirInicio({situacao:"invalida"}).aba,"importar");
  assert.equal(estadoBotoesHistorico({podeDesfazer:true,emGesto:true}).desfazer.habilitado,false);
  assert.equal(estadoBotoesHistorico({podeRefazer:true,rotuloRefazer:"X"}).refazer.dica,"Refazer: X");
});
test("alça: clique alterna, arrastar primário não alterna, secundário ou longo redimensiona",()=>{
  const log=[];
  const a=criarAlca({passouDoLimiar:(x,y,u,v)=>Math.hypot(x-u,y-v)>4,aoAlternar:()=>log.push("alternar"),aoRedimensionar:(...p)=>log.push(p)});
  const iniciar=(secundario=false)=>a.iniciar({id:1,x:0,y:10,altura:200,secundario});
  iniciar();a.terminar(1);
  iniciar();a.mover(1,0,20);a.terminar(1);
  iniciar(true);a.mover(1,0,0);a.terminar(1);
  iniciar();a.longo(1);a.mover(1,0,30);a.terminar(1);
  assert.deepEqual(log,["alternar",[200,10,0],[200,10,30]]);
});
