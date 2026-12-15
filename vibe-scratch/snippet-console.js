// Snippet para COLAR NO CONSOLE DO NAVEGADOR (Chrome/Firefox). Faz no navegador
// o que gerar-matrizes.mjs faz no Node: converte os 4 PDFs de data/matriz-pdf/
// com o conversor do site (js/pdf/iduff2json.js) e COMPARA o resultado com os
// arquivos de data/matriz-json/. Serve para confirmar que o navegador (pdf.js
// do CDN) produz exatamente o mesmo texto que o script de Node produziu.
//
// Como usar:
//   1. Na raiz do repositório:  python3 -m http.server
//   2. Abra http://localhost:8000/ (qualquer página dessa origem serve, até a
//      listagem de diretório) e abra o console (F12).
//   3. Cole este arquivo inteiro e dê Enter.
// Saída: uma linha por arquivo ("idêntico" ou "DIFERENTE") e os avisos do
// conversor. Para BAIXAR os arquivos regenerados (em vez de só comparar), mude
// BAIXAR para true antes de colar.
//
// Se o site estiver servido a partir de um subcaminho (ex.: /grade/), troque RAIZ.
(async () => {
  const BAIXAR = false;
  const RAIZ = new URL(globalThis.RAIZ_GRADE || "/", location.href);
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const CURSOS = [
    ["matematica.pdf", "matematica.json"],
    ["Fisica.pdf", "fisica.json"],
    ["Quimica_Bacharel.pdf", "quimica_bacharelado.json"],
    ["Quimica_Licenciatura.pdf", "quimica_licenciatura.json"],
  ];

  if (!globalThis.pdfjsLib) {
    await new Promise((ok, erro) => {
      const s = document.createElement("script");
      s.src = PDFJS;
      s.onload = ok;
      s.onerror = () => erro(new Error("não consegui carregar o pdf.js do CDN"));
      document.head.appendChild(s);
    });
  }
  globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;

  const { iduff2json } = await import(new URL("js/pdf/iduff2json.js", RAIZ));
  const { serializarMatriz } = await import(new URL("js/core/iduff.js", RAIZ));
  const buscar = async (rel) => {
    const r = await fetch(new URL(rel, RAIZ));
    if (!r.ok) throw new Error(`${rel}: HTTP ${r.status}`);
    return r;
  };
  const baixar = (nome, texto) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
    a.download = nome;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const arquivos = [];
  for (const [pdf, json] of CURSOS) {
    const bytes = new Uint8Array(await (await buscar(`data/matriz-pdf/${pdf}`)).arrayBuffer());
    const { json: grade, warnings } = await iduff2json(globalThis.pdfjsLib, bytes);
    console.log(`${pdf}: ${Object.keys(grade.disciplinas).length} disciplinas, ${warnings.length} aviso(s)`);
    for (const w of warnings) console.log(`   aviso: ${w}`);
    arquivos.push([json, serializarMatriz(grade), grade]);
  }
  const indice = arquivos.map(([arquivo, , g]) => ({ arquivo, curso: g.curso, grade: g.grade }));
  const todos = [...arquivos.map(([nome, texto]) => [nome, texto]), ["index.json", JSON.stringify(indice, null, 2) + "\n"]];

  let tudoIgual = true;
  for (const [nome, texto] of todos) {
    const atual = await (await buscar(`data/matriz-json/${nome}`)).text();
    const igual = atual === texto;
    tudoIgual &&= igual;
    console.log(`${igual ? "idêntico " : "DIFERENTE"} data/matriz-json/${nome}`);
    if (BAIXAR) baixar(nome, texto);
  }
  console.log(tudoIgual ? "OK: o navegador gera exatamente os arquivos do repositório." : "ATENÇÃO: há diferenças.");
  return tudoIgual;
})();
