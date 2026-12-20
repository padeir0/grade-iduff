// core/layout.js
// Layout automático do grafo: uma coluna por período e `y` por simulação
// (spec §5.7). Também acha um lugar livre para um nó que entra no grafo.
//
// ES module sem DOM e sem APIs de Node. Importa só `layout-isotonica.js`.
//
// Por que tudo é puro: quem chama (preparar, Reorganizar, Optativas) grava o
// resultado no rascunho do estado, dentro de UMA entrada de histórico. Se estas
// funções mutassem a grade, o desfazer não saberia o que voltar.
//
// Por que `lado` e `stub` chegam por parâmetro e não são importados: o módulo
// de rotas é de outra trilha e quem define `LADO_NO` e `STUB` é ele. Receber os
// valores deixa o layout testável sozinho e impossível de ficar fora de sincronia
// com o desenho (o que a UI passar aqui é o que ela desenha).
//
// Entrada tolerante (D24c): a grade que chega deveria estar "preparada", mas
// estas funções também rodam durante a preparação, sobre a saída crua do
// `validarGrade`. Então `view`, `noGrafo`, `x` ou `y` ausentes valem o padrão da
// spec (obrigatória no grafo, optativa e eletiva fora; posição só vale com `x` e
// `y` finitos, os dois), sem lançar erro e sem gravar nada.
//
// ---------- Como o layout decide ----------
//
// 1. COLUNA. Período p >= 1 vai para a coluna p - 1, e o `x` dela depende só do
//    número da coluna. Coluna de período vazio continua existindo: assim o `x`
//    de um período não muda quando nós entram ou saem dele.
//    Nó sem período numerado (período 0: optativa e eletiva trazidas ao grafo)
//    vai para a coluna logo à direita do seu último pré-requisito desenhado, e
//    na mesma coluna de um co-requisito desenhado. Sem nenhum dos dois, vai para
//    a primeira coluna depois da última (decisão T02-D5).
// 2. `y`. Dentro de cada coluna a ordem é a do JSON e nunca muda. Em cada passo,
//    cada nó quer ficar no baricentro dos vizinhos (pré, filhos e co, todos com o
//    mesmo peso); o desejo é amortecido, levemente puxado para y = 0 e depois
//    projetado no que cabe (sem sobreposição, com folga) pelo solver exato de
//    `layout-isotonica.js`. As colunas são varridas da esquerda para a direita e
//    da direita para a esquerda, alternando, até o movimento cair abaixo do
//    limiar ou acabarem as iterações.
// 3. CO. Co-requisitos na mesma coluna formam um bloco: ficam em posições
//    consecutivas, para a aresta tracejada ser curta. O bloco anda junto, rígido.
//    Por que rígido e não só uma atração extra: a spec exige (e testa) que os
//    pares fiquem adjacentes, e uma força suave não garante isso quando outros nós
//    competem pelo espaço. Co entre colunas diferentes é um vizinho comum.
// 4. FIXOS. Nó que já tem posição não se move (`posicionar`): atrai os vizinhos
//    novos e é obstáculo para os da sua coluna. Os novos de uma coluna usam o `x`
//    dos fixos dessa coluna (a mediana), para não criar uma coluna paralela
//    torta ao lado de uma importada.
//
// A qualidade "bonita" (menos cruzamentos, ordem dentro da coluna) fica para
// depois (spec §11); aqui o compromisso é: sem sobreposição, determinístico e
// razoável.

import { isotonicaComFixos } from "./layout-isotonica.js";

// ---------- constantes ----------

// Folga horizontal entre as bordas de duas colunas vizinhas, em múltiplos de
// `stub`. A spec pede >= 4·stub para caber o trecho vertical da rota padrão
// (stub de saída + trecho + stub de chegada); 5 dá uma sobra de um `stub`.
export const FOLGA_COLUNAS_STUBS = 5;

// A origem canônica não depende da grade, do zoom ou de posições editadas.
export const ORIGEM_COLUNAS = 0;
export const FATOR_DISTRIBUICAO = 1.15;

