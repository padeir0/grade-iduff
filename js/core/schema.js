import { completarArestas } from "./rota.js";
// core/schema.js
// O formato do `.json` (spec §3): validação e importação (`validarGrade`),
// serialização canônica (`serializar`) e nome do arquivo exportado (`nomeArquivo`).
//
// ES module, sem DOM e sem APIs de Node. Importa `aluno.js`, `descrever.js` e,
// de `graph.js`, os detectores de grade impossível.
//
// Visão geral do `validarGrade`
//   1. Lê o texto (ou aceita o objeto) e recusa o formato antigo.
//   2. Confere a raiz e cada disciplina, campo a campo. Cada defeito vira uma
//      mensagem em `fatais` (nada é importado) ou em `descartes` (importa e
//      avisa). Todos os defeitos são coletados, não só o primeiro.
//   3. Confere o grafo de requisitos (ciclos e co-requisitos impossíveis).
//   4. Se nada fatal apareceu, devolve a grade NORMALIZADA: estrutura nova, com
//      `student` e `view` em todas as disciplinas e as chaves na ordem canônica.
//
// Por que a entrada nunca é alterada e a saída é sempre estrutura nova: o objeto
// de entrada pode ser o estado vivo do app (`estado.js`). Se a validação o
// alterasse, uma importação recusada deixaria o estado pela metade. Como só se
// copia o que é campo conhecido, o resultado também nunca herda campo
// desconhecido, função ou referência cíclica da entrada.
//
// Por que os códigos são conferidos por expressão regular ANTES de virarem chave
// de qualquer objeto novo: o JSON é não confiável, e uma chave "__proto__"
// atribuída a um objeto comum trocaria o protótipo dele em vez de criar uma
// propriedade. O padrão `^[A-Z]{3}[0-9]{5}$` descarta isso e qualquer outra
// surpresa.

import { alunoPadrao, completarAluno, validarAluno, CAMPOS_ALUNO } from "./aluno.js";
import { descrever } from "./descrever.js";
import { coIncompativeis, encontrarCicloMisto, encontrarCicloPre } from "./graph.js";

// ---------- constantes do formato ----------

// Quantas mensagens cada lista (`fatais`, `descartes`) guarda. Um erro
// sistemático numa grade grande (o mesmo defeito em todas as disciplinas) geraria
// centenas de linhas iguais; as primeiras bastam para o autor entender, e o resto
// vira a contagem "… e mais K".
export const LIMITE_MENSAGENS = 50;

// Código de disciplina do IdUFF: três letras maiúsculas e cinco dígitos. Escrito
// com [0-9] e não \d para ninguém precisar lembrar que \d aqui é só ASCII.
export const FONTE_CODIGO = "[A-Z]{3}[0-9]{5}";
export const PADRAO_CODIGO = new RegExp(`^${FONTE_CODIGO}$`);

export const TIPOS = ["obrigatoria", "optativa", "eletiva"];
export const FACES = ["N", "E", "S", "W"];

const PADRAO_COR = /^#[0-9A-Fa-f]{6}$/;

// Ordem canônica das chaves (spec §3.7, a do exemplo de §3.1). Também define
// quais campos são conhecidos em cada nível: o que não está aqui é descartado.
const CAMPOS_RAIZ = ["curso", "grade", "periodos", "maximoPeriodos", "disciplinas"];
const CAMPOS_DISCIPLINA = [
  "nome", "tipo", "periodo", "cargaHoraria", "cargaHorariaMinima",
  "ementa", "conteudo", "guiaDeEstudos", "bibBasica", "bibComp", "pre", "co", "view", "student",
];
const CAMPOS_VIEW = ["noGrafo", "color", "x", "y", "arestas"];
const CAMPOS_ARESTA = ["saida", "entrada", "quinas"];
const CAMPOS_TEXTO = ["ementa", "conteudo", "bibBasica", "bibComp"];

// ---------- utilidades ----------

const ehObjeto = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

// Campo presente = próprio e diferente de `undefined`. `Object.hasOwn` e não `in`
// nem `o[campo]`: os dados são não confiáveis, e "constructor" ou "toString"
// acharia uma propriedade herdada de Object.prototype. O `undefined` só vem de
// objetos montados por código (JSON não o tem) e vale como ausente.
const presente = (o, campo) => Object.hasOwn(o, campo) && o[campo] !== undefined;

