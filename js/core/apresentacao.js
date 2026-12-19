// core/apresentacao.js
// A lógica SEM DOM do renderizador do grafo (trilha 05): textos do nó, caminho
// SVG das arestas, seta, regras de destaque, assinaturas para o redesenho
// incremental e a conversão da roda do mouse em zoom. `ui/grafo.js` só liga
// isto ao DOM.
//
// ES module puro, sem APIs de Node. Paleta e geometria chegam por parâmetro;
// graph.js fornece a semântica de dependência transitiva.

import { descendentes } from "./graph.js";

// O aviso é de apresentação, não de progresso acadêmico. Propaga apenas por
// pré-requisitos (não co) e atravessa nós ocultos, como a cadeia em Visualizar.
export function dependentesDeOcultos(grade) {
  const resultado = new Set();
  for (const [codigo, d] of Object.entries(grade?.disciplinas ?? {})) {
    if (d.view?.noGrafo ?? d.tipo === "obrigatoria") continue;
    for (const filho of descendentes(codigo, grade)) resultado.add(filho);
  }
  return resultado;
}

// ---------- constantes (T05-D2, T05-D3) ----------

// Seta do pré-requisito, em unidades de mundo. O comprimento tem que caber no
// último trecho da rota, que `rota.js` garante ter pelo menos STUB (16) por I3;
// 10 deixa folga e é legível com a linha de 4.
export const SETA_COMPRIMENTO = 10;
export const SETA_LARGURA = 10;

// Camada cinza da disciplina concluída (spec §5.3). A cor e a opacidade são
// exportadas porque a COR DO TEXTO é calculada sobre o fundo já misturado com
// ela: calcular sobre a cor pura deixaria um nó escuro com texto branco fraco
// depois que a camada o clareia.
export const COR_CONCLUIDA = "#808080";
export const ALFA_CONCLUIDA = 0.55;

// Sensibilidade da roda: fator = exp(-delta·S). Exponencial (e não 1 ± delta)
// porque assim dois passos de +d e -d se anulam exatamente e o zoom não "anda"
// ao ir e voltar. A pinça do trackpad chega como roda com Ctrl e deltas bem
// menores, por isso tem sensibilidade própria.
const SENSIBILIDADE_RODA = 0.0015;
const SENSIBILIDADE_RODA_CTRL = 0.01;
// Um clique de roda de mouse comum dá 100; algumas máquinas dão 1000+ de uma
// vez (rolagem suave acumulada). O teto evita um salto de zoom que o usuário
// não consegue desfazer com um passo.
const DELTA_MAXIMO = 300;
const PIXELS_POR_LINHA = 16;
const PIXELS_POR_PAGINA = 400;

// ---------- textos do nó ----------

// Nota para o nó: UMA casa decimal e vírgula (`8,8`), como na spec §5.3. Sempre
// uma casa (`7,0`, não `7`) para as notas ficarem do mesmo tamanho e alinhadas.
// Com `notaVs` o nó mostra `VS` ao lado: o valor da VS só aparece no popover,
// porque o quadrado é pequeno. Só VS sem média (que o schema aceita) mostra só
// `VS`. Sem nenhuma das duas: texto vazio.
export function formatarNota(media, notaVs) {
  const temMedia = typeof media === "number" && Number.isFinite(media);
  const temVs = typeof notaVs === "number" && Number.isFinite(notaVs);
  const texto = temMedia ? media.toFixed(1).replace(".", ",") : "";
  if (!temVs) return texto;
  return temMedia ? `${texto} VS` : "VS";
}

// `3º` para o período 3 e `Opt.` para 0 (optativas e eletivas). Qualquer outra
// coisa (negativo, fração, não número) devolve texto vazio: um dado estranho
// some do nó em vez de aparecer como "NaNº".
export function rotuloPeriodo(periodo) {
  if (!Number.isInteger(periodo) || periodo < 0) return "";
  return periodo === 0 ? "Opt." : `${periodo}º`;
}

// Quantos pontinhos desenhar: 1, 2 ou 3; 0 para `null` e para qualquer valor
// fora disso (o schema já recusa, mas o renderizador é tolerante, D24c).
export function pontosDificuldade(dificuldade) {
  return dificuldade === 1 || dificuldade === 2 || dificuldade === 3 ? dificuldade : 0;
}