export function passoColunas(opcoes) {
  return exigirMedida(opcoes, "lado", "passoColunas") +
    FOLGA_COLUNAS_STUBS * exigirMedida(opcoes, "stub", "passoColunas");
}

// Índice público começa em 1. Sem teto acadêmico: mover para a coluna 20
// continua sendo uma alteração de view, não de periodo.
export function encaixarColuna(x, opcoes) {
  if (!Number.isFinite(x)) throw new TypeError("Coordenada x inválida.");
  const passo = passoColunas(opcoes);
  const indice = Math.max(1, 1 + Math.round((x - ORIGEM_COLUNAS) / passo));
  const destino = ORIGEM_COLUNAS + (indice - 1) * passo;
  if (!Number.isFinite(destino)) throw new RangeError("Coluna fora da faixa numérica.");
  return { indice, x: destino };
}

// Folga vertical mínima entre dois quadrados da mesma coluna, em múltiplos de
// `stub`: cabe o stub de uma aresta que sai por baixo e o de outra que entra por
// cima. Também é a folga usada para desviar de nós fixos e nas buscas de lugar
// livre.
export const FOLGA_NOS_STUBS = 2;

// Máximo de varreduras (cada uma passa por todas as colunas). O movimento cai
// de forma monótona e lenta (cerca de 3% por varredura nas grades de exemplo: as
// quatro pararam entre 50 e 210), então o teto fica folgado; ele só impede laço
// longo se o limiar nunca for atingido.
export const ITERACOES_MAX = 500;

// A simulação para quando nenhum bloco se mexeu mais do que isto (unidades de
// mundo) numa varredura inteira. 0,01 é invisível na tela.
export const LIMIAR_PARADA = 0.01;

// Fração do caminho até o alvo que o bloco percorre a cada varredura. Menos que
// 1 evita que dois blocos que se atraem troquem de lugar a cada passo.
export const AMORTECIMENTO = 0.5;

// Peso da "leve centralização em y = 0": o alvo vira
// (1 - PESO) · baricentro + PESO · 0. Pequeno para não vencer a atração.
export const PESO_CENTRALIZACAO = 0.05;

// Casas decimais da saída: `JSON.stringify` de 123.456789012 não é bonito.
export const CASAS_DECIMAIS = 2;

// Compatibilidade quando o chamador não fornece stub: 0,25 do lado.
export const FOLGA_LIVRE_FRACAO = 0.25;

// Passo da espiral de `posicaoLivre`, como fração do lado: tanto o avanço ao
// longo da curva quanto a distância entre duas voltas. É também a precisão de
// "o ponto livre mais próximo".
export const PASSO_ESPIRAL_FRACAO = 0.25;

// Teto de pontos testados pela espiral antes de desistir e usar o plano B (um
// ponto à direita de tudo). Só importa com milhares de nós.
const TENTATIVAS_ESPIRAL_MAX = 200000;

// Folga numérica ao ver se um bloco cabe num vão (erro de ponto flutuante).
const TOLERANCIA_ESPACO = 1e-6;

// ---------- validação de parâmetros ----------

// Sem valor padrão de propósito (contrato): um `lado` esquecido viraria um
// layout silenciosamente errado, com quadrados sobrepostos na tela.
function exigirMedida(opcoes, campo, funcao) {
  const valor = opcoes?.[campo];
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
    throw new TypeError(
      `${funcao}: "${campo}" é obrigatório e deve ser um número finito maior que zero (recebido: ${String(valor)}).`,
    );
  }
  return valor;
}

function exigirGrade(grade, funcao) {
  if (grade === null || typeof grade !== "object") {
    throw new TypeError(`${funcao}: "grade" deve ser um objeto (recebido: ${String(grade)}).`);
  }
}

// ---------- leitura da grade ----------

const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const lista = (v) => (Array.isArray(v) ? v : []);

// Regra de `noGrafo` ausente da spec §3.6/D24a, aplicada na hora e sem gravar.
// `noGrafo` explícito (verdadeiro ou falso) sempre vale.
const noGrafoEfetivo = (d) =>
  typeof d.view?.noGrafo === "boolean" ? d.view.noGrafo : d.tipo === "obrigatoria";