// Chaves de `o` que não estão em `conhecidos`, para avisar do descarte. Chave com
// valor `undefined` não conta, pela mesma regra de `presente`: um campo ausente
// não é um campo desconhecido.
const desconhecidos = (o, conhecidos) =>
  Object.keys(o).filter((k) => o[k] !== undefined && !conhecidos.includes(k));

const finito = (v) => typeof v === "number" && Number.isFinite(v);

// Nome de chave para mensagem. Uma chave de JSON pode ter megabytes.
const rotulo = (chave) => (chave.length > 40 ? `${chave.slice(0, 40)}…` : chave);

// Junta, no máximo, `n` problemas numa frase só. Usado onde vários defeitos de
// um mesmo `view` viram uma única mensagem de descarte.
function resumir(problemas, n = 3) {
  const mostrados = problemas.slice(0, n).join("; ");
  return problemas.length > n ? `${mostrados}; … e mais ${problemas.length - n}` : mostrados;
}

// Lista de mensagens com teto. `total` conta todas, mesmo as que não cabem em
// `lista()`: é ele que diz se houve erro, e não o tamanho da lista exibida.
function coletor(limite = LIMITE_MENSAGENS) {
  const itens = [];
  let total = 0;
  return {
    add(mensagem) {
      total++;
      if (itens.length < limite) itens.push(mensagem);
    },
    get total() { return total; },
    lista() {
      return total > limite
        ? [...itens, `… e mais ${total - limite} mensagem(ns) não mostrada(s)`]
        : [...itens];
    },
  };
}

// ---------- leitura de campos simples (erros vão para `fatais`) ----------

function lerTexto(o, campo, caminho, fatais, { naoVazio = false } = {}) {
  const v = presente(o, campo) ? o[campo] : undefined;
  if (typeof v !== "string") {
    fatais.add(`${caminho}: esperado texto, veio ${descrever(v)}`);
    return undefined;
  }
  if (naoVazio && v.trim() === "") {
    fatais.add(`${caminho}: não pode ser vazio`);
    return undefined;
  }
  return v;
}

// Inteiro a partir de `minimo`. `Number.isInteger` já recusa texto, `null`, NaN
// e fração, e aceita 3.0 (que em JSON é o mesmo número que 3).
function lerInteiro(o, campo, caminho, fatais, minimo) {
  const v = presente(o, campo) ? o[campo] : undefined;
  if (!Number.isInteger(v) || v < minimo) {
    fatais.add(`${caminho}: esperado inteiro ≥ ${minimo}, veio ${descrever(v)}`);
    return undefined;
  }
  return v;
}

// ---------- formato antigo ----------

// Os campos que o formato anterior usava e o atual não tem, com o campo que os
// substituiu. Só vale como "formato antigo" se o substituto não estiver lá.
const CAMPOS_ANTIGOS = [
  ["prerequisitos", "pre"],
  ["descricao", "ementa"],
  ["bibliografia", "bibBasica"],
];

function camposAntigos(disciplina) {
  if (!ehObjeto(disciplina)) return [];
  return CAMPOS_ANTIGOS
    .filter(([antigo, novo]) => presente(disciplina, antigo) && !presente(disciplina, novo))
    .map(([antigo]) => antigo);
}

// Reconhece um JSON do formato antigo (spec §3.6) e devolve a mensagem, ou
// `null`. No formato antigo a raiz é o próprio mapa código → disciplina; no
// novo, as disciplinas ficam em `raiz.disciplinas`.
//
// Por que uma mensagem só e saída imediata: uma grade antiga inteira falharia em
// todos os campos novos de todas as disciplinas, e 50 linhas de "falta pre"
// esconderiam a causa, que é uma só: reconverter o PDF.
function detectarFormatoAntigo(raiz) {
  const candidatas = presente(raiz, "disciplinas")
    ? (ehObjeto(raiz.disciplinas) ? Object.values(raiz.disciplinas) : [])
    : Object.values(raiz);
  const encontrados = new Set(candidatas.flatMap(camposAntigos));
  if (encontrados.size === 0) return null;
  return `formato antigo: a grade usa campos que não existem mais (${[...encontrados].join(", ")}). `
    + "Reconverta o PDF da matriz com a versão atual do conversor.";
}

