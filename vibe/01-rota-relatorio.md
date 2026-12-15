# Trilha 01 (rota): relatório

**Estado: CONCLUÍDA** (módulo de `core/`, sem UI). O desenho em tela só poderá ser visto com o renderizador da trilha 05.

**Base:** `8fb23c9`. O briefing cita `d49a95a`; a diferença entre os dois é só em `vibe/`.

**Arquivos novos:** `js/core/rota.js`, `tests/core/rota.test.js`.

**Aplicar:** `git apply 01-rota.patch && npm test`

## Decisões

| Id | Decisão | Estado |
|---|---|---|
| T01-D1 | "Mesma coluna" é `\|dx\| < 160`; no empate de altura, `S→N`. | DECIDIDO |
| T01-D2 | `quinas: []` tem a mesma geometria de `null` (continua `automatica: false`). | DECIDIDO |
| T01-D3 | Quina nova fica entre os dois stubs; no empate, o trecho mais perto da mãe. | DECIDIDO |
| T01-D4 | `LADO_NO` 128, `STUB` 16, `PASSO_CONTATO` 2, `ESPESSURA_ARESTA` 4. | DECIDIDO |
| T01-D5 | Testes simples: mulberry32, 3000 casos de `rotear`, 300 grades com 8 edições cada. | DECIDIDO |
| T01-D6 | **Ajuste no algoritmo da spec:** entre os dois conectores em L válidos, prefere o que não deixa o próximo alvo exatamente atrás. | PROPOSTA |
| T01-D7 | Se inserir só a quina clicada mudaria o desenho (desvios), os cantos atuais também viram waypoints. | PROPOSTA |
| T01-D8 | Operar pela direção ignorada de um co mútuo lança `TypeError`, em vez de editar sem efeito. | PROPOSTA |
| T01-D9 | Materializar ou inserir em aresta não desenhada lança `TypeError`; idem `definirFace` sem entrada e sem posição. Índice de quina inválido lança `RangeError`. | PROPOSTA |
| T01-D10 | `completarArestas` olha a posição, não `noGrafo` (letra do contrato). | PROPOSTA |
| T01-D11 | `encaixarFace` sobre a diagonal escolhe `E`/`W`. | PROPOSTA |

**Motivo da T01-D6:** pelo algoritmo literal, criar uma quina numa aresta `E→W` e mover a mãe 1 unidade para baixo gerava um laço com dois desvios. As invariantes I1–I3 continuavam válidas. Para desfazer o ajuste, troque `validos.find(serve) ?? validos[0]` por `validos[0]` (um teste passará a falhar).

**Export extra:** `DISTANCIA_MESMA_COLUNA`.

## Verificações rodadas (Node 22.23.5)

- `npm test` no repositório e num clone limpo de `8fb23c9` com o patch: 216/216 (196 anteriores e 20 novos).
- `node --check` em todos os `.js` e `.mjs` do clone.
- Conferência de arquivos da §2: nada fora da trilha.
- 16 mutações em `rota.js`: todas derrubadas pelos testes.
- `calcularRotas`, 100 nós e 200 arestas: mediana de 0,23 ms e p95 de 0,52 ms (no sandbox).

**Não rodadas:** navegador e Node 20.

## Limitações

As quinas ficam paradas quando um nó se move (aceito na spec §5.4). Ainda aparecem voltas quando:

- o nó passa para o outro lado da quina;
- a ponta do stub cai exatamente na vertical (ou horizontal) de uma quina e o alvo seguinte fica atrás.

O roteador não desvia de outros nós.

## Pedidos de contrato

Nenhum.

## Avisos para outras trilhas

- **02 (layout):** colunas com menos de 160 entre centros fazem as arestas entre vizinhas saírem por `S`/`N`.
- **09 (editar):** use `rota.filho` e `rota.mae`. Uma inserção pode acrescentar mais de uma quina, então releia `calcularRotas` depois dela.

## Defeitos em arquivos existentes

Nenhum observado.
