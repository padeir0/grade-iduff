// Grupo 6 da spec (§8), parte de propriedades: js/core/layout.js sobre grades
// sorteadas (PRNG próprio, semente fixa) e sobre os `.json` reais de data/matriz-json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { posicionar, reorganizar, FOLGA_COLUNAS_STUBS, FOLGA_NOS_STUBS } from "../../js/core/layout.js";
import { validarGrade } from "../../js/core/schema.js";

const LADO = 128;
const STUB = 16;
const OPC = { lado: LADO, stub: STUB };
const PASSO_X = LADO + FOLGA_COLUNAS_STUBS * STUB;
const PASSO_Y = LADO + FOLGA_NOS_STUBS * STUB;
const TOL = 0.011;

function prng(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Grade sorteada e válida (pre sempre aponta para nó anterior ou de período menor,
// então sem ciclos). `fracaoOptativas` das disciplinas são optativas no grafo.
function gradeAleatoria(aleatorio, n, periodos, fracaoOptativas = 0.25) {
  const nos = [];
  for (let i = 0; i < n; i++) {
    const optativa = aleatorio() < fracaoOptativas;
    nos.push({ codigo: `N${i}`, periodo: optativa ? 0 : 1 + Math.floor(aleatorio() * periodos) });
  }
  // JSON em ordem embaralhada, para períodos e tipos aparecerem misturados.
  const ordem = nos.map((_, i) => i);
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  const disciplinas = {};
  for (const i of ordem) {
    const no = nos[i];
    const candidatos = nos.filter((o, j) =>
      j !== i && (no.periodo === 0 ? j < i : o.periodo >= 1 && o.periodo < no.periodo),
    );
    const pre = [];
    for (let k = Math.floor(aleatorio() * 4); k > 0 && candidatos.length > 0; k--) {
      const c = candidatos[Math.floor(aleatorio() * candidatos.length)].codigo;
      if (!pre.includes(c)) pre.push(c);
    }
    const co = [];
    if (aleatorio() < 0.2) {
      const mesmos = nos.filter((o, j) => j !== i && o.periodo === no.periodo);
      if (mesmos.length > 0) {
        const c = mesmos[Math.floor(aleatorio() * mesmos.length)].codigo;
        if (!pre.includes(c)) co.push(c);
      }
    }
    disciplinas[no.codigo] = {
      nome: "d",
      tipo: no.periodo === 0 ? "optativa" : "obrigatoria",
      periodo: no.periodo,
      cargaHoraria: 60,
      cargaHorariaMinima: 0,
      pre,
      co,
      view: { noGrafo: true },
    };
  }
  return { curso: "T", grade: "1", periodos, maximoPeriodos: periodos + 2, disciplinas };
}

const sobrepoe = (a, b) => Math.abs(a.x - b.x) < LADO && Math.abs(a.y - b.y) < LADO;
function assertSemSobreposicao(pontos, contexto) {
  for (let i = 0; i < pontos.length; i++) {
    for (let j = i + 1; j < pontos.length; j++) {
      assert.ok(!sobrepoe(pontos[i], pontos[j]), `${contexto}: sobreposição entre ${JSON.stringify(pontos[i])} e ${JSON.stringify(pontos[j])}`);
    }
  }
}

// Verificações comuns a todo `reorganizar` (nenhum nó fixo, todos livres).
function verificarReorganizacao(grade, mapa, contexto) {
  const codigos = Object.keys(grade.disciplinas);
  const desenhados = codigos.filter((c) => {
    const d = grade.disciplinas[c];
    return typeof d.view?.noGrafo === "boolean" ? d.view.noGrafo : d.tipo === "obrigatoria";
  });
  assert.deepEqual([...mapa.keys()], desenhados, `${contexto}: chaves na ordem do JSON`);
  assertSemSobreposicao([...mapa.values()], contexto);

  // Mesmo x por período, e x = (p - 1) · passo.
  for (const c of desenhados) {
    const p = grade.disciplinas[c].periodo;
    if (p >= 1) assert.equal(mapa.get(c).x, (p - 1) * PASSO_X, `${contexto}: x de ${c}`);
  }

  // Colunas (por x): ordem do JSON por blocos, folga vertical e blocos de co.
  const porX = new Map();
  for (const c of desenhados) {
    const x = mapa.get(c).x;
    if (!porX.has(x)) porX.set(x, []);
    porX.get(x).push(c);
  }
  const posicaoNoJson = new Map(desenhados.map((c, i) => [c, i]));
  for (const [x, membros] of porX) {
    // componentes de co dentro da coluna
    const pai = new Map(membros.map((c) => [c, c]));
    const achar = (c) => {
      while (pai.get(c) !== c) c = pai.get(c);
      return c;
    };
    for (const c of membros) {
      for (const o of grade.disciplinas[c].co ?? []) {
        if (pai.has(o) && o !== c) {
          const a = achar(c);
          const b = achar(o);
          if (a !== b) pai.set(posicaoNoJson.get(a) > posicaoNoJson.get(b) ? a : b, posicaoNoJson.get(a) > posicaoNoJson.get(b) ? b : a);
        }
      }
    }
    const comp = new Map(membros.map((c) => [c, achar(c)]));
    const cima = [...membros].sort((a, b) => mapa.get(a).y - mapa.get(b).y);

    for (let i = 1; i < cima.length; i++) {
      assert.ok(
        mapa.get(cima[i]).y - mapa.get(cima[i - 1]).y >= PASSO_Y - TOL,
        `${contexto}: folga vertical entre ${cima[i - 1]} e ${cima[i]} em x=${x}`,
      );
    }
    // Cada componente ocupa posições consecutivas, espaçadas exatamente de PASSO_Y,
    // com os membros na ordem do JSON.
    const indicesPorComp = new Map();
    cima.forEach((c, i) => {
      const k = comp.get(c);
      if (!indicesPorComp.has(k)) indicesPorComp.set(k, []);
      indicesPorComp.get(k).push(i);
    });
    for (const [k, indices] of indicesPorComp) {
      for (let i = 1; i < indices.length; i++) {
        assert.equal(indices[i], indices[i - 1] + 1, `${contexto}: bloco co de ${k} partido em x=${x}`);
        assert.ok(Math.abs(mapa.get(cima[indices[i]]).y - mapa.get(cima[indices[i - 1]]).y - PASSO_Y) <= TOL);
        assert.ok(posicaoNoJson.get(cima[indices[i]]) > posicaoNoJson.get(cima[indices[i - 1]]));
      }
    }
    // Blocos na ordem do primeiro membro no JSON.
    const primeiros = [...indicesPorComp.entries()]
      .sort((a, b) => a[1][0] - b[1][0])
      .map(([k]) => posicaoNoJson.get(k));
    for (let i = 1; i < primeiros.length; i++) {
      assert.ok(primeiros[i] > primeiros[i - 1], `${contexto}: ordem do JSON entre blocos em x=${x}`);
    }
  }
}

function testarAmbos(nome, fn) {
  for (const algoritmo of ["simultaneo", "incremental"]) {
    test(`${nome} (${algoritmo})`, () => fn({ ...OPC, algoritmo }));
  }
}

testarAmbos("propriedades de reorganizar em 250 grades sorteadas", (opcoes) => {
  const aleatorio = prng(1234567);
  for (let caso = 0; caso < 250; caso++) {
    const n = 3 + Math.floor(aleatorio() * 40);
    const periodos = 2 + Math.floor(aleatorio() * 7);
    const g = gradeAleatoria(aleatorio, n, periodos);
    const contexto = `caso ${caso} (n=${n}, periodos=${periodos})`;
    const m = reorganizar(g, opcoes);
    verificarReorganizacao(g, m, contexto);
    assert.deepEqual([...reorganizar(g, opcoes).entries()], [...m.entries()], `${contexto}: determinismo`);
  }
});

testarAmbos("propriedades de posicionar com metade dos nós fixos em posições arbitrárias (250 grades)", (opcoes) => {
  const aleatorio = prng(7654321);
  for (let caso = 0; caso < 250; caso++) {
    const n = 4 + Math.floor(aleatorio() * 35);
    const periodos = 2 + Math.floor(aleatorio() * 7);
    const g = gradeAleatoria(aleatorio, n, periodos);
    const contexto = `caso ${caso} (n=${n})`;

    // Fixos em células únicas de uma grade de 2·LADO: nunca se sobrepõem entre si.
    const usadas = new Set();
    const fixos = new Map();
    for (const c of Object.keys(g.disciplinas)) {
      if (aleatorio() >= 0.5) continue;
      let cx;
      let cy;
      do {
        cx = Math.floor(aleatorio() * 14) - 1;
        cy = Math.floor(aleatorio() * 20) - 10;
      } while (usadas.has(`${cx},${cy}`));
      usadas.add(`${cx},${cy}`);
      const p = { x: cx * 2 * LADO + Math.floor(aleatorio() * 20), y: cy * 2 * LADO };
      fixos.set(c, p);
      g.disciplinas[c].view = { noGrafo: true, x: p.x, y: p.y, arestas: {} };
    }

    const m = posicionar(g, opcoes);
    const livres = Object.keys(g.disciplinas).filter((c) => !fixos.has(c));
    assert.deepEqual([...m.keys()], livres, `${contexto}: só os sem posição, na ordem do JSON`);
    for (const p of m.values()) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assertSemSobreposicao([...fixos.values(), ...m.values()], contexto);
    assert.deepEqual([...posicionar(g, opcoes).entries()], [...m.entries()], `${contexto}: determinismo`);
  }
});

testarAmbos("posicionar depois de aplicar o resultado não tem mais nada a posicionar", (opcoes) => {
  const aleatorio = prng(99);
  const g = gradeAleatoria(aleatorio, 30, 6);
  for (const d of Object.values(g.disciplinas)) d.view = { noGrafo: true };
  const m = posicionar(g, opcoes);
  for (const [c, p] of m) g.disciplinas[c].view = { noGrafo: true, x: p.x, y: p.y, arestas: {} };
  assert.equal(posicionar(g, opcoes).size, 0);
});

// ---------- grades reais ----------

const ARQUIVOS = ["matematica", "fisica", "quimica_bacharelado", "quimica_licenciatura", "administracao", "geografia"];
const carregar = (nome) =>
  validarGrade(readFileSync(new URL(`../../data/matriz-json/${nome}.json`, import.meta.url), "utf8")).grade;

for (const nome of ARQUIVOS) {
  testarAmbos(`${nome}.json: layout das obrigatórias e de todas as disciplinas, sem sobreposição`, (opcoes) => {
    // Como vem do conversor: só as obrigatórias entram no grafo (view ausente).
    const g = carregar(nome);
    // Matemática agora tem posições do autor; simula a saída nua do PDF
    // para testar o layout, sem modificar o dado real.
    for (const d of Object.values(g.disciplinas)) d.view = { noGrafo: d.tipo === "obrigatoria" };
    const obrigatorias = Object.values(g.disciplinas).filter((d) => d.tipo === "obrigatoria").length;
    const m = reorganizar(g, opcoes);
    assert.equal(m.size, obrigatorias);
    verificarReorganizacao(g, m, `${nome} (obrigatórias)`);
    // Sem posições, posicionar e reorganizar coincidem.
    assert.deepEqual([...posicionar(g, opcoes).entries()], [...m.entries()]);

    // Estressa com tudo no grafo: optativas e eletivas incluídas.
    const g2 = carregar(nome);
    for (const d of Object.values(g2.disciplinas)) d.view = { noGrafo: true };
    const todas = reorganizar(g2, opcoes);
    assert.equal(todas.size, Object.keys(g2.disciplinas).length);
    verificarReorganizacao(g2, todas, `${nome} (todas)`);
  });
}

// ---------- desempenho ----------

test("desempenho: 85 e 400 disciplinas no grafo em tempo folgado", () => {
  // O limite é largo de propósito (medido: dezenas de ms); só pega regressão
  // para algo quadrático ou pior, não variação de máquina.
  for (const [n, periodos] of [[85, 8], [400, 12]]) {
    const g = gradeAleatoria(prng(n), n, periodos);
    const inicio = performance.now();
    const m = reorganizar(g, OPC);
    const ms = performance.now() - inicio;
    assert.equal(m.size, n);
    assert.ok(ms < 5000, `${n} nós levaram ${ms.toFixed(0)} ms`);
  }
});
