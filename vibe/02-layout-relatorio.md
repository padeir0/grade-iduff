# Relatório da trilha 02 — `core/layout.js`

**Estado: CONCLUÍDA.** Trilha só de lógica (sem UI): tudo o que ela promete roda em Node e foi rodado. Falta apenas o que depende de outras trilhas (ver "Verificações não rodadas").

**Base:** o patch foi gerado e validado contra `8fb23c9`, como pedido na conversa. O briefing cita `d49a95a`; a diferença entre os dois é só `vibe/`, e o patch só cria arquivos novos, então ele também se aplica em `d49a95a`.

## Como aplicar

```
git apply 02-layout.patch && npm test
```

O patch cria 5 arquivos e não toca em nenhum existente:

| Arquivo | Conteúdo |
|---|---|
| `js/core/layout.js` | `posicionar`, `reorganizar`, `posicaoLivre` e as constantes |
| `js/core/layout-isotonica.js` | empilhamento 1D exato de uma coluna (helper) |
| `tests/core/layout.test.js` | 52 testes, grades à mão |
| `tests/core/layout-isotonica.test.js` | 11 testes do helper, com certificado de otimalidade |
| `tests/core/layout-propriedades.test.js` | 8 testes: 500 grades sorteadas, os 4 `.json` reais, desempenho |

## Decisões

Os números das respostas 1 a 10 são os da rodada de perguntas.

| ID | Decisão | Estado |
|---|---|---|
| T02-D1 | Passos fixos e parada antecipada. Constantes no topo: `ITERACOES_MAX = 500`, `LIMIAR_PARADA = 0.01`, `AMORTECIMENTO = 0.5`, `PESO_CENTRALIZACAO = 0.05`. | DECIDIDO (resp. 1) |
| T02-D2 | O empilhamento por coluna usa um solver exato (PAV, `layout-isotonica.js`) em vez de empurrões entre pares. A ordem dentro da coluna é a do JSON e nunca muda; só o `y` se move. Não há minimização de cruzamentos. Qualidade "bonita" fica para depois. | DECIDIDO (resp. 2); o solver é escolha técnica minha, ver nota 1 |
| T02-D3 | Folga horizontal borda a borda = `5·stub`; folga vertical = `2·stub`; `x` da coluna `c` = `c·(lado + 5·stub)`, com o período 1 em `x = 0`; `y` centrado em 0. | DECIDIDO (resp. 3) |
| T02-D4 | Coluna de período vazio é mantida: o `x` depende só do número do período. | DECIDIDO (resp. 4) |
| T02-D5 | Período `0` no grafo: a optativa/eletiva vai para a coluna logo à direita do seu último pré-requisito desenhado; fica na mesma coluna de um co-requisito desenhado (em qualquer direção); sem nenhum dos dois vai para a coluna `periodos` (a primeira depois da última). Pré-requisito fora do grafo não conta. Cadeias e `co` mútuo resolvem por ponto fixo. | PROPOSTA, ver nota 2 |
| T02-D6 | `co` entre colunas diferentes só atrai como vizinho comum (mesmo peso de `pre`). | DECIDIDO (resp. 6) |
| T02-D7 | Pares e cadeias de `co` na mesma coluna formam um bloco rígido (posições consecutivas, na ordem do JSON), e o bloco anda junto. A atração tem o mesmo peso de `pre`; não há força extra. | PROPOSTA, ver nota 3 |
| T02-D8 | `posicionar`: os fixos atraem os vizinhos novos e são obstáculos. O `x` de uma coluna com fixos é a mediana deles (no número par, a do meio de baixo). Fixo de outra coluna que invade a faixa horizontal também é obstáculo. | DECIDIDO (resp. 8) |
| T02-D9 | `posicaoLivre`: espiral de Arquimedes com passo `lado/4`; devolve o primeiro ponto livre (aproximação do mais próximo, com precisão de `lado/4`). A folga é `lado/4`, ver nota 4. | DECIDIDO (resp. 9), com a ressalva da nota 4 |
| T02-D10 | Tolerância (D24c): `noGrafo` ausente vale o padrão da spec na hora (obrigatória sim, optativa/eletiva não), sem gravar; `noGrafo` explícito sempre vale; só conta como posicionado quem tem `x` **e** `y` finitos. | DECIDIDO (resp. 10) |
| T02-D11 | Rede de segurança no fim: quem ainda sobrepõe algo já colocado vai para o ponto livre mais próximo. Só age com fixos em posições arbitrárias; na grade normal nunca age. A saída é arredondada em 2 casas. | PROPOSTA |
| T02-D12 | Em `posicionar`, os blocos livres são distribuídos entre os vãos que os fixos deixam na coluna uma só vez, no começo, de forma gulosa e em ordem. Em empate vence o vão de cima. | PROPOSTA |

**Nota 1 (solver).** O briefing descreve "colisão" e "atração"; o solver exato dá exatamente a semântica pedida (sem sobreposição, com folga) e a garantia por construção, sem tremer entre passos. Se preferir forças, só `layout-isotonica.js` muda.

