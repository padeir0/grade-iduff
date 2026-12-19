// Agrupamento do índice, não do schema das grades. Ordem previsível em pt-BR.
const compararPt = new Intl.Collator("pt-BR", { sensitivity: "base" }).compare;
const comparar = (a, b) => compararPt(a, b) || (a < b ? -1 : a > b ? 1 : 0);

export function agruparGrades(itens) {
  const grupos = new Map();
  for (const item of itens) {
    const campus = item.campus?.trim() || "Outros";
    if (!grupos.has(campus)) grupos.set(campus, []);
    grupos.get(campus).push(item);
  }
  return [...grupos].sort(([a], [b]) => comparar(a, b)).map(([campus, grades]) => ({
    campus,
    grades: grades.sort((a, b) => comparar(a.curso, b.curso)
      || comparar(a.grade, b.grade) || comparar(a.arquivo, b.arquivo)),
  }));
}