// Os nós desenhados, na ordem do JSON. `posicionado` só é verdade com `x` E `y`
// finitos: meia posição (D24b) significa "precisa de layout".
function lerNos(grade) {
  const nos = [];
  const disciplinas = grade.disciplinas;
  if (disciplinas === null || typeof disciplinas !== "object") return nos;
  for (const codigo of Object.keys(disciplinas)) {
    const d = disciplinas[codigo];
    if (d === null || typeof d !== "object" || !noGrafoEfetivo(d)) continue;
    const posicionado = ehNumero(d.view?.x) && ehNumero(d.view?.y);
    nos.push({
      codigo,
      d,
      posicionado,
      x: posicionado ? d.view.x : null,
      y: posicionado ? d.view.y : null,
    });
  }
  return nos;
}

// Vizinhos de cada nó (índices em `nos`), só entre nós desenhados: pré, filhos e
// co nas duas direções, sem repetição. `Map` e não objeto: os códigos vêm de um
// JSON não confiável e "constructor" não pode achar uma propriedade herdada.
function montarVizinhos(nos, indice) {
  const conjuntos = nos.map(() => new Set());
  const ligar = (i, j) => {
    if (i === j) return;
    conjuntos[i].add(j);
    conjuntos[j].add(i);
  };
  nos.forEach((no, i) => {
    for (const campo of ["pre", "co"]) {
      for (const codigo of lista(no.d[campo])) {
        const j = indice.get(codigo);
        if (j !== undefined) ligar(i, j);
      }
    }
  });
  return conjuntos.map((c) => [...c]);
}

// ---------- colunas ----------

// Índice da coluna de cada nó (0 = período 1). Ver o item 1 do cabeçalho.
//
// Por que ponto fixo e não uma recursão simples: um nó flutuante pode depender
// de outro flutuante (optativa que exige optativa) e co-requisito pode ser
// mútuo, então há ciclos legítimos. Cada passada só SOBE colunas (máximo das
// restrições conhecidas), o que converge nesses casos. Um ciclo em `pre` não
// existe numa grade válida; se aparecer, o número de passadas é limitado e o
// resultado é finito e determinístico.
function calcularColunas(nos, indice, grade) {
  const n = nos.length;
  const coluna = new Array(n).fill(null);
  let maiorPeriodo = 0;
  nos.forEach((no, i) => {
    const p = no.d.periodo;
    if (Number.isInteger(p) && p >= 1) {
      coluna[i] = p - 1;
      maiorPeriodo = Math.max(maiorPeriodo, p);
    }
  });

  const flutuantes = [];
  for (let i = 0; i < n; i++) if (coluna[i] === null) flutuantes.push(i);
  if (flutuantes.length === 0) return coluna;

  // Coluna "logo depois da última": a que vem após a duração nominal da grade
  // (ou após o maior período usado, se ele a ultrapassar).
  const nominal = Number.isInteger(grade.periodos) && grade.periodos >= 1 ? grade.periodos : 0;
  const colunaFinal = Math.max(nominal, maiorPeriodo);

  const pres = nos.map((no) =>
    lista(no.d.pre)
      .map((c) => indice.get(c))
      .filter((j) => j !== undefined),
  );
  // Co é simétrico aqui: "cursar junto" vale para quem declara e para quem é
  // declarado.
  const cos = nos.map(() => new Set());
  nos.forEach((no, i) => {
    for (const codigo of lista(no.d.co)) {
      const j = indice.get(codigo);
      if (j !== undefined && j !== i) {
        cos[i].add(j);
        cos[j].add(i);
      }
    }
  });

  const propagar = () => {
    for (let passada = 0; passada <= flutuantes.length + 1; passada++) {
      let mudou = false;
      for (const i of flutuantes) {
        let candidata = -Infinity;
        for (const j of pres[i]) if (coluna[j] !== null) candidata = Math.max(candidata, coluna[j] + 1);
        for (const j of cos[i]) if (coluna[j] !== null) candidata = Math.max(candidata, coluna[j]);
        if (candidata === -Infinity) continue;
        if (coluna[i] === null || candidata > coluna[i]) {
          coluna[i] = candidata;
          mudou = true;
        }
      }
      if (!mudou) return;
    }
  };

  propagar();
  // Quem não tem ligação com nenhum nó de coluna conhecida (nem por cadeia) vai
  // para a coluna final; os que dependem dele sobem a partir dela.
  if (flutuantes.some((i) => coluna[i] === null)) {
    for (const i of flutuantes) if (coluna[i] === null) coluna[i] = colunaFinal;
    propagar();
  }
  return coluna;
}

