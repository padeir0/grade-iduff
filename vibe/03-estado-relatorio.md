# Relatório da trilha 03 — `estado` (store, histórico, persistência)

**Estado: CONCLUÍDA.** (Trilha de `core/`, sem UI: não há checklist manual. O que não pôde ser rodado está em "Verificações não rodadas".)

Commit-base usado: `8fb23c9` (indicação do usuário). Ele difere de `d49a95a` (citado no briefing) só em `vibe/`; como o patch só cria arquivos, aplica e passa nos dois (validado nos dois).

## Como aplicar

```
git apply 03-estado.patch && npm test
```

O patch cria 10 arquivos (+2703 linhas, sem binários, sem edição de arquivo existente):

| Arquivo | Papel |
|---|---|
| `js/core/estado.js` | `criarEstado` e a API do contrato; reexporta os adaptadores |
| `js/core/historico.js` | pilhas de desfazer/refazer (puro, interno) |
| `js/core/estado-copia.js` | `clonar` (cópia profunda de JSON) e `congelarProfundo` |
| `js/core/estado-adaptadores.js` | `adaptadorLocalStorage`, `adaptadorMemoria`, `ErroSemArmazenamento` |
| `tests/core/historico.test.js` (11) | histórico + propriedade contra modelo lista+cursor |
| `tests/core/estado.test.js` (59) | carregar/abrir/limpar/aplicar/desfazer/gravação/persistência/notificações/round-trip + propriedade |
| `tests/core/estado-gesto.test.js` (22) | gestos |
| `tests/core/estado-copia.test.js` (11) | cópia e congelamento |
| `tests/core/estado-adaptadores.test.js` (11) | adaptadores |
| `tests/core/estado-dados.test.js` (12) | as 4 grades reais, com ementas |

## Verificações rodadas

- `npm test` num **clone limpo** de `8fb23c9` com o patch aplicado: **322 de 322** (196 da base + 126 novos). Mesmo resultado num clone limpo de `d49a95a`.
- `git apply --check` ok nos dois clones; conferência de caminhos do §2 do briefing: nenhum arquivo fora da trilha.
- `node --check` em todos os `.js` (25 arquivos): 0 falhas.
- **Mutações**: 68 mutações no código novo (cópia ausente, notificação com origem errada, gravação omitida, histórico sem limite, etc.), cada uma rodando as 6 suítes da trilha: **68 derrubadas, 0 sobreviventes**. Duas sobreviveram na primeira rodada (o teste de ciclo aceitava qualquer `RangeError`, inclusive o estouro de pilha do motor; e `gravarAgora` sem grade não conferia `persistencia`); os testes foram reforçados e a rodada foi refeita.
- Um teste usa o relógio real (padrões `setTimeout`/`clearTimeout`), por polling; um mutante que torna o `agendar` padrão inerte o derruba.

## Verificações não rodadas

- Navegador: `localStorage` real (inclui modo privado, cota, bloqueio de cookies) e `pagehide`. Os adaptadores são testados com `Storage` falso; `SecurityError` e cota são simulados.
- Integração com as UIs e com `preparar`/`prepararGrade` reais (outras trilhas, ausentes aqui): o `estado` foi testado com `preparar` falso.

## Peso (medido; Node/V8 neste contêiner, mediana)

Grades reais com as ementas aplicadas e uma "preparação" sintética no pior caso (todas as disciplinas no grafo, com `x`, `y`, `color` e uma aresta por requisito). Navegadores móveis podem ser várias vezes mais lentos; ainda assim, as operações abaixo ficam muito longe de um quadro de 16 ms.

- **Tamanho do JSON: 162–182 KiB** (68 a 85 disciplinas), ou seja, **cerca do dobro da estimativa da spec (80–100 KB)**, por causa das ementas. Continua longe da cota do `localStorage` (~5 MB).
- Por grade de 85 disciplinas (`quimica_bacharelado`, 178,5 KiB):

