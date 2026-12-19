// core/leitura.js
// O que o modo Visualizar precisa saber sobre uma disciplina: quem pintar de
// azul, vermelho e âmbar (spec §5.5) e o que o popover de leitura mostra
// (spec §5.6).
//
// ES module, sem DOM e sem APIs de Node. Só importa `graph.js`.
//
// Por que dois módulos puros e não código dentro da aba: a aba só orquestra
// eventos e DOM (spec §2). Todo o cálculo que pode estar errado (quem entra em
// qual conjunto, como a nota é escrita, o que é "vazio") mora aqui, onde o
// `node --test` o alcança.
//
// Por que tolerante: quem consome a grade ainda deve aceitar entradas ausentes
// (D24c). Disciplina sem `student`, sem `view` ou sem os quatro textos tem um
// valor padrão calculado na hora, sem gravar nada na grade. As funções nunca
// mutam o que recebem (a grade do `estado` é congelada: mutar lançaria erro).

import { ancestrais, descendentes, coDe, coPor, chConcluida } from "./graph.js";

// `Object.hasOwn` em vez de `disciplinas[codigo] !== undefined`: os códigos vêm
// de um JSON não confiável e um "constructor" acharia o que Object.prototype tem.
const existe = (codigo, disciplinas) => Object.hasOwn(disciplinas, codigo);

// ---------- destaque ----------

// Os conjuntos que `grafo.definirDestaque` pinta ao selecionar `codigo`.
//
// A ORDEM DOS ARGUMENTOS (`grade` primeiro) é a do briefing da trilha 08 e é a
// INVERSA da de `graph.js`, onde a grade vem por último. Os dois são chamados
// com a grade do estado, então trocar sem querer dá um conjunto vazio e nenhum
// erro. O teste "argumentos trocados" confere isso.
//
// - `pre`: pré-requisitos TRANSITIVOS (azul). Só `pre`: `co` não é dependência
//   (spec §3.9).
// - `dependentes`: quem `codigo` trava, transitivamente (vermelho).
// - `co`: co-requisitos DIRETOS nos dois sentidos, `coDe` ∪ `coPor` (âmbar).
//   `co` é dirigido (o laboratório declara a teoria), mas quem olha a teoria
//   quer ver o laboratório e vice-versa. Não é transitivo (spec §5.5).
//
// O cálculo vale para o grafo COMPLETO de dados, inclusive disciplinas
// removidas do grafo: quem pinta só o que está desenhado é o renderizador. Se
// o cálculo olhasse só o desenhado, tirar uma disciplina do grafo esconderia a
// cadeia que passa por ela (A → B → C com B fora deixaria C sem pré-requisito).
//
// Os conjuntos podem se SOBREPOR: uma disciplina pode ser pré-requisito
// transitivo e também co-requisito de `codigo` (A.pre = [B], B.pre = [C],
// A.co = [C] é uma grade válida: co aceita "mesmo semestre ou anterior",
// D27). Não resolvo a sobreposição aqui: a spec manda pintar os co diretos de
// âmbar e os pré de azul, e qual vence é decisão de quem pinta.
//
// Código desconhecido devolve os três conjuntos vazios (a convenção de
// `graph.js`, D20). Quem não quer esmaecer o grafo inteiro por causa disso
// confere antes com `estaNoGrafo`.
export function calcularDestaque(grade, codigo) {
  const co = new Set([...coDe(codigo, grade), ...coPor(codigo, grade)]);
  // Ninguém é co-requisito de si mesmo. O schema recusa, mas o cálculo também
  // roda sobre objetos montados por código; um nó pintado de âmbar e de
  // "selecionado" ao mesmo tempo seria um defeito visual difícil de achar.
  co.delete(codigo);
  return {
    selecionado: codigo,
    pre: ancestrais(codigo, grade),
    dependentes: descendentes(codigo, grade),
    co,
  };
}

// A disciplina está desenhada no grafo? Mesma regra de D24a para o `view`
// ausente: obrigatória sim, optativa e eletiva não. Existe aqui (e não só em
// `view.noGrafo`) porque o popover marca "(fora do grafo)" nos requisitos que
// não estão desenhados, e porque a aba precisa saber se o nó selecionado ainda
// existe depois de uma edição.
export function estaNoGrafo(grade, codigo) {
  const { disciplinas } = grade;
  if (!existe(codigo, disciplinas)) return false;
  const disciplina = disciplinas[codigo];
  const noGrafo = disciplina.view?.noGrafo;
  return typeof noGrafo === "boolean" ? noGrafo : disciplina.tipo === "obrigatoria";
}

// ---------- formatação ----------

// A média com vírgula decimal, como o nó (spec §5.3: `8,8`). NÃO arredonda:
// `7.25` sai `7,25`. Arredondar esconderia o que o aluno digitou, e o schema
// aceita qualquer número de 0 a 10. `null` para o que não é nota, em vez de
// "NaN" ou "null" na tela.
export function formatarNota(valor) {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return null;
  return String(valor).replace(".", ",");
}

// Mapas e não objetos literais: `ROTULOS["constructor"]` acharia uma função.
const ROTULO_TIPO = new Map([
  ["obrigatoria", "Obrigatória"],
  ["optativa", "Optativa"],
  ["eletiva", "Eletiva"],
]);
const ROTULO_DIFICULDADE = new Map([[1, "Fácil"], [2, "Média"], [3, "Difícil"]]);

