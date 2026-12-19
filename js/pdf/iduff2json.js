// Converte a "Matriz Curricular" gerada pelo IdUFF (PDF) no JSON da grade
// (spec §3 e §4): obrigatórias, optativas e eletivas, sem `view` e sem
// `student`, com os quatro textos vazios (as ementas são aplicadas depois pelo
// app, spec §3.10). Porte de iduff2json.py para pdf.js 3.x.
//
// Uso: const { json, warnings } = await iduff2json(pdfjsLib, bytes)
//   pdfjsLib: o global do pdf.js (3.11.174), recebido POR PARÂMETRO. Assim este
//             módulo não depende de CDN nem de global, e o mesmo código roda no
//             navegador e num script de Node (vibe-scratch/).
//   bytes:    Uint8Array com o PDF.
// Lança ParseError (de core/iduff.js) se alguma conferência falhar.
//
// Este arquivo só LÊ o PDF (posições de texto e linhas da tabela). Tudo que tem
// regra de negócio e merece teste está em js/core/iduff.js.
//
// Como funciona a leitura: cada faixa entre duas linhas horizontais da tabela é
// uma disciplina; a coluna de cada trecho de texto sai da posição x das linhas
// verticais. Uma faixa sem código na coluna "Código" continua a disciplina
// anterior (linha quebrada entre páginas).
import {
  ParseError, exigir, NAO_PERIODIZADA, FIM_DE_REQUISITO,
  extrairCabecalho, finalizarLinhas, converter,
} from "../core/iduff.js";

export { ParseError };

import { PADRAO_CODIGO as CODE } from "../core/schema.js";
const PERIOD_HEADING = /^(\d+)º$/; // "1º" seguido de "período"

const COLUMNS = ["codigo", "nome", "tipo", "cht", "chp", "ches", "chtotal",
  "chex", "chprereq", "pre", "co"];

const uniqSorted = (xs) => [...new Set(xs)].sort((a, b) => a - b);

function mul(m, n) { // produto de matrizes afins [a b c d e f] (m aplicada depois de n)
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

// Segmentos de reta efetivamente traçados (stroke), em coordenadas da
// página com y crescendo para baixo, como no pdfplumber.
async function strokedSegments(pdfjsLib, page, top) {
  const OPS = pdfjsLib.OPS;
  const { fnArray, argsArray } = await page.getOperatorList();
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack = [], segs = [];
  let pending = [];
  const pt = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i], args = argsArray[i];
    if (fn === OPS.save) stack.push(ctm);
    else if (fn === OPS.restore) ctm = stack.pop() || ctm;
    else if (fn === OPS.transform) ctm = mul(ctm, args);
    else if (fn === OPS.constructPath) {
      const [ops, coords] = args;
      let j = 0, cur = null;
      for (const op of ops) {
        if (op === OPS.moveTo) { cur = pt(coords[j], coords[j + 1]); j += 2; }
        else if (op === OPS.lineTo) {
          const p = pt(coords[j], coords[j + 1]); j += 2;
          if (cur) pending.push([cur, p]);
          cur = p;
        }
        else if (op === OPS.curveTo) { cur = pt(coords[j + 4], coords[j + 5]); j += 6; }
        else if (op === OPS.curveTo2 || op === OPS.curveTo3) { cur = pt(coords[j + 2], coords[j + 3]); j += 4; }
        else if (op === OPS.rectangle) { j += 4; cur = null; }
        // closePath não consome coordenadas
      }
    }
    else if (fn === OPS.stroke || fn === OPS.closeStroke || fn === OPS.fillStroke ||
             fn === OPS.eoFillStroke || fn === OPS.closeFillStroke || fn === OPS.closeEOFillStroke) {
      segs.push(...pending); pending = [];
    }
    else if (fn === OPS.endPath || fn === OPS.fill || fn === OPS.eoFill) pending = [];
  }
  return segs.map(([[x0, y0], [x1, y1]]) => ({ x0, x1, top0: top - y0, top1: top - y1 }));
}

