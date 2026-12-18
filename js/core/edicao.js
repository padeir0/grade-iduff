// Operações de Editar sobre o rascunho do store. Sem DOM, sem geometria
// de rotas própria e sem conhecimento do histórico: a UI agrupa as ações.
import { completarAluno, validarAluno } from "./aluno.js";
import { descendentes } from "./graph.js";

function disciplina(grade, codigo) {
  if (!grade?.disciplinas || !Object.hasOwn(grade.disciplinas, codigo)) {
    throw new TypeError(`Disciplina não encontrada: ${codigo}`);
  }
  return grade.disciplinas[codigo];
}

function vista(d) {
  return (d.view ??= { noGrafo: d.tipo === "obrigatoria", arestas: {} });
}

function nota(valor) {
  if (typeof valor !== "string") return valor;
  const texto = valor.trim();
  if (texto === "") return null;
  // Aceita o separador decimal local, mas não hexadecimais, Infinity etc.
  // A faixa e as regras entre as notas continuam centralizadas em aluno.js.
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(texto)) return NaN;
  return Number(texto.replace(",", "."));
}

// Valida ANTES de escrever, para a UI poder mostrar todos os erros sem
// confirmar um rascunho parcialmente editado. Campos omitidos preservam os
// dados anteriores; cursando não é editável na Fase 1.
export function salvarAluno(grade, codigo, campos) {
  const d = disciplina(grade, codigo);
  const aluno = completarAluno(d.student);
  for (const campo of ["concluida", "media", "notaVs", "dificuldade"]) {
    if (Object.hasOwn(campos, campo) && campos[campo] !== undefined) {
      aluno[campo] = campos[campo];
    }
  }
  aluno.media = nota(aluno.media);
  aluno.notaVs = nota(aluno.notaVs);
  if (typeof aluno.dificuldade === "string") {
    aluno.dificuldade = aluno.dificuldade === "" ? null : nota(aluno.dificuldade);
  }
  // Concluir implica não estar mais cursando (T09-D1), nunca o inverso.
  if (aluno.concluida === true) aluno.cursando = false;
  const erros = validarAluno(aluno);
  if (erros.length) return { ok: false, erros };
  d.student = aluno;
  return { ok: true, erros: [] };
}

// O atalho respeita as mesmas regras do popover; não inventa nem limpa nota
// para tornar uma conclusão inválida aceitável (T09-D2).
export function marcarConcluida(grade, codigo, concluida) {
  return salvarAluno(grade, codigo, { concluida });
}

// A normalização é injetada para que exista uma única política de paleta;
// cores importadas fora da paleta continuam sendo cores válidas.
export function definirCor(grade, codigo, cor, { normalizarCor }) {
  const d = disciplina(grade, codigo);
  const normalizada = normalizarCor(cor);
  if (normalizada === null) throw new TypeError("Cor inválida.");
  vista(d).color = normalizada;
}

function exigirPonto(ponto) {
  if (!Number.isFinite(ponto?.x) || !Number.isFinite(ponto?.y)) {
    throw new TypeError("Posição inválida.");
  }
}

// Move só o centro. As quinas manuais, em coordenadas de mundo, permanecem
// fixas, enquanto o roteador recalcula os trechos automáticos.
export function moverNo(grade, codigo, ponto) {
  const d = disciplina(grade, codigo);
  exigirPonto(ponto);
  const v = vista(d);
  v.x = ponto.x;
  v.y = ponto.y;
}

// O layout já calculou as posições. Grava todas antes de refazer as faces
// para que cada aresta use os centros novos de ambas as pontas.
export function aplicarReorganizacao(grade, posicoes, { completarArestas }) {
  for (const [codigo, ponto] of posicoes) {
    disciplina(grade, codigo);
    exigirPonto(ponto);
  }
  for (const [codigo, ponto] of posicoes) moverNo(grade, codigo, ponto);
  completarArestas(grade, { refazer: true });
}

// A remoção não altera requisitos. Só os descendentes atualmente desenhados
// interessam ao aviso; o cálculo transitivo é o mesmo usado em Visualizar.
export function dependentesDesenhados(grade, codigo) {
  return [...descendentes(codigo, grade)].filter((c) => {
    const d = disciplina(grade, c);
    return d.view?.noGrafo ?? d.tipo === "obrigatoria";
  });
}

// As alças têm alvo quadrado em pixels de tela, não em unidades de mundo.
// Identifica TODOS os contatos atingidos, inclusive com centros coincidentes,
// para que a ordem de empilhamento do DOM não decida qual aresta será editada.
export function contatosNoAlvo(contatos, ponto, zoom, tamanho = 44) {
  const raio = tamanho / 2;
  return contatos.filter((c) =>
    Math.abs(c.x - ponto.x) * zoom <= raio &&
    Math.abs(c.y - ponto.y) * zoom <= raio);
}

// A distribuição é uma transformação global em torno de (0,0). As quinas
// manuais de arestas desenhadas sofrem a mesma transformação; faces e quinas
// automáticas permanecem intactas. Metadados ocultos não participam da ação.
export function aplicarDistribuicao(grade, { fator, posicoes }) {
  if (fator === 1) return;
  for (const [codigo, ponto] of posicoes) moverNo(grade, codigo, ponto);
  for (const codigo of posicoes.keys()) {
    for (const [mae, aresta] of Object.entries(grade.disciplinas[codigo].view.arestas ?? {})) {
      if (!posicoes.has(mae) || !Array.isArray(aresta.quinas)) continue;
      aresta.quinas = aresta.quinas.map(([x, y]) => {
        const ponto = { x: x * fator, y: y * fator };
        exigirPonto(ponto);
        return [ponto.x, ponto.y];
      });
    }
  }
}