// Texto vazio é a string vazia, nada mais: as quatro chaves existem sempre na
// ficha. Texto só de espaços também vale como vazio: `aplicarEmentas` já
// normaliza, mas um `.json` importado à mão não passa por ela, e uma seção
// com título e nenhum conteúdo é pior que seção ausente. Um texto com
// conteúdo é devolvido como está, sem `trim`: preservar as quebras de linha
// é justamente o pedido (spec §5.6).
const texto = (valor) => (typeof valor === "string" && valor.trim() !== "" ? valor : "");

// `pre`/`co` malformados (não são listas) valem como vazios, e códigos que
// não existem em `disciplinas` são ignorados, como em `graph.js`.
function codigosExistentes(lista, disciplinas) {
  return (Array.isArray(lista) ? lista : []).filter((c) => existe(c, disciplinas));
}

// ---------- ficha do popover ----------

// Tudo que o popover de leitura mostra, em dados simples e com os textos de
// rótulo já escritos. Devolve `null` para código desconhecido: ao contrário do
// destaque, não há ficha vazia que faça sentido mostrar.
//
// Por que a ficha traz rótulos prontos ("Optativa", "Média") e não só os
// valores: o popover da trilha 09 (edição) e o tutorial mostram a mesma
// disciplina, e frases escritas em dois lugares divergem. A aba só decide
// COMO desenhar.
//
// Forma:
//   { codigo, nome, tipo, tipoRotulo, periodo, periodoRotulo, cargaHoraria,
//     pre: [{ codigo, nome, noGrafo }],        // diretos, na ordem do JSON
//     coDe: [...], coPor: [...],               // idem ("Cursar junto com" e
//                                              //  "Exigida como co-requisito por")
//     ementa, conteudo, bibBasica, bibComp,    // "" quando vazios
//     situacao: { rotulo, concluida, cursando, passouNaVs, media, notaVs,
//                 dificuldade },               // media/notaVs: "8,8" | null;
//                                              // dificuldade: { valor, rotulo } | null
//     chMinima }                               // null | { exigida, atual }
//
// `pre` aqui são os DIRETOS (nome + código, spec §5.6); os transitivos são o
// destaque do grafo. `noGrafo` existe para o popover avisar "(fora do grafo)"
// ao lado de um requisito que não aparece pintado.
export function montarFicha(grade, codigo) {
  const { disciplinas } = grade;
  if (!existe(codigo, disciplinas)) return null;
  const d = disciplinas[codigo];

  const item = (c) => ({
    codigo: c,
    nome: typeof disciplinas[c].nome === "string" ? disciplinas[c].nome : "",
    noGrafo: estaNoGrafo(grade, c),
  });

  const periodo = Number.isInteger(d.periodo) ? d.periodo : 0;
  // Sem período numerado, o "período" que se mostra é o próprio tipo (spec:
  // "Optativa"/"Eletiva"). Obrigatória sem período não existe num JSON válido,
  // mas a ficha não pode escrever "0º período".
  const periodoRotulo = periodo > 0
    ? `${periodo}º período`
    : (d.tipo === "optativa" || d.tipo === "eletiva" ? ROTULO_TIPO.get(d.tipo) : "Sem período");

  // `student` ausente ou malformado vale como o padrão (nada concluído).
  const aluno = d.student !== null && typeof d.student === "object" ? d.student : {};
  const concluida = aluno.concluida === true;
  // `concluida` e `cursando` não coexistem num JSON válido (spec §3.4). Se
  // chegarem juntos, vale a concluída: já passou, não está "em curso".
  const cursando = !concluida && aluno.cursando === true;
  const media = formatarNota(aluno.media);
  const notaVs = formatarNota(aluno.notaVs);
  // "Passou só na VS" é DERIVADO (spec §3.4): não existe campo `vs`.
  const passouNaVs = concluida && notaVs !== null;
  const rotulo = concluida
    ? (passouNaVs ? "Concluída (passou na VS)" : "Concluída")
    : (cursando ? "Cursando" : "Não concluída");
  const dificuldadeRotulo = ROTULO_DIFICULDADE.get(aluno.dificuldade);

  const exigida = d.cargaHorariaMinima;
  const exigeCh = typeof exigida === "number" && Number.isFinite(exigida) && exigida > 0;

  return {
    codigo,
    nome: typeof d.nome === "string" ? d.nome : "",
    tipo: d.tipo,
    tipoRotulo: ROTULO_TIPO.get(d.tipo) ?? String(d.tipo ?? ""),
    periodo,
    periodoRotulo,
    cargaHoraria: Number.isFinite(d.cargaHoraria) ? d.cargaHoraria : 0,
    pre: codigosExistentes(d.pre, disciplinas).map(item),
    coDe: [...coDe(codigo, grade)].map(item),
    coPor: [...coPor(codigo, grade)].map(item),
    ementa: texto(d.ementa),
    conteudo: texto(d.conteudo),
    guiaDeEstudos: texto(d.guiaDeEstudos),
    bibBasica: texto(d.bibBasica),
    bibComp: texto(d.bibComp),
    situacao: {
      rotulo,
      concluida,
      cursando,
      passouNaVs,
      media,
      notaVs,
      dificuldade: dificuldadeRotulo === undefined
        ? null
        : { valor: aluno.dificuldade, rotulo: dificuldadeRotulo },
    },
    // `atual` é o total da grade INTEIRA (`chConcluida` soma todo tipo, no
    // grafo ou não: spec §3.9). Disciplinas `cursando` não contam, porque o
    // requisito vale no início do semestre.
    chMinima: exigeCh ? { exigida, atual: chConcluida(grade) } : null,
  };
}
