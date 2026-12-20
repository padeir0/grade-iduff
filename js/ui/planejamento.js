// Preferências da sessão; a grade persistida/exportada não ganha campos.
import { recomendar, planejar, limiteValido, MAX_PERIODO_PREFERENCIA } from "../core/planejamento.js";
import { elemento, botao } from "./editar-dom.js";

export function criarPainelPlanejamento(app, adicionarAoCentro) {
  const { grafo, estado } = app;
  const painel = elemento("section", "ed-planejamento");
  painel.dataset.ui = "planejamento";
  const limite = elemento("input", "g-campo");
  limite.type = "number"; limite.min = "1"; limite.step = "1";
  limite.dataset.ui = "planejamento-limite";
  const campo = elemento("label", "ed-campo", "Carga horária máxima por período (h)");
  campo.append(limite);
  const detalhes = elemento("details", "ed-planejamento-detalhes");
  detalhes.append(elemento("summary", "", "Limites individuais por período (opcional)"));
  const overridesEl = elemento("div", "ed-overrides");
  const acrescentar = botao("Adicionar limite individual");
  detalhes.append(overridesEl, acrescentar);
  const resumo = elemento("div", "ed-recomendacoes");
  resumo.dataset.ui = "planejamento-recomendacoes";
  resumo.setAttribute("aria-live", "polite");
  painel.append(elemento("h2", "", "Planejamento"), campo, detalhes, resumo);
  const preferencias = new Map(); // por currículo, só sessão
  let chave = null;
  let linhas = [];
  let resultado = null;
  let previa = null;
  let habilitada = false;

  function limites() {
    const n = limite.valueAsNumber;
    if (!limiteValido(n)) return null;
    const mapa = new Map();
    for (const { periodo, horas } of linhas) {
      const p = periodo.valueAsNumber, h = horas.valueAsNumber;
      if (!Number.isSafeInteger(p) || p < 1 || p > MAX_PERIODO_PREFERENCIA || !limiteValido(h) || mapa.has(p)) return null;
      mapa.set(p, h);
    }
    return { n, mapa };
  }

  function guardar() {
    if (chave !== null) preferencias.set(chave, {
      limite: limite.value, linhas: linhas.map(({ periodo, horas }) => [periodo.value, horas.value]),
    });
  }

  function linha(p = "", h = "") {
    const row = elemento("div", "ed-override");
    const periodo = elemento("input", "g-campo"); periodo.type = "number"; periodo.min = "1";
    periodo.max = String(MAX_PERIODO_PREFERENCIA); periodo.step = "1"; periodo.value = p;
    const horas = elemento("input", "g-campo"); horas.type = "number"; horas.min = "1"; horas.step = "1"; horas.value = h;
    const a = elemento("label", "ed-campo", "Período futuro"); a.append(periodo);
    const b = elemento("label", "ed-campo", "Teto (h)"); b.append(horas);
    const remover = botao("Remover");
    const entrada = { periodo, horas, remover, row };
    linhas.push(entrada); row.append(a, b, remover); overridesEl.append(row);
    for (const input of [periodo, horas]) input.addEventListener("input", atualizar);
    remover.addEventListener("click", () => { linhas = linhas.filter(l => l !== entrada); row.remove(); atualizar(); });
  }

  function atualizar() {
    const g = estado.grade;
    const novaChave = g?.grade ?? null;
    if (novaChave !== chave) {
      guardar(); chave = novaChave;
      const p = preferencias.get(chave);
      limite.value = p?.limite ?? "";
      overridesEl.replaceChildren(); linhas = [];
      for (const [periodo, horas] of p?.linhas ?? []) linha(periodo, horas);
    }
    guardar();
    const bloqueado = !g || estado.emGesto;
    limite.disabled = acrescentar.disabled = bloqueado;
    for (const l of linhas) l.periodo.disabled = l.horas.disabled = l.remover.disabled = bloqueado;
    resultado = previa = null;
    resumo.replaceChildren();
    const ls = limites();
    if (!g || !ls) {
      grafo.definirRecomendadas([]);
      resumo.append(elemento("p", "", g ? "Informe um teto válido e limites individuais sem duplicatas." : "Abra uma grade para planejar."));
      return;
    }
    resultado = recomendar(g, ls.mapa.get(1) ?? ls.n);
    grafo.definirRecomendadas(resultado.selecao);
    resumo.append(elemento("h3", "", "Próximo período recomendado"),
      elemento("p", "", `${resultado.total}/${resultado.limite} h · ${resultado.saldo} h restantes`));
    if (!resultado.selecao.size) {
      const pendentes = Object.values(g.disciplinas).some(d=>d.tipo==="obrigatoria"&&!d.student?.concluida);
      const disponivel = [...resultado.disponiveis].some(c=>g.disciplinas[c].tipo==="obrigatoria");
      resumo.append(elemento("p", "", !pendentes ? "Todas as obrigatórias estão concluídas." :
        !disponivel ? "Nenhuma obrigatória disponível." : "Nenhuma obrigatória disponível cabe no limite com os co-requisitos."));
    }
    else {
      const ul = elemento("ul", "ed-lista-planejamento");
      for (const c of resultado.selecao) {
        const d = g.disciplinas[c];
        const li = elemento("li", "", `${d.nome} (${c}) · ${d.cargaHoraria} h`);
        if (!d.view?.noGrafo) {
          li.append(elemento("span", "", " — fora do grafo "));
          const b = botao("Adicionar ao grafo"); b.disabled = !habilitada;
          b.addEventListener("click", () => adicionarAoCentro(c)); li.append(b);
        }
        ul.append(li);
      }
      resumo.append(ul);
      if (resultado.saldo) resumo.append(elemento("p", "", "Não há outra disciplina disponível que caiba no saldo."));
    }
    const listaPrevisao = elemento("details", "ed-planejamento-detalhes");
    listaPrevisao.append(elemento("summary", "", "Ver previsão dos períodos futuros"));
    const corpo = elemento("div", "ed-lista-planejamento");
    listaPrevisao.append(corpo);
    listaPrevisao.addEventListener("toggle", () => {
      if (!listaPrevisao.open || corpo.childNodes.length) return;
      const p = obterPlano();
      if (!p) return;
      corpo.append(elemento("p", "", "Somente obrigatórias são previstas. Optativas e eletivas devem ser escolhidas manualmente."));
      for (const t of p.periodos) {
        corpo.append(elemento("h4", "", `Período futuro ${t.periodo} · ${t.total}/${t.limite} h`));
        const ul = elemento("ul", "");
        for (const c of t.codigos) ul.append(elemento("li", "", `${g.disciplinas[c].nome}${g.disciplinas[c].view?.noGrafo ? "" : " (fora do grafo)"}`));
        if (!t.codigos.length) ul.append(elemento("li", "", "Sem disciplinas neste período."));
        corpo.append(ul);
      }
      if (p.periodos.length > g.periodos) corpo.append(elemento("p", "", "A previsão ultrapassa a duração nominal da grade."));
      if (p.naoPlanejadas.length) {
        corpo.append(elemento("h4", "", "Sem previsão"));
        const ul = elemento("ul", "");
        for (const c of p.naoPlanejadas) ul.append(elemento("li", "", `${g.disciplinas[c].nome}: ${p.motivos.get(c)}`));
        corpo.append(ul);
      }
    });
    resumo.append(listaPrevisao);
  }

  function obterPlano() {
    const ls = limites();
    return estado.grade && ls ? (previa ??= planejar(estado.grade, ls.n, ls.mapa)) : null;
  }
  limite.addEventListener("input", atualizar);
  acrescentar.addEventListener("click", () => {
    const usados = new Set(linhas.map(l => l.periodo.valueAsNumber));
    let p = 1; while (usados.has(p)) p++;
    if (p <= MAX_PERIODO_PREFERENCIA) linha(String(p), limite.value);
    atualizar();
  });
  estado.aoMudar(({ origem, fase }) => {
    if (origem !== "persistencia" && !(origem === "gesto" && fase === "andamento")) atualizar();
  });
  atualizar();
  return {
    painel, obterPlano, get valido() { return !!limites(); },
    ativar() { habilitada = true; atualizar(); },
    desativar() { habilitada = false; },
  };
}
