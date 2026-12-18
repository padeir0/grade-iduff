# Trilha 09 (editar): relatório

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE.** Núcleo, UI, CSS e testes unitários entregues. A verificação interativa depende das trilhas 05, 06 e 10 e deve ser feita na integração.

**Commit-base:** `8ca2fe6` (HEAD limpo do `grades.tar` fornecido pelo autor, que prevalece sobre `d49a95a` citado no briefing).

## Entregue

| Arquivo | Função |
|---|---|
| `js/core/edicao.js` | Mutadores de rascunho, validação do aluno, cor, posição, reorganização, dependentes desenhados e seleção de contatos sobrepostos. |
| `js/ui/aba-editar.js` | Aba, modo Editar, ferramentas do grafo, checkbox, alças de quinas e contatos, confirmação do Reorganizar e seletor de contatos. |
| `js/ui/editar-gestos.js` | Sessões de Pointer Events, captura estável, limiar de arrasto, toque longo, cancelamento e agrupamento do histórico. |
| `js/ui/editar-popover.js` | Formulário do aluno e cor, validação no próprio popover, remoção com aviso, salvar/cancelar. |
| `js/ui/editar-dom.js` | Construtores DOM pequenos, sem HTML oriundo de JSON. |
| `css/aba-editar.css` | Alças e checkbox com área de toque de 44 px, formulário responsivo e tema da casca com fallbacks. |
| `tests/core/edicao.test.js` | 13 testes de edição, sem imports de outras trilhas em andamento. |

Todos os sete arquivos são novos. O patch não altera arquivos existentes nem inclui relatório, binários, dependências, scripts de apoio ou arquivos de outras trilhas.

## Decisões

| Id | Estado | Decisão |
|---|---|---|
| T09-D1 | DECIDIDO | Marcar concluída, pelo checkbox ou pelo popover, implica desmarcar `cursando`. Desmarcar concluída não passa a marcar cursando. |
| T09-D2 | DECIDIDO | Se as notas existentes não permitem conclusão, recusar o checkbox com aviso. Nenhuma nota é modificada; nenhuma entrada de histórico é criada. |
| T09-D3 | DECIDIDO | Permitir remover obrigatória com dependentes desenhados, mediante confirmação que informa a quantidade de descendentes transitivos ainda no grafo. Delegar a remoção a `removerDoGrafo`; requisitos e dados continuam intactos. |
| T09-D4 | DECIDIDO | Preservar a cor importada fora da paleta como opção do seletor de cor. O aluno pode substituí-la por uma cor da paleta. |
| T09-D5 | DECIDIDO | Havendo vários contatos dentro do alvo tocado, apresentar um seletor de arestas. O usuário pode escolher e destacar uma alça para arrastar ou trocar sua face por um dos quatro botões. |
| T09-D6 | DECIDIDO (briefing/spec) | Média ou VS vazia vira `null`; movimento livre do nó (sem colisão nem layout durante o arrasto); quinas manuais permanecem em coordenadas de mundo. |
| T09-D7 | PROPOSTA | Campos de texto para notas aceitam vírgula ou ponto decimal; rejeitam expoente/hexadecimal/texto e delegam a faixa e relações de notas a `validarAluno`. Campo de dificuldade vazio vira `null`. Campos omitidos preservam os dados anteriores. |
| T09-D8 | PROPOSTA | Captura do ponteiro na raiz estável do grafo, não na alça que será destruída a cada redesenho. O gesto abre ao ultrapassar o limiar, exceto criação de quina (abre no pointerdown). Cancelamento do ponteiro, perda de captura, segundo dedo, perda de foco ou troca de aba cancela a edição pendente. |
| T09-D9 | PROPOSTA | Preservar o deslocamento inicial de arrasto dos nós e quinas, evitando salto no início. Cancelar o toque longo assim que o movimento passar do limiar do arrasto compartilhado, evitando mover e excluir simultaneamente. |
| T09-D10 | PROPOSTA | Checkbox nativo com rótulo acessível e foco recuperado após redesenho. Contato oferece troca de face também por botões; quina focada aceita Delete/Backspace como alternativa à remoção secundária. |
| T09-D11 | PROPOSTA | Fechar popover se a grade sofrer outra alteração. Confirmação assíncrona de remoção/reorganização não age sobre uma grade ou ativação da aba diferentes daquelas para as quais foi pedida. Reorganizar mantém o viewport. |

