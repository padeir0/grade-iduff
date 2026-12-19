// Dados e proteção comuns à regeneração via Node e navegador.
import { serializarMatriz } from "../js/core/iduff.js";

export const CURSOS = [
  ["matematica.pdf", "matematica.json", "Volta Redonda"],
  ["Fisica.pdf", "fisica.json", "Volta Redonda"],
  ["Quimica_Bacharel.pdf", "quimica_bacharelado.json", "Volta Redonda"],
  ["Quimica_Licenciatura.pdf", "quimica_licenciatura.json", "Volta Redonda"],
  ["Adm.pdf", "administracao.json", "Volta Redonda"],
  ["geografia.pdf", "geografia.json", "Niterói"],
];

// Grades enriquecidas pelo autor não são substituíveis pelo PDF. Compare só
// os campos acadêmicos gerados; havendo divergência, exija revisão manual.
export function compararMatriz(atual, nova) {
  const gerada = serializarMatriz(nova);
  if (atual === null) return { texto: gerada, protegido: false, igual: false };
  const existente = JSON.parse(atual);
  const textos = ["ementa", "conteudo", "bibBasica", "bibComp"];
  const enriquecida = Object.keys(existente).some(k => !["curso", "grade", "periodos", "maximoPeriodos", "disciplinas"].includes(k))
    || Object.values(existente.disciplinas).some(d =>
    Object.keys(d).some(k => !["nome", "tipo", "periodo", "cargaHoraria", "cargaHorariaMinima", ...textos, "pre", "co"].includes(k))
    || textos.some(k => d[k]));
  if (!enriquecida) return { texto: gerada, protegido: false, igual: atual === gerada };

  const projecao = g => [g.curso, g.grade, g.periodos, g.maximoPeriodos,
    Object.entries(g.disciplinas).map(([codigo, d]) => [codigo, d.nome, d.tipo,
      d.periodo, d.cargaHoraria, d.cargaHorariaMinima, d.pre, d.co])];
  return { texto: atual, protegido: true,
    igual: JSON.stringify(projecao(existente)) === JSON.stringify(projecao(nova)) };
}