// ---------- student ----------

// Valida o `student` de todas as disciplinas ANTES de ler o resto, porque a regra
// da spec é tudo ou nada: um `student` inválido em qualquer disciplina descarta
// os de todas (evita importar progresso parcial e inconsistente). Só sabendo o
// resultado do arquivo inteiro dá para decidir o que fazer com cada disciplina.
//
// Devolve um Map código → `student` válido (só para quem tinha `student`) e
// registra os problemas em `descartes`. O Map vem vazio quando algum é inválido.
function lerAlunos(bruto, descartes) {
  const validos = new Map();
  const problemas = [];
  for (const codigo of Object.keys(bruto)) {
    const d = bruto[codigo];
    if (!PADRAO_CODIGO.test(codigo) || !ehObjeto(d) || !presente(d, "student")) continue;
    const erros = validarAluno(d.student);
    if (erros.length > 0) {
      problemas.push(...erros.map((e) => `disciplinas.${codigo}.student: ${e}`));
    } else {
      validos.set(codigo, completarAluno(d.student));
    }
  }
  if (problemas.length === 0) return { validos, descartado: false };

  descartes.add("student: há valores inválidos; os dados do aluno foram ignorados em TODAS as disciplinas");
  problemas.forEach((p) => descartes.add(p));
  return { validos: new Map(), descartado: true };
}

// ---------- view ----------

// Uma aresta de `view.arestas`. Devolve a aresta normalizada, ou `undefined` se
// houver problema (acrescentado a `problemas`, com caminho relativo ao `view`).
// Campos desconhecidos viram avisos (caminho absoluto) e não invalidam nada.
//
// `saida` e `entrada` são obrigatórias: uma aresta sem faces não diz nada. Já
// `quinas` ausente vale `null` (rota automática): é o que o resto do app faz
// quando não há waypoints.
function lerAresta(aresta, relativo, absoluto, problemas, avisos) {
  if (!ehObjeto(aresta)) {
    problemas.push(`${relativo}: esperado objeto, veio ${descrever(aresta)}`);
    return undefined;
  }
  const antes = problemas.length;
  for (const campo of ["saida", "entrada"]) {
    if (!FACES.includes(aresta[campo])) {
      problemas.push(`${relativo}.${campo}: esperado ${FACES.join(", ")}, veio ${descrever(aresta[campo])}`);
    }
  }

  let quinas = null;
  if (presente(aresta, "quinas") && aresta.quinas !== null) {
    const lista = aresta.quinas;
    const ok = Array.isArray(lista)
      && lista.every((p) => Array.isArray(p) && p.length === 2 && finito(p[0]) && finito(p[1]));
    if (ok) quinas = lista.map(([x, y]) => [x, y]);
    else problemas.push(`${relativo}.quinas: esperado null ou lista de pares [x, y] finitos, veio ${descrever(lista)}`);
  }

  for (const campo of desconhecidos(aresta, CAMPOS_ARESTA)) {
    avisos.push(`${absoluto}.${rotulo(campo)}: campo desconhecido, descartado`);
  }
  if (problemas.length > antes) return undefined;
  return { saida: aresta.saida, entrada: aresta.entrada, quinas };
}