## API do núcleo

Os mutadores operam somente sobre o rascunho recebido. A validação precede as escritas; o store é chamado pela UI e responde pelo histórico/persistência.

- `marcarConcluida(grade, codigo, concluida)` e `salvarAluno(grade, codigo, campos)` devolvem `{ ok, erros }`; em erro não alteram a disciplina. A UI lança dentro de `estado.aplicar` para descartar a transação.
- `definirCor(grade, codigo, cor, { normalizarCor })` — normalizador injetado (trilha 04).
- `moverNo(grade, codigo, { x, y })` — posição finita; não toca em rotas nem dados do aluno.
- `aplicarReorganizacao(grade, posicoes, { completarArestas })` — recebe `Map` do layout, valida posições primeiro, grava centros e solicita `{ refazer: true }` ao roteador.
- `dependentesDesenhados(grade, codigo)` — lista de descendentes de pré-requisito presentes no grafo, sem co-requisitos.
- `contatosNoAlvo(contatos, ponto, zoom, tamanho = 44)` — seleção pura de todos os contatos atingidos pela área de toque quadrada, compensada pelo zoom. A UI recebe as posições originais das rotas; nenhum cálculo novo de roteamento.

Âncoras exigidas: `btn-reorganizar`, `popover-edicao`, `ed-concluida` (+ `data-codigo`), `ed-quina` e `ed-contato` (+ identificadores de filho/mãe, índice/ponta). Seletor de contatos: `ed-seletor-contato`. Inputs do popover têm `name` correspondente ao campo.

## Verificações rodadas

Ambiente: Node **24.24.0** (>= 20), sem instalar dependências.

- `npm test` na árvore de trabalho: **476/476** aprovados, incluindo 13 testes novos.
- `node --check` em todos os 46 arquivos `.js`/`.mjs`: sem falhas.
- Conferência dos caminhos pela expressão do briefing §2: nenhuma saída; `git diff --check HEAD`: sem problemas.
- Mutações isoladas em `edicao.js`, com restauração do código original: **15/15 derrubadas** pelos testes. Conferidas: cursando, atomicidade, nota vazia, vírgula decimal, hex, omissão da validação, alteração de nota no atalho, cor, coordenada, posição inválida, ordem da reorganização, refazer rotas, filtro de dependentes, zoom e borda do alvo.
- Clone independente e limpo de `8ca2fe6`: `git apply --check`, `git apply` do patch final, `npm test`: **476/476**, e `node --check` nos 46 arquivos `.js`/`.mjs`: sem falhas.

**Não rodadas:** navegador/DOM real, simulação de Pointer Events, CDNs, testes em Node 20/22, integração real com `grafo.js`, casca, `nografo.js` ou tutorial. A validação sintática não resolve imports de módulos de trilhas não anexadas.

## Pedidos de contrato / pontos para a integração (trilha 12)

1. **Pinça iniciada sobre um elemento editável (trilha 05):** o contrato de `definirModo` transfere o ponteiro ao modo quando este assume o gesto e exclui de tratamento os alvos de `ferramentas`. A trilha 09 cancela o gesto quando detecta um segundo dedo no grafo, mas o contrato não expressa como entregar o primeiro ponteiro de volta ao renderizador para que possa reconhecer a pinça iniciada sobre um nó ou alça. Conferir essa transição na integração e, se necessário, acordar um mecanismo explícito de transferência/coordenação; não implementei viewport alternativo nem usei API privada. Pinça e pan iniciados no fundo seguem sob responsabilidade da trilha 05.
2. **Rolagem do popover no celular (trilhas 05/06):** o formulário tem altura limitada e rolagem interna; a casca deve garantir que o popover em `camadas.tela` possa receber rolagem por toque apesar do `touch-action:none` previsto para o grafo. Verificar também a interação de fechar por clique fora com a caixa de confirmação.
3. **Controles densos:** todos os alvos individuais são de 44 px em tela. O seletor resolve contatos sobrepostos; em zoom muito pequeno, quinas, checkboxes e contatos de nós próximos ainda podem se sobrepor. Recomenda-se ampliar a região antes de editar alças nessas condições. Verificar empilhamento e alcance no celular.
4. **Recomendação solicitada pelo autor:** após remover uma disciplina obrigatória, mostrar uma exclamação “!” nos nós dependentes desenhados (idealmente com rótulo acessível, explicando que há requisito fora do grafo). É um indicador derivado dos requisitos e de `view.noGrafo`, não um novo campo do JSON. A trilha 05/12 pode decidir se mostra apenas dependentes diretos ou também transitivos. Não implementado nesta trilha para não modificar o renderizador nem duplicar a semântica do grafo; undo/refazer deve refletir o aviso automaticamente.