| Operação | Tempo |
|---|---|
| `serializar` | 0,51 ms |
| `aplicar` (cópia + mutador + congelar) | 0,13 ms (0,08 ms sem congelar) |
| `clonar` (nossa) / `structuredClone` / JSON ida-e-volta | 0,07 / 0,21 / 0,37 ms |
| gravação completa (`serializar` + escrever) | ≈ 0,6 ms |
| `validarGrade` (carga, `carregarSalvo`) | 0,6 ms |
| `gesto.atualizar` (fora o mutador), `desfazer`, `refazer` | < 1 µs |

- Memória do histórico: cada instantâneo custa **≈ 45 KiB** (100 instantâneos ≈ 4,4 MiB), contra ≈ 174 KiB (≈ 17 MiB) se as strings fossem copiadas com `structuredClone`. O ganho vem de a cópia compartilhar as strings (imutáveis), que são a maior parte do peso.

## Decisões

Estado: **DECIDIDO** = o usuário respondeu; **PROPOSTA** = escolha minha dentro do que o contrato deixa aberto (o autor muda numa linha).

| Id | Estado | Decisão |
|---|---|---|
| T03-D1 | DECIDIDO | Com gesto aberto, `desfazer`/`refazer`/`aplicar` lançam `Error`; `abrir`/`limpar`/`carregarSalvo` **cancelam** o gesto (sem evento de gesto; o handle fica inerte: `atualizar`/`concluir` lançam, `cancelar` é no-op). Getter novo `estado.emGesto`. `gravarAgora` grava sempre a grade **confirmada**, nunca o rascunho. |
| T03-D2 | DECIDIDO | `abrir` **copia** a grade recebida; toda grade que vira atual é **deep-frozen** por padrão (mutar fora de `aplicar`/gesto lança `TypeError`). Parâmetro opcional `congelar = true` (aditivo ao contrato) para desligar. |
| T03-D3 | DECIDIDO | `concluir` e `cancelar` notificam `{origem:"gesto"}`; todo evento de gesto traz o campo extra `fase`: `"andamento" \| "concluido" \| "cancelado"` (só eventos de gesto têm `fase`). Iniciar o gesto não notifica. |
| T03-D4 | PROPOSTA | Mutador que lança (ou é assíncrono) em `gesto.atualizar` **cancela o gesto inteiro** e a exceção sobe: dá a mesma garantia de `aplicar` ("exceção ⇒ nada muda"); o rascunho vivo ficaria pela metade. |
| T03-D5 | PROPOSTA | Cópia própria (`estado-copia.js`) em vez de `structuredClone`/JSON: compartilha strings (ver Peso) e **lança** diante de não-JSON (função, `Map`, classe) ou ciclo (`RangeError`, com mensagem). Trata a chave `__proto__` de um JSON não confiável. |
| T03-D6 | DECIDIDO | `atrasoGravacaoMs = 300` (padrão do contrato); `<= 0` grava na hora (síncrono). Debounce *trailing*, sem teto máximo. |
| T03-D7 | PROPOSTA | `aplicar` com mutador que não altera nada **cria entrada** mesmo assim (contrato literal: "sucesso = 1 entrada"); sem comparar grades. |
| T03-D8 | DECIDIDO | `persistencia.semArmazenamento` vem de `ErroSemArmazenamento` (`adaptadorLocalStorage(null)` ou `SecurityError`; qualquer adaptador pode sinalizar com a propriedade `semArmazenamento`). Notifica `"persistencia"` **só em transição** (ok→falha, falha→ok, erro diferente). `persistencia` é um objeto novo e congelado a cada mudança; `erro` é o objeto lançado. |
| T03-D9 | PROPOSTA | Ouvinte de `aoMudar` que lança não impede os outros nem desfaz a ação; o erro é relançado depois por `agendar(fn, 0)` (aparece no console). Eventos são congelados. `aoMudar` não chama o `cb` ao assinar. |
| T03-D10 | DECIDIDO | `carregarSalvo`: `"vazio"` (null/""), `"aberta"`, `"invalida"` (mensagens = fatais), `"erro"` (leitura que lança, não-texto, `preparar` que lança ou devolve lixo). Em `"aberta"`, `mensagens` = descartes e o campo extra `studentDescartado`. **Não agenda gravação** em `"aberta"`. Cancela gravação pendente. Só `"aberta"` deixa grade; os outros esvaziam o estado e zeram o histórico. |
| T03-D11 | DECIDIDO | **Limitação aceita:** depois de `"invalida"`, a próxima gravação sobrescreve o texto inválido da chave (a spec só proíbe apagá-lo automaticamente). Sem backup (exigiria método novo no adaptador e chave nova no `localStorage`). |
| T03-D12 | PROPOSTA | `adaptadorLocalStorage` recusa chave que não comece com `grade:` (origem compartilhada com outros projetos). `adaptadorMemoria.escrever` recusa não-texto. |
| T03-D13 | PROPOSTA | Mutador assíncrono (devolve `Promise`) em `aplicar` é recusado com `TypeError`. Rótulo vazio ou não-texto: `TypeError`. `aplicar`/`iniciarGesto` sem grade aberta: `Error`. |
| T03-D14 | PROPOSTA | `podeDesfazer`/`podeRefazer`/rótulos refletem só o histórico (não o gesto), para não mudarem sem notificação quando um gesto começa; `desfazer`/`refazer` lançam durante o gesto (a UI checa `estado.emGesto`). |