// Lê o `view` de uma disciplina e devolve o `view` normalizado.
//
// Regras (D24, respostas da Etapa 3):
//   - `view` ausente: a obrigatória entra no grafo e a optativa/eletiva não
//     (spec §3.6). Sem posição: quem posiciona é o layout (Etapa 6).
//   - `noGrafo` ausente com `view` presente: a mesma regra, por tipo.
//   - `x` e `y` são opcionais, mas vêm juntos ou nenhum. `noGrafo = true` sem
//     posição significa "precisa de layout", e este módulo não inventa posição.
//   - `color` fica AUSENTE se o JSON não a traz: a cor padrão por departamento é
//     da paleta (Etapa 7), e uma cor-constante aqui apagaria a diferença entre
//     "o usuário escolheu branco" e "sem cor".
//   - `arestas` é sempre um objeto. Entrada ausente continua ausente: faces e
//     rotas padrão são calculadas na renderização (spec §3.6, `rota.js`).
//     Chaves que não estão em `pre` nem em `co` são descartadas (spec §3.3).
//   - Qualquer valor inválido (número não finito, face desconhecida, cor mal
//     formada, só um de x/y) descarta o `view` INTEIRO da disciplina, que passa a
//     ser tratada como sem `view` (spec §3.6), e avisa em `descartes`.
//
// `pre` e `co` são as listas já filtradas (só códigos válidos e existentes), para
// decidir quais chaves de `arestas` não são órfãs e em que ordem sai cada uma:
// `pre` primeiro, depois `co`.
function lerView(view, caminho, tipo, pre, co, descartes) {
  const padrao = () => ({ noGrafo: tipo === "obrigatoria", arestas: {} });
  if (view === undefined) return padrao();

  const problemas = [];
  const avisos = []; // só valem se o `view` for aceito
  let noGrafo;
  let cor;
  let x;
  let y;
  const lidas = new Map();

  if (!ehObjeto(view)) {
    problemas.push(`esperado objeto, veio ${descrever(view)}`);
  } else {
    if (presente(view, "noGrafo")) {
      if (typeof view.noGrafo === "boolean") noGrafo = view.noGrafo;
      else problemas.push(`noGrafo: esperado booleano, veio ${descrever(view.noGrafo)}`);
    }
    if (presente(view, "color")) {
      if (typeof view.color === "string" && PADRAO_COR.test(view.color)) cor = view.color.toUpperCase();
      else problemas.push(`color: esperado #RRGGBB, veio ${descrever(view.color)}`);
    }
    if (presente(view, "x") !== presente(view, "y")) {
      problemas.push("x e y devem aparecer juntos");
    } else if (presente(view, "x")) {
      for (const eixo of ["x", "y"]) {
        if (!finito(view[eixo])) problemas.push(`${eixo}: esperado número finito, veio ${descrever(view[eixo])}`);
      }
      if (finito(view.x) && finito(view.y)) [x, y] = [view.x, view.y];
    }
    if (presente(view, "arestas")) {
      if (!ehObjeto(view.arestas)) {
        avisos.push(`${caminho}.arestas: metadados legados inválidos, descartados`);
      } else {
        for (const chave of Object.keys(view.arestas)) {
          if (!pre.includes(chave) && !co.includes(chave)) {
            avisos.push(`${caminho}.arestas.${rotulo(chave)}: não está em pre nem em co, descartada`);
            continue;
          }
          const errosAresta = [];
          const aresta = lerAresta(view.arestas[chave], `arestas.${chave}`,
            `${caminho}.arestas.${chave}`, errosAresta, avisos);
          errosAresta.forEach(e => avisos.push(`${caminho}.${e}: metadado legado descartado`));
          if (aresta) lidas.set(chave, aresta);
        }
      }
    }
    for (const campo of desconhecidos(view, CAMPOS_VIEW)) {
      avisos.push(`${caminho}.${rotulo(campo)}: campo desconhecido, descartado`);
    }
  }

  if (problemas.length > 0) {
    descartes.add(`${caminho}: view inválido, descartado (${resumir(problemas)})`);
    return padrao();
  }
  avisos.forEach((a) => descartes.add(a));

  const arestas = {};
  for (const chave of [...pre, ...co]) {
    if (lidas.has(chave)) arestas[chave] = lidas.get(chave);
  }
  const resultado = { noGrafo: noGrafo ?? (tipo === "obrigatoria") };
  if (cor !== undefined) resultado.color = cor;
  if (x !== undefined) Object.assign(resultado, { x, y });
  resultado.arestas = arestas;
  return resultado;
}

// ---------- requisitos (pre e co) ----------

