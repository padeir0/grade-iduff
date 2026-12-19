// Partes PURAS do conversor IdUFF -> JSON da grade (spec §4 e §8 item 10).
//
// Este módulo não conhece PDF, DOM nem Node: recebe texto e linhas já lidas e
// devolve dados. A leitura do PDF em si (pdf.js, posições de texto, linhas da
// tabela) fica em js/pdf/iduff2json.js, que é o único que precisa do global
// `pdfjsLib`. Essa separação existe para que tudo o que tem regra (cabeçalho,
// tipos, nomes, conferências, o JSON final) seja testável com `node --test`
// sem nenhum PDF real (spec §2 e §8).
//
// Fluxo, na ordem em que o conversor usa as funções:
//   extrairCabecalho(texto da 1ª página)  -> { curriculo, curso, enfase, previsto, maximo, obTotal }
//   finalizarLinhas(linhas cruas do PDF)  -> linhas tipadas (números, códigos de requisito)
//   converter(cabecalho, linhas, totais)  -> { json, warnings }   (a grade no formato novo)
//   serializarMatriz(json)                -> texto do arquivo em data/matriz-json/

import { FONTE_CODIGO, PADRAO_CODIGO } from "./schema.js";

// Erro de leitura/conferência. É uma classe própria (e não Error) para a UI
// mostrar a mensagem ao usuário como "o PDF não é uma matriz válida" sem
// confundi-la com um defeito do programa.
export class ParseError extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = "ParseError";
  }
}

export function exigir(condicao, mensagem) {
  if (!condicao) throw new ParseError(mensagem);
}

// "Não periodizada" (optativas, eletivas e atividades complementares).
export const NAO_PERIODIZADA = 0;

// Códigos de requisito aparecem como "[N - CÓDIGO]" ou "[Não periodizada - CÓDIGO]".
// O texto vem em pedaços (palavras), por isso há dois padrões: um para achar os
// requisitos no texto juntado e outro para contar quantos pedaços terminam em
// "CÓDIGO]". Se os números divergem, algum requisito foi mal lido (quebra de
// linha no meio, por exemplo) e é melhor falhar do que aceitar uma grade sem
// dependências (spec §3.6 fala o mesmo do formato antigo).
const REQUISITO = new RegExp(`\\[\\s*([^\\[\\]]*?)\\s*-\\s*(${FONTE_CODIGO})\\]`, "g");
export const FIM_DE_REQUISITO = new RegExp(`^${FONTE_CODIGO}\\]$`);
const CARGA_OBRIGATORIA = /\(OB\) Carga horária obrigatória:\s*(\d+)/;

// ---------------------------------------------------------------- cabeçalho

// Rótulos que podem aparecer no cabeçalho. Um campo termina onde começa o
// próximo rótulo, seja ele qual for (ver `campo`).
const PROXIMO_ROTULO = "(?:Currículo|Curso|Versão|Turno|Titulação|Habilitação|Enfâse|Ênfase|" +
  "Linha de Formação):|\\([A-Z]{1,2}\\) Carga horária|Carga horária|TEMPO PARA|PREVISTO|M[ÁA]XIMO|GRAU";

// Valor de um campo "Rótulo: valor" do cabeçalho: tudo até o próximo rótulo.
// Delimitar pelo PRÓXIMO RÓTULO (e não por um rótulo fixo, como "Versão:")
// importa porque a ordem dos campos no texto lido muda de PDF para PDF: o
// IdUFF desenha o cabeçalho em colunas, e a ordem de leitura é por linha
// visual. Com um terminador fixo, o nome do curso da Licenciatura engolia
// "Titulação: LICENCIADO Habilitação: ..." (visto nos PDFs reais).
function campo(topo, rotulo) {
  const m = new RegExp(`${rotulo}:\\s*(.*?)(?=\\s+(?:${PROXIMO_ROTULO})|$)`).exec(topo);
  return m ? m[1].trim() : null;
}