**Nota 2 (resposta 5).** A resposta combinava "gosto do (b)" (coluna à direita da última) com "logo após os pré-requisitos, onde encaixar melhor". Interpretei assim: a coluna à direita é o ponto de partida e o ponto de chegada quando o pré-requisito está no último período; quando está antes, a optativa entra mais cedo. Se a intenção era a coluna única à direita para todas, basta fazer a coluna da optativa sempre valer `colunaFinal` em `calcularColunas`.

**Nota 3 (resposta 7).** A resposta dizia que `co` e `pre` podem ter a mesma atração, sem muita distinção. Mantive o mesmo peso, mas conservei a adjacência por construção, porque a spec §8.6 e o briefing exigem que o teste a verifique e uma força suave não a garante. Limite conhecido: se o parceiro de `co` for um nó **fixo**, o novo só é atraído por ele, sem garantia de adjacência.

**Nota 4 (folga de `posicaoLivre`).** O contrato passa só `lado`, então a folga ali é `lado/4`, que coincide com `2·stub` quando `LADO_NO = 128` e `STUB = 16`. Eu havia dito "a mesma folga do layout" sem notar isso; o valor coincide nos números de produção, mas não deriva de `stub`. Ver pedido de contrato.

## Verificações rodadas

- `npm test` no clone limpo de `8fb23c9`: **196 passam antes do patch; 267 passam depois** (71 novos, 0 falhas).
- `node --check` nos 5 arquivos novos.
- `git apply --check` e `git apply` no clone limpo.
- Conferência de caminhos do briefing §2: não imprime nada.
- O patch regenerado no clone é byte a byte igual ao entregue.
- Mutações: 46 mutantes aplicados ao código novo; **42 derrubados** pelos testes. Os 4 sobreviventes são equivalentes no resultado: o fixo voltar como `valor + desloc` em vez de `alvo` (só difere na última casa decimal), o amortecimento, a parada antecipada e a direção da varredura. Esses três últimos mudam a dinâmica, não o ponto de convergência, e nenhuma invariante os distingue. Na rodada inicial sobreviveram 10, e os testes foram reforçados (co declarado pela obrigatória, bloco com vizinho fixo, arredondamento, ordem no vão sem capacidade, mediana, direção da espiral, constantes).
- Grades reais (`matematica`, `fisica`, `quimica_bacharelado`, `quimica_licenciatura`): só as obrigatórias e depois todas as disciplinas no grafo; sem sobreposição, mesmo `x` por período, folga vertical, blocos `co` consecutivos.
- Inspeção visual (matplotlib, fora do patch) de Química Bacharelado: colunas alinhadas, pares `co` encostados, optativas sem pré-requisito empilhadas na última coluna.

**Desempenho** (Node v22.23.5, 10 grades sorteadas, `lado = 128`, `stub = 16`):

| Disciplinas no grafo | Mediana | Máximo |
|---|---|---|
| 85 | 3,2 ms | 42,8 ms (inclui a primeira chamada, com JIT) |
| 400 | 24,9 ms | 33,6 ms |

Varreduras até a parada nos 8 casos reais (4 cursos, só obrigatórias e todas): de 50 a 248, de um teto de 500. A convergência é monótona e lenta (≈3% por varredura em Matemática e Física).

## Verificações não rodadas

- Integração com `prepararGrade`, Reorganizar e Optativas (trilhas 03, 04, 09, 10, 12): dependem de código de outras trilhas.
- Qualquer coisa em navegador: não aplicável, trilha sem UI.

## Pedidos de contrato

1. **(opcional, baixa prioridade)** `posicaoLivre(grade, ponto, { lado, stub? })`: aceitar `stub` opcional para a folga ser `2·stub`, como no layout. Hoje é `lado/4` e, com os valores de produção, dá o mesmo número. Quem chama não precisa mudar nada se o pedido não for aceito.

Nenhum outro: tudo o que usei veio do contrato `[layout]`; não importei módulo de outra trilha e só uso o formato de `grade.disciplinas` do commit-base.

## Defeitos achados em arquivos existentes

Nenhum. Único ponto de atenção: o commit-base citado no briefing (`d49a95a`) difere do anexo (`8fb23c9`); só `vibe/` muda entre eles.

## Limitações conhecidas (candidatas a refinamento, spec §11)

- A ordem dentro da coluna é a do JSON, sem minimizar cruzamentos de arestas; o usuário reajusta à mão.
- Optativas e eletivas sem pré-requisito desenhado se empilham todas na coluna final: com ~47 nós ela fica bem alta (≈7 000 de altura).
- Com fixos no meio, as atribuições aos vãos são gulosas: um conjunto de livres pode ficar todo de um lado de um fixo (empate vai para cima).
- Parceiro `co` fixo: sem garantia de adjacência (nota 3).
- `reorganizar` ignora `view.arestas`; roteamento é de outra trilha.