// Lê uma lista de requisitos e devolve só os códigos aproveitáveis. Cada defeito
// de um código vira uma mensagem, e o código defeituoso fica de fora para não
// confundir as conferências de grafo, que rodam depois sobre estas listas.
//
// Código repetido na mesma lista não está na spec; é descartado com aviso e não
// é fatal, porque não muda o que a grade significa (os algoritmos tratam
// requisitos como conjuntos) e recusar o arquivo inteiro por isso seria duro.
function lerRequisitos(d, campo, codigo, bruto, fatais, descartes) {
  const caminho = `disciplinas.${codigo}.${campo}`;
  const lista = presente(d, campo) ? d[campo] : undefined;
  if (!Array.isArray(lista)) {
    fatais.add(`${caminho}: esperado lista de códigos, veio ${descrever(lista)}`);
    return [];
  }
  const vistos = new Set();
  lista.forEach((c, i) => {
    const onde = `${caminho}[${i}]`;
    if (typeof c !== "string" || !PADRAO_CODIGO.test(c)) {
      fatais.add(`${onde}: código fora do padrão (3 letras maiúsculas e 5 dígitos), veio ${descrever(c)}`);
    } else if (c === codigo) {
      fatais.add(`${onde}: ${codigo} não pode exigir a si mesma`);
    } else if (!Object.hasOwn(bruto, c)) {
      fatais.add(`${onde}: ${c} não existe em disciplinas`);
    } else if (vistos.has(c)) {
      descartes.add(`${onde}: ${c} repetido, descartado`);
    } else {
      vistos.add(c);
    }
  });
  return [...vistos];
}

// ---------- disciplina ----------

// `periodo` depende do `tipo` (spec §3.2): a obrigatória fica entre 1 e o número
// de períodos do curso, e a não periodizada (optativa/eletiva) vale 0. Se o `tipo`
// ou `periodos` já são inválidos, não há como julgar a coerência; fica só a
// conferência de que é um inteiro.
function lerPeriodo(d, caminho, tipo, periodos, fatais) {
  const v = presente(d, "periodo") ? d.periodo : undefined;
  if (!Number.isInteger(v) || v < 0) {
    fatais.add(`${caminho}.periodo: esperado inteiro ≥ 0, veio ${descrever(v)}`);
    return undefined;
  }
  if (tipo === "obrigatoria" && (v < 1 || (periodos !== undefined && v > periodos))) {
    const faixa = periodos === undefined ? "a partir de 1" : `entre 1 e ${periodos}`;
    fatais.add(`${caminho}.periodo: disciplina obrigatória deve ter periodo ${faixa}, veio ${v}`);
    return undefined;
  }
  if ((tipo === "optativa" || tipo === "eletiva") && v !== 0) {
    fatais.add(`${caminho}.periodo: disciplina ${tipo} não é periodizada e deve ter periodo 0, veio ${v}`);
    return undefined;
  }
  return v;
}

// Lê uma disciplina. Devolve `{ disciplina, pre, co }`, onde `disciplina` é a
// versão normalizada (só vale se nenhum fatal for registrado no total) e
// `pre`/`co` são as listas aproveitáveis, para as conferências de grafo.
function lerDisciplina(codigo, d, contexto) {
  const { bruto, periodos, alunos, fatais, descartes } = contexto;
  const caminho = `disciplinas.${codigo}`;

  // As mensagens saem de cima para baixo na estrutura (disciplina, view,
  // student), então os campos desconhecidos da própria disciplina vêm primeiro.
  for (const campo of desconhecidos(d, CAMPOS_DISCIPLINA)) {
    descartes.add(`${caminho}.${rotulo(campo)}: campo desconhecido, descartado`);
  }

  const nome = lerTexto(d, "nome", `${caminho}.nome`, fatais);

  const tipo = presente(d, "tipo") ? d.tipo : undefined;
  if (!TIPOS.includes(tipo)) {
    fatais.add(`${caminho}.tipo: esperado ${TIPOS.join(", ")}, veio ${descrever(tipo)}`);
  }
  const periodo = lerPeriodo(d, caminho, TIPOS.includes(tipo) ? tipo : undefined, periodos, fatais);
  const cargaHoraria = lerInteiro(d, "cargaHoraria", `${caminho}.cargaHoraria`, fatais, 0);
  const cargaHorariaMinima = lerInteiro(d, "cargaHorariaMinima", `${caminho}.cargaHorariaMinima`, fatais, 0);
  const textos = Object.fromEntries(CAMPOS_TEXTO.map((c) => [c, lerTexto(d, c, `${caminho}.${c}`, fatais)]));

  // Guia suplementar, independente das ementas oficiais do IdUFF.
  if (presente(d, "guiaDeEstudos")) {
    if (typeof d.guiaDeEstudos === "string") textos.guiaDeEstudos = d.guiaDeEstudos;
    else descartes.add(`${caminho}.guiaDeEstudos: esperado texto, descartado`);
  }

  const pre = lerRequisitos(d, "pre", codigo, bruto, fatais, descartes);
  const co = lerRequisitos(d, "co", codigo, bruto, fatais, descartes);
  // O mesmo código nos dois lados é ambíguo: seria "antes" e "junto" ao mesmo tempo.
  for (const c of co.filter((x) => pre.includes(x))) {
    fatais.add(`${caminho}: ${c} aparece em pre e em co (ambíguo: antes ou junto?)`);
  }

  const view = lerView(presente(d, "view") ? d.view : undefined, `${caminho}.view`,
    tipo, pre, co, descartes);
  const student = alunos.validos.get(codigo) ?? alunoPadrao();

  // Se o student foi descartado, avisar dos campos desconhecidos dentro dele
  // seria ruído: nada dele será usado.
  if (!alunos.descartado && presente(d, "student") && ehObjeto(d.student)) {
    for (const campo of desconhecidos(d.student, CAMPOS_ALUNO)) {
      descartes.add(`${caminho}.student.${rotulo(campo)}: campo desconhecido, descartado`);
    }
  }

  return {
    disciplina: {
      nome, tipo, periodo, cargaHoraria, cargaHorariaMinima, ...textos, pre, co, view, student,
    },
    pre,
    co,
  };
}