// Lê o cabeçalho da PRIMEIRA página do PDF a partir do texto das palavras
// juntadas por espaço, na ordem de leitura. Exemplo (Licenciatura):
//   "MATRIZ CURRICULAR GRAU - Graduação Curso: QUÍMICA(VOLTA REDONDA)
//    Titulação: LICENCIADO Habilitação: - Enfâse: - Linha de Formação: -
//    Currículo: 78.02.005 Versão: 1 Turno: Integral (OB) Carga horária
//    obrigatória: 2845 ... PREVISTO - 8 MÁXIMO - 12 1º período ..."
//
// Cada campo é procurado pelo próprio rótulo, e não pela posição. O texto é
// cortado no primeiro "Nº período" para os rótulos nunca casarem com algo da
// tabela. O rótulo do PDF é "Enfâse" (sic); aceitamos também "Ênfase".
export function extrairCabecalho(texto) {
  const t = String(texto).normalize("NFC").replace(/\s+/g, " ");
  const corte = t.search(/\d+º período/);
  const topo = corte >= 0 ? t.slice(0, corte) : t;

  const obrigatoria = CARGA_OBRIGATORIA.exec(topo);
  exigir(obrigatoria, "cabeçalho sem '(OB) Carga horária obrigatória'; é uma matriz do IdUFF?");

  const curriculo = campo(topo, "Currículo");
  exigir(curriculo, "cabeçalho sem 'Currículo'");
  const curso = campo(topo, "Curso");
  exigir(curso, "cabeçalho sem 'Curso'");
  const enfase = campo(topo, "(?:Enfâse|Ênfase)");
  exigir(enfase !== null, "cabeçalho sem 'Enfâse'");
  const previsto = /PREVISTO\s*-\s*(\d+)/.exec(topo);
  exigir(previsto, "cabeçalho sem 'PREVISTO' (duração prevista em semestres)");
  const maximo = /M[ÁA]XIMO\s*-\s*(\d+)/.exec(topo);
  exigir(maximo, "cabeçalho sem 'MÁXIMO' (duração máxima em semestres)");

  const cab = {
    curriculo,
    curso,
    enfase,
    previsto: Number(previsto[1]),
    maximo: Number(maximo[1]),
    obTotal: Number(obrigatoria[1]),
  };
  // O schema exige periodos >= 1 e maximoPeriodos >= periodos (spec §3.2);
  // falhar já aqui dá uma mensagem sobre o PDF, e não sobre o JSON gerado.
  exigir(cab.previsto >= 1, `duração prevista inválida: ${cab.previsto}`);
  exigir(cab.maximo >= cab.previsto,
    `duração máxima (${cab.maximo}) menor que a prevista (${cab.previsto})`);
  return cab;
}

// Nome do curso (spec §4.4): a Ênfase quando existe ("Matemática Computacional");
// se ela é "-" (Licenciatura), o Curso em title case com um espaço antes do
// parêntese ("Química (Volta Redonda)"; o PDF traz "QUÍMICA(VOLTA REDONDA)").
// Cursos diferentes com o mesmo nome se distinguem por `grade`, não aqui.
export function nomeDoCurso({ curso, enfase }) {
  const e = (enfase || "").trim();
  if (e && e !== "-") return titleCase(e);
  const c = String(curso).trim();
  const m = /^(.*?)\s*\(([^()]*)\)\s*$/.exec(c);
  if (m && m[1]) return `${titleCase(m[1])} (${titleCase(m[2])})`;
  return titleCase(c);
}

// ---------------------------------------------------------------- tipos e nomes

// Coluna "Tipo" do IdUFF -> `tipo` do schema (spec §4.4). `null` = tipo que não
// vira nó do grafo (AC = atividade complementar, ou qualquer outro): o
// conversor omite essas linhas e avisa, em vez de adivinhar.
const TIPOS = { OB: "obrigatoria", O: "optativa", ON: "optativa", EL: "eletiva" };
export function mapearTipo(tipo) {
  const t = String(tipo).trim();
  return Object.prototype.hasOwnProperty.call(TIPOS, t) ? TIPOS[t] : null;
}

// Erros de digitação do próprio IdUFF (nomes sem acento). Só entram aqui os
// que apareceram nos PDFs de exemplo e que o .xls de ementas também traz
// errados (então a comparação com ele não os corrigiria).
const CORRECOES_DE_NOME = {
  "FISICA MATEMATICA I": "FÍSICA MATEMÁTICA I",
  "FISICO-QUÍMICA I": "FÍSICO-QUÍMICA I",
};
const MINUSCULAS = new Set(["a", "à", "ao", "aos", "às", "com", "da", "das",
  "de", "do", "dos", "e", "em", "na", "nas", "no", "nos", "o", "para"]);
