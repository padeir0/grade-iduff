// core/nografo.js — a presença de um nó é independente dos dados acadêmicos.
// Sem DOM, estado global ou geometria própria: a UI injeta as três operações
// necessárias para que a mesma lógica possa ser testada isoladamente (trilha 10).

const estaNoGrafo = (d) => d.view?.noGrafo ?? (d.tipo === "obrigatoria");
const compararNome = new Intl.Collator("pt-BR", { sensitivity: "base" }).compare;

function exigirDisciplina(grade, codigo) {
  if (!grade?.disciplinas || !Object.hasOwn(grade.disciplinas, codigo)) {
    throw new TypeError(`Disciplina inexistente: ${codigo}.`);
  }
  return grade.disciplinas[codigo];
}

// Produz listas novas, pois a ordenação da aba não deve modificar a grade nem
// sua ordem de exportação. A colação primária ignora acentos e caixa; o código
// desempata nomes equivalentes sem depender da ordem de importação.
export function listarForaDoGrafo(grade) {
  const listas = { optativas: [], eletivas: [], removidas: [] };
  for (const [codigo, d] of Object.entries(grade?.disciplinas ?? {})) {
    if (estaNoGrafo(d)) continue;
    const lista = d.tipo === "optativa" ? listas.optativas
      : d.tipo === "eletiva" ? listas.eletivas : listas.removidas;
    lista.push({ codigo, nome: d.nome, cargaHoraria: d.cargaHoraria });
  }

  for (const lista of Object.values(listas)) {
    lista.sort((a, b) => compararNome(a.nome, b.nome)
      || (a.codigo < b.codigo ? -1 : a.codigo > b.codigo ? 1 : 0));
  }
  return listas;
}

// Filtro da sessão: preserva a ordem e não confunde oculto pela busca com
// fora do grafo (os avisos de pré-requisitos usam a lista completa).
function normalizarBusca(texto) {
  return texto.trim().normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

export function filtrarForaDoGrafo(listas, consulta) {
  const termo = normalizarBusca(consulta);
  return Object.fromEntries(Object.entries(listas).map(([chave, itens]) => [
    chave, itens.filter(({ nome, codigo }) =>
      normalizarBusca(nome).includes(termo) || normalizarBusca(codigo).includes(termo)),
  ]));
}

// Muta somente o rascunho recebido. A busca ocorre ANTES de marcar noGrafo:
// assim uma posição antiga importada com o nó fora do grafo não o transforma
// no seu próprio obstáculo. Completar todas as arestas é necessário porque
// tanto esse nó quanto outros podem declarar requisitos que agora são visíveis.
export function adicionarAoGrafo(grade, codigo, ponto, {
  posicaoLivre, corPadrao, completarArestas, lado, stub,
}) {
  const d = exigirDisciplina(grade, codigo);
  if (estaNoGrafo(d)) return;

  const { x, y } = posicaoLivre(grade, ponto, stub === undefined ? { lado } : { lado, stub });
  const view = d.view ??= { arestas: {} };
  view.noGrafo = true;
  view.x = x;
  view.y = y;
  view.color ??= corPadrao(codigo);
  view.arestas ??= {};
  completarArestas(grade);
}

// A remoção é de apresentação, não acadêmica. As rotas incidentes perdem suas
// quinas/faces antigas nos dois sentidos para que a reinserção, em outro ponto,
// possa calcular as faces novamente; as demais arestas e a cor ficam intactas.
export function removerDoGrafo(grade, codigo) {
  const d = exigirDisciplina(grade, codigo);
  const view = d.view ??= {};
  view.noGrafo = false;
  delete view.x;
  delete view.y;
  view.arestas = {};
  for (const outra of Object.values(grade.disciplinas)) {
    if (outra.view?.arestas) delete outra.view.arestas[codigo];
  }
}
