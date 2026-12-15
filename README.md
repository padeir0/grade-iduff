# Grade UFF

Ferramenta para o estudante da UFF inspecionar e montar a própria grade curricular: um grafo interativo de disciplinas (nós) e requisitos (arestas), com todo o estado num único `.json`.

Site 100% estático (GitHub Pages), todo o código roda no navegador:

- `https://padeir0.github.io/grade/`
- `https://padeir0.github.io/grade/tutorial.html`

> **Em construção.** A Fase 1 está sendo feita por etapas (ver `vibe/plan.md`). Ainda não existe `index.html`; por enquanto o repositório tem os dados, a lógica testável em `js/core/` e os testes.

## Desenvolvimento

Não há build nem dependências do site. Para abrir o site localmente (módulos ES e `fetch` não funcionam em `file://`), quando houver `index.html`:

```
python3 -m http.server
```

Testes (Node 20 ou mais novo, sem `npm install`):

```
npm test
```

O `npm test` roda `node --test` sem argumento, que descobre todos os arquivos `*.test.js` do repositório. Por isso nenhum arquivo que não seja teste deve se chamar `test.js`, `test-*.js`, `*-test.js` ou `*_test.js`.

## Estrutura

- `js/core/`: lógica pura (sem DOM, sem CDN, sem APIs de Node), testada em `tests/`
- `js/pdf/`: leitura do PDF do IdUFF (`iduff2json.js`); recebe o `pdfjsLib` por parâmetro e usa `js/core/iduff.js` para tudo que tem regra
- `data/matriz-pdf/`: PDFs de exemplo do IdUFF (o site não os usa)
- `data/matriz-json/`: grades convertidas (geradas dos PDFs; ver `vibe-scratch/`) e `index.json` com a lista
- `data/ementas/`: `.xls` de ementas do IdUFF (na verdade CSV em UTF-8) e `index.json` com a lista
- `tests/`: testes unitários (`node:test`)
- `vibe/`: descrição do projeto e plano de implementação; não fazem parte do site
- `vibe-scratch/`: scripts de apoio (regenerar `data/matriz-json/` com Node, conferir no navegador); não fazem parte do site