const ROMANO = /^[IVX]+$/;

// CAIXA ALTA -> Title Case em português: preposições e artigos em minúscula
// (menos na primeira palavra), algarismos romanos intactos.
//
// Duas decisões:
// 1. Pontuação nas pontas da palavra ("(DESATIVADA)") é separada antes de
//    decidir a caixa; senão a letra inicial ficava depois do "(" e a palavra
//    saía toda em minúscula.
// 2. "TEÓRICO- PRÁTICAS" é um hífen de quebra de linha do PDF (o texto da
//    linha seguinte é colado com espaço); junta-se de volta, "Teórico-Práticas".
//    Só vale quando o hífen vem colado numa letra: o " - " de
//    "EDUCATIVA I - QUÍMICA" é separador de verdade e fica como está.
export function titleCase(nome) {
  nome = CORRECOES_DE_NOME[nome] || nome;
  nome = nome.replace(/(\p{L})-\s+(?=\p{L})/gu, "$1-");
  return nome.split(/\s+/).filter(Boolean).map((w, i) => {
    const [, ini, miolo, fim] = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(w);
    if (!miolo || ROMANO.test(miolo)) return w;
    const minusculo = miolo.toLowerCase();
    if (i > 0 && MINUSCULAS.has(minusculo)) return ini + minusculo + fim;
    return ini + minusculo.split("-")
      .map((p) => p.slice(0, 1).toUpperCase() + p.slice(1)).join("-") + fim;
  }).join(" ");
}

// ---------------------------------------------------------------- linhas

// Rótulo de período de um requisito: "3" -> 3; "Não periodizada" -> 0.
function lerRotuloPeriodo(rotulo) {
  if (/^\d+$/.test(rotulo)) return Number(rotulo);
  exigir(rotulo.toLowerCase() === "não periodizada", `rótulo de período desconhecido: "${rotulo}"`);
  return NAO_PERIODIZADA;
}

// Coluna CHPre-Req: vazia => 0 ("sem exigência", spec §3.2); um inteiro; nada
// além disso. Mais de um número significaria que a coluna foi mal separada.
export function lerChPreReq(tokens, codigo = "?") {
  exigir(tokens.length <= 1 && tokens.every((t) => /^\d+$/.test(t)),
    `${codigo}: CHPre-Req ilegível: ${tokens.join(" ")}`);
  return tokens.length ? Number(tokens[0]) : 0;
}

// Colunas Pré-requisitos / Co-requisitos -> [[código, período do rótulo], ...].
// O período do rótulo não vai para o JSON; serve só para conferir (conferir()).
export function lerRequisitos(tokens, codigo = "?") {
  const texto = tokens.join(" ");
  const achados = [...texto.matchAll(REQUISITO)];
  exigir(!/[\[\]]/.test(texto.replace(REQUISITO, "")) && (!texto.trim() || achados.length > 0)
    && achados.length === tokens.filter((t) => FIM_DE_REQUISITO.test(t)).length,
    `${codigo}: requisito mal lido: "${tokens.join(" ")}"`);
  return achados.map((m) => [m[2], lerRotuloPeriodo(m[1])]);
}

// Linhas "cruas" (cada coluna ainda é uma lista de palavras) -> linhas tipadas:
//   { codigo, periodo, nome, tipo, chtotal, chprereq, pre, co }
// com `pre`/`co` = [[código, período do rótulo]].
export function finalizarLinhas(cruas) {
  return cruas.map((r) => {
    exigir(r.chtotal.length === 1 && /^\d+$/.test(r.chtotal[0]),
      `${r.codigo}: CHTotal ilegível: ${r.chtotal.join(" ")}`);
    return {
      codigo: r.codigo,
      periodo: r.periodo,
      nome: r.nome.join(" "),
      tipo: r.tipo.join(" "),
      chtotal: Number(r.chtotal[0]),
      chprereq: lerChPreReq(r.chprereq, r.codigo),
      pre: lerRequisitos(r.pre, r.codigo),
      co: lerRequisitos(r.co, r.codigo),
    };
  });
}

