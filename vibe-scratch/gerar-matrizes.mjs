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
import { serializarMatriz } from "../js/core/iduff.js";

const require = createRequire(import.meta.url);
const pdfjs = require("pdfjs-dist/legacy/build/pdf.js");
// `verbosity: 0` cala os avisos do pdf.js sobre fontes padrão e polyfills de
// canvas, que não importam aqui (só lemos texto e linhas).
const pdfjsLib = { OPS: pdfjs.OPS, getDocument: (opcoes) => pdfjs.getDocument({ ...opcoes, verbosity: 0 }) };

const RAIZ = new URL("../", import.meta.url);
const caminho = (rel) => fileURLToPath(new URL(rel, RAIZ));

// Ordem = ordem do index.json (Matemática, Física, Química Bacharelado, Licenciatura).
const CURSOS = [
  ["matematica.pdf", "matematica.json"],
  ["Fisica.pdf", "fisica.json"],
  ["Quimica_Bacharel.pdf", "quimica_bacharelado.json"],
  ["Quimica_Licenciatura.pdf", "quimica_licenciatura.json"],
];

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
  saidas.push([json, serializarMatriz(resultado.json)]);
}

const arquivos = saidas;
if (falhou) process.exit(1);

const indice = CURSOS.map(([, json], i) => {
  const { curso, grade } = JSON.parse(arquivos[i][1]);
  return { arquivo: json, curso, grade };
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
