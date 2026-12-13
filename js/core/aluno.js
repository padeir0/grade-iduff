// core/aluno.js
// Regras dos dados do aluno (`student`, spec §3.4): o que é válido e quais são
// os valores padrão.
//
// ES module, sem DOM e sem APIs de Node. Só importa `descrever.js`.
//
// Por que um módulo à parte e não dentro de `schema.js`: o autor ainda vai
// conferir o regulamento da UFF (spec §11), e é aqui que ele mexe. As constantes
// vêm no topo, com nome, e nenhum outro arquivo repete esses números. Os testes
// as importam em vez de escrevê-las de novo, então mudar um limite não quebra
// teste nenhum por acidente.

import { descrever } from "./descrever.js";

// ---------- constantes provisórias (D6: o autor ainda vai confirmar) ----------

// Média mínima para ser aprovado sem verificação suplementar (VS). Também é a
// nota mínima que a própria VS precisa atingir para aprovar.
export const MEDIA_APROVACAO = 6;

// Média mínima para ter direito à VS: quem ficou abaixo disso é reprovado direto.
export const MEDIA_MINIMA_VS = 4;

// Faixa das notas (média e VS).
export const NOTA_MINIMA = 0;
export const NOTA_MAXIMA = 10;

// Níveis de dificuldade escolhidos pelo aluno: 1 fácil, 2 média, 3 difícil.
export const DIFICULDADES = [1, 2, 3];

// ---------- forma do objeto ----------

// Os campos de `student`, na ordem canônica da exportação (spec §3.7). É a lista
// que o `schema.js` usa para separar campo conhecido de campo desconhecido.
export const CAMPOS_ALUNO = ["concluida", "media", "notaVs", "cursando", "dificuldade"];

// Valor de cada campo quando o JSON não o traz. Uma função e não um objeto
// exportado: um objeto compartilhado seria alterado por engano por quem o
// recebesse, e o mundo inteiro passaria a ver o padrão alterado.
export function alunoPadrao() {
  return { concluida: false, media: null, notaVs: null, cursando: false, dificuldade: null };
}

// ---------- validação ----------

// Campo presente é campo com valor diferente de `undefined`. Num JSON nunca
// existe `undefined`, mas o `validarGrade` também recebe objetos montados por
// código, e `{ media: undefined }` deve valer como "sem média".
const presente = (objeto, campo) => Object.hasOwn(objeto, campo) && objeto[campo] !== undefined;

const nota = (v) => typeof v === "number" && Number.isFinite(v)
  && v >= NOTA_MINIMA && v <= NOTA_MAXIMA;

// Confere um `student`, completo ou parcial, e devolve a lista de problemas em
// pt-BR (vazia = válido). Não lança erro e não altera o argumento.
//
// Por que devolver todos os problemas e não só o primeiro: o `validarGrade` junta
// os de todas as disciplinas numa mensagem só, e o usuário corrige o arquivo de
// uma vez em vez de descobrir um erro por tentativa.
//
// Campos ausentes valem o padrão (`alunoPadrao`), então `{}` e
// `{ concluida: true }` são válidos. Campos desconhecidos são ignorados aqui:
// descartá-los é trabalho do `schema.js`, que também precisa avisar o usuário.
//
// As regras entre campos (VS, aprovação, concluída × cursando) só são avaliadas
// quando cada campo, sozinho, tem tipo e faixa corretos. Comparar `media` com
// `MEDIA_APROVACAO` quando `media` é um texto só geraria mensagens sem sentido
// em cima do erro verdadeiro.
export function validarAluno(student) {
  if (typeof student !== "object" || student === null || Array.isArray(student)) {
    return [`esperado objeto, veio ${descrever(student)}`];
  }

  const problemas = [];
  const ler = (campo, padrao) => (presente(student, campo) ? student[campo] : padrao);
  const concluida = ler("concluida", false);
  const cursando = ler("cursando", false);
  const media = ler("media", null);
  const notaVs = ler("notaVs", null);
  const dificuldade = ler("dificuldade", null);

  for (const [campo, valor] of [["concluida", concluida], ["cursando", cursando]]) {
    if (typeof valor !== "boolean") {
      problemas.push(`${campo}: esperado booleano, veio ${descrever(valor)}`);
    }
  }
  for (const [campo, valor] of [["media", media], ["notaVs", notaVs]]) {
    if (valor !== null && !nota(valor)) {
      problemas.push(`${campo}: esperado número de ${NOTA_MINIMA} a ${NOTA_MAXIMA} ou null, veio ${descrever(valor)}`);
    }
  }
  if (dificuldade !== null && !DIFICULDADES.includes(dificuldade)) {
    problemas.push(`dificuldade: esperado ${DIFICULDADES.join(", ")} ou null, veio ${descrever(dificuldade)}`);
  }
  if (problemas.length > 0) return problemas;

  // A partir daqui, cada campo tem o tipo certo.

  // Quem está cursando ainda não terminou, e quem terminou não está cursando.
  if (concluida && cursando) problemas.push("concluida e cursando não podem ser ambos verdadeiros");

  // A VS é uma segunda chance: só existe para quem ficou entre a média mínima da
  // VS e a média de aprovação. Sem média não há como saber se tinha direito.
  if (notaVs !== null) {
    if (media === null) {
      problemas.push("notaVs exige media (a VS só vale depois de uma média)");
    } else if (media >= MEDIA_APROVACAO) {
      problemas.push(`notaVs só vale com media menor que ${MEDIA_APROVACAO} (media é ${media}: já estava aprovado)`);
    } else if (media < MEDIA_MINIMA_VS) {
      problemas.push(`notaVs só vale com media de pelo menos ${MEDIA_MINIMA_VS} (media é ${media})`);
    }
  }

  // Concluída com nota precisa ter sido aprovada por alguma delas. Concluída
  // SEM nota é permitido de propósito: o aluno pode só marcar que passou, sem
  // lembrar a média (spec §3.4).
  const temNota = media !== null || notaVs !== null;
  const aprovadoPorMedia = media !== null && media >= MEDIA_APROVACAO;
  const aprovadoPorVs = notaVs !== null && notaVs >= MEDIA_APROVACAO;
  if (concluida && temNota && !aprovadoPorMedia && !aprovadoPorVs) {
    problemas.push(`concluida com nota exige media ou notaVs de pelo menos ${MEDIA_APROVACAO}`);
  }

  return problemas;
}

// Devolve um `student` completo: os campos conhecidos de `student`, na ordem
// canônica, e o padrão no que faltar. Campos desconhecidos ficam de fora, o que
// dá de graça a regra "campo desconhecido é descartado".
//
// Supõe `student` já aprovado por `validarAluno` (ou `undefined`, que vira o
// padrão): não valida de novo, porque o `validarGrade` valida todos antes de
// completar qualquer um.
export function completarAluno(student) {
  const padrao = alunoPadrao();
  const lido = student ?? {};
  return Object.fromEntries(CAMPOS_ALUNO.map((campo) =>
    [campo, presente(lido, campo) ? lido[campo] : padrao[campo]]));
}
