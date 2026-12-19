// Regenera data/matriz-json/*.json (e index.json) a partir dos PDFs de
// data/matriz-pdf/, usando o MESMO conversor do site (js/pdf/iduff2json.js).
//
// Uso (dentro de vibe-scratch/):
//   npm install                      # uma vez; instala pdfjs-dist@3.11.174
//   node gerar-matrizes.mjs          # grava os arquivos e mostra os avisos
//   node gerar-matrizes.mjs --check  # não grava; sai com código 1 se algum
//                                    # arquivo em disco difere do que sairia
//
// Por que um script de Node, se o site roda tudo no navegador? Porque quem
// escreve o projeto (uma IA, muitas vezes) não tem navegador. O conversor
// recebe `pdfjsLib` por parâmetro justamente para isso: aqui entra a build
// "legacy" do pdfjs-dist (a mesma versão 3.11.174 do CDN do site).
// A alternativa para rodar no navegador é o snippet-console.js desta pasta.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { iduff2json } from "../js/pdf/iduff2json.js";
import { CURSOS, compararMatriz } from "./matrizes-apoio.js";

const require = createRequire(import.meta.url);
const pdfjs = require("pdfjs-dist/legacy/build/pdf.js");
// `verbosity: 0` cala os avisos do pdf.js sobre fontes padrão e polyfills de
// canvas, que não importam aqui (só lemos texto e linhas).
const pdfjsLib = { OPS: pdfjs.OPS, getDocument: (opcoes) => pdfjs.getDocument({ ...opcoes, verbosity: 0 }) };

const RAIZ = new URL("../", import.meta.url);
const caminho = (rel) => fileURLToPath(new URL(rel, RAIZ));

const soConferir = process.argv.includes("--check");
const saidas = [];
let diferente = false;
let falhou = false;

for (const [pdf, json] of CURSOS) {
  let resultado;
  try {
    resultado = await iduff2json(pdfjsLib, new Uint8Array(readFileSync(caminho(`data/matriz-pdf/${pdf}`))));
  } catch (e) {
    console.error(`${pdf}: ERRO: ${e.message}`);
    falhou = true;
    continue;
  }
  console.log(`${pdf} -> ${json}: ${Object.keys(resultado.json.disciplinas).length} disciplinas, ${resultado.warnings.length} aviso(s)`);
  for (const w of resultado.warnings) console.log(`   aviso: ${w}`);
  saidas.push([json, resultado.json]);
}

const arquivos = [];
if (falhou) process.exit(1);

for (const [nome, nova] of saidas) {
  let atual = null;
  try { atual = readFileSync(caminho(`data/matriz-json/${nome}`), "utf8"); }
  catch (e) { if (e.code !== "ENOENT") throw e; }
  const { texto, protegido, igual } = compararMatriz(atual, nova);
  if (protegido && !igual) {
    console.error(`! ${nome}: dados personalizados e matriz divergente; revise manualmente. Nenhum arquivo gravado.`);
    process.exit(1);
  }
  if (protegido) console.log(`= ${nome} (dados personalizados preservados)`);
  arquivos.push([nome, texto]);
}
const indice = CURSOS.map(([, json, campus], i) => {
  const { curso, grade } = saidas[i][1];
  return { arquivo: json, curso, grade, campus };
});
arquivos.push(["index.json", JSON.stringify(indice, null, 2) + "\n"]);

for (const [nome, texto] of arquivos) {
  const destino = caminho(`data/matriz-json/${nome}`);
  let atual = null;
  try { atual = readFileSync(destino, "utf8"); } catch { /* ainda não existe */ }
  if (atual === texto) { console.log(`= ${nome} (sem mudanças)`); continue; }
  diferente = true;
  if (soConferir) console.log(`! ${nome} difere do que seria gerado`);
  else { writeFileSync(destino, texto); console.log(`+ ${nome} gravado`); }
}
if (soConferir && diferente) process.exit(1);