// ---------- empilhamento de uma coluna ----------

// Distribui os blocos livres entre os vãos que os obstáculos (nós fixos) deixam
// na coluna. Feito uma só vez, no começo: se fosse refeito a cada passo, um bloco
// perto de um obstáculo poderia pular de um lado para o outro e a simulação
// não assentaria.
//
// A ordem dos blocos é fixa, então a atribuição é "gulosa em ordem": cada bloco
// vai para o vão (daquele em diante) cuja faixa viável fica mais perto do seu
// alvo, desde que ainda caiba. O último vão é aberto e sempre cabe.
function atribuirVaos(blocos, alvos, obstaculos, passo) {
  const k = obstaculos.length;
  const topo = (j) => (j === 0 ? -Infinity : obstaculos[j - 1] + passo / 2);
  const base = (j) => (j === k ? Infinity : obstaculos[j] - passo / 2);
  const vaos = new Array(blocos.length);
  let atual = 0;
  let usado = 0;
  blocos.forEach((bloco, i) => {
    const tamanho = bloco.tamanho * passo;
    let melhor = k;
    let melhorDistancia = Infinity;
    for (let j = atual; j <= k; j++) {
      const ocupado = j === atual ? usado : 0;
      if (tamanho > base(j) - topo(j) - ocupado + TOLERANCIA_ESPACO) continue;
      const minimo = topo(j) + ocupado + tamanho / 2;
      const maximo = base(j) - tamanho / 2;
      const alvo = alvos[i];
      const distancia = alvo < minimo ? minimo - alvo : alvo > maximo ? alvo - maximo : 0;
      if (distancia < melhorDistancia) {
        melhorDistancia = distancia;
        melhor = j;
      }
      if (distancia === 0) break;
    }
    if (melhor !== atual) {
      atual = melhor;
      usado = 0;
    }
    usado += tamanho;
    vaos[i] = atual;
  });
  return vaos;
}

// Resolve uma coluna: cada vão é uma cadeia independente, limitada pelos fixos
// que o cercam. Devolve o centro de cada bloco.
function resolverColuna(coluna, alvos, passo) {
  const { blocos, obstaculos, vaos } = coluna;
  const k = obstaculos.length;
  const centros = new Array(blocos.length);
  let i = 0;
  while (i < blocos.length) {
    const j = vaos[i];
    let f = i;
    while (f + 1 < blocos.length && vaos[f + 1] === j) f++;
    const itens = [];
    if (j > 0) itens.push({ tamanho: 1, alvo: obstaculos[j - 1], fixo: true });
    for (let b = i; b <= f; b++) {
      itens.push({ tamanho: blocos[b].tamanho, alvo: alvos[b], peso: blocos[b].peso, fixo: false });
    }
    if (j < k) itens.push({ tamanho: 1, alvo: obstaculos[j], fixo: true });
    const resultado = isotonicaComFixos(itens, passo);
    const deslocamento = j > 0 ? 1 : 0;
    for (let b = i; b <= f; b++) centros[b] = resultado[deslocamento + b - i];
    i = f + 1;
  }
  return centros;
}

// ---------- lugar livre ----------