// ---------------------------------------------------------------- conferências

// Aborta (ParseError) se a leitura estiver inconsistente; devolve avisos sobre
// propriedades do currículo que não são erro do parser.
//
// As conferências de carga horária valem só para as OBRIGATÓRIAS: são as únicas
// com total impresso no PDF (por semestre e geral). Já as de requisito (o
// código existe, o rótulo de período bate com onde a disciplina foi lida)
// valem para todas as linhas, porque um requisito mal lido em qualquer uma
// vira dependência errada.
export function conferir(obTotal, linhas, totais) {
  const periodoDe = new Map();
  for (const r of linhas) {
    exigir(PADRAO_CODIGO.test(r.codigo), `código inválido: ${r.codigo}`);
    exigir(!periodoDe.has(r.codigo), `código repetido: ${r.codigo}`);
    periodoDe.set(r.codigo, r.periodo);
  }
  const ob = linhas.filter((r) => r.tipo === "OB");
  exigir(ob.every((r) => r.periodo !== NAO_PERIODIZADA), "obrigatória não periodizada");
  for (const p of Object.keys(totais).map(Number).filter((p) => p !== NAO_PERIODIZADA)) {
    const soma = ob.filter((r) => r.periodo === p).reduce((acc, r) => acc + r.chtotal, 0);
    exigir(String(soma) === totais[p], `${p}º período: soma ${soma}h, PDF diz ${totais[p]}h`);
  }
  const soma = ob.reduce((acc, r) => acc + r.chtotal, 0);
  exigir(soma === obTotal, `carga obrigatória: soma ${soma}h, cabeçalho diz ${obTotal}h`);

  for (const r of linhas)
    for (const [codigo, p] of [...r.pre, ...r.co]) {
      exigir(periodoDe.has(codigo), `${r.codigo}: requisito ${codigo} não está na matriz`);
      exigir(periodoDe.get(codigo) === p,
        `${r.codigo}: requisito ${codigo} rotulado ${p}º, mas lido no ${periodoDe.get(codigo)}º`);
    }

  // Avisos só para obrigatórias. Em optativas o período é sempre 0, então
  // "co-requisito de outro período" seria ruído; e um co declarado por uma
  // optativa para uma obrigatória é legítimo (a optativa é cursada junto da
  // obrigatória), por isso nunca avisa.
  const avisos = [];
  for (const r of ob) {
    for (const [codigo, p] of r.pre)
      if (p >= r.periodo) avisos.push(`${r.codigo} (${r.periodo}º) tem pré-requisito ${codigo} do ${p}º período`);
    for (const [codigo, p] of r.co)
      if (p !== r.periodo) avisos.push(`${r.codigo} (${r.periodo}º) tem co-requisito ${codigo} do ${p}º período`);
  }
  return avisos;
}

// ---------------------------------------------------------------- saída

