// Uso: npm i pdfjs-dist@3.11.174 && node test.js
// Converte cada PDF e compara byte a byte com o .json que já está na pasta.
const fs = require("fs");
const path = require("path");
const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");
const { iduff2json } = require("./iduff2json.js");
const dir = __dirname;
const pairs = [
  ["Fisica.pdf", "fisica.json"],
  ["matematica.pdf", "matematica.json"],
  ["Quimica_Bacharel.pdf", "quimica_bacharelado.json"],
  ["Quimica_Licenciatura.pdf", "quimica_licenciatura.json"],
];
(async () => {
  let fail = 0;
  for (const [pdf, js] of pairs) {
    try {
      const bytes = new Uint8Array(fs.readFileSync(path.join(dir, pdf)));
      const { json, warnings } = await iduff2json(pdfjsLib, bytes);
      const got = JSON.stringify(json, null, 2) + "\n";
      const want = fs.readFileSync(path.join(dir, js), "utf8");
      const ok = got === want;
      console.log(ok ? "OK  " : "DIFF", pdf, "->", js, `(${Object.keys(json).length} disciplinas, ${warnings.length} avisos)`);
      if (!ok) {
        fail++;
        fs.writeFileSync(`/tmp/got_${js}`, got);
        fs.writeFileSync(`/tmp/want_${js}`, want);
      }
    } catch (e) {
      fail++;
      console.log("ERRO", pdf, e.constructor.name + ":", e.message);
    }
  }
  process.exit(fail ? 1 : 0);
})();