// ---------- grafo de requisitos ----------

// Procura grades impossíveis e registra um fatal por problema. Roda sobre as
// listas já limpas (sem código inexistente, auto-referência ou repetição), e não
// sobre o bruto, para não repetir como "ciclo" o que já foi dito como
// "auto-referência".
//
// Ordem e motivo: `encontrarCicloMisto` roda primeiro porque é linear e detecta
// tudo o que as duas regras da spec detectam (ciclo em `pre` e `co` incompatível
// são casos particulares dele). Só se ele achar algo vale pagar pelas regras
// específicas, que dão mensagens melhores, mas custam mais: `coIncompativeis`
// faz uma busca por `co` declarado e fica quadrático em grades grandes (medido:
// ~10 s com 8000 disciplinas em cadeia e 4000 `co`). Assim, uma grade válida, que
// é o caso comum, nunca passa por ele. Se as específicas não explicarem o defeito,
// a mensagem do ciclo misto o explica. O custo é que só se mostra um defeito de
// grafo por vez no caso misto, e as específicas mostram todos os seus casos.
function conferirGrafo(limpas, fatais) {
  const grade = { disciplinas: limpas };

  const misto = encontrarCicloMisto(grade);
  if (!misto) return;

  const ciclo = encontrarCicloPre(grade);
  if (ciclo) {
    fatais.add(`ciclo em pre: ${ciclo.join(" → ")} (cada disciplina exige a seguinte concluída antes)`);
  }

  const incompativeis = coIncompativeis(grade);
  for (const { a, b, caminho } of incompativeis) {
    fatais.add(`disciplinas.${a}.co: ${b} não pode ser co-requisito de ${a}, pois ${a} é pré-requisito `
      + `de ${b} (${caminho.join(" → ")}, cada uma exige a seguinte); ${b} exigiria ${a} antes e `
      + `${a} exigiria ${b} junto`);
  }

  if (ciclo || incompativeis.length > 0) return;
  const percurso = misto.reduce((texto, { para, tipo }) => `${texto} -${tipo}-> ${para}`, misto[0].de);
  fatais.add(`requisitos impossíveis: ${percurso} (pre exige o semestre anterior; co, o mesmo `
    + "semestre ou anterior; o ciclo não pode ser cumprido)");
}

// ---------- validarGrade ----------