// ---------- cor ----------

// Mistura `camada` por cima de `base` com opacidade `alfa`, como o navegador
// faz com `rgba` sobre um fundo opaco. Devolve "#RRGGBB" maiúsculo. Entradas
// precisam ser "#RRGGBB" (a normalização é de `paleta.normalizarCor`).
export function misturarCores(base, camada, alfa) {
  const canal = (cor, i) => parseInt(cor.slice(i, i + 2), 16);
  const hex = [1, 3, 5].map((i) => {
    const v = Math.round(canal(base, i) * (1 - alfa) + canal(camada, i) * alfa);
    return v.toString(16).padStart(2, "0");
  });
  return `#${hex.join("").toUpperCase()}`;
}

// ---------- modelo do nó ----------

// Tudo o que o desenho de UM nó precisa, ou `null` se ele não deve ser
// desenhado (fora do grafo, ou sem posição finita: a grade chega tolerante a
// entradas ausentes, D24c, e nunca se inventa posição aqui).
//
// `ferramentas` = { normalizarCor, corPadrao, corDoTexto } de `paleta.js`,
// injetadas pelo motivo do cabeçalho. `view.color` ausente ou inválida cai na
// cor padrão; o texto é calculado sobre a cor FINAL, misturada com a camada
// cinza se a disciplina está concluída.
export function modeloDoNo(codigo, disciplina, { normalizarCor, corPadrao, corDoTexto }) {
  const view = disciplina?.view;
  if (view?.noGrafo !== true || !Number.isFinite(view.x) || !Number.isFinite(view.y)) return null;
  const aluno = disciplina.student ?? {};
  const cor = normalizarCor(view.color) ?? corPadrao(codigo);
  const concluida = aluno.concluida === true;
  const fundoVisivel = concluida ? misturarCores(cor, COR_CONCLUIDA, ALFA_CONCLUIDA) : cor;
  const nome = typeof disciplina.nome === "string" && disciplina.nome !== "" ? disciplina.nome : codigo;
  return {
    codigo,
    x: view.x,
    y: view.y,
    nome,
    tipo: typeof disciplina.tipo === "string" ? disciplina.tipo : "",
    periodo: rotuloPeriodo(disciplina.periodo),
    nota: formatarNota(aluno.media, aluno.notaVs),
    pontos: pontosDificuldade(aluno.dificuldade),
    concluida,
    cor,
    corTexto: corDoTexto(fundoVisivel),
  };
}

// Texto que muda quando (e só quando) o CONTEÚDO do nó muda. A posição fica de
// fora: arrastar um nó muda só o `transform` dele e não deve reescrever textos
// nem estilos (D: "não recriar todos os nós a cada pointermove").
export function assinaturaDoConteudo(m) {
  return [m.nome, m.tipo, m.periodo, m.nota, m.pontos, m.concluida ? 1 : 0, m.cor, m.corTexto, m.preOculto ? 1 : 0].join("\u0001");
}

export const assinaturaDaPosicao = (m) => `${m.x},${m.y}`;

// ---------- aresta: caminho e seta ----------

// Número curto para o atributo `d`: no máximo 2 casas (a rota tem coordenadas
// inteiras ou quinas arrastadas com fração) e sem "-0".
export function numeroSvg(n) {
  const v = Math.round(n * 100) / 100;
  return String(Object.is(v, -0) ? 0 : v);
}

