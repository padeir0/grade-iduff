// core/preparar.js
// Completa o `view` de uma grade recém-validada (D33) até ela cumprir o
// invariante da "grade preparada": toda disciplina com `view` e `student`, e
// toda disciplina no grafo com cor, posição e arestas.
//
// Layout, rotas e paleta chegam INJETADOS: este módulo só decide a ordem e o que
// é preservado. ES module puro, sem DOM.

import { alunoPadrao } from "./aluno.js";

const temPosicao = (view) => Number.isFinite(view.x) && Number.isFinite(view.y);

// Devolve uma grade NOVA; a recebida não é alterada, porque pode ser o estado
// vivo do app ou a base de uma comparação. É idempotente: só preenche o que
// falta, então cores e posições escolhidas pelo usuário sobrevivem.
//
// `posicionar(grade, {lado, stub})` devolve um Map<codigo, {x, y}> dos nós sem
// posição; `completarArestas(grade)` altera a grade recebida.
export function prepararGrade(grade, { posicionar, corPadrao, completarArestas, lado, stub }) {
  const copia = structuredClone(grade);
  const noGrafo = [];
  for (const [codigo, disciplina] of Object.entries(copia.disciplinas)) {
    // A saída de `validarGrade` já traz tudo isto; os padrões cobrem uma grade
    // montada por código.
    disciplina.student ??= alunoPadrao();
    disciplina.view ??= {};
    disciplina.view.noGrafo ??= disciplina.tipo === "obrigatoria";
    disciplina.view.arestas ??= {};
    if (disciplina.view.noGrafo !== true) continue;
    // A cor vem antes do layout, para ele já receber o nó como será desenhado.
    disciplina.view.color ??= corPadrao(codigo);
    noGrafo.push([codigo, disciplina.view]);
  }

  const posicoes = posicionar(copia, { lado, stub });
  for (const [codigo, view] of noGrafo) {
    if (temPosicao(view)) continue; // posição existente é âncora, nunca é trocada
    const p = posicoes.get(codigo);
    // Falhar aqui é melhor que seguir: um nó sem posição quebraria o invariante
    // em silêncio e só apareceria como um desenho errado (T04-D5).
    if (!p || !temPosicao(p)) throw new Error(`layout não posicionou a disciplina ${codigo}`);
    view.x = p.x;
    view.y = p.y;
  }

  // Depois das posições: as arestas só são criadas entre nós posicionados.
  completarArestas(copia);
  return copia;
}
