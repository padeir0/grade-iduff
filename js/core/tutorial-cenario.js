import { removerDoGrafo } from "./nografo.js";

// Regras específicas da demonstração; não dependem da casca nem do DOM.

export const GRADES_EXEMPLO = Object.freeze([
  "matematica.json", "fisica.json", "quimica_bacharelado.json", "quimica_licenciatura.json",
]);

/**
 * Tenta as matrizes na ordem acordada. Uma falha de carga não deve impedir
 * que o aluno conheça os controles. A injeção mantém a rede fora deste módulo.
 */
export async function carregarExemplo(carregar) {
  const falhas = [];
  for (const arquivo of GRADES_EXEMPLO) {
    try {
      if ((await carregar(arquivo))?.ok) return { arquivo, falhas };
    } catch {
      // Uma rejeição inesperada tem o mesmo fallback que { ok: false }.
    }
    falhas.push(arquivo);
  }
  return { arquivo: null, falhas };
}

/**
 * Escolhe uma aresta real (preferindo pré-requisito) para o mesmo nó servir
 * às demonstrações de movimento, requisitos e remoção.
 * Sem arestas, ainda é possível demonstrar o nó; sem nós, só os controles.
 */
export function escolherExemplo(grade, rotas) {
  const nos = Object.entries(grade?.disciplinas ?? {}).filter(([, d]) =>
    d.view?.noGrafo && Number.isFinite(d.view.x) && Number.isFinite(d.view.y));
  const codigos = new Set(nos.map(([codigo]) => codigo));
  const validas = [...(rotas?.values() ?? [])].filter((r) =>
    codigos.has(r.filho) && codigos.has(r.mae));
  const rota = validas.find((r) => r.tipo === "pre") ?? validas[0];
  if (rota) return { codigo: rota.filho, mae: rota.mae };
  return { codigo: nos[0]?.[0] ?? null, mae: null };
}

/**
 * Desloca o exemplo verticalmente, preservando a coluna e evitando outros
 * quadrados. O lado vem de rota.js por parâmetro, sem duplicar sua constante.
 */
export function posicaoDeslocada(grade, codigo, lado) {
  if (!Number.isFinite(lado) || lado <= 0) throw new RangeError("lado do nó inválido");
  const { x, y } = grade.disciplinas[codigo].view;
  const outros = Object.entries(grade.disciplinas)
    .filter(([c, d]) => c !== codigo && d.view?.noGrafo)
    .map(([, d]) => d.view);
  const livre = (py) => outros.every((v) =>
    Math.abs(v.x - x) >= lado || Math.abs(v.y - py) >= lado);
  for (let i = 1; ; i++) {
    for (const sinal of [1, -1]) {
      const py = y + sinal * i * lado;
      if (livre(py)) return { x, y: py };
    }
  }
}

/** Remoção de demonstração usa a operação real da aba Optativas. */
export function removerNoExemplo(grade, codigo) {
  if (!grade.disciplinas[codigo]?.view) return;
  removerDoGrafo(grade, codigo);
}