// O ponto livre mais próximo de `ponto` (ver `posicaoLivre`). `ocupados` é uma
// lista de `{x, y}`; dois quadrados "se sobrepõem" quando os centros estão a
// menos de `lado + folga` nos dois eixos.
//
// Por que espiral: a UI quer "o mais perto de onde o usuário soltou". Uma
// espiral de Arquimedes testa pontos em ordem crescente de distância e é
// determinística; o custo é só aproximar o mínimo exato, com precisão de um
// passo da espiral. A distância entre voltas é igual ao avanço ao longo da
// curva, para a malha de pontos testados não deixar buracos.
function procurarLivre(ocupados, ponto, lado, folga) {
  const limite = lado + folga;
  const livre = (x, y) =>
    !ocupados.some((o) => Math.abs(o.x - x) < limite && Math.abs(o.y - y) < limite);
  if (livre(ponto.x, ponto.y)) return { x: ponto.x, y: ponto.y };

  const passo = lado * PASSO_ESPIRAL_FRACAO;
  const raioDe = (angulo) => (passo * angulo) / (2 * Math.PI);
  let angulo = 0;
  for (let tentativa = 0; tentativa < TENTATIVAS_ESPIRAL_MAX; tentativa++) {
    angulo += passo / Math.max(raioDe(angulo), passo);
    const raio = raioDe(angulo);
    const x = ponto.x + raio * Math.cos(angulo);
    const y = ponto.y + raio * Math.sin(angulo);
    if (livre(x, y)) return { x, y };
  }
  // Plano B (nunca visto em grade real): à direita de tudo, na altura pedida.
  const maisADireita = ocupados.reduce((m, o) => Math.max(m, o.x), ponto.x);
  return { x: maisADireita + limite, y: ponto.y };
}

const arredondar = (v) => {
  const f = 10 ** CASAS_DECIMAIS;
  return Math.round(v * f) / f + 0; // "+ 0" troca -0 por 0
};

// ---------- o layout em si ----------