// Valida e importa uma grade. `entrada` é o texto do `.json` ou um objeto.
//
// Devolve `{ grade, fatais, descartes, studentDescartado }`:
//   grade              a grade normalizada, ou `null` se houve algum fatal
//   fatais             defeitos que impedem a importação (nada é importado)
//   descartes          defeitos tolerados: o dado foi descartado e a grade abre
//   studentDescartado  `true` se os dados do aluno foram ignorados (spec §3.6
//                      pede esse aviso em "estilo de erro", diferente dos demais
//                      descartes, e a UI precisa saber qual é qual)
//
// Cada lista tem no máximo `LIMITE_MENSAGENS` mensagens mais uma de resumo.
//
// A grade normalizada tem `student` e `view.noGrafo`/`view.arestas` em todas as
// disciplinas. `view.color`, `view.x` e `view.y` podem faltar: são preenchidos
// pela paleta (Etapa 7) e pelo layout (Etapa 6). Por isso o "view completo" de
// spec §3.7 vale na camada de `estado.js`, e não aqui (D24).
export function validarGrade(entrada) {
  const fatais = coletor();
  const descartes = coletor();
  const devolver = (grade, studentDescartado = false) => ({
    grade: fatais.total > 0 ? null : grade,
    fatais: fatais.lista(),
    descartes: descartes.lista(),
    studentDescartado,
  });

  // 1. Texto → objeto. O BOM é tirado porque editores do Windows o gravam e
  // JSON.parse o recusa, o que faria um arquivo correto parecer corrompido.
  let raiz = entrada;
  if (typeof entrada === "string") {
    try {
      raiz = JSON.parse(entrada.replace(/^\uFEFF/, ""));
    } catch (erro) {
      fatais.add(`JSON inválido: ${String(erro.message).slice(0, 200)}`);
      return devolver(null);
    }
  }
  if (!ehObjeto(raiz)) {
    fatais.add(`a raiz deve ser um objeto JSON, veio ${descrever(raiz)}`);
    return devolver(null);
  }
  const antigo = detectarFormatoAntigo(raiz);
  if (antigo) {
    fatais.add(antigo);
    return devolver(null);
  }

  // 2. Raiz.
  const curso = lerTexto(raiz, "curso", "curso", fatais, { naoVazio: true });
  const gradeId = lerTexto(raiz, "grade", "grade", fatais);
  const periodos = lerInteiro(raiz, "periodos", "periodos", fatais, 1);
  const maximoPeriodos = lerInteiro(raiz, "maximoPeriodos", "maximoPeriodos", fatais, periodos ?? 1);
  for (const campo of desconhecidos(raiz, CAMPOS_RAIZ)) {
    descartes.add(`${rotulo(campo)}: campo desconhecido, descartado`);
  }

  const bruto = presente(raiz, "disciplinas") ? raiz.disciplinas : undefined;
  if (!ehObjeto(bruto) || Object.keys(bruto).length === 0) {
    fatais.add(`disciplinas: esperado objeto não vazio, veio ${ehObjeto(bruto) ? "um objeto vazio" : descrever(bruto)}`);
    return devolver(null);
  }

  // 3. Disciplinas.
  const alunos = lerAlunos(bruto, descartes);
  const contexto = { bruto, periodos, alunos, fatais, descartes };
  const disciplinas = {};
  const limpas = {}; // só pre e co aproveitáveis, para as conferências de grafo
  for (const codigo of Object.keys(bruto)) {
    if (!PADRAO_CODIGO.test(codigo)) {
      fatais.add(`disciplinas.${rotulo(codigo)}: código fora do padrão (3 letras maiúsculas e 5 dígitos)`);
      continue;
    }
    if (!ehObjeto(bruto[codigo])) {
      fatais.add(`disciplinas.${codigo}: esperado objeto, veio ${descrever(bruto[codigo])}`);
      continue;
    }
    const { disciplina, pre, co } = lerDisciplina(codigo, bruto[codigo], contexto);
    disciplinas[codigo] = disciplina;
    limpas[codigo] = { pre, co };
  }

  // 4. Grafo.
  conferirGrafo(limpas, fatais);

  return devolver({ curso, grade: gradeId, periodos, maximoPeriodos, disciplinas }, alunos.descartado);
}

// ---------- serialização ----------

// Copia de `o` só as chaves de `ordem`, nessa ordem e sem as ausentes. É o que
// dá a "ordem canônica" da exportação.
const escolher = (o, ordem) => Object.fromEntries(
  ordem.filter((c) => o[c] !== undefined).map((c) => [c, o[c]]));