// Linhas tipadas + cabeçalho + totais -> { json, warnings }, com `json` no
// formato da spec §3 SEM `view` e SEM `student` (o app os acrescenta ao
// importar, spec §4.4) e com os quatro textos vazios (quem os preenche é
// `aplicarEmentas`, spec §3.10).
//
// Regras (spec §4.4 e decisões da Etapa 4):
// - Tipos não mapeados (AC e outros) são omitidos, com um aviso por tipo.
//   Requisitos que apontavam para eles são removidos, com aviso.
// - Optativa/eletiva sempre sai com `periodo` 0; se o PDF a trouxe num período
//   numerado, avisa (o schema só aceita 0 para elas, e recusar o PDF inteiro
//   por isso impediria importar uma matriz legítima).
// - OBRIGATÓRIA que tenha uma optativa/eletiva como pré ou co-requisito é
//   ERRO: o aluno não conseguiria cursar a obrigatória sem uma disciplina que
//   ele pode simplesmente não cursar. Nunca ocorre nos PDFs reais, então se
//   ocorrer é leitura errada; todos os casos entram na mesma mensagem.
//   O contrário (optativa com co-requisito obrigatório) é normal.
// - Ordem de `disciplinas`: obrigatórias por período (na ordem do PDF dentro
//   do período) e, depois, as não periodizadas (também na ordem do PDF).
//   Os embutidos ficam legíveis assim; a ordem da exportação do app é a do
//   `serializar` (schema.js), que é outra coisa (D30).
export function converter(cabecalho, linhas, totais) {
  const warnings = conferir(cabecalho.obTotal, linhas, totais);
  const tipoDe = new Map(linhas.map((r) => [r.codigo, mapearTipo(r.tipo)]));

  const omitidas = new Map();
  for (const r of linhas) {
    if (tipoDe.get(r.codigo) !== null) continue;
    if (!omitidas.has(r.tipo)) omitidas.set(r.tipo, []);
    omitidas.get(r.tipo).push(r.codigo);
  }
  for (const [tipo, codigos] of omitidas)
    warnings.push(`tipo "${tipo}" não é disciplina do grafo: ${codigos.length} omitida(s): ${codigos.join(", ")}`);

  const erros = [];
  for (const r of linhas) {
    if (tipoDe.get(r.codigo) !== "obrigatoria") continue;
    for (const [lista, papel] of [[r.pre, "pré-requisito"], [r.co, "co-requisito"]])
      for (const [codigo] of lista) {
        const t = tipoDe.get(codigo);
        if (t === "optativa" || t === "eletiva")
          erros.push(`disciplina obrigatória (${r.codigo}) não pode ter como ${papel} uma disciplina ${t} (${codigo})`);
      }
  }
  exigir(!erros.length, erros.join("\n"));

  const mantidas = linhas.filter((r) => tipoDe.get(r.codigo) !== null);
  const obrigatorias = mantidas.filter((r) => tipoDe.get(r.codigo) === "obrigatoria")
    .sort((a, b) => a.periodo - b.periodo); // sort é estável: ordem do PDF dentro do período
  const demais = mantidas.filter((r) => tipoDe.get(r.codigo) !== "obrigatoria");
  for (const r of obrigatorias)
    exigir(r.periodo <= cabecalho.previsto,
      `${r.codigo}: obrigatória no ${r.periodo}º período, mas o curso prevê ${cabecalho.previsto}`);
  for (const r of demais)
    if (r.periodo !== NAO_PERIODIZADA)
      warnings.push(`${r.codigo} (${tipoDe.get(r.codigo)}) veio no ${r.periodo}º período; ajustado para não periodizada (0)`);

  const disciplinas = {};
  for (const r of [...obrigatorias, ...demais]) {
    const obrigatoria = tipoDe.get(r.codigo) === "obrigatoria";
    const manter = (lista, papel) => lista.map(([codigo]) => codigo).filter((codigo) => {
      if (tipoDe.get(codigo) !== null) return true;
      warnings.push(`${r.codigo}: ${papel} ${codigo} removido (disciplina omitida, tipo "${linhas.find((x) => x.codigo === codigo).tipo}")`);
      return false;
    });
    disciplinas[r.codigo] = {
      nome: titleCase(r.nome),
      tipo: tipoDe.get(r.codigo),
      periodo: obrigatoria ? r.periodo : NAO_PERIODIZADA,
      cargaHoraria: r.chtotal,
      cargaHorariaMinima: r.chprereq,
      ementa: "",
      conteudo: "",
      bibBasica: "",
      bibComp: "",
      pre: manter(r.pre, "pré-requisito"),
      co: manter(r.co, "co-requisito"),
    };
  }
  const json = {
    curso: nomeDoCurso(cabecalho),
    grade: cabecalho.curriculo,
    periodos: cabecalho.previsto,
    maximoPeriodos: cabecalho.maximo,
    disciplinas,
  };
  return { json, warnings };
}

// Texto exato dos arquivos de data/matriz-json/: 2 espaços de indentação, ordem
// de chaves da spec §3.1 (a de `converter`) e newline final. Fica aqui, e não
// duplicado em cada script que grava arquivos, para que o gerador, o snippet
// de console e o teste de dados produzam e conferam EXATAMENTE o mesmo texto.
export function serializarMatriz(json) {
  return JSON.stringify(json, null, 2) + "\n";
}
