// core/rota.js
// Faces, pontos de contato e roteamento ortogonal das arestas (spec §5.4).
//
// ES module sem imports, sem DOM e sem APIs de Node. Só conhece coordenadas de
// MUNDO (x para a direita, y para baixo); pan e zoom são assunto do viewport.
//
// Invariantes que `rotear` garante para qualquer posição de nós e waypoints:
//   I1  todo segmento é horizontal ou vertical;
//   I2  não há segmento nulo, colinear com o vizinho ou que volte sobre si;
//   I3  a rota sai perpendicular à face de saída e chega perpendicular à face
//       de entrada, com pelo menos STUB em cada ponta.
// Elas saem de uma regra só: `ligar` nunca começa um conector no sentido
// contrário ao que a rota vinha andando.

// ---------- constantes geométricas (únicas no app) ----------

export const LADO_NO = 128; // lado do nó quadrado
export const STUB = 16; // trecho reto mínimo junto a cada face
export const PASSO_CONTATO = 12; // deslocamento entre arestas na mesma face
export const MARGEM_CONTATO = 8; // distância mínima do canto
export const ESPESSURA_ARESTA = 4; // espessura visual; passo maior para distinguir contatos

// Abaixo desta distância horizontal entre centros, os nós contam como "mesma
// coluna": não há espaço para os dois stubs entre as faces E e W, e uma aresta
// lateral teria que dar uma volta.
export const DISTANCIA_MESMA_COLUNA = LADO_NO + 2 * STUB;

const DIRECOES = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const ehFace = (face) => Object.hasOwn(DIRECOES, face);

export const chaveAresta = (filho, mae) => `${filho}:${mae}`;

// ---------- faces ----------

// Faces escolhidas ao posicionar. No empate de altura na mesma coluna a mãe é
// tratada como se estivesse acima, só para o resultado ser determinístico.
export function facesIniciais(centroMae, centroFilho) {
  const dx = centroFilho.x - centroMae.x;
  if (Math.abs(dx) < DISTANCIA_MESMA_COLUNA) {
    return centroFilho.y >= centroMae.y
      ? { saida: "S", entrada: "N" }
      : { saida: "N", entrada: "S" };
  }
  return dx > 0 ? { saida: "E", entrada: "W" } : { saida: "W", entrada: "E" };
}

// Face mais próxima de um ponto. Como o nó é quadrado, as regiões são os quatro
// triângulos formados pelas diagonais; sobre uma diagonal vence E ou W.
export function encaixarFace(centroNo, pontoMundo) {
  const dx = pontoMundo.x - centroNo.x;
  const dy = pontoMundo.y - centroNo.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "E" : "W";
  return dy > 0 ? "S" : "N";
}

// ---------- roteamento ----------

const mesmoPonto = (p, q) => p[0] === q[0] && p[1] === q[1];
// Sentido unitário de um segmento alinhado a um eixo ([0, 0] se p = q).
const sentido = (p, q) => [Math.sign(q[0] - p[0]), Math.sign(q[1] - p[1])];
const opostos = (a, b) => a[0] === -b[0] && a[1] === -b[1];
const avancar = (p, d, n) => [p[0] + d[0] * n, p[1] + d[1] * n];
// Cópia de `p` com uma coordenada trocada. Copiar (em vez de somar diferenças)
// mantém os segmentos exatamente alinhados, sem resíduo de ponto flutuante.
const com = (p, eixo, valor) => (eixo === 0 ? [valor, p[1]] : [p[0], valor]);
const limitar = (v, a, b) => Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b));

