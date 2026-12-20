// A prioridade é estrutural; disponibilidade e CH são do aluno no início
// de cada período. A previsão nunca altera a grade recebida.
import { descendentes, disponiveis, fechamentoCo, chConcluida } from "./graph.js";

export const limiteValido = n => Number.isSafeInteger(n) && n > 0;
const concluida = d => d.student?.concluida === true;
const ch = (grade, codigos) => [...codigos].reduce((s, c) => s + grade.disciplinas[c].cargaHoraria, 0);

export function ordenarPrioridade(grade) {
  const d = grade.disciplinas;
  const prioridades = new Map(Object.keys(d).map(c => [c, descendentes(c, grade).size]));
  const ranking = [...prioridades.keys()].sort((a, b) =>
    prioridades.get(b) - prioridades.get(a)
    || Number(d[b].tipo === "obrigatoria") - Number(d[a].tipo === "obrigatoria")
    || (d[a].periodo ? d[a].periodo : Number.MAX_SAFE_INTEGER) - (d[b].periodo ? d[b].periodo : Number.MAX_SAFE_INTEGER)
    || (a < b ? -1 : a > b ? 1 : 0));
  return { ranking, prioridades };
}

export function recomendar(grade, limite, ordem = ordenarPrioridade(grade)) {
  if (!limiteValido(limite)) throw new RangeError("Informe uma carga horária máxima inteira e positiva.");
  const D = disponiveis(grade);
  let selecao = new Set();
  for (const codigo of ordem.ranking) {
    if (grade.disciplinas[codigo].tipo !== "obrigatoria" || !D.has(codigo) || selecao.has(codigo)) continue;
    const T = fechamentoCo(selecao, grade, { adicionou: codigo }).selecao;
    if ([...T].every(c => D.has(c) && grade.disciplinas[c].tipo === "obrigatoria") && ch(grade, T) <= limite) selecao = T;
  }
  const total = ch(grade, selecao);
  return { selecao, total, saldo: limite - total, limite, prioridades: ordem.prioridades, disponiveis: D };
}

export const MAX_PERIODO_PREFERENCIA = 1000;
export function planejar(grade, limite, overrides = new Map()) {
  if (!limiteValido(limite)) throw new RangeError("Intervalo de carga horária inválido.");
  for (const [p, n] of overrides) {
    if (!Number.isSafeInteger(p) || p < 1 || p > MAX_PERIODO_PREFERENCIA || !limiteValido(n))
      throw new RangeError("Limite individual de período inválido.");
  }
  const ordem = ordenarPrioridade(grade);
  const disciplinas = Object.fromEntries(Object.entries(grade.disciplinas).map(([c, d]) =>
    [c, { ...d, student: { ...d.student } }]));
  const simulada = { ...grade, disciplinas };
  const colunas = new Map();
  const pendentes = new Set();
  for (const [c, d] of Object.entries(disciplinas)) {
    if (!concluida(d) && d.tipo === "obrigatoria") pendentes.add(c);
  }
  const periodos = [];
  const ultimoOverride = Math.max(0, ...overrides.keys());
  // Avançar sem progresso só até um limite futuro maior que possa destravar
  // um pacote. Cada período não vazio remove ao menos uma disciplina.
  const horizonte = pendentes.size + ultimoOverride + 1;
  for (let p = 1; p <= horizonte && pendentes.size; p++) {
    const cap = overrides.get(p) ?? limite;
    const r = recomendar(simulada, cap, ordem);
    if (!r.selecao.size) {
      const futuro = [...overrides].some(([i, n]) => i > p && n > cap)
        || (p <= ultimoOverride && limite > cap);
      if (!futuro) break;
    }
    periodos.push({ periodo: p, codigos: [...r.selecao], total: r.total, limite: cap });
    for (const c of r.selecao) {
      pendentes.delete(c);
      colunas.set(c, p);
      disciplinas[c].student.concluida = true;
      disciplinas[c].student.cursando = false;
    }
  }
  const D = disponiveis(simulada);
  const motivos = new Map();
  const final = periodos.length + 1;
  for (const c of pendentes) {
    colunas.set(c, final);
    const pacote = fechamentoCo(new Set(), simulada, { adicionou: c }).selecao;
    const opcional = [...pacote].some(k => disciplinas[k].tipo !== "obrigatoria")
      || [...pacote].some(k => (disciplinas[k].pre ?? []).some(pre =>
        disciplinas[pre] && !concluida(disciplinas[pre]) && disciplinas[pre].tipo !== "obrigatoria"));
    const pres = [...pacote].flatMap(k=>(disciplinas[k].pre??[]).filter(v=>disciplinas[v]&&!concluida(disciplinas[v])));
    const insuficiente = [...pacote].find(k=>(disciplinas[k].cargaHorariaMinima??0)>chConcluida(simulada));
    motivos.set(c, opcional ? "Requisito opcional não concluído; deve ser escolhido manualmente." :
      insuficiente ? `Carga horária mínima não satisfeita para ${insuficiente}: exige ${disciplinas[insuficiente].cargaHorariaMinima} h.` :
      pres.length ? `Pré-requisitos pendentes: ${[...new Set(pres)].join(", ")}.` :
      D.has(c) ? "Não cabe no limite com os co-requisitos." : "Co-requisitos pendentes ou indisponíveis.");

  }
  return { periodos, naoPlanejadas: [...pendentes], motivos, colunas };
}