// Palavras da página com x (início do trecho de texto de onde vieram) e y
// (meio da linha, y crescendo para baixo), em ordem de leitura.
async function pageWords(page, left, top) {
  const { items } = await page.getTextContent();
  const raw = [];
  for (const it of items) {
    // '[' separado do que vem antes, como split_at_punctuation no Python
    const toks = it.str.replace(/\[/g, " [").split(/\s+/).filter(Boolean);
    if (!toks.length) continue;
    const size = Math.hypot(it.transform[2], it.transform[3]) || it.height;
    const x = it.transform[4] - left;
    const y = top - it.transform[5] - 0.35 * size;
    toks.forEach((text, k) => raw.push({ text, x, y, k }));
  }
  // Linhas visuais: y a menos de 3 pt; dentro da linha, por x (e ordem no trecho).
  raw.sort((a, b) => a.y - b.y);
  const lines = [];
  for (const w of raw) {
    const last = lines[lines.length - 1];
    if (last && w.y - last[0].y < 3) last.push(w); else lines.push([w]);
  }
  return lines.flatMap((l) => l.sort((a, b) => a.x - b.x || a.k - b.k));
}

// Lê o PDF inteiro. Devolve o cabeçalho (1ª página), as linhas tipadas de TODAS
// as disciplinas (qualquer tipo; quem decide o que entra no JSON é `converter`)
// e os totais por semestre impressos no PDF (para conferência).
async function parse(pdfjsLib, data) {
  const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
  const cruas = [], totals = {};
  let period = null, cols = null, cabecalho = null;
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const [left, , , top] = page.view;
      const words = await pageWords(page, left, top);
      if (n === 1) cabecalho = extrairCabecalho(words.map((w) => w.text).join(" "));

      const segs = (await strokedSegments(pdfjsLib, page, top))
        .map((s) => ({ ...s, x0: s.x0 - left, x1: s.x1 - left }));
      const vx = uniqSorted(segs.filter((s) => Math.abs(s.x0 - s.x1) < 1).map((s) => Math.round(Math.min(s.x0, s.x1))));
      if (cols === null) {
        exigir(vx.length === COLUMNS.length + 1,
          `esperava ${COLUMNS.length + 1} linhas verticais, achei [${vx}]`);
        cols = vx;
      }
      exigir(vx.join() === cols.join(), `p. ${n}: colunas mudaram: [${vx}] != [${cols}]`);
      const column = (x) => {
        for (let i = 0; i < COLUMNS.length; i++)
          if (cols[i] - 1 <= x && x < cols[i + 1] - 1) return COLUMNS[i];
        throw new ParseError(`p. ${n}: texto fora da tabela em x=${x.toFixed(0)}`);
      };
      const hs = uniqSorted(segs
        .filter((s) => Math.abs(s.top0 - s.top1) < 1 && Math.abs(s.x1 - s.x0) > 500)
        .map((s) => Math.min(s.top0, s.top1)));

      // Títulos de período e totais ficam fora das faixas: processa tudo em
      // ordem vertical.
      const events = [];
      let foot = top - page.view[1];
      words.forEach((w, i) => {
        const nxt = words[i + 1];
        const m = PERIOD_HEADING.exec(w.text);
        if (m && nxt && nxt.text === "período") events.push([w.y, "period", Number(m[1])]);
        else if (w.text === "periodizada") events.push([w.y, "period", NAO_PERIODIZADA]);
        else if (w.text === "Semestre:") {
          exigir(nxt && /^(\d+|-)$/.test(nxt.text), `p. ${n}: total do semestre ilegível`);
          events.push([w.y, "total", nxt.text]);
        } else if (w.text === "Este" && nxt && nxt.text === "documento") foot = Math.min(foot, w.y - 6);
      });
      exigir(hs.length && foot > hs[hs.length - 1], `p. ${n}: rodapé acima da tabela`);
      hs.push(foot); // faixa entre a última linha e o rodapé
      for (let i = 0; i + 1 < hs.length; i++) events.push([hs[i], "band", [hs[i], hs[i + 1]]]);
      events.sort((a, b) => a[0] - b[0]);

      for (const [, kind, val] of events) {
        if (kind === "period") { period = val; continue; }
        if (kind === "total") { totals[period] = val; continue; }
        const [a, b] = val;
        const band = words.filter((w) => w.y > a && w.y < b);
        const texts = new Set(band.map((w) => w.text));
        // Antes do 1º período (cabeçalho), caixa "GRAU - Graduação" do topo
        // de cada página, linha de títulos, faixa vazia.
        if (period === null || !band.length || texts.has("Código") ||
            (texts.has("GRAU") && texts.has("Graduação"))) continue;
        // Vão entre tabelas (total do semestre / título do próximo período).
        if (texts.has("período") || texts.has("periodizada") || texts.has("Semestre:")) {
          exigir(![...texts].some((t) => CODE.test(t) || FIM_DE_REQUISITO.test(t)),
            `p. ${n}: dados misturados com título: ${[...texts].join(" ")}`);
          continue;
        }

        const cells = Object.fromEntries(COLUMNS.map((c) => [c, []]));
        for (const w of band) cells[column(w.x)].push(w.text);

        if (cells.codigo.length) {
          exigir(cells.codigo.length === 1 && CODE.test(cells.codigo[0]),
            `p. ${n}: coluna Código inesperada: ${cells.codigo.join(" ")}`);
          const row = { codigo: cells.codigo[0], periodo: period };
          for (const c of COLUMNS) if (c !== "codigo") row[c] = cells[c];
          cruas.push(row);
        } else {
          exigir(cruas.length, `p. ${n}: continuação sem disciplina anterior`);
          exigir(!cells.tipo.length && !cells.chtotal.length,
            `p. ${n}: continuação com dados de disciplina nova`);
          const r = cruas[cruas.length - 1];
          for (const c of ["nome", "chprereq", "pre", "co"]) r[c].push(...cells[c]);
        }
      }
      page.cleanup();
    }
  } finally {
    await doc.destroy();
  }
  return { cabecalho, rows: finalizarLinhas(cruas), totals };
}

export async function iduff2json(pdfjsLib, data) {
  const { cabecalho, rows, totals } = await parse(pdfjsLib, data);
  return converter(cabecalho, rows, totals);
}
