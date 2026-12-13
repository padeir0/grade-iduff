// Grupo 3 da spec (§8): js/core/aluno.js. Os limites vêm do próprio módulo
// (importados), para que ajustar uma constante provisória não quebre o teste.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MEDIA_APROVACAO,
  MEDIA_MINIMA_VS,
  NOTA_MINIMA,
  NOTA_MAXIMA,
  DIFICULDADES,
  CAMPOS_ALUNO,
  alunoPadrao,
  validarAluno,
  completarAluno,
} from "../../js/core/aluno.js";

const valido = (student) => assert.deepEqual(validarAluno(student), [], JSON.stringify(student));
const invalido = (student, padrao) => {
  const problemas = validarAluno(student);
  assert.ok(problemas.length > 0, `deveria ser inválido: ${JSON.stringify(student)}`);
  if (padrao) assert.match(problemas.join(" | "), padrao);
  return problemas;
};

// Uma média que reprova direto e outra que dá direito à VS, derivadas dos limites.
const ABAIXO_DA_VS = MEDIA_MINIMA_VS - 0.5;
const PRECISA_DE_VS = (MEDIA_MINIMA_VS + MEDIA_APROVACAO) / 2;
const MEIO_PONTO = 0.1;

test("os limites provisórios são coerentes entre si", () => {
  assert.ok(NOTA_MINIMA <= MEDIA_MINIMA_VS);
  assert.ok(MEDIA_MINIMA_VS < MEDIA_APROVACAO);
  assert.ok(MEDIA_APROVACAO <= NOTA_MAXIMA);
  assert.ok(PRECISA_DE_VS >= MEDIA_MINIMA_VS && PRECISA_DE_VS < MEDIA_APROVACAO);
});

test("student vazio e parcial são válidos (campos ausentes valem o padrão)", () => {
  valido({});
  valido({ concluida: true });
  valido({ cursando: true });
  valido({ dificuldade: 3 });
  valido(alunoPadrao());
});

test("student precisa ser objeto", () => {
  for (const ruim of [null, undefined, "x", 3, true, []]) invalido(ruim, /esperado objeto/);
});

test("concluida e cursando são booleanos estritos (nem null nem texto)", () => {
  for (const ruim of [null, "true", 1, 0, [], {}]) {
    invalido({ concluida: ruim }, /concluida: esperado booleano/);
    invalido({ cursando: ruim }, /cursando: esperado booleano/);
  }
});

test("media e notaVs: aceitam os extremos da faixa e null, e recusam o que está fora ou não é número", () => {
  for (const campo of ["media", "notaVs"]) {
    const outro = campo === "media" ? {} : { media: PRECISA_DE_VS };
    for (const ok of [null, ...(campo === "media" ? [NOTA_MINIMA, NOTA_MAXIMA, 7.25] : [])]) {
      valido({ ...outro, [campo]: ok });
    }
    for (const ruim of [NOTA_MINIMA - MEIO_PONTO, NOTA_MAXIMA + MEIO_PONTO, NaN, Infinity, -Infinity, "7", [], true]) {
      invalido({ ...outro, [campo]: ruim }, new RegExp(`${campo}: esperado número`));
    }
  }
});

test("dificuldade: só os níveis de DIFICULDADES ou null", () => {
  for (const ok of [...DIFICULDADES, null]) valido({ dificuldade: ok });
  const fora = Math.max(...DIFICULDADES) + 1;
  for (const ruim of [0, fora, 1.5, "2", [], true]) invalido({ dificuldade: ruim }, /dificuldade/);
});

test("concluida e cursando juntos são inválidos", () => {
  invalido({ concluida: true, cursando: true }, /concluida e cursando/);
  valido({ concluida: true, cursando: false });
  valido({ concluida: false, cursando: true });
});