// Acrescenta a `pontos` o conector do último ponto até `q` e devolve o novo
// sentido. `q` é sempre acrescentado, mesmo repetido: quem chama usa a posição
// dele na lista. `proximo` é o alvo seguinte, se houver.
function ligar(pontos, atual, q, proximo) {
  const p = pontos.at(-1);
  if (mesmoPonto(p, q)) {
    pontos.push(q);
    return atual;
  }
  const u = atual[0] !== 0 ? 0 : 1; // eixo do sentido corrente
  const v = 1 - u;
  // Conector em L: primeiro no eixo corrente; o plano B começa na perpendicular.
  const validos = [];
  for (const canto of [com(p, u, q[u]), com(p, v, q[v])]) {
    const primeiro = mesmoPonto(p, canto) ? sentido(canto, q) : sentido(p, canto);
    if (opostos(primeiro, atual)) continue;
    const final = mesmoPonto(canto, q) ? sentido(p, q) : sentido(canto, q);
    validos.push({ canto, final });
  }
  if (validos.length) {
    // Evita o L que deixaria o próximo alvo exatamente atrás. Sem isto, mover um
    // nó 1 unidade depois de criar uma quina dava uma volta inteira.
    const serve = ({ final }) => !proximo || !opostos(sentido(q, proximo), final);
    const { canto, final } = validos.find(serve) ?? validos[0];
    pontos.push(canto, q);
    return final;
  }
  // Z de emergência: `q` está exatamente atrás de `p`.
  const lado = com(p, v, p[v] + STUB);
  const volta = com(lado, u, q[u]);
  pontos.push(lado, volta, q);
  return sentido(volta, q);
}

// Rota "bruta" (com repetidos e colineares): [A, A1, …, B1, B]. `marcas[k]` é o
// índice do waypoint k nessa lista, usado para inserir quinas na ordem certa.
function tracar(A, faceA, waypoints, B, faceB) {
  const dirA = DIRECOES[faceA];
  const dirB = DIRECOES[faceB];
  if (!ehFace(faceA) || !ehFace(faceB)) throw new TypeError(`rota: face inválida (${faceA}, ${faceB})`);
  const a = [A.x, A.y];
  const b = [B.x, B.y];
  const a1 = avancar(a, dirA, STUB);
  const b1 = avancar(b, dirB, STUB);
  const marcas = [];

  // Rota padrão (meio–vertical–meio e o simétrico para N/S): só com faces
  // opostas, voltadas uma para a outra, com lugar para os stubs. `[]` cai aqui
  // como `null`, para a aresta não "pular" quando a última quina é removida.
  if (waypoints.length === 0 && opostos(dirA, dirB)) {
    const e = dirA[0] !== 0 ? 0 : 1;
    if ((b1[e] - a1[e]) * dirA[e] >= 0) {
      const meio = limitar((a[e] + b[e]) / 2, a1[e], b1[e]);
      return { bruto: [a, a1, com(a, e, meio), com(b, e, meio), b1, b], marcas };
    }
  }

  const bruto = [a, a1];
  let atual = dirA;
  const alvos = [...waypoints.map(([x, y]) => [x, y]), b1];
  for (let k = 0; k < waypoints.length; k++) {
    const proximo = alvos.slice(k + 1).find((alvo) => !mesmoPonto(alvo, alvos[k]));
    atual = ligar(bruto, atual, alvos[k], proximo);
    marcas.push(bruto.length - 1);
  }
  const tamanho = bruto.length;
  const antes = atual;
  atual = ligar(bruto, atual, b1);
  // Chegou em B1 afastando-se do nó: B1→B voltaria sobre a própria rota. Refaz
  // o último trecho passando ao lado, para chegar perpendicular.
  if (mesmoPonto(atual, dirB)) {
    bruto.length = tamanho;
    const v = dirB[0] !== 0 ? 1 : 0;
    const lado = bruto.at(-1)[v] < b1[v] ? -1 : 1; // o lado de onde a rota vem
    const fora = avancar(b1, dirB, STUB);
    atual = ligar(bruto, antes, com(fora, v, b1[v] + lado * STUB));
    atual = ligar(bruto, atual, fora);
    ligar(bruto, atual, b1);
  }
  bruto.push(b);
  return { bruto, marcas };
}

