// core/paleta.js
// Cores dos nós (spec §5.3): a paleta, o contraste da WCAG e a cor padrão por
// departamento. ES module puro, sem DOM e sem imports.

// Paleta aprovada pelo autor: tons pastel, todos legíveis com texto preto, e que
// continuam legíveis sob a camada cinza de "concluída". Congelada porque é
// compartilhada: quem a ordenar ou editar por engano mudaria o app inteiro.
export const PALETA = Object.freeze([
  { nome: "Céu", cor: "#B4D4EE" },
  { nome: "Pêssego", cor: "#F4C7A1" },
  { nome: "Menta", cor: "#BFE3B4" },
  { nome: "Lavanda", cor: "#C9B8E8" },
  { nome: "Mostarda", cor: "#E8D57A" },
  { nome: "Rosa", cor: "#E8B4BC" },
  { nome: "Água", cor: "#A8DCD1" },
  { nome: "Cáqui", cor: "#D2C29D" },
  { nome: "Creme", cor: "#F5EFC9" },
  { nome: "Prata", cor: "#C0C0C0" },
].map(Object.freeze));

// Departamentos presentes nas quatro grades embutidas, cada um com sua cor.
// `Map` e não objeto: o prefixo vem de dados não confiáveis.
const COR_DO_PREFIXO = new Map([
  ["VMA", "#B4D4EE"], // Céu
  ["VFI", "#F4C7A1"], // Pêssego
  ["VQI", "#BFE3B4"], // Menta
  ["VMD", "#C9B8E8"], // Lavanda
  ["VGT", "#E8D57A"], // Mostarda
  ["VPS", "#E8B4BC"], // Rosa
  ["VGQ", "#A8DCD1"], // Água
  ["VGF", "#D2C29D"], // Cáqui
  ["VLQ", "#F5EFC9"], // Creme
]);

// Só "#RRGGBB", a mesma forma que o `schema.js` aceita (T04-D3).
export function normalizarCor(cor) {
  return typeof cor === "string" && /^#[0-9A-Fa-f]{6}$/.test(cor) ? cor.toUpperCase() : null;
}

// Luminância relativa da WCAG 2. Lança erro para cor inválida em vez de chutar
// um valor: um chute esconderia o defeito atrás de um texto ilegível.
export function luminancia(cor) {
  const c = normalizarCor(cor);
  if (c === null) throw new TypeError("cor inválida: esperado #RRGGBB");
  const [r, g, b] = [1, 3, 5].map((i) => {
    const s = parseInt(c.slice(i, i + 2), 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Razão de contraste da WCAG, de 1 a 21, na mesma ordem ou na inversa.
export function contraste(corA, corB) {
  const [menor, maior] = [luminancia(corA), luminancia(corB)].sort((a, b) => a - b);
  return (maior + 0.05) / (menor + 0.05);
}

// Preto ou branco, o de MAIOR contraste. O pior fundo possível ainda dá √21 ≈
// 4,58 com um dos dois, então o resultado passa de 4,5:1 para qualquer cor,
// inclusive as escritas à mão num .json importado.
export function corDoTexto(corFundo) {
  return contraste(corFundo, "#000000") >= contraste(corFundo, "#FFFFFF") ? "#000000" : "#FFFFFF";
}

// Cor de um nó sem `view.color`, pelas três letras do departamento. Prefixo fora
// da tabela recebe uma cor por hash: não é única, mas é sempre a mesma para o
// mesmo departamento, sem guardar estado.
export function corPadrao(codigo) {
  const prefixo = String(codigo).slice(0, 3).toUpperCase();
  const fixa = COR_DO_PREFIXO.get(prefixo);
  if (fixa) return fixa;
  let hash = 0;
  for (let i = 0; i < prefixo.length; i++) hash = (hash * 31 + prefixo.charCodeAt(i)) >>> 0;
  return PALETA[hash % PALETA.length].cor;
}