// `reorganizando`: todos os nós desenhados são livres, e as posições atuais
// são ignoradas. Senão só os sem posição são livres e os demais são fixos.
function calcular(grade, opcoes, reorganizando, funcao) {
  exigirGrade(grade, funcao);
  const lado = exigirMedida(opcoes, "lado", funcao);
  const stub = exigirMedida(opcoes, "stub", funcao);

  const nos = lerNos(grade);
  const livres = [];
  nos.forEach((no, i) => {
    if (reorganizando || !no.posicionado) livres.push(i);
  });
  const resultado = new Map();
  if (livres.length === 0) return resultado;

  const folga = FOLGA_NOS_STUBS * stub;
  const passoVertical = lado + folga;
  const passoHorizontal = passoColunas(opcoes);
  const incremental = opcoes.algoritmo === "incremental";

  const indice = new Map(nos.map((no, i) => [no.codigo, i]));
  const vizinhos = montarVizinhos(nos, indice);
  // Colunas de previsão são apresentação, não o período curricular.
  const colunaDe = opcoes.colunasPorCodigo === undefined
    ? calcularColunas(nos, indice, grade)
    : nos.map(({ codigo }) => {
      const c = opcoes.colunasPorCodigo.get(codigo);
      if (!Number.isSafeInteger(c) || c < 0) throw new RangeError("Coluna planejada inválida.");
      return c;
    });
  const ehLivre = new Array(nos.length).fill(false);
  for (const i of livres) ehLivre[i] = true;
  const fixos = [];
  nos.forEach((no, i) => {
    if (!ehLivre[i]) fixos.push(i);
  });

  // `x` de cada coluna: mediana dos fixos dela (lado inferior, para devolver um
  // `x` que existe) ou a fórmula.
  const xsFixos = new Map();
  for (const i of fixos) {
    if (!xsFixos.has(colunaDe[i])) xsFixos.set(colunaDe[i], []);
    xsFixos.get(colunaDe[i]).push(nos[i].x);
  }
  const xDaColuna = (c) => {
    const xs = xsFixos.get(c);
    if (xs === undefined) return ORIGEM_COLUNAS + c * passoHorizontal;
    const ordenados = [...xs].sort((a, b) => a - b);
    return ordenados[(ordenados.length - 1) >> 1];
  };

  // Blocos: nós livres da mesma coluna ligados por `co` (união-busca).
  const raiz = nos.map((_, i) => i);
  const achar = (i) => {
    while (raiz[i] !== i) {
      raiz[i] = raiz[raiz[i]];
      i = raiz[i];
    }
    return i;
  };
  for (const i of livres) {
    for (const codigo of lista(nos[i].d.co)) {
      const j = indice.get(codigo);
      if (j === undefined || !ehLivre[j] || j === i || colunaDe[j] !== colunaDe[i]) continue;
      const a = achar(i);
      const b = achar(j);
      if (a !== b) raiz[Math.max(a, b)] = Math.min(a, b);
    }
  }

  const blocoDe = new Array(nos.length).fill(null);
  const colunas = new Map(); // índice da coluna -> { x, blocos, obstaculos, vaos }
  const blocosPorRaiz = new Map();
  for (const i of livres) {
    const r = achar(i);
    let bloco = blocosPorRaiz.get(r);
    if (bloco === undefined) {
      bloco = { coluna: colunaDe[i], membros: [] };
      blocosPorRaiz.set(r, bloco);
      if (!colunas.has(bloco.coluna)) {
        const x = xDaColuna(bloco.coluna);
        // Fixos de qualquer coluna que invadem a faixa horizontal desta são
        // obstáculos (ex.: nó importado em x arbitrário).
        // Fixos com o mesmo `y` repetem o obstáculo; não precisa deduplicar: o
        // vão entre dois iguais tem capacidade negativa e não recebe ninguém.
        const obstaculos = fixos
          .filter((f) => Math.abs(nos[f].x - x) < lado + folga)
          .map((f) => nos[f].y)
          .sort((a, b) => a - b);
        colunas.set(bloco.coluna, { x, blocos: [], obstaculos, vaos: null });
      }
      colunas.get(bloco.coluna).blocos.push(bloco);
    }
    bloco.membros.push(i);
    blocoDe[i] = bloco;
  }

  const nosY = nos.map((no) => no.y); // fixos têm y; livres recebem abaixo
  const aplicar = (bloco) => {
    bloco.membros.forEach((i, k) => {
      nosY[i] = bloco.centro + bloco.deslocamentos[k];
    });
  };

  // Posição inicial: cada coluna empilhada na ordem do JSON, centrada em 0.
  for (const coluna of colunas.values()) {
    let total = 0;
    for (const bloco of coluna.blocos) {
      bloco.tamanho = bloco.membros.length;
      bloco.peso = bloco.tamanho;
      bloco.deslocamentos = bloco.membros.map((_, k) => (k - (bloco.tamanho - 1) / 2) * passoVertical);
      total += bloco.tamanho * passoVertical;
    }
    let cursor = -total / 2;
    for (const bloco of coluna.blocos) {
      bloco.centro = cursor + (bloco.tamanho * passoVertical) / 2;
      cursor += bloco.tamanho * passoVertical;
      aplicar(bloco);
    }
  }

  // Onde o bloco quer ficar: o centro que põe cada um dos seus nós no baricentro
  // dos vizinhos de fora do bloco (os de dentro andam junto com ele). Sem
  // vizinhos, o desejo é o centro do mundo.
  const desejoDoBloco = (bloco) => {
    let soma = 0;
    let quantos = 0;
    bloco.membros.forEach((i, k) => {
      let s = 0;
      let q = 0;
      for (const j of vizinhos[i]) {
        if (blocoDe[j] === bloco) continue;
        // Fixos são âncoras mesmo se pertencerem a uma coluna futura.
        // Nós livres futuros ainda não foram simulados e não atraem esta coluna.
        if (incremental && ehLivre[j] && colunaDe[j] > bloco.coluna) continue;
        s += nosY[j];
        q++;
      }
      if (q > 0) {
        soma += s / q - bloco.deslocamentos[k];
        quantos++;
      }
    });
    return quantos > 0 ? (1 - PESO_CENTRALIZACAO) * (soma / quantos) : 0;
  };

  const alvosDaColuna = (coluna, amortecer) =>
    coluna.blocos.map((bloco) => {
      const desejo = desejoDoBloco(bloco);
      return amortecer ? bloco.centro + AMORTECIMENTO * (desejo - bloco.centro) : desejo;
    });

  const atribuir = (coluna) => {
    coluna.vaos = coluna.obstaculos.length === 0
      ? coluna.blocos.map(() => 0)
      : atribuirVaos(coluna.blocos, alvosDaColuna(coluna, false), coluna.obstaculos, passoVertical);
  };
  const simularColuna = (coluna, alvos) => {
    const centros = resolverColuna(coluna, alvos, passoVertical);
    let movimento = 0;
    coluna.blocos.forEach((bloco, b) => {
      movimento = Math.max(movimento, Math.abs(centros[b] - bloco.centro));
      bloco.centro = centros[b];
      aplicar(bloco);
    });
    return movimento;
  };
  const ordemColunas = [...colunas.keys()].sort((a, b) => a - b);
  if (incremental) {
    const resolvidos = [];
    // A primeira coluna livre parte da disposição inicial. Se houver âncoras,
    // também precisa respeitá-las. As seguintes só veem vizinhos já fixados
    // (ou da própria coluna) e nunca alteram uma coluna anterior.
    for (const c of ordemColunas) {
      const coluna = colunas.get(c);
      coluna.obstaculos.push(...resolvidos
        .filter((p) => Math.abs(p.x - coluna.x) < lado + folga)
        .map((p) => p.y));
      coluna.obstaculos.sort((a, b) => a - b);
      const primeira = c === ordemColunas[0] && fixos.length === 0;
      atribuir(coluna);
      if (!primeira) {
        for (let i = 0; i < ITERACOES_MAX; i++) {
          if (simularColuna(coluna, alvosDaColuna(coluna, true)) < LIMIAR_PARADA) break;
        }
      }
      for (const bloco of coluna.blocos) for (const i of bloco.membros) {
        resolvidos.push({ x: coluna.x, y: nosY[i] });
      }
    }
  } else {
    for (const coluna of colunas.values()) atribuir(coluna);
    // Varreduras alternadas, esquerda -> direita e direita -> esquerda.
    for (let iteracao = 0; iteracao < ITERACOES_MAX; iteracao++) {
      const ordem = iteracao % 2 === 0 ? ordemColunas : [...ordemColunas].reverse();
      let movimento = 0;
      for (const c of ordem) {
        const coluna = colunas.get(c);
        movimento = Math.max(movimento, simularColuna(coluna, alvosDaColuna(coluna, true)));
      }
      if (movimento < LIMIAR_PARADA) break;
    }
  }

  // Rede de segurança: com fixos em posições arbitrárias, uma coluna nova pode
  // ficar a menos de `lado` de um nó que não era obstáculo dela. Nada se
  // sobrepõe na saída: quem ainda bate em algo já colocado vai para o ponto livre
  // mais próximo. Em `posicionar` sem fixos esquisitos nunca age.
  const colocados = fixos.map((i) => ({ x: nos[i].x, y: nos[i].y }));
  for (const i of livres) {
    let ponto = { x: arredondar(xDaColuna(colunaDe[i])), y: arredondar(nosY[i]) };
    const bate = colocados.some(
      (o) => Math.abs(o.x - ponto.x) < lado && Math.abs(o.y - ponto.y) < lado,
    );
    if (bate) {
      const livre = procurarLivre(colocados, ponto, lado, folga);
      ponto = { x: arredondar(livre.x), y: arredondar(livre.y) };
    }
    colocados.push(ponto);
    resultado.set(nos[i].codigo, ponto);
  }
  return resultado;
}