// Índices dos vértices reais: sem repetidos e sem o ponto do meio de um trecho
// reto. Um retorno de 180° NÃO é removido de propósito: apagá-lo esconderia dos
// testes uma violação de I2.
function vertices(bruto) {
  const indices = [];
  bruto.forEach((p, i) => {
    if (indices.length && mesmoPonto(bruto[indices.at(-1)], p)) return;
    while (indices.length >= 2) {
      const [m, n] = [bruto[indices.at(-2)], bruto[indices.at(-1)]];
      if (!mesmoPonto(sentido(m, n), sentido(n, p))) break;
      indices.pop();
    }
    indices.push(i);
  });
  return indices;
}

const simplificar = (bruto) => vertices(bruto).map((i) => [...bruto[i]]);

// `A` e `B` são os pontos de contato {x, y}; `waypoints` são pares [x, y] por
// onde a rota passa, na ordem (`null` e `[]` dão o mesmo desenho).
export function rotear(A, faceA, waypoints, B, faceB) {
  return simplificar(tracar(A, faceA, waypoints ?? [], B, faceB).bruto);
}

// ---------- leitura da grade ----------

const disciplina = (grade, codigo) =>
  Object.hasOwn(grade.disciplinas, codigo) ? grade.disciplinas[codigo] : undefined;

const centro = (d) =>
  Number.isFinite(d?.view?.x) && Number.isFinite(d.view.y) ? { x: d.view.x, y: d.view.y } : null;

const entradaSalva = (d, mae) =>
  d.view?.arestas && Object.hasOwn(d.view.arestas, mae) ? d.view.arestas[mae] : undefined;

// Co mútuo é desenhado uma vez só, pela entrada da disciplina de menor código.
const coIgnorado = (grade, filho, mae) =>
  mae < filho
  && (disciplina(grade, filho)?.co?.includes(mae) ?? false)
  && (disciplina(grade, mae)?.co?.includes(filho) ?? false);

const copiarQuinas = (quinas) => (Array.isArray(quinas) ? quinas.map(([x, y]) => [x, y]) : null);

const comparar = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Arestas que aparecem no grafo, ainda sem pontos de contato.
function arestasDesenhadas(grade) {
  const arestas = new Map();
  const noGrafo = (d) => (d?.view?.noGrafo === true ? centro(d) : null);
  for (const [filho, d] of Object.entries(grade.disciplinas)) {
    const centroFilho = noGrafo(d);
    if (!centroFilho) continue;
    for (const tipo of ["pre", "co"]) {
      for (const mae of d[tipo] ?? []) {
        const chave = chaveAresta(filho, mae);
        const centroMae = noGrafo(disciplina(grade, mae));
        if (mae === filho || !centroMae || arestas.has(chave) || coIgnorado(grade, filho, mae)) continue;
        const salva = entradaSalva(d, mae);
        const padrao = facesIniciais(centroMae, centroFilho);
        arestas.set(chave, {
          chave,
          filho,
          mae,
          tipo,
          saida: ehFace(salva?.saida) ? salva.saida : padrao.saida,
          entrada: ehFace(salva?.entrada) ? salva.entrada : padrao.entrada,
          quinas: copiarQuinas(salva?.quinas),
          mutua: tipo === "co" && (disciplina(grade, mae).co?.includes(filho) ?? false),
          centroMae,
          centroFilho,
        });
      }
    }
  }
  return arestas;
}

