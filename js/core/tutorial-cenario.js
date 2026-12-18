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
 * às demonstrações de movimento, requisitos, quina, contato e remoção.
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

/**
 * Usa o maior segmento interior para a quina, longe dos pontos de contato.
 * Uma rota curta pode ter apenas um segmento; mesmo assim há um ponto médio.
 */
export function planejarQuina(pontos, desvio) {
  const segmentos = pontos.slice(1).map((b, i) => [pontos[i], b]);
  const internos = segmentos.slice(1, -1);
  const candidatos = internos.length ? internos : segmentos;
  const comprimento = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const melhor = candidatos.reduce((a, b) => comprimento(b) > comprimento(a) ? b : a);
  const [a, b] = melhor;
  const origem = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
  // Um deslocamento perpendicular, não ao longo da reta, torna a mudança visível.
  const destino = a[0] === b[0]
    ? { x: origem.x + desvio, y: origem.y }
    : { x: origem.x, y: origem.y + desvio };
  return { origem, destino };
}

/**
 * Remoção de demonstração (spec §5.6), somente no rascunho em memória.
 * Conserva requisitos e dados acadêmicos, apagando apenas geometria ligada
 * ao nó; não depende do módulo da aba Optativas, indisponível no commit-base.
 */
export function removerNoExemplo(grade, codigo) {
  const d = grade.disciplinas[codigo];
  if (!d?.view) return;
  d.view.noGrafo = false;
  delete d.view.x;
  delete d.view.y;
  d.view.arestas = {};
  for (const outra of Object.values(grade.disciplinas)) {
    if (outra.view?.arestas) delete outra.view.arestas[codigo];
  }
}
