# Trilha 10 — Aba Optativas e `core/nografo.js`

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE** (interface ainda não exercitada no navegador).

**Commit-base:** `8ca2fe644105604063ca51f34fb28cd403593e2c`, árvore inicialmente limpa. Usei o commit-base informado pelo autor para esta rodada, já com as trilhas 01–04, em vez do `d49a95a` histórico do briefing. O patch só acrescenta os cinco arquivos abaixo, todos autorizados pela §2.

## Entregue

| Arquivo | Responsabilidade |
|---|---|
| `js/core/nografo.js` | Listagem pura; adicionar e remover no rascunho; dependências geométricas injetadas |
| `js/ui/aba-optativas.js` | Seções, botão, aviso de pré-requisitos, estado e modo fixo |
| `js/ui/optativas-arrasto.js` | Pointer Events, captura, fantasma, validação da soltura e cancelamento |
| `css/aba-optativas.css` | Estilo retrô via tokens da casca, rolagem e alvos de toque |
| `tests/core/nografo.test.js` | 14 testes de núcleo usando doubles e o schema real |

O módulo `nografo.js` exporta exatamente as três funções do contrato. A aba exporta `criarAba(app)` com `id: "optativas"`, título "Optativas", painel e ganchos de ativação/desativação. O botão e a lista possuem os `data-ui` contratados; o botão tem `data-codigo`. Cada entrada usa uma única chamada de `estado.aplicar("Adicionar ao grafo", …)`. Conteúdo do JSON é inserido por `textContent`, não por HTML.

## Decisões da trilha

| ID | Estado | Decisão |
|---|---|---|
| T10-D1 | DECIDIDO | Exibir cartão fantasma no arrasto. |
| T10-D2 | DECIDIDO | Cancelar o arrasto quando soltado sobre o menu ou fora do grafo visível, sem entrada no histórico. |
| T10-D3 | DECIDIDO | Avisar sobre pré-requisitos fora do grafo, sem bloquear a adição. |
| T10-D4 | DECIDIDO | Alça de arrasto de 44 px em cada item para toque, mantendo a rolagem natural pelo restante do item; mouse pode arrastar o cartão, exceto o botão. |
| T10-D5 | DECIDIDO (contrato) | Ordenação das três seções por nome sem acentos, depois código. |
| T10-D6 | PROPOSTA | Colação pt-BR em sensibilidade primária (também ignora caixa), código em ordem lexicográfica; limiar de arrasto de 4 px; cancelar por segundo ponteiro, Escape, perda de captura, perda de foco ou desativação da aba. |
| T10-D7 | PROPOSTA | O aviso aparece com `!` junto ao item da lista e, depois de adicioná-lo, como aviso discreto da casca que informa os códigos dos pré-requisitos faltantes. Ícone persistente no nó fica como recomendação de integração; não se altera o grafo de outra trilha. |
| T10-D8 | PROPOSTA | Código desconhecido lança `TypeError`; adicionar disciplina já presente é no-op no núcleo, e a UI evita chamar aplicar nesse caso. Remover disciplina já fora limpa eventuais metadados de posição/arestas e pode ser repetido. |
| T10-D9 | PROPOSTA | Não reconstruir a aba oculta em notificações de gesto do modo Editar; ao ativá-la, sempre reconstruir com a grade corrente. Ignorar notificações de persistência, que não alteram a lista. |

## Verificações rodadas

Ambiente: Node `v24.24.0`, npm `11.21.3`. Não executei Node 20 ou 22.

- `node --test tests/core/nografo.test.js`: **14/14**. Inclui ordenação/seções, D24, posição, cor, arestas de entrada e de saída (pré e co), pré-requisito que entra posteriormente, preservação de cor e dados, limpeza de rotas, remoção/readição, posição antiga, round-trip real `validarGrade(serializar(...))`, casos idempotentes e código inexistente.
- `npm test` na árvore de trabalho final: **477/477**, zero falhas (14 novos).
- `node --check` em todos os **44** arquivos `.js`/`.mjs` do repositório final: sem erros de sintaxe.
- Mutações em `nografo.js`: **21/21 detectadas** pelos testes finais. Na primeira rodada, a mutação que distinguia acentos sobreviveu; a fixture foi reforçada para inverter a ordem dos nomes acentuados e seus códigos. O código original foi restaurado após cada rodada. O script de mutação não integra o patch.
- `git diff --check HEAD`: sem erros. A conferência de caminhos da §2 não imprimiu nada; `git diff --name-status HEAD` mostrou exclusivamente cinco adições.
- Clone novo, árvore limpa, checkout de `8ca2fe6`: `git apply --check`, `git apply`, `npm test` (**477/477**) e `node --check` nos **44** JS/MJS passaram. O diff binário reconstruído após a aplicação ficou idêntico ao arquivo entregue.