// "M x y L x y L …" para uma lista de pontos [x, y]. Menos de 2 pontos não
// desenha nada: texto vazio.
export function caminhoSvg(pontos) {
  if (!Array.isArray(pontos) || pontos.length < 2) return "";
  return pontos
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${numeroSvg(x)} ${numeroSvg(y)}`)
    .join(" ");
}

// Sentido unitário [dx, dy] do último segmento NÃO nulo (rota recebida de fora
// pode terminar com ponto repetido; `rota.js` simplifica, mas aqui não se
// depende disso). `null` se todos os pontos coincidem ou há menos de dois.
export function direcaoFinal(pontos) {
  if (!Array.isArray(pontos)) return null;
  for (let i = pontos.length - 1; i > 0; i--) {
    const dx = pontos[i][0] - pontos[i - 1][0];
    const dy = pontos[i][1] - pontos[i - 1][1];
    const comprimento = Math.hypot(dx, dy);
    if (comprimento > 0) return [dx / comprimento, dy / comprimento];
  }
  return null;
}

// Triângulo [ponta, canto1, canto2] da seta: a ponta é o ÚLTIMO ponto da rota
// (o contato na face do filho) e a base fica `comprimento` antes, na direção do
// último segmento. `null` se a rota não tem direção.
export function trianguloDaSeta(pontos, comprimento = SETA_COMPRIMENTO, largura = SETA_LARGURA) {
  const u = direcaoFinal(pontos);
  if (!u) return null;
  const [px, py] = pontos.at(-1);
  const bx = px - u[0] * comprimento;
  const by = py - u[1] * comprimento;
  const nx = -u[1] * (largura / 2);
  const ny = u[0] * (largura / 2);
  return [[px, py], [bx + nx, by + ny], [bx - nx, by - ny]];
}

// Cópia dos pontos com o fim recuado `distancia` ao longo do último segmento.
// É por aqui que a linha do pré-requisito termina na BASE da seta: se ela
// fosse até a ponta, a linha (4 de largura) vazaria pelos lados do triângulo
// que se estreita. Nunca recua mais que o segmento (ficaria um ponto atrás do
// anterior e a rota viraria do avesso): no máximo o segmento inteiro. Pontos
// repetidos no fim são descartados antes: o "último segmento" é o último que
// tem comprimento.
export function recuarFinal(pontos, distancia) {
  const copia = pontos.map(([x, y]) => [x, y]);
  while (copia.length > 1 && copia.at(-1)[0] === copia.at(-2)[0] && copia.at(-1)[1] === copia.at(-2)[1]) {
    copia.pop();
  }
  const u = direcaoFinal(copia);
  if (!u) return copia;
  const ultimo = copia.at(-1);
  const anterior = copia.at(-2);
  const segmento = Math.hypot(ultimo[0] - anterior[0], ultimo[1] - anterior[1]);
  const d = Math.min(Math.max(distancia, 0), segmento);
  copia[copia.length - 1] = [ultimo[0] - u[0] * d, ultimo[1] - u[1] * d];
  return copia;
}

// Pontos do triângulo no formato do atributo `points` do <polygon>.
export function pontosDoPoligono(pontos) {
  return pontos.map(([x, y]) => `${numeroSvg(x)},${numeroSvg(y)}`).join(" ");
}

// ---------- destaque (spec §5.5) ----------

const comoConjunto = (v) => {
  if (v == null) return new Set();
  if (typeof v === "string") return new Set([v]);
  return new Set(v);
};

// Aceita Sets, listas ou, para `selecionado`, um código solto, e devolve
// sempre quatro Sets (ou `null`). O contrato fala em "Sets de códigos", mas
// quem chama (aba Visualizar) pode passar o código do nó selecionado puro: ser
// tolerante aqui custa uma linha e evita um destaque que some em silêncio.
export function normalizarDestaque(d) {
  if (d == null) return null;
  return {
    selecionado: comoConjunto(d.selecionado),
    pre: comoConjunto(d.pre),
    dependentes: comoConjunto(d.dependentes),
    co: comoConjunto(d.co),
  };
}

// Modificadores de classe de um nó. Sem destaque: nenhum. Com destaque, o nó
// que não está em nenhum conjunto é esmaecido. Um nó pode estar em dois
// conjuntos (ex.: pré-requisito e co-requisito) e leva as duas classes; a
// pintura decide a precedência no CSS.
export function classesDoNo(codigo, destaque) {
  if (!destaque) return [];
  const classes = [];
  if (destaque.selecionado.has(codigo)) classes.push("no--selecionado");
  if (destaque.pre.has(codigo)) classes.push("no--destaque-pre");
  if (destaque.dependentes.has(codigo)) classes.push("no--destaque-dependente");
  if (destaque.co.has(codigo)) classes.push("no--destaque-co");
  if (classes.length === 0) classes.push("no--esmaecido");
  return classes;
}

// Modificadores de uma aresta (`rota` de `rota.js`: { filho, mae, tipo }).
//   pre         ambas as pontas em (pré-requisitos ∪ selecionado) -> azul;
//   dependente  ambas em (dependentes ∪ selecionado)              -> vermelho;
//   co          aresta de co-requisito com uma ponta no selecionado e a outra
//               entre os co-requisitos diretos                    -> âmbar.
// Só arestas `pre` entram nas duas primeiras e só `co` na terceira: o `co` não
// é dependência (D6), então uma aresta tracejada entre dois ancestrais não faz
// parte da cadeia de pré-requisitos e fica esmaecida. "Ambas as pontas" (e não
// "alguma") evita pintar a aresta de um ancestral para um nó de fora da cadeia.
export function classesDaAresta(rota, destaque) {
  if (!destaque) return [];
  const { filho, mae, tipo } = rota;
  const sel = destaque.selecionado;
  const dentro = (conjunto, c) => conjunto.has(c) || sel.has(c);
  if (tipo === "pre") {
    if (dentro(destaque.pre, filho) && dentro(destaque.pre, mae)) return ["aresta--destaque-pre"];
    if (dentro(destaque.dependentes, filho) && dentro(destaque.dependentes, mae)) {
      return ["aresta--destaque-dependente"];
    }
  } else if (tipo === "co") {
    const incide = sel.has(filho) || sel.has(mae);
    const outra = sel.has(filho) ? mae : filho;
    if (incide && destaque.co.has(outra)) return ["aresta--destaque-co"];
  }
  return ["aresta--esmaecida"];
}

// Terminação visual sobre a borda/bisel do nó (NF6), independente da
// rota e do modelo acadêmico. A penetração de 4 unidades cobre a borda de
// 2 px e o bisel de 2 px; não invade o conteúdo, que começa a 9 unidades.
export function caminhoDaPorta({ x, y, face }) {
  const [dx, dy] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[face];
  return caminhoSvg([[x + dx, y + dy], [x - 4 * dx, y - 4 * dy]]);
}

// ---------- redesenho incremental ----------

// Compara dois Map<chave, assinatura> e diz o que o desenho precisa fazer:
// criar, remover ou atualizar. Por assinatura (conteúdo) e não por identidade
// de objeto, porque durante um gesto a grade é o MESMO rascunho mutado no
// lugar: a identidade não muda quando o conteúdo muda.
// A ordem de `novos`/`mudados` segue `depois`; a de `removidos`, `antes`.
export function diferencas(antes, depois) {
  const novos = [];
  const mudados = [];
  const removidos = [];
  for (const [chave, assinatura] of depois) {
    if (!antes.has(chave)) novos.push(chave);
    else if (antes.get(chave) !== assinatura) mudados.push(chave);
  }
  for (const chave of antes.keys()) if (!depois.has(chave)) removidos.push(chave);
  return { novos, mudados, removidos };
}

// Assinatura de uma aresta: o que, se mudar, obriga a reescrever o desenho.
// `cor` é a do nó filho (I4), já resolvida por quem chama.
export function assinaturaDaRota(rota, cor) {
  return [rota.tipo, cor, caminhoSvg(rota.pontos), rota.contatoMae?.face, rota.contatoFilho?.face].join("\u0001");
}

// ---------- roda ----------

// Fator de zoom para um evento de roda. `deltaY` positivo (rolar para baixo)
// reduz, como nos mapas. `deltaMode`: 0 pixels, 1 linhas, 2 páginas. `ctrl`
// marca a pinça do trackpad (o navegador a entrega como roda com Ctrl).
// Valor que não é número finito não muda nada (fator 1).
export function fatorDaRoda(deltaY, deltaMode = 0, ctrl = false) {
  if (!Number.isFinite(deltaY)) return 1;
  const porUnidade = deltaMode === 1 ? PIXELS_POR_LINHA : deltaMode === 2 ? PIXELS_POR_PAGINA : 1;
  const px = Math.max(-DELTA_MAXIMO, Math.min(DELTA_MAXIMO, deltaY * porUnidade));
  return Math.exp(-px * (ctrl ? SENSIBILIDADE_RODA_CTRL : SENSIBILIDADE_RODA));
}
