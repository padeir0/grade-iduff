// Apoio à revisão visual: mesmas rotas, dimensões e posições do app.
// Nenhuma API de Node ou DOM; não é uma etapa de build do site.
import { reorganizar } from "../js/core/layout.js";
import { aplicarReorganizacao } from "../js/core/edicao.js";
import { calcularRotas, completarArestas, LADO_NO, STUB } from "../js/core/rota.js";

export function compararLayout(grade, algoritmo, repeticoes = 15) {
  const medidas = { lado: LADO_NO, stub: STUB, algoritmo };
  let posicoes;
  const tempos = [];
  for (let i = 0; i < repeticoes; i++) {
    const inicio = performance.now();
    posicoes = reorganizar(grade, medidas);
    tempos.push(performance.now() - inicio);
  }
  tempos.sort((a, b) => a - b);
  const g = structuredClone(grade);
  aplicarReorganizacao(g, posicoes, { completarArestas });
  const rotas = [...calcularRotas(g).values()];
  const segmentos = rotas.map(({ pontos }) => pontos.slice(1).map((q, i) => [pontos[i], q]));
  const entre = (x, a, b) => x > Math.min(a, b) && x < Math.max(a, b);
  function cruzam(a, b) {
    const hA = a[0][1] === a[1][1], hB = b[0][1] === b[1][1];
    if (hA === hB) return false;
    const [h, v] = hA ? [a, b] : [b, a];
    return entre(v[0][0], h[0][0], h[1][0]) && entre(h[0][1], v[0][1], v[1][1]);
  }
  let cruzamentos = 0;
  for (let i = 0; i < segmentos.length; i++) for (let j = 0; j < i; j++)
    for (const a of segmentos[i]) for (const b of segmentos[j]) if (cruzam(a, b)) cruzamentos++;
  const comprimento = segmentos.flat().reduce((s, [a, b]) => s + Math.abs(a[0]-b[0]) + Math.abs(a[1]-b[1]), 0);
  const ys = [...posicoes.values()].map(p => p.y);
  return { grade: g, posicoes, rotas, metricas: {
    cruzamentos, altura: ys.length ? Math.max(...ys)-Math.min(...ys)+LADO_NO : 0,
    comprimento, ms: tempos[Math.floor(tempos.length/2)],
  } };
}