## Defeitos em arquivos existentes

Nenhum observado no código-base utilizado. As limitações descritas nos relatórios de rota sobre voltas/desvios e quinas manuais fixas continuam aplicáveis; esta trilha chama a API de rota, sem reimplementar a geometria.

## Checklist manual (após integrar as trilhas 05, 06 e 10)

- [ ] Abrir Editar com/sem grade; trocar de aba e conferir remoção dos controles, fechamento do popover e comportamento correto da nova aba.
- [ ] Arrastar nó em diferentes zooms, inclusive sobre outro; não saltar no pointerdown. Arestas automáticas acompanham; quinas manuais ficam fixas e a rota mantém I1–I3. Clique simples abre o popover.
- [ ] Clicar em aresta automática/manual cria uma quina projetada (sem mudança de geometria inicial). No mesmo gesto arrastar, soltar, desfazer uma vez; conferir também co mútuo.
- [ ] Arrastar quina existente; remover com botão direito ou toque longo; confirmar que o último deixa lista vazia. Arrasto curto não aciona toque longo simultaneamente.
- [ ] Arrastar contatos de mãe e filho pelas quatro faces; só a ponta escolhida muda. Nas faces ambíguas, escolher a aresta e arrastar a destacada ou usar o botão de face. Verificar alças sobrepostas e alcance no celular.
- [ ] Marcar e desmarcar checkboxes em sequência; validar foco/rótulo, preservação de média/VS/dificuldade e encerramento de cursando quando concluir. Nota insuficiente gera aviso e mantém status/estado.
- [ ] Salvar média (vírgula/ponto; vazio), VS, dificuldade e cor; cor importada fora da paleta permanece selecionável. Dados inválidos deixam o popover aberto com erro, sem alteração do estado; Cancelar, Esc, clique fora e troca de aba descartam mudanças locais. Ctrl+Z em texto é nativo.
- [ ] Remover obrigatória com dependentes: recusar e aprovar a confirmação. Ao aprovar, some nó e arestas, requisitos permanecem, disciplina aparece em Optativas e pode voltar. Testar também optativa/eletiva desenhada.
- [ ] Reorganizar: cancelar preserva tudo; aprovar reorganiza todos os nós desenhados e descarta faces/quinas manuais. Uma única entrada.
- [ ] Para cada edição, confirmar uma entrada de histórico por ação, inclusive criar+arrastar; Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z e mini-barra. Recarregar e confirmar persistência apenas da edição concluída.
- [ ] Cancelar arrasto com pointercancel/perda de captura/troca de aba sem criar histórico. Segundo dedo cancela edição em andamento; verificar pinça iniciada no fundo e sobre elementos editáveis, conforme pedido de contrato.
- [ ] Celular: alvos de 44 px, toque simples, toque longo, pan/zoom, rolagem e posicionamento do popover; sem dependência de hover ou teclado. Verificar especialmente zoom pequeno, confirmação e seletor.
- [ ] Importar nome/código com markup textual válido e verificar que o texto é exibido literalmente (sem injeção HTML).

## Fora de escopo

Busca, Semestre, Previsão, atividades complementares, alterações do schema, tema escuro, novas dependências, build, alterações nas trilhas 01–08/10–12 e indicador “!” (recomendação acima). Não há código provisório das trilhas ausentes.

## Como aplicar

```sh
git apply 09-editar.patch && npm test
```

Sugestão de commit: `implementa a aba editar com manipulação de nós, quinas e contatos, edição validada do aluno e reorganização transacional`.
