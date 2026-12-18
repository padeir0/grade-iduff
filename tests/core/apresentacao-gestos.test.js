import {test} from "node:test";
import assert from "node:assert/strict";
import { criarGestosDoGrafo } from "../../js/core/apresentacao-gestos.js";
import { passouDoLimiar } from "../../js/core/gestos.js";
function ambiente(assume=false) {
  const log=[];
  const g=criarGestosDoGrafo({passouDoLimiar,aoPan:(...p)=>log.push(["pan",...p]),aoPinca:(...p)=>log.push(["pinça",...p]),aoClicar:(alvo)=>log.push(["clique",alvo]),aoPressionarModo:()=>assume});
  return {g,log};
}
test("toque curto clica; arrasto não clica e pan inclui limiar",()=>{
  const {g,log}=ambiente();
  g.pressionar(1,0,0,"A"); g.mover(1,1,1); g.soltar(1);
  g.pressionar(1,0,0,"B"); g.mover(1,2,0); g.mover(1,10,0); g.mover(1,12,3); g.soltar(1);
  assert.deepEqual(log,[["clique","A"],["pan",10,0],["pan",2,3]]);
});
test("segundo dedo cancela clique; terceiro ignorado; restante continua pan",()=>{
  const {g,log}=ambiente();
  g.pressionar(1,0,0,"A"); g.pressionar(2,10,0,"B");
  assert.equal(g.pressionar(3,20,0,"C"),"ignorado");
  g.mover(2,20,0); g.soltar(2); g.mover(1,5,0); g.soltar(1);
  assert.deepEqual(log,[["pinça",{x:0,y:0},{x:10,y:0},{x:0,y:0},{x:20,y:0}],["pan",5,0]]);
});
test("modo que assume impede pan, pinça e clique; cancelamento libera",()=>{
  const {g,log}=ambiente(true);
  assert.equal(g.pressionar(1,0,0,"A"),"modo");
  assert.equal(g.pressionar(2,10,0,"B"),"ignorado");
  g.mover(1,100,0); g.soltar(2); assert.equal(g.estado,"modo");
  g.cancelar(1); assert.equal(g.estado,"livre");
  assert.deepEqual(log,[]);
});
test("cancelamento de toque não clica",()=>{
  const {g,log}=ambiente();
  g.pressionar(1,0,0,"A"); g.cancelar(1); assert.deepEqual(log,[]);
});