test("notaVs exige media, e media entre o mínimo da VS (inclusive) e a aprovação (exclusive)", () => {
  invalido({ notaVs: MEDIA_APROVACAO }, /notaVs exige media/);
  valido({ media: PRECISA_DE_VS, notaVs: NOTA_MAXIMA });
  valido({ media: MEDIA_MINIMA_VS, notaVs: NOTA_MINIMA });
  valido({ media: MEDIA_APROVACAO - MEIO_PONTO, notaVs: NOTA_MINIMA });
  invalido({ media: MEDIA_APROVACAO, notaVs: NOTA_MINIMA }, /já estava aprovado/);
  invalido({ media: NOTA_MAXIMA, notaVs: NOTA_MINIMA }, /já estava aprovado/);
  invalido({ media: ABAIXO_DA_VS, notaVs: NOTA_MINIMA }, /pelo menos/);
  invalido({ media: NOTA_MINIMA, notaVs: NOTA_MINIMA }, /pelo menos/);
});

test("concluida com nota: aprovada por média ou por VS; sem nota é permitido", () => {
  valido({ concluida: true });                                          // sem nenhuma nota
  valido({ concluida: true, media: MEDIA_APROVACAO });                  // no limite
  valido({ concluida: true, media: NOTA_MAXIMA });
  invalido({ concluida: true, media: MEDIA_APROVACAO - MEIO_PONTO }, /concluida com nota/);
  invalido({ concluida: true, media: NOTA_MINIMA }, /concluida com nota/);
  // passou só na VS
  valido({ concluida: true, media: PRECISA_DE_VS, notaVs: MEDIA_APROVACAO });
  valido({ concluida: true, media: PRECISA_DE_VS, notaVs: NOTA_MAXIMA });
  invalido({ concluida: true, media: PRECISA_DE_VS, notaVs: MEDIA_APROVACAO - MEIO_PONTO }, /concluida com nota/);
});

test("nada é inferido: nota de aprovação com concluida=false é válida, e nota baixa sem concluir também", () => {
  valido({ concluida: false, media: NOTA_MAXIMA });
  valido({ concluida: false, media: ABAIXO_DA_VS });
  valido({ cursando: true, media: PRECISA_DE_VS, notaVs: MEDIA_APROVACAO });
});

test("campos desconhecidos são ignorados aqui (descartá-los é trabalho do schema)", () => {
  valido({ concluida: true, vs: true, qualquer: [1, 2] });
});

test("devolve todos os problemas, não só o primeiro", () => {
  const problemas = invalido({ concluida: "sim", media: 11, dificuldade: 9 });
  assert.equal(problemas.length, 3);
});

test("regras entre campos não geram ruído quando um campo tem o tipo errado", () => {
  // media é texto: só o erro de tipo deve aparecer, sem comparar "x" com 6.
  const problemas = invalido({ concluida: true, media: "x", notaVs: 3 });
  assert.equal(problemas.length, 1);
  assert.match(problemas[0], /media: esperado número/);
});

test("validarAluno não altera o argumento", () => {
  const s = Object.freeze({ concluida: true, media: PRECISA_DE_VS, notaVs: NOTA_MAXIMA });
  validarAluno(s);
});

test("alunoPadrao devolve um objeto novo a cada chamada, na ordem canônica", () => {
  const a = alunoPadrao();
  const b = alunoPadrao();
  assert.notEqual(a, b);
  a.concluida = true;
  assert.equal(b.concluida, false);
  assert.deepEqual(Object.keys(alunoPadrao()), CAMPOS_ALUNO);
  assert.deepEqual(alunoPadrao(), {
    concluida: false, media: null, notaVs: null, cursando: false, dificuldade: null,
  });
});

test("completarAluno: preenche o que falta, ordena, ignora o desconhecido e não altera a entrada", () => {
  const entrada = Object.freeze({ dificuldade: 2, vs: true, concluida: true });
  const saida = completarAluno(entrada);
  assert.deepEqual(saida, {
    concluida: true, media: null, notaVs: null, cursando: false, dificuldade: 2,
  });
  assert.deepEqual(Object.keys(saida), CAMPOS_ALUNO);
  assert.deepEqual(completarAluno(undefined), alunoPadrao());
  assert.deepEqual(completarAluno({ media: undefined }), alunoPadrao()); // undefined = ausente
});
