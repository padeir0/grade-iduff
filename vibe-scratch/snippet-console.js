// Snippet para COLAR NO CONSOLE DO NAVEGADOR (Chrome/Firefox). Faz no navegador
// o que gerar-matrizes.mjs faz no Node: converte os 6 PDFs de data/matriz-pdf/
// com o conversor do site (js/pdf/iduff2json.js) e COMPARA o resultado com os
// arquivos de data/matriz-json/. Serve para confirmar que o navegador (pdf.js
// do CDN) produz os mesmos dados do script de Node, preservando grades personalizadas.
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
  const { CURSOS, compararMatriz } = await import(new URL("vibe-scratch/matrizes-apoio.js", RAIZ));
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
    const resposta = await fetch(new URL(`data/matriz-json/${json}`, RAIZ));
    if (!resposta.ok && resposta.status !== 404) throw new Error(`${json}: HTTP ${resposta.status}`);
    const atual = resposta.ok ? await resposta.text() : null;
    const comparacao = compararMatriz(atual, grade);
    if (comparacao.protegido && !comparacao.igual) throw new Error(`${json}: matriz personalizada divergente; revise manualmente.`);
    arquivos.push([json, comparacao.texto, grade, comparacao.protegido]);
  }
  const indice = arquivos.map(([arquivo, , g], i) => ({ arquivo, curso: g.curso, grade: g.grade, campus: CURSOS[i][2] }));
  const todos = [...arquivos.map(([nome, texto, , protegido]) => [nome, texto, protegido]), ["index.json", JSON.stringify(indice, null, 2) + "\n"]];

  let tudoIgual = true;
  for (const [nome, texto, protegido] of todos) {
    const r = await fetch(new URL(`data/matriz-json/${nome}`, RAIZ));
    if (!r.ok && r.status !== 404) throw new Error(`${nome}: HTTP ${r.status}`);
    const atual = r.ok ? await r.text() : null;
    const igual = atual === texto;
    tudoIgual &&= igual;
    console.log(`${igual ? "idêntico " : "DIFERENTE"} data/matriz-json/${nome}`);
    if (BAIXAR && !protegido) baixar(nome, texto);
    if (protegido) console.log("  Dados personalizados preservados.");
  }
  console.log(tudoIgual ? "OK: o navegador gera exatamente os arquivos do repositório." : "ATENÇÃO: há diferenças.");
  return tudoIgual;
})();
