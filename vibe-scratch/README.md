# vibe-scratch

Ferramentas de apoio ao desenvolvimento, **fora do site** e fora do `npm test`. Ficam versionadas para que uma IA (ou pessoa) futura não precise reinventá-las. Nada aqui é carregado pelo site.

## Regenerar `data/matriz-json/`

Os `.json` enxutos de `data/matriz-json/` e o `index.json` saem dos seis PDFs de `data/matriz-pdf/`, pelo **mesmo conversor do site** (`js/pdf/iduff2json.js`). Quem desenvolve sem navegador usa o script de Node; quem tem navegador pode conferir com o snippet.

### `gerar-matrizes.mjs` (Node)

```
cd vibe-scratch
npm install                      # uma vez: instala pdfjs-dist@3.11.174 (mesma versão do CDN)
node gerar-matrizes.mjs          # grava os arquivos e imprime os avisos do conversor
node gerar-matrizes.mjs --check  # não grava; sai com código 1 se algum arquivo difere
```

- Os avisos `Cannot polyfill DOMMatrix/Path2D ... 'canvas'` vêm do carregamento do pdfjs-dist no Node e podem ser ignorados (só lemos texto e linhas, não desenhamos).
- Os avisos do conversor (`tipo "AC" não é disciplina do grafo...`) são esperados nos PDFs de exemplo: atividades complementares não viram nós.
- Um `ParseError` (por exemplo, obrigatória exigindo optativa) interrompe o script com a mensagem do conversor.
- O texto dos arquivos vem de `serializarMatriz` (`js/core/iduff.js`); `tests/core/matrizes.dados.test.js` confere que os arquivos em disco são exatamente esse texto. Grades enriquecidas (por exemplo, Matemática com `guiaDeEstudos`, textos e `view`) são preservadas integralmente: o utilitário compara seus campos acadêmicos e interrompe sem gravar se houver divergência. O catálogo mantém os campi definidos em `matrizes-apoio.js`. Depois de regenerar, rode `npm test` na raiz.

### `snippet-console.js` (navegador)

Cole no console de uma página servida pela raiz do repositório (`python3 -m http.server`). Converte os PDFs com o pdf.js do CDN e diz, arquivo por arquivo, se o resultado é idêntico ao que está em `data/matriz-json/`. Instruções completas no cabeçalho do arquivo.

## Convenções

- Esta pasta tem o próprio `package.json` (a dependência `pdfjs-dist` existe só aqui; o site não tem dependências). `node_modules/` e `package-lock.json` desta pasta estão no `.gitignore`.
- **Não** nomeie arquivos daqui como `test.js`, `test-*.js`, `*-test.js` ou `*_test.js`: o `node --test` da raiz os executaria.
- Scripts descartáveis de investigação (por exemplo, olhar o texto de um PDF) também podem morar aqui, se forem úteis a quem vier depois.