// As três funções abaixo põem uma aresta, um `view` e uma disciplina na forma
// canônica de exportação: chaves na ordem da spec (§3.7) e só as conhecidas.
// Cada nível cuida dos filhos que são objetos (arestas, student), porque
// `escolher` só reordena as chaves do nível em que é chamado e copia o resto
// como está. Por isso a ordem vale na profundidade toda.
function canonicaAresta(a) {
  return escolher(a, CAMPOS_ARESTA);
}

function canonicaView(v) {
  const copia = escolher(v, CAMPOS_VIEW);
  if (copia.arestas) {
    copia.arestas = Object.fromEntries(Object.entries(copia.arestas)
      .map(([chave, aresta]) => [chave, canonicaAresta(aresta)]));
  }
  return copia;
}

function canonicaDisciplina(d) {
  const copia = escolher(d, CAMPOS_DISCIPLINA);
  if (copia.view) copia.view = canonicaView(copia.view);
  if (copia.student) copia.student = escolher(copia.student, CAMPOS_ALUNO);
  return copia;
}

// Texto do `.json` de uma grade JÁ VALIDADA (a saída de `validarGrade`), pronto
// para exportar (spec §3.7) e para o `localStorage` (§3.8, que guarda o mesmo
// texto).
//
// Chaves na ordem canônica; `disciplinas` por `periodo` crescente e, dentro de um
// período, na ordem em que já estavam; indentação de 2 espaços; quebra de linha
// no fim. Campos ausentes (`color`, `x`, `y`) são omitidos, e campos
// desconhecidos nunca saem.
//
// Por que `JSON.stringify` com indentação e não um formatador próprio (D30):
// a spec só pede indentação de 2 espaços, e um formatador a mais seria código a
// testar sem ganho. O custo é aparência: cada código de `pre` e cada par de
// `quinas` ocupa uma linha.
//
// Por que a ordenação por período é estável: com `periodo` igual, a ordem
// original se mantém, e ordenar o resultado de novo não muda nada. É isso que
// torna `serializar(validarGrade(serializar(g)).grade)` igual a `serializar(g)`.
// Período 0 vem no fim, como nos embutidos (decisão da integração).
export function serializar(grade) {
  grade = structuredClone(grade);
  completarArestas(grade);
  const ordenadas = Object.entries(grade.disciplinas)
    .sort(([, a], [, b]) => Number(a.periodo === 0) - Number(b.periodo === 0) || a.periodo - b.periodo);
  const raiz = {
    ...grade,
    disciplinas: Object.fromEntries(ordenadas.map(([codigo, d]) => [codigo, canonicaDisciplina(d)])),
  };
  return `${JSON.stringify(escolher(raiz, CAMPOS_RAIZ), null, 2)}\n`;
}

// ---------- nome do arquivo ----------

// Texto → pedaço de nome de arquivo: minúsculo, sem acento, e só com letras
// ASCII, dígitos, ".", "_" e "-" (spec §3.7).
//
// O acento sai pela decomposição Unicode (NFD) seguida da remoção das marcas:
// "ç" vira "c", "ã" vira "a". Letras que não se decompõem (ß, ø, alfabetos
// não latinos) viram "-": não há transliteração honesta para elas sem tabela, e
// isto serve a nomes de curso da UFF. Qualquer sequência de caracteres fora do
// conjunto vira um "-" só, e nem "-" nem "." ficam nas pontas (um arquivo
// começando com "." some em alguns sistemas).
function slug(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
}

// Nome do arquivo exportado: slug do curso, "-", slug da grade e ".json".
// Ex.: "Química (Volta Redonda)" e "77.01.003" → `quimica-volta-redonda-77.01.003.json`.
// Se o slug do curso ficar vazio (um nome todo em ideogramas, por exemplo), usa
// "grade"; se o da grade ficar vazio, ele é omitido. Assim o resultado nunca é
// só ".json".
export function nomeArquivo(grade) {
  const partes = [slug(grade.curso) || "grade", slug(grade.grade)].filter((p) => p !== "");
  return `${partes.join("-")}.json`;
}
