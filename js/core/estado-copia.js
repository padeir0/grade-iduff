// core/estado-copia.js
// Cópia profunda e congelamento de uma grade (helpers internos de `estado.js`).
//
// ES module, sem DOM e sem APIs de Node.
//
// Por que uma cópia PRÓPRIA em vez de `structuredClone` ou `JSON.parse(JSON.stringify())`
// (T03-D5): a grade é JSON puro (objetos, listas, texto, número, booleano, `null`),
// e a maior parte do peso são as quatro strings de ementa por disciplina. Cada
// entrada do histórico guarda um instantâneo inteiro (até 100). As duas formas
// prontas COPIAM as strings; esta só copia os contêineres e compartilha as strings
// (que em JS são imutáveis), então um instantâneo custa o esqueleto de objetos e
// não as ementas de novo. Também é a única que lança em vez de calar diante de
// algo que não é JSON (função, `Map`, instância de classe), o que denuncia um
// mutador que enfiou lixo na grade.

// Limite de profundidade: a grade real tem uns 7 níveis. Uma estrutura cíclica
// (um mutador que fez `a.pai = a`) estouraria a pilha com um erro obscuro; assim
// vira um erro com explicação.
const PROFUNDIDADE_MAXIMA = 64;

const ehObjetoSimples = (v) => {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

// Cópia profunda de dado JSON. Primitivos (inclusive `undefined`) e strings são
// compartilhados; objetos e listas são recriados. Lança `TypeError` para função,
// símbolo, `bigint` e objeto que não seja simples ("de classe"), e `RangeError`
// para profundidade excessiva (ciclo).
export function clonar(valor, nivel = 0) {
  if (valor === null) return null;
  const tipo = typeof valor;
  if (tipo === "string" || tipo === "number" || tipo === "boolean" || tipo === "undefined") {
    return valor;
  }
  if (tipo !== "object") {
    throw new TypeError(`a grade só pode conter dados JSON; encontrado: ${tipo}`);
  }
  if (nivel > PROFUNDIDADE_MAXIMA) {
    throw new RangeError("a grade é profunda demais (ciclo?)");
  }
  if (Array.isArray(valor)) {
    const copia = new Array(valor.length);
    for (let i = 0; i < valor.length; i++) copia[i] = clonar(valor[i], nivel + 1);
    return copia;
  }
  if (!ehObjetoSimples(valor)) {
    throw new TypeError("a grade só pode conter objetos simples (JSON)");
  }
  const copia = {};
  for (const chave of Object.keys(valor)) {
    const filho = clonar(valor[chave], nivel + 1);
    // `copia.__proto__ = x` TROCARIA o protótipo em vez de criar a chave, e um
    // JSON não confiável pode trazer essa chave (JSON.parse a cria como própria).
    // `defineProperty` cria a propriedade de fato e mantém a cópia fiel.
    if (chave === "__proto__") {
      Object.defineProperty(copia, chave, {
        value: filho, enumerable: true, writable: true, configurable: true,
      });
    } else {
      copia[chave] = filho;
    }
  }
  return copia;
}

// Congela o valor e tudo que ele contém (`Object.freeze` recursivo) e o devolve.
//
// Por que congelar (T03-D2, aprovado pelo usuário): a regra "não mutar fora de
// `aplicar`/gesto" é só convenção, e quebrá-la corromperia o histórico em
// silêncio, porque os instantâneos são os próprios objetos que já foram a grade
// atual. Congelados, uma mutação indevida vira `TypeError` (módulos ES são
// strict) no ponto exato do erro. Não se pula subárvore "já congelada": um
// mutador pode ter enfiado no rascunho um objeto estrangeiro congelado só na
// superfície.
//
// O mesmo limite de profundidade de `clonar` evita que uma estrutura cíclica
// (que `Object.freeze` aceitaria) estoure a pilha com um erro obscuro.
export function congelarProfundo(valor, nivel = 0) {
  if (valor === null || typeof valor !== "object") return valor;
  if (nivel > PROFUNDIDADE_MAXIMA) {
    throw new RangeError("a grade é profunda demais (ciclo?)");
  }
  Object.freeze(valor);
  for (const chave of Object.keys(valor)) congelarProfundo(valor[chave], nivel + 1);
  return valor;
}