// Pontos de contato. Cada face junta as arestas que SAEM dela (o nó é mãe) e as
// que ENTRAM (o nó é filho), ordenadas pela posição da outra ponta ao longo da
// face, o que reduz cruzamentos, e deslocadas simetricamente em torno do centro.
function contatos(arestas) {
  const faces = new Map();
  const registrar = (codigo, face, item) => {
    const id = face + codigo;
    if (!faces.has(id)) faces.set(id, { face, itens: [] });
    faces.get(id).itens.push(item);
  };
  for (const a of arestas.values()) {
    registrar(a.mae, a.saida, { aresta: a, campo: "contatoMae", no: a.centroMae, outro: a.centroFilho, codigo: a.filho });
    registrar(a.filho, a.entrada, { aresta: a, campo: "contatoFilho", no: a.centroFilho, outro: a.centroMae, codigo: a.mae });
  }
  for (const { face, itens } of faces.values()) {
    const eixo = face === "N" || face === "S" ? "x" : "y";
    itens.sort((p, q) =>
      p.outro[eixo] - q.outro[eixo]
      || comparar(p.codigo, q.codigo)
      || comparar(p.aresta.chave, q.aresta.chave));
    // Mantém os contatos sobre a face mesmo em nós com muitos requisitos.
    const passo = Math.min(PASSO_CONTATO, (LADO_NO - 2 * MARGEM_CONTATO) / Math.max(1, itens.length - 1));
    itens.forEach(({ aresta, campo, no }, i) => {
      const [dx, dy] = DIRECOES[face];
      const ponto = { x: no.x + (dx * LADO_NO) / 2, y: no.y + (dy * LADO_NO) / 2, face };
      ponto[eixo] += (i - (itens.length - 1) / 2) * passo;
      aresta[campo] = ponto;
    });
  }
}

// Todas as rotas do grafo, por `chaveAresta`. Não muta a grade.
export function calcularRotas(grade) {
  const arestas = arestasDesenhadas(grade);
  contatos(arestas);
  const rotas = new Map();
  for (const a of arestas.values()) {
    rotas.set(a.chave, {
      chave: a.chave,
      filho: a.filho,
      mae: a.mae,
      tipo: a.tipo,
      pontos: rotear(a.contatoMae, a.saida, a.quinas, a.contatoFilho, a.entrada),
      contatoMae: a.contatoMae,
      contatoFilho: a.contatoFilho,
      quinas: a.quinas,
      automatica: a.quinas === null,
      mutua: a.mutua,
    });
  }
  return rotas;
}

// ---------- operações que mutam o rascunho ----------

// Completa as faces apenas entre nós visíveis e posicionados; conserva metadados ocultos importados.
// `refazer` é o Reorganizar: sobrescreve faces e descarta as quinas.
export function completarArestas(grade, { refazer = false } = {}) {
  for (const [filho, d] of Object.entries(grade.disciplinas)) {
    const centroFilho = d.view?.noGrafo === true ? centro(d) : null;
    if (!centroFilho) continue;
    for (const mae of [...(d.pre ?? []), ...(d.co ?? [])]) {
      const m = disciplina(grade, mae);
      const centroMae = m?.view?.noGrafo === true ? centro(m) : null;
      if (mae === filho || !centroMae || (!refazer && entradaSalva(d, mae))) continue;
      d.view.arestas ??= {};
      d.view.arestas[mae] = { ...facesIniciais(centroMae, centroFilho), quinas: null };
    }
  }
}

// Confere a aresta antes de qualquer escrita. Num co mútuo, a entrada da outra
// direção nunca é lida: escrever nela seria uma edição sem efeito, então falha.
function exigirAresta(grade, filho, mae) {
  const d = disciplina(grade, filho);
  if (!d || !(d.pre?.includes(mae) || d.co?.includes(mae))) {
    throw new TypeError(`rota: ${mae} não é pré nem co-requisito de ${filho}`);
  }
  if (coIgnorado(grade, filho, mae)) {
    throw new TypeError(`rota: o co mútuo é guardado em ${mae}; use o filho e a mãe da Rota`);
  }
  return d;
}

// A entrada de `view.arestas`, criada com as faces iniciais se faltar.
function entradaParaEditar(grade, filho, mae) {
  const d = exigirAresta(grade, filho, mae);
  const salva = entradaSalva(d, mae);
  if (salva) return salva;
  const centroFilho = centro(d);
  const centroMae = centro(disciplina(grade, mae));
  if (!centroFilho || !centroMae) throw new TypeError(`rota: aresta ${chaveAresta(filho, mae)} sem posição`);
  d.view.arestas ??= {};
  return (d.view.arestas[mae] = { ...facesIniciais(centroMae, centroFilho), quinas: null });
}

function rotaDesenhada(grade, filho, mae) {
  exigirAresta(grade, filho, mae);
  const rota = calcularRotas(grade).get(chaveAresta(filho, mae));
  if (!rota) throw new TypeError(`rota: aresta ${chaveAresta(filho, mae)} não está desenhada`);
  return rota;
}