## Pedidos de contrato (para as outras trilhas e para a consolidação da 12)

1. **06 casca:** chamar `estado.gravarAgora()` em `pagehide` e `visibilitychange` (`hidden`): o debounce não tem teto e o temporizador pode não disparar ao fechar a aba.
2. **06 casca:** quando `window.localStorage` lançar ou não existir, passar `adaptadorLocalStorage(null)` (e não `adaptadorMemoria`) ao `criarEstado`: assim `estado.persistencia.semArmazenamento` fica `true` e o aviso único sai da notificação `"persistencia"`. Com `adaptadorMemoria` o estado acha que grava (`ok: true`).
3. **05 grafo, 08, 09 e a casca:** em eventos `origem:"gesto"`, ler `fase`: `"andamento"` = redesenho leve (o `grade` do evento é o rascunho vivo, mesmo objeto durante todo o gesto); `"concluido"`/`"cancelado"` = redesenho completo e atualizar `podeDesfazer`. O contrato só previa evento em `atualizar`.
4. **Todas as UIs:** `estado.grade` vem **congelada** por padrão. Nada de mutar a grade nem de `.sort()`/`.push()` in-place em listas dela (copie antes). Isso já era regra do contrato; agora lança `TypeError`. Se aparecer em testes manuais, `criarEstado({ congelar: false })` serve de diagnóstico, mas o bug está em quem mutou.
5. **Todas as UIs:** o atalho Ctrl+Z/Ctrl+Y deve checar `!estado.emGesto` antes de `desfazer`/`refazer`.
6. **05 grafo:** a identidade dos objetos de disciplina **muda a cada `aplicar`/gesto concluído** (cópia profunda do rascunho). O redesenho incremental deve comparar por valor (posição, cor), não por `===` do objeto da disciplina. Durante um gesto, a identidade da grade é estável.
7. **Quem chama `abrir(grade)`:** o `estado.grade` resultante **não é** `===` ao argumento (é cópia). Reler `estado.grade` depois de abrir.
8. **06/07:** `carregarSalvo` devolve `{ situacao, mensagens, studentDescartado }`; `studentDescartado` é o aviso "em estilo de erro" da spec §3.6.
9. **11 tutorial:** usar `adaptadorMemoria()` num `criarEstado` próprio; nada toca `grade:v1`.

## Defeitos achados em arquivos existentes

Nenhum. Observação (não é defeito): a estimativa de 80–100 KB por grade na spec está subestimada; o real é 162–182 KiB com ementas.

## Fora de escopo (não feito)

Backup do texto inválido (T03-D11), persistência do histórico, teto máximo no debounce, integração com o `preparar` real.
