# Trilha 04 (utilitarios): relatório

**Estado: CONCLUÍDA.** A trilha não tem UI. A integração com `rota.js` e `layout.js` reais não foi testada, porque eles não existem no commit-base.

Commit-base: `8fb23c9` (sobre o `d49a95a` do briefing só muda `vibe/`; o patch aplica nos dois).

## Entregue

| Arquivo | Conteúdo | Testes |
|---|---|---|
| `js/core/viewport.js` | pan, zoom, pinça, limites, ajustar à tela, área visível | 16 |
| `js/core/paleta.js` | paleta, contraste WCAG, cor do texto, cor por departamento | 9 |
| `js/core/gestos.js` | toque longo (tempo injetável) e limiar de arrasto | 13 |
| `js/core/preparar.js` | `prepararGrade` com dependências injetadas | 12 |

As assinaturas exportadas são as do contrato, sem exportações extras.

## Decisões

| Id | Estado | Decisão |
|---|---|---|
| T04-D1 | DECIDIDO | `ajustarATela` não amplia além de 1×; o zoom manual vai até 3×. |
| T04-D2 | DECIDIDO | Grade que não cabe em 0,15 fica em 0,15, centralizada, com bordas cortadas. |
| T04-D3 | PROPOSTA | `normalizarCor` aceita só `#RRGGBB`, como o `schema.js`. `luminancia`, `contraste` e `corDoTexto` lançam `TypeError` para cor inválida. |
| T04-D4 | PROPOSTA | `terminar()` e `cancelar()` zeram `disparou`, para um clique de mouse não herdar o toque longo anterior. |
| T04-D5 | PROPOSTA | `prepararGrade` lança `Error` (com o código) se o layout deixar um nó do grafo sem posição. |
| T04-D6 | DECIDIDO | Paleta de 10 pastéis, todos com texto preto. |
| T04-D7 | DECIDIDO | Cor fixa para os 9 prefixos das grades embutidas; hash para os demais. |
| T04-D8 | DECIDIDO | Zoom entre 0,15 e 3. |
| T04-D9 | PROPOSTA | Distâncias de gesto em linha reta. Cancela o toque longo só acima de 8 px; é arrasto só acima de 4 px. |

## Verificações rodadas

- `npm test`: 246/246 (196 anteriores e 50 novos) no Node 22 e no Node 20.20.2.
- `node --check` nos 23 arquivos `.js`/`.mjs` do repositório: sem erros.
- 58 mutações nos quatro módulos, todas derrubadas pelos testes na última rodada. O script de mutação não faz parte do patch.
- Lista de caminhos do briefing (§2): nenhum arquivo fora da trilha.
- `git apply --check`, `git apply` e `npm test` em clones limpos de `8fb23c9` e `d49a95a`: 246/246 nos dois.

**Não verificado:** navegador e integração com os módulos reais das outras trilhas.

## Pedidos de contrato

1. O §3 do briefing 04 não traz as assinaturas de `posicionar` e `completarArestas`. Com sua autorização, li só o §3 de `01-rota.md` e `02-layout.md` e segui o que está lá: `posicionar` devolve um `Map` dos nós sem posição; `completarArestas` altera a grade.
2. `prepararGrade` roda na carga. Quem traz um nó para o grafo depois (trilha 10) precisa fazer `view.color ??= corPadrao(codigo)` para manter a grade preparada.

## Avisos para quem consome

- **Trilhas 05, 06 e 09 (gestos):** entre 4 e 8 px um toque já é arrasto, mas o toque longo continua armado. Chame `cancelar()` quando `passouDoLimiar` der `true` e quando um segundo dedo tocar. Use o retorno de `terminar()` para ignorar o clique que vem depois de um toque longo.
- **Trilha 05 (cores):** `view.color` pode faltar (D24c); use `view.color ?? corPadrao(codigo)` antes de `corDoTexto`.
- **Trilha 05 (destaques):** Céu, Rosa, Menta e Mostarda são versões claras dos tons de destaque da spec (azul, vermelho, verde, âmbar). Os destaques precisam contrastar com esses fundos; vale conferir na tela.
- **Trilha 07 (carga):** trate a exceção de `prepararGrade` e mostre a mensagem ao usuário.
- **Trilha 01:** como o contrato cria arestas entre nós com posição, um nó com `noGrafo = false` que ainda tenha `x`/`y` pode receber entradas em `arestas`. O schema as aceita e `calcularRotas` as ignora.

Exemplo de fiação para a trilha 07:

```js
const pronta = prepararGrade(grade, {
  posicionar, corPadrao, completarArestas, lado: LADO_NO, stub: STUB,
});
```

## Defeitos em arquivos existentes

Nenhum encontrado no que foi usado (`schema.js` e `aluno.js`).

## Como aplicar

```
git apply 04-utilitarios.patch && npm test
```
