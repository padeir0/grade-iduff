import { test } from "node:test";
import assert from "node:assert/strict";
import * as a from "../../js/core/apresentacao.js";
import { calcularRotas, LADO_NO, STUB } from "../../js/core/rota.js";
import * as paleta from "../../js/core/paleta.js";
import { readFileSync } from "node:fs";
import { validarGrade } from "../../js/core/schema.js";
import { prepararGrade } from "../../js/core/preparar.js";
import { posicionar } from "../../js/core/layout.js";
import { completarArestas } from "../../js/core/rota.js";

test("rótulos de nó, nota VS e dificuldades", () => {
  assert.equal(a.formatarNota(8.75, null), "8,8");
  assert.equal(a.formatarNota(4, 7), "4,0 VS");
  assert.equal(a.formatarNota(null, 7), "VS");
  assert.equal(a.formatarNota(null, null), "");
  assert.equal(a.rotuloPeriodo(3), "3º");
  assert.equal(a.rotuloPeriodo(0), "Opt.");
  assert.equal(a.rotuloPeriodo(-1), "");
  assert.deepEqual([null,1,2,3,4].map(a.pontosDificuldade), [0,1,2,3,0]);
});
test("nó tolera dados ausentes e garante contraste inclusive concluída", () => {
  assert.equal(a.modeloDoNo("A", {}, paleta), null);
  assert.equal(a.modeloDoNo("A", {view:{noGrafo:true}}, paleta), null);
  for (const color of ["#000000","#FFFFFF","#AA0000","#00FF00",undefined]) {
    for (const concluida of [false,true]) {
      const d = {nome:"<b>x</b>", view:{noGrafo:true,x:0,y:1,color}, student:{concluida}};
      const m = a.modeloDoNo("A",d,paleta);
      assert.equal(m.nome,d.nome);
      const fundo = concluida ? a.misturarCores(m.cor,a.COR_CONCLUIDA,a.ALFA_CONCLUIDA) : m.cor;
      assert.ok(paleta.contraste(m.corTexto,fundo) >= 4.5);
      assert.equal(m.concluida,concluida);
      assert.notEqual(a.assinaturaDaPosicao(m),a.assinaturaDaPosicao({...m,x:20}));
      assert.equal(a.assinaturaDoConteudo(m),a.assinaturaDoConteudo({...m,x:20}));
    }
  }
  assert.equal(a.misturarCores("#000000","#FFFFFF",.5),"#808080");
});
test("caminho, recuo e seta nos quatro sentidos", () => {
  assert.equal(a.caminhoSvg([[0,1],[2,1],[2,3]]),"M0 1 L2 1 L2 3");
  assert.equal(a.caminhoSvg([[0,0]]),"");
  for (const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const pontos = [[-20*x,-20*y],[0,0],[0,0]];
    const tri = a.trianguloDaSeta(pontos);
    assert.deepEqual(tri[0],[0,0]);
    const base = [(tri[1][0]+tri[2][0])/2,(tri[1][1]+tri[2][1])/2];
    assert.ok(Math.hypot(base[0]+10*x,base[1]+10*y)<1e-9);
    assert.ok(Math.abs(Math.hypot(tri[1][0]-tri[2][0],tri[1][1]-tri[2][1])-10)<1e-9);
    assert.deepEqual(a.recuarFinal(pontos,10).at(-1),base);
    assert.deepEqual(pontos.at(-1),[0,0]);
  }
  assert.equal(a.trianguloDaSeta([[0,0],[0,0]]),null);
});
test("destaque: arestas precisam de ambas as pontas e do tipo correto", () => {
  const d = a.normalizarDestaque({selecionado:"S",pre:["A","B"],dependentes:["D"],co:["C","A"]});
  assert.deepEqual(a.classesDoNo("S",d),["no--selecionado"]);
  assert.deepEqual(a.classesDoNo("A",d),["no--destaque-pre","no--destaque-co"]);
  assert.deepEqual(a.classesDoNo("X",d),["no--esmaecido"]);
  const classe = (filho,mae,tipo="pre") => a.classesDaAresta({filho,mae,tipo},d)[0];
  assert.equal(classe("B","A"),"aresta--destaque-pre");
  assert.equal(classe("S","B"),"aresta--destaque-pre");
  assert.equal(classe("D","S"),"aresta--destaque-dependente");
  assert.equal(classe("S","C","co"),"aresta--destaque-co");
  assert.equal(classe("C","S","co"),"aresta--destaque-co");
  assert.equal(classe("B","A","co"),"aresta--esmaecida");
  assert.equal(classe("X","A"),"aresta--esmaecida");
  assert.deepEqual(a.classesDoNo("A",null),[]);
});
test("diferenças por conteúdo; zoom reversível", () => {
  assert.deepEqual(a.diferencas(new Map([["A",1],["B",2],["C",3]]),new Map([["A",1],["B",4],["D",5]])),{novos:["D"],mudados:["B"],removidos:["C"]});
  assert.ok(a.fatorDaRoda(100)<1);
  assert.ok(Math.abs(a.fatorDaRoda(100)*a.fatorDaRoda(-100)-1)<1e-12);
  assert.equal(a.fatorDaRoda(NaN),1);
});
test("integração com rotas reais: seta no contato, caminhos ortogonais e cor", () => {
  const raw = JSON.parse(readFileSync(new URL("../../data/matriz-json/matematica.json",import.meta.url),"utf8"));
  const {grade} = validarGrade(raw);
  const g = prepararGrade(grade,{posicionar,corPadrao:paleta.corPadrao,completarArestas,lado:LADO_NO,stub:STUB});
  const rotas = calcularRotas(g);
  assert.ok(rotas.size>0);
  for (const rota of rotas.values()) {
    assert.ok(a.caminhoSvg(rota.pontos).startsWith("M"));
    for (let i=1;i<rota.pontos.length;i++) {
      const [x,y]=rota.pontos[i], [px,py]=rota.pontos[i-1];
      assert.ok((x===px)!==(y===py));
    }
    if (rota.tipo==="pre") {
      assert.deepEqual(a.trianguloDaSeta(rota.pontos)[0], [rota.contatoFilho.x,rota.contatoFilho.y]);
      assert.ok(Math.hypot(...a.direcaoFinal(rota.pontos))===1);
    }
  }
});