// Transforma os cantos da rota automática em waypoints. O desenho não muda.
export function materializarQuinas(grade, filho, mae) {
  if (Array.isArray(entradaSalva(exigirAresta(grade, filho, mae), mae)?.quinas)) return;
  const { pontos } = rotaDesenhada(grade, filho, mae);
  entradaParaEditar(grade, filho, mae).quinas = pontos.slice(1, -1);
}

// Insere uma quina no ponto da rota mais próximo de `pontoMundo` e devolve o
// índice dela. O desenho não muda no instante da criação.
export function inserirQuina(grade, filho, mae, pontoMundo) {
  const { x, y } = pontoMundo;
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError("rota: ponto inválido");
  materializarQuinas(grade, filho, mae);
  const rota = rotaDesenhada(grade, filho, mae);
  const aresta = entradaParaEditar(grade, filho, mae);
  const { contatoMae: A, contatoFilho: B } = rota;
  const antigas = aresta.quinas;
  const { bruto, marcas } = tracar(A, A.face, antigas, B, B.face);

  // Segmento mais próximo entre A1 e B1: uma quina dentro de um stub forçaria
  // um desvio. No empate vale o primeiro a partir da mãe.
  let melhor;
  for (let i = 1; i < bruto.length - 2; i++) {
    const [p, q] = [bruto[i], bruto[i + 1]];
    const ponto = [limitar(x, p[0], q[0]), limitar(y, p[1], q[1])];
    const distancia = Math.hypot(ponto[0] - x, ponto[1] - y);
    if (!melhor || distancia < melhor.distancia) melhor = { i, ponto, distancia };
  }

  let indice = marcas.filter((m) => m <= melhor.i).length;
  let quinas = [...antigas.slice(0, indice), melhor.ponto, ...antigas.slice(indice)];

  // Em desvios (Z, chegada refeita) o conector a partir da quina nova pode
  // escolher outro caminho. Nesse caso os cantos atuais também viram waypoints:
  // com todos eles, cada trecho é uma reta e o desenho se mantém.
  if (JSON.stringify(rotear(A, A.face, quinas, B, B.face)) !== JSON.stringify(rota.pontos)) {
    const manter = new Set([...vertices(bruto), ...marcas]);
    quinas = [];
    for (let j = 1; j <= bruto.length - 2; j++) {
      if (manter.has(j) && !(quinas.length && mesmoPonto(quinas.at(-1), bruto[j]))) quinas.push([...bruto[j]]);
      if (j === melhor.i) {
        indice = quinas.length;
        quinas.push(melhor.ponto);
      }
    }
  }
  aresta.quinas = quinas;
  return indice;
}

function quinasComIndice(grade, filho, mae, indice) {
  const quinas = entradaSalva(exigirAresta(grade, filho, mae), mae)?.quinas;
  if (!Array.isArray(quinas) || !Number.isInteger(indice) || indice < 0 || indice >= quinas.length) {
    throw new RangeError(`rota: não há quina ${indice} em ${chaveAresta(filho, mae)}`);
  }
  return quinas;
}

export function moverQuina(grade, filho, mae, indice, pontoMundo) {
  const { x, y } = pontoMundo;
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError("rota: ponto inválido");
  quinasComIndice(grade, filho, mae, indice)[indice] = [x, y];
}

// Remover a última deixa `[]` (manual sem waypoints), não `null`.
export function removerQuina(grade, filho, mae, indice) {
  quinasComIndice(grade, filho, mae, indice).splice(indice, 1);
}

// Troca a face de uma ponta só; as quinas ficam.
export function definirFace(grade, filho, mae, ponta, face) {
  if (ponta !== "saida" && ponta !== "entrada") throw new TypeError(`rota: ponta inválida (${ponta})`);
  if (!ehFace(face)) throw new TypeError(`rota: face inválida (${face})`);
  entradaParaEditar(grade, filho, mae)[ponta] = face;
}