**Não rodado:** navegador, DOM, CSS visual, mouse/toque real, teste de integração das abas com as trilhas 05–09/11, CDN e smoke test com as implementações reais de layout/rota/estado na UI. O núcleo foi testado isoladamente conforme o briefing. Não se conclui que o histórico, o arrasto ou os avisos da casca funcionam na UI até a verificação manual.

## Pedidos de contrato e observações para integração

- Nenhum pedido de alteração obrigatório nos contratos atuais; foram usados `grafo.areaVisivel`, `grafo.telaParaMundo`, `grafo.elemento`, `estado.aplicar`, `estado.aoMudar` e `mensagens.discreto`.
- **Recomendação (trilhas 05/12):** se o autor quiser um `!` persistente sobre cada nó desenhado que depende de pré-requisito fora do grafo, renderizá-lo no módulo dono do grafo (indicador derivado de `pre` e `view.noGrafo`, sem novo campo no JSON e sem confundir presença visual com conclusão acadêmica). Esta trilha já oferece a notificação de adição e o aviso na lista.
- **Caso-limite conhecido dos módulos existentes, não corrigido:** D33 e T01-D10 permitem conservar posição/arestas importadas em disciplinas com `noGrafo=false`; `completarArestas` olha as posições e, por contrato, pode armazenar uma entrada de rota quando ambas as pontas têm posição, mesmo se uma estiver fora do grafo. `calcularRotas` não a desenha enquanto uma ponta estiver oculta. A operação normal de remover elimina essa posição e todas as entradas incidentes; readicionar recalcula as faces de rotas removidas. Os testes de entrada/saída usam doubles e cobrem as arestas visíveis, não a peculiaridade de metadados dormentes dos importados. Não alterei o schema nem o roteador. A avaliação de eventual harmonização deste caso-limite cabe à integração.
- Nenhum outro defeito identificado nos arquivos existentes examinados.

## Checklist manual (trilhas UI integradas)

- [ ] Sem grade: texto amigável; com grade: três seções corretas, ordenadas, com nome, código e CH.
- [ ] Seção sem itens exibe texto correspondente; nomes contendo HTML aparecem como texto.
- [ ] Botão "Adicionar ao grafo" põe a disciplina no centro da área visível (ou no ponto livre próximo), não no centro sob o menu. A disciplina some da lista e o grafo continua no modo fixo.
- [ ] Arestas automáticas de pré/co são visíveis quando ambas as pontas estão desenhadas, inclusive nas disciplinas já presentes que a exigem.
- [ ] Se pré-requisito não estiver no grafo, consta aviso no item; a inclusão não é bloqueada, aparece aviso discreto e a aresta só se torna visível quando a outra ponta entra.
- [ ] Com mouse, arrastar item de lista até o grafo; o fantasma acompanha o ponteiro e a posição usa as coordenadas de mundo do ponto de soltura (sem sobreposição dos nós existentes).
- [ ] No celular, rolar a lista tocando o corpo do item, arrastar pela alça de pelo menos 44 px e adicionar pelo botão de pelo menos 44 px. Conferir em tela estreita e com menu redimensionado; verificar que a lista não cria rolagem horizontal.
- [ ] Soltar sobre o menu ou fora da área visível, cancelar com Escape, segundo toque, perda de captura ou troca de aba: nenhum nó nem fantasma abandonado; nenhuma entrada de histórico.
- [ ] Ctrl/Cmd+Z após adicionar desfaz em uma ação; refazer restaura. Importar/limpar atualiza a lista.
- [ ] Remover obrigatória na aba Editar: aparece em "Removidas do grafo"; readicionar em outro ponto restaura rotas automáticas, conserva cor e dados do aluno e não restaura posição antiga.
- [ ] Pan/zoom permanece funcional; não há interferência com os gestos do grafo; verificar foco do botão e leitura do aviso.

## Fora de escopo

Busca/filtro, aba Semestre, Previsão, tema escuro, atividades complementares, alterações da casca/renderizador/schema, novas dependências, build e TypeScript. Nenhum arquivo existente foi editado.

## Como aplicar

Na raiz do repositório:

```sh
git apply --check 10-optativas.patch
git apply 10-optativas.patch && npm test
```

Sugestão de commit:

> adiciona a aba de optativas com arrasto por pointer events e inclusão pelo centro da área visível, operações de entrada e saída do grafo e testes de preservação dos dados acadêmicos e das rotas
