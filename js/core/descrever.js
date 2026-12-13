// core/descrever.js
// Texto curto para dizer, numa mensagem de erro, o que veio no lugar do valor
// esperado: "esperado inteiro ≥ 0, veio texto "abc"".
//
// ES module sem imports, sem DOM e sem APIs de Node.
//
// Por que existe um módulo só para isto: tanto `aluno.js` quanto `schema.js`
// montam mensagens assim, e `schema.js` importa `aluno.js`. Pôr a função em um
// dos dois obrigaria o outro a importá-lo só por ela (ou criaria um ciclo).

// Tamanho máximo do trecho de um texto que aparece numa mensagem. O valor vem
// de um JSON não confiável, e uma ementa de megabytes no lugar de um número não
// pode virar uma mensagem de megabytes.
const LIMITE_TEXTO = 30;

// Descreve `valor` sem nunca devolver mais que umas poucas dezenas de
// caracteres. Listas e objetos não são expandidos: o que importa numa mensagem
// é o tipo, e percorrer o conteúdo seria custo à toa.
export function descrever(valor) {
  if (valor === undefined) return "ausente";
  if (valor === null) return "null";
  if (Array.isArray(valor)) return "uma lista";
  if (typeof valor === "object") return "um objeto";
  if (typeof valor === "string") {
    const trecho = valor.length > LIMITE_TEXTO ? `${valor.slice(0, LIMITE_TEXTO)}…` : valor;
    return `texto ${JSON.stringify(trecho)}`; // JSON.stringify escapa quebras de linha
  }
  if (typeof valor === "number") return `número ${valor}`; // inclui NaN e Infinity
  if (typeof valor === "boolean") return `booleano ${valor}`;
  return typeof valor; // função, símbolo, bigint: só vêm de código, nunca de JSON
}