// ---------- API ----------

// Posiciona só os nós desenhados que ainda não têm posição. Os que já têm ficam
// fixos: atraem os vizinhos novos e são obstáculos, mas não aparecem no resultado
// (quem chama só grava o que veio no `Map`). Serve para importar uma grade em
// que parte dos nós já tem `view` e para o que faltar depois de uma edição.
//
// `lado` e `stub` são obrigatórios: a UI passa `LADO_NO` e `STUB`.
// Devolve `Map<codigo, {x, y}>`, na ordem do JSON. Nunca muta a grade.
export function posicionar(grade, opcoes) {
  return calcular(grade, opcoes, false, "posicionar");
}

// Refaz o layout de todos os nós desenhados, ignorando as posições atuais
// (botão Reorganizar). Optativas e eletivas desenhadas entram pela regra de
// coluna do cabeçalho (T02-D5). Devolve `Map<codigo, {x, y}>` de todos eles.
export function reorganizar(grade, opcoes) {
  return calcular(grade, opcoes, true, "reorganizar");
}

// O ponto livre mais próximo de `ponto` onde cabe um nó de lado `lado`: o próprio
// `ponto`, se ele não sobrepõe nenhum nó desenhado, ou o primeiro ponto livre de
// uma espiral que parte dele (aproximação do mais próximo, com precisão de
// `lado / 4`). Serve ao "Adicionar ao grafo" (soltar uma optativa onde o usuário
// apontou ou no centro da área visível).
//
// "Nó desenhado" é o que está no grafo e tem posição. Como o contrato não passa
// o código do nó que entra, ele não é excluído da busca; não precisa ser, pois ao
// ser adicionado ele ainda está fora do grafo. Folga de 2·stub quando
// fornecido, senão lado / 4. Nunca muta a grade.
export function posicaoLivre(grade, ponto, opcoes) {
  exigirGrade(grade, "posicaoLivre");
  const lado = exigirMedida(opcoes, "lado", "posicaoLivre");
  if (ponto === null || typeof ponto !== "object" || !ehNumero(ponto.x) || !ehNumero(ponto.y)) {
    throw new TypeError("posicaoLivre: \"ponto\" deve ter x e y numéricos finitos.");
  }
  const ocupados = lerNos(grade)
    .filter((no) => no.posicionado)
    .map((no) => ({ x: no.x, y: no.y }));
  const folga = opcoes.stub === undefined ? lado * FOLGA_LIVRE_FRACAO
    : 2 * exigirMedida(opcoes, "stub", "posicaoLivre");
  return procurarLivre(ocupados, ponto, lado, folga);
}

