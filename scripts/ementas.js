// core/ementas.js
// Preenche ementa, conteúdo programático e bibliografia das disciplinas de uma
// grade a partir dos .xls de ementas exportados pelo IdUFF.
//
// Roda no navegador (e em Node, só para os testes): ES module, sem imports,
// sem DOM, sem fetch, sem APIs de Node. Quem busca os arquivos (fetch) e mostra
// mensagens é a UI; este módulo só recebe texto e devolve dados.
//
// Uso:
//   const ementas = lerEmentas([{ nome: "Matematica-Ementas.xls", texto }, ...]);
//   const r = aplicarEmentas(grade, ementas);
//   // r = { grade, total, preenchidas, sem, avisos, resumo }
//
// Os "xls" do IdUFF são, na verdade, CSV em UTF-8 (cabeçalho na primeira
// linha). Cada .xls cobre as disciplinas de um departamento, não de um curso
// (a grade de Matemática usa códigos VFI e VMA, por exemplo), então todos são
// lidos juntos e o vínculo com a grade é feito só pelo código.
//
// Colunas do .xls -> campos da disciplina:
//   Código                     chave da disciplina (vínculo)
//   Ementa                     ementa
//   Conteúdo Programático      conteudo
//   Bibliografia Básica        bibBasica
//   Bibliografia Complementar  bibComp
// As demais colunas são ignoradas, exceto CH Total, usada só numa conferência.
//
// Regras:
//   - Os quatro campos são strings. A bibliografia NÃO é dividida em itens: a
//     numeração do IdUFF é inconsistente ("1.", "1 ", ausente).
//   - Texto: normalização Unicode NFC e espaços em branco repetidos viram um
//     só. O resto não é alterado (caixa alta e pontuação perdida na exportação
//     ficam).
//   - "EMENTA NÃO INFORMADA", "CONTEÚDO PROGRAMÁTICO NÃO INFORMADO" e
//     "BIBLIOGRAFIA NÃO INFORMADA" (campo inteiro) viram "".
//   - Código com linha no .xls: os quatro campos são sobrescritos. Sem linha:
//     a disciplina fica como está.
//   - aplicarEmentas não muta a grade recebida: devolve uma nova, e só as
//     disciplinas alteradas são objetos novos (o resto é compartilhado).
//   - Idempotente: aplicar de novo o mesmo resultado não altera nada.
//
// lerEmentas lança EmentasError se: não há arquivos; um arquivo não é CSV UTF-8
// ou não tem as colunas esperadas; uma linha tem número de colunas errado; o
// mesmo código aparece com conteúdos diferentes.

export const COLUNA_CODIGO = "Código";
export const COLUNA_CH = "CH Total";
export const COLUNAS = { // coluna do .xls -> campo da disciplina (ordem canônica)
  "Ementa": "ementa",
  "Conteúdo Programático": "conteudo",
  "Bibliografia Básica": "bibBasica",
  "Bibliografia Complementar": "bibComp",
};
export const CAMPOS = Object.values(COLUNAS);
const NAO_INFORMADO = /^(ementa|conteúdo programático|bibliografia) não informad[ao]\.?$/iu;

export class EmentasError extends Error {}

function check(cond, msg) {
  if (!cond) throw new EmentasError(msg);
}

const nfc = (texto) => texto.normalize("NFC");
const colapsar = (texto) => texto.split(/\s+/u).filter(Boolean).join(" ");

export function limpar(texto) {
  texto = colapsar(nfc(texto));
  return NAO_INFORMADO.test(texto) ? "" : texto;
}

const ehObjeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// CSV (RFC 4180): campos entre aspas, "" como aspa literal, quebras de linha
// dentro de aspas. Devolve uma lista de linhas, cada uma uma lista de campos.
export function parseCsv(texto) {
  if (texto.charCodeAt(0) === 0xFEFF) texto = texto.slice(1); // BOM
  const linhas = [];
  let linha = [];
  let campo = "";
  let aspas = false;
  let pendente = false; // há algo na linha corrente (campo ainda não fechado)
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else aspas = false;
    } else if (c === '"') {
      aspas = true;
      pendente = true;
    } else if (c === ",") {
      linha.push(campo);
      campo = "";
      pendente = true;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      if (pendente || campo !== "") linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
      pendente = false;
    } else {
      campo += c;
      pendente = true;
    }
  }
  check(!aspas, "CSV com aspas não fechadas");
  if (pendente || campo !== "") {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

// arquivos: [{ nome, texto }] (o texto já decodificado como UTF-8).
// Devolve Map código -> { campos, ch, arquivo }.
export function lerEmentas(arquivos) {
  check(Array.isArray(arquivos) && arquivos.length > 0, "nenhum arquivo de ementas");
  const obrigatorias = [COLUNA_CODIGO, ...Object.keys(COLUNAS)];
  const ementas = new Map();
  for (const { nome, texto } of arquivos) {
    // fetch().text() não falha com bytes inválidos: troca por U+FFFD.
    check(!texto.includes("\uFFFD"), `${nome}: não é CSV em UTF-8 (é um .xls binário? exporte como CSV)`);
    const [cabecalho = [], ...registros] = parseCsv(texto);
    const cab = cabecalho.map((c) => nfc(c).trim());
    const faltam = obrigatorias.filter((c) => !cab.includes(c));
    check(faltam.length === 0,
      `${nome}: faltam as colunas ${JSON.stringify(faltam)}; achei ${JSON.stringify(cab)}`);
    const pos = Object.fromEntries(cab.map((c, i) => [c, i]));
    registros.forEach((lin, i) => {
      if (lin.every((c) => c.trim() === "")) return;
      const n = i + 2;
      check(lin.length === cab.length, `${nome}, linha ${n}: ${lin.length} colunas, esperava ${cab.length}`);
      const codigo = lin[pos[COLUNA_CODIGO]].trim();
      check(codigo, `${nome}, linha ${n}: sem código`);
      const campos = {};
      for (const [col, campo] of Object.entries(COLUNAS)) campos[campo] = limpar(lin[pos[col]]);
      const ch = COLUNA_CH in pos ? lin[pos[COLUNA_CH]].trim() : "";
      const antigo = ementas.get(codigo);
      if (antigo) {
        check(CAMPOS.every((c) => antigo.campos[c] === campos[c]),
          `${codigo}: conteúdo diferente em ${antigo.arquivo} e ${nome}`);
        return;
      }
      ementas.set(codigo, { campos, arquivo: nome, ch: /^\d+$/.test(ch) ? Number(ch) : null });
    });
  }
  return ementas;
}

// grade: objeto no schema atual (raiz com `disciplinas`). `ementas`: o Map de
// lerEmentas. Devolve { grade, total, preenchidas, sem, avisos, resumo }, com
// `sem` = [{ codigo, nome }] das disciplinas sem linha nos arquivos e `avisos`
// = textos de conferência (carga horária divergente).
export function aplicarEmentas(grade, ementas) {
  check(ehObjeto(grade) && ehObjeto(grade.disciplinas), "grade sem `disciplinas`");
  const disciplinas = {};
  const sem = [];
  const avisos = [];
  let total = 0;
  for (const [codigo, disc] of Object.entries(grade.disciplinas)) {
    const achada = ementas.get(codigo);
    total++;
    if (!achada) {
      disciplinas[codigo] = disc;
      sem.push({ codigo, nome: disc.nome ?? "?" });
      continue;
    }
    if (achada.ch !== null && achada.ch !== disc.cargaHoraria) {
      avisos.push(`${codigo}: cargaHoraria ${disc.cargaHoraria} na grade e CH Total ${achada.ch} em ${achada.arquivo}`);
    }
    const igual = CAMPOS.every((c) => disc[c] === achada.campos[c]);
    disciplinas[codigo] = igual ? disc : { ...disc, ...achada.campos };
  }
  const preenchidas = total - sem.length;
  let resumo = `${preenchidas}/${total} disciplinas com ementa`;
  if (sem.length) resumo += "; sem ementa: " + sem.map((s) => `${s.codigo} (${s.nome})`).join(", ");
  return { grade: { ...grade, disciplinas }, total, preenchidas, sem, avisos, resumo };
}