// Calcula uma dilatação/contração em torno da origem do mundo. Não altera a
// grade, nem as medidas do quadrado. A contração é limitada pela distância de
// Chebyshev de cada par antes separado; sobreposições prévias não são sanadas
// por uma operação de densidade e nunca impõem uma expansão inesperada.
export function distribuir(grade, fator, opcoes) {
  exigirGrade(grade, "distribuir");
  const lado = exigirMedida(opcoes, "lado", "distribuir");
  if (!Number.isFinite(fator) || fator <= 0) throw new TypeError("Fator inválido.");
  const nos = lerNos(grade).filter((no) => no.posicionado);
  if (nos.length < 2) fator = 1;
  if (fator < 1) {
    for (let i = 0; i < nos.length; i++) for (let j = 0; j < i; j++) {
      const distancia = Math.max(Math.abs(nos[i].x - nos[j].x), Math.abs(nos[i].y - nos[j].y));
      if (distancia >= lado) fator = Math.max(fator, lado / distancia);
    }
  }
  const escala = (f) => new Map(nos.map((no) => [no.codigo, { x: no.x * f, y: no.y * f }]));
  let posicoes = escala(fator);
  // Uma igualdade geométrica no limite pode virar sobreposição pela
  // aritmética de ponto flutuante. A verificação usa as coordenadas reais.
  const colisaoNova = (pontos) => {
    for (let i = 0; i < nos.length; i++) for (let j = 0; j < i; j++) {
      const a = nos[i], b = nos[j], p = pontos.get(a.codigo), q = pontos.get(b.codigo);
      if ((Math.abs(a.x - b.x) >= lado || Math.abs(a.y - b.y) >= lado) &&
          Math.abs(p.x - q.x) < lado && Math.abs(p.y - q.y) < lado) return true;
    }
    return false;
  };
  if (colisaoNova(posicoes)) {
    fator = fator < 1 ? Math.min(1, fator + 1e-12) : 1;
    posicoes = escala(fator);
    if (colisaoNova(posicoes)) { fator = 1; posicoes = escala(1); }
  }
  if ([...posicoes.values()].some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    throw new RangeError("Distribuição fora da faixa numérica.");
  }
  return { fator, posicoes };
}
