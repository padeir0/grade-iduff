# Trilha 12 — integração, celular e documentação

**Estado:** CONCLUÍDA COM VERIFICAÇÃO PENDENTE (Etapa 12); documentação/checkpoint da Etapa 14 CONCLUÍDA. A Fase 1 depende de repetir os testes manuais sobre o patch.

**Base:** 6b78b6047327cdf2678599e97bd504c0ee08638a, master no anexo grades.tar; árvore Git limpa com as onze trilhas aplicadas. Spec, dados, HTML, package.json, ignore.old e non-vibe preservados. Nenhuma dependência ou campo de schema novo.

## 1. Escopo, triagem e decisões

O autor testou a base anterior ao patch em Chrome no notebook e Moto G8 Plus, com funcionamento geral satisfatório e ressalvas. Isso não comprova todos os critérios individualmente nem esta entrega.

| Categoria | Pedido | Resultado |
|---|---|---|
| Fix | 1.1 contatos próximos | Passo nominal 2 → 8 no mundo, reduzido automaticamente em faces lotadas para permanecer na face. |
| Fix | 1.2 checkbox externo/grande | Canto superior direito dentro do nó; alvo adaptativo. |
| Fix | 1.3 tutorial 4/5 | Scroll programático dos painéis; recorte desconta ancestrais com overflow. |
| Fix | 1.4 contatos bloqueiam clique distante | Alvos limitados pelo tamanho do nó; seletor usa largura real. |
| Fix | 1.5 / resposta 7 | ! para dependentes diretos/transitivos de pré-requisito oculto, com legenda, derivado sem campo novo. |
| New-feature | 1.6 snap-to-grid, períodos adicionais | NF1 planejada, não implementada. |
| New-feature | 1.7 expandir/contrair distribuição | NF2 planejada, não implementada. |
| New-feature | 1.8 Clippy | NF3 planejada; imagem fornecida pelo autor e autorizada para uso. Sem arte feita ou copiada. |
| Fix | 1.9 X no menu da disciplina | X de 44 px, na casca compartilhada. |
| New-feature | 1.10 simulação período por período | NF4 planejada: mudança substancial de algoritmo, não mero ajuste local. |
| Fix | respostas 2–10 | Zoom nativo fora do canvas, serialização período 0 no fim, stub opcional, rotas ocultas, pinça/scroll, indicador transitivo, popovers reais, remoção compartilhada, auditoria estado/preparação. Propostas preservadas; spec intacta. |

O plano separado vibe/13-new-features.md inclui perguntas, implementação sugerida, dependências e testes para as quatro melhorias. Está no patch e é entregue isoladamente.

**Escolhas técnicas não determinadas pelo autor:** passo nominal 8, margem 8, teto de alvo de mouse 18 px (checkbox 20), toque até 44 px; limites de mundo 32/30 e mínimo de tela 7 px; valores provisórios para revisão visual. Em zoom distante os alvos de edição NÃO têm sempre 44 px, compromisso solicitado para liberar o centro do nó pequeno. Contatos densos ainda podem sobrepor-se; seletor existente permanece e aproximar ajuda. A posição do marcador no cabeçalho e o X em barra própria também foram escolhas minhas.

## 2. Auditoria dos contratos e pedidos

"Conferido" significa inspeção estática ou teste de núcleo, não navegador real.

| Origem | Pedido / ponto | Ação e evidência |
|---|---|---|
| 01 | Rota, faces, chaveAresta, co mútuo, I1–I3, quinas e pontos | Assinaturas e consumo por filho/mãe conferidos. Rotas reais dos quatro dados testadas; LADO_NO 128, STUB 16, ESPESSURA_ARESTA 4; passo 8/cap autorizado (diverge sobreposição parcial da spec). |
| T01-D10/T04/T10 | Metadados de ocultos | Resolvido: completarArestas não cria/refaz entradas com ponta oculta; metadados válidos preexistentes preservados; somente pontas desenhadas têm rota. Teste. |
| 02 | posicaoLivre recebe stub opcional | Resolvido: 2*stub ou fallback lado/4. Adição real injeta STUB. Teste com valores independentes. posicionar/reorganizar devolvem Map, sem mutar; testes de dados reais. |
| D30 | Exportação período 0 | Resolvido: fim, estável entre iguais, mesmo padrão dos embutidos. Autorizado, spec não editada. |
| T03.1 | pagehide e visibilitychange hidden | Já implementado na casca, só se houve atividade desde carga (T06-D9). |
| T03.2 | Adaptador quando storage indisponível | Já implementado adaptadorLocalStorage(null), try/catch; tutorial separado em memória. |
| T03.3 | Eventos gesto/fase | RAF incremental por assinatura redesenha todas as fases; final/cancelado atualizam barra e desenho; estado.emGesto bloqueia ações. Sem lista oculta reconstruída no gesto. Não separar caminhos de renderização sem problema comprovado; fluidez real pendente. |
| T03.4 | Grade congelada | Consumidores mutam rascunhos em aplicar/gesto, não a grade atual; inspeção e testes. |
| T03.5 | Atalhos durante gesto | Barra e atalhos já verificam emGesto. Ctrl/Cmd+Z/Shift+Z, sem Ctrl+Y conforme T06-D4. |
| T03.6–7 | Identidades mudam, reler grade após abrir | Grafo compara conteúdo, não identidade; carga lê o estado e tutorial usa a cópia resultante. |
| T03.8 | studentDescartado em nível erro | Conferido em avisoDeCarga e caixaAvisos, testes existentes. |
| T03.9 | Tutorial só memória | Conferido na montagem; real storage pendente. |
| T04.1 | posicionar Map e completarArestas mutador | Fiação real carregar/app, teste integrado utiliza os reais módulos. |
| T04.2 | Cor na adição | Já feito em nografo.js, testado com layout/rota/paleta reais. |
| T04 avisos | Limiar compartilhado, cancelamento segundo toque, fallback cor/falha preparo | Optativas passa a usar limiar compartilhado; Editar já cancela longo ao ultrapassar limiar, alça cancela ao segundo toque. Tolerância de toque longo na alça continua 8 px. Preparo fornece cor e exceção tratada pelo pipeline. |
| 05 | Grafo, camadas, ganchos, classes, viewport | API conferida, ferramentas e tela mantidas; camada interna de superfície separada e gancho opcional aoCancelarGesto. DOM falso existente reforçado; teste puro transferência. |
| 06 | API casca/menu/mensagens, popover, CSS, abas, atalhos | Contratos conferidos, fallback dinâmico preservado, X e nova delegação programática acrescentados. |
| 07 | Pipeline/carga, dados, ementas | Contratos conferidos, D14 mantém textos JSON e storage; cache por sessão, PDF/CDN pendentes. Histórico escolar/XLS avulso não entra; drop fora de Importar não é interceptado (limitação original). |
| 08 | Leitura/destaque | API preservada; abrirPopover delega a selecionar no controlador real; X fecha ficha mantendo destaque como clique fora. |
| T09.1 | Pinça iniciada sobre editor | Captura observa 2 dedos inclusive alças, cancela edição pelo gancho e transfere a pinça com posições reais. Teste puro de transferência; captura nativa pendente. |
| T09.2 | Scroll popover | touch-action:none só na superfície; tela irmã e popover pan-y pinch-zoom. Pendente rolagem de toque real. |
| T09.3 | Alvos densos | Limites adaptativos e seletor com dimensões reais; verificar no celular. |
| T09.4/T10 | ! | Dependências transitivas somente de pre, não co, derivadas da grade; teste puro e DOM falso de ocultação/restauração. |
| 10 | listar/add/remover, stub | API original + parâmetro opcional stub; teste integrado de readição, rotas e preservação acadêmica. |
| T11.1 | Popovers reais | app.abrirPopover delega à aba ativa; passos 11/15 abrem ficha/editor, sem simulação/clonagem de DOM. Passos 4/5 rolam alvo. |
| T11.2 | Remoção compartilhada | removerNoExemplo delega a removerDoGrafo, guarda para exemplo inexistente mantida. |
| T11.3 | Atalhos globais tutorial | Atalho normal no documento, tutorial na captura da janela, fundo inert. Isolamento físico pendente. |
| T11.4 | Âncora visível, pan/zoom programático | Recorte considera ancestrais roláveis, scroll em painéis; centraliza se ausente. Mantida demonstração de centralização/ajuste reais, sem API nova de zoom. |

**Auditoria transversal:** 105 caminhos relativos de importação (58 JS dentro de js/) resolveram para arquivo existente. Ambos HTMLs têm os nove CSS presentes, oito fixos + tema-mensagens; viewport-fit=cover sem user-scalable=no. Âncoras conferidas nas construções: menu/alça/abas, aba e painel de cada id, btn-* da barra, grafo/no, grade(s)-embutida(s), importação/exportação/cópia/limpar/ementas, popovers, reorganizar, conclusão/quina/contato, lista-optativas/adicionar. Classes de tema/destaques e CSS conferidos; dados do JSON por textContent. A única biblioteca externa é pdf.js/worker 3.11.174 (namespace SVG não é requisição). Todos os relatórios foram lidos; nenhum apontou defeitos concretos em arquivos preexistentes das respectivas bases, mas pedidos/limitações acima foram avaliados. T03 mediu 162–182 KiB com ementas na sua trilha (não nesta execução).

**Limitações não refatoradas:** rotas não evitam outros nós, waypoints manuais fixos, ordem de coluna sem minimização dos cruzamentos, parceiro co fixo sem garantia de adjacência. As propostas anteriores permanecem PROPOSTA. Não implementar Busca/Semestre/Previsão, novas regras acadêmicas ou schema, arte do assistente, layout incremental, densidade ou snap nesta etapa.

## 3. Alterações em arquivos alheios (lista completa)

| Arquivo | Trilha | Justificativa |
|---|---|---|
| js/core/rota.js | 01 | Passo/cap de contatos, não criar/refazer ocultos. |
| tests/core/rota.test.js | 01 | Constante do novo passo; preservar propriedades. |
| js/core/layout.js | 02 | Stub opcional de posição livre. |
| tests/core/layout.test.js | 02 | Folga 2*stub e fallback. |
| js/core/schema.js | etapa 3 | Período 0 no fim, sem novo campo. |
| tests/core/schema.test.js | etapa 3 | Ordem de exportação. |
| js/core/apresentacao.js | 05 | Dependentes transitivos e assinatura do aviso. |
| js/core/apresentacao-gestos.js | 05 | Transferência pura dos ponteiros para pinça. |
| js/ui/grafo.js | 05 | Superfície de toque, coordenação de captura, aviso derivado e limpeza de listeners. |
| js/ui/grafo-desenho.js | 05 | Indicador no nó, descrição acessível. |
| css/grafo.css | 05 | Estilo do !. |
| tests/core/apresentacao-grafo-dom.test.js | 05 | Lado único, setor de toque e atualização do indicador. |
| js/ui/app.js | 06 | Expor abertura programática via gerenciador. |
| js/ui/abas.js | 06 | Delegar à instância ativa. |
| js/ui/popover.js | 06 | Barra com X via handle existente. |
| css/tema-mensagens.css | 06 | X, barra fixa, safe-area horizontal e pinch-zoom. |
| css/menu.css | 06 | Alça com largura mínima de 44. |
| js/ui/menu.js | 06 | Cancelar alça e timer no segundo toque. |
| js/ui/menu-legenda.js | 06 | Explicar ! em texto, sem depender de hover. |
| js/ui/aba-visualizar.js | 08 | Abrir ficha real programaticamente. |
| css/aba-visualizar.css | 08 | Pan-y e pinch-zoom. |
| js/ui/aba-editar.js | 09 | Seletor usa tamanho do alvo, checkbox dentro, cancelamento e editor real. |
| css/aba-editar.css | 09 | Alvos/checkbox adaptativos e scroll do editor. |
| js/core/nografo.js | 10 | Encaminhar stub opcional. |
| js/ui/aba-optativas.js | 10 | Injetar STUB real. |
| js/ui/optativas-arrasto.js | 10 | Usar limiar compartilhado. |
| js/core/tutorial-cenario.js | 11 | Reutilizar mutador removerDoGrafo. |
| js/ui/tutorial-passos.js | 11 | Mostrar popovers reais passos 11/15. |
| js/ui/tutorial.js | 11 | ScrollIntoView e recorte de ancestrais com overflow. |
| README.md | etapa 14 | Desenvolvimento/publicação, dados, limitações, uso e extensões. |
| vibe/plan.md | integração | Checkpoint, D42–D149 renumeradas, D150–D160, apêndice. |
| vibe/13-new-features.md (novo) | planejamento | NF1–NF4 separados, não implementados. |
| tests/core/integracao.test.js (novo) | integração | Quatro matrizes, ocultos, grau alto, transferência pinça. |

## 4. Verificações executadas

Node v24.24.0, npm 11.21.3, sem instalar dependências.

- Base: npm test **672/672**, node --check todos os JS/MJS versionados: sem erro.
- Árvore final: npm test **680/680** (oito novos: sete de integração e um de layout; zero falhas). Os novos testes percorrem validarGrade → aplicarEmentas → prepararGrade com reais layout/rota/paleta; idempotência, posição/cor, não sobreposição, contraste ≥ 4,5:1, I1–I3 e contatos sobre faces, lado único e viewport; serializar/validar, abrir/aplicar/desfazer/refazer/gravar/carregarSalvo via adaptador falso, remover/readicionar, face/quina/aluno persistidos; ocultos e pinça. Teste existente DOM falso reforçado para classe do alerta, dimensões do nó e camada de toque.
- node --check em **98 JS/MJS** (testes e apoio incluídos) na árvore final: zero falhas; git diff --check HEAD: sem erros.
- Clone limpo de 6b78b60: git apply --check, git apply, npm test **680/680**, node --check em JS/MJS versionados e novo teste: sem erros; patch regenerado após intent-to-add idêntico byte a byte (cmp = 0).
- 105 imports relativos resolvidos, 9 CSS de cada HTML presentes; meta viewport permite zoom nativo.
- **Tentativa de smoke:** Playwright Python e Node disponíveis, wrapper /usr/bin/chromium presente; executável /usr/lib/chromium/chromium ausente (exec código 127). Tentamos subir servidor local e lançar Chromium, que falhou antes de qualquer página. **Nenhuma navegação, console, DOM real, arrasto, toque, storage real, sequência de tutorial ou avaliação visual foi executada.** Não se atribui sucesso aos passos de script que não rodaram.
- Não rodados: Node 20/22 na árvore integrada; PDF real/CDN/worker; clipboard/download nativos; latência/medidas visuais; implantação Pages; aparelhos reais após o patch. O Node 20 da trilha 04 isolada não prova esta integração.

## 5. Critérios de aceite §10

| Critério | Evidência IA | Autor / pendência |
|---|---|---|
| Primeira visita vazia, Matemática em colunas com rotas H/V e ajuste | Núcleo real: dados, layout, viewport, rotas; DOM falso | Relato geral da base, não confirmação individual; repetir. |
| PDF de exemplo novo schema e optativas abre | Partes puras e dados reais, pipeline injetado | PDF/CDN real pendente. |
| Recarregar/exportar/reimportar restaura tudo | Integração round-trip, adaptador falso, faces/quinas/aluno | Storage real, arquivo/clipboard pendentes. |
| Editar completo | Núcleo real, demais testes unitários, DOM falso, auditoria | Autor testou edição na base e encontrou problemas; testar patch. |
| Visualizar e ementas | Core/controlador/ficha com DOM falso | Autor encontrou dificuldade de fechar; verificar X/scroll/destaque no patch. |
| Tudo no celular | Auditoria e testes puros de gesto/pinça | Moto G8 Plus da base testado; patch pendente. |
| Tutorial e isolamento | Core de passos e auditoria de montagem/memória | Autor relatou passos 4/5; percorrer os 20 e verificar storage. |
| npm test sem dependências | 680/680 árvore e clone (Node 24) | **Verificado pela IA.** |
| Ementas, falha e atualização idempotente | Reais ementas/dados, pipeline injetado e testes de idempotência/falha | Ficha e falha de rede/botão no browser pendentes. |
| Rede só arquivos próprios e CDN fixo | Auditoria estática URLs e caminhos | Network real e GitHub Pages pendentes. |

## 6. Checklist manual consolidado

Testar Chrome no notebook e Moto G8 Plus (retrato/paisagem) com python3 -m http.server 8000 e http://localhost:8000/. Não considerar itens marcados pelo simples relato geral da base.

### Importar/Exportar, dados e persistência
- [ ] Primeira visita sem chave: grafo vazio, Importar aberto; escolher cada grade embutida (Matemática primeiro), nó por disciplina, colunas/arestas, ajuste acima do menu e troca para Visualizar. Substituir/cancelar.
- [ ] Cada PDF de data/matriz-pdf por seletor e drop; warnings, ParseError, Worker/CDN, confirmar Network que bytes não são enviados. Testar arquivo >5 MiB, tipo errado, modal dentro/fora do painel/cancelar. Snippet de console Etapa 4: dados regenerados idênticos.
- [ ] Com rede das ementas indisponível/CSV inválido, aviso e abertura; atualizar após recuperar rede, resumo e campos na ficha; idempotência/histórico/desfazer.
- [ ] Exportar/baixar/copiar JSON, reimportar (período 0 no fim, posições, cores, quinas, faces, aluno idênticos); erro clipboard orienta exportar. Recarregar restaura grade e menu recolhido; histórico zerado.
- [ ] Importar inválidos, descarte student/view/campo desconhecido, fatal não substitui. Storage inválido restaura vazio sem apagar; armazenamento bloqueado/falha de cota avisa; fechar imediatamente após ação concluída verifica debounce; Limpar confirma e remove apenas grade.

### Menu, grafo, Visualizar
- [ ] Quadrados, nomes truncados, contraste, período, nota/VS, dificuldade, concluída cinza, optativas tracejadas; pré contínua/seta, co tracejada sem seta. Arestas ortogonais com contorno.
- [ ] Pan fundo/nó em modos fixo/visualizar; roda no cursor, pinça, cancelamento; ajuste acima do menu, sem grade não quebra. Sem rolagem lateral da página, safe-area.
- [ ] Alça clique/toque alterna, botão direito/toque longo+arrasto redimensiona; altura persiste só normal; segundo dedo cancela; corpo rola naturalmente. Altura, troca de abas, barra ajuste/histórico/legenda/ajuda, atalhos/campos/Esc; caixas modais/avisos/foco.
- [ ] Clicar nó pinta pre azul, dependentes vermelhos, co âmbar, esmaece; fundo/Esc/aba limpa, pan fecha ficha mantendo destaque, tocar mesmo nó reabre, roda acompanha.
- [ ] Ficha nome/código/tipo/CH/período, aluno/média/VS/dificuldade, requisitos/co ambos sentidos e CH mínima; seções de ementa/conteúdo/bibliografias, vazios, quebras e HTML literal. X, clique fora, Esc, rolagem interna/cabeçalho. Em <600 painel acima do menu, rolar por toque sem pan, X alcançável; zoom nativo fora do canvas.

### Editar e Optativas
- [ ] Editar sem/com grade, trocar aba limpa controles. Arrastar nó sem salto em diferentes zooms, sobre outro (movimento livre); automáticas acompanham, quinas manuais ficam fixas. Clique no centro do nó abre editor inclusive com muitos contatos à distância. Checkbox dentro do canto, menor e acessível.
- [ ] Pontos de contato espaçados, seletor em ambiguidade, arrastar mãe/filho entre quatro faces, só ponta escolhida muda; testar graus altos/zoom mínimo/alto e botão de face.
- [ ] Clicar aresta automática/manual cria quina projetada; arrastar no mesmo gesto; arrastar existente; botão direito/toque longo remove, última vira []; evitar remoção involuntária ao arrastar. Co mútuo; ortogonalidade durante gesto.
- [ ] Checkbox conclui sem mudar nota, encerra cursando; nota insuficiente recusa. Editar campos média/VS/dificuldade/cor (virgula/ponto, vazio, cor importada). Salvar valida, erro no formulário; Cancelar/X/Esc/clique fora/troca aba não salva; Ctrl+Z nativo em texto.
- [ ] Remover obrigatória com dependentes cancelar/confirmar; nó e arestas somem, requisitos/dados permanecem; aparece em Removidas. ! dependências diretas/transitivas de pre (não co), legenda; desfazer/refazer e readicionar atualizam indicador. Testar optativa.
- [ ] Reorganizar cancela/aceita, refaz posições e descarta quinas/faces manuais, uma entrada. Cada ação inclusive criar+arrastar, salvar, checkbox, remover/add: uma entrada, botões e Ctrl/Cmd+Z e Shift+Z. Gesto cancelado por pointercancel, perda captura, troca aba/blur restaura; só confirma grava.
- [ ] Pinça iniciada em fundo, nó, quina, contato, checkbox. Começar edição e adicionar segundo dedo: cancela SEM histórico residual, pinça acompanha, soltar um dedo dá pan sem clique, terceiro dedo e interrupção não travam. Alvos de toque revistos a zooms distintos sem depender de hover/teclado.
- [ ] Optativas seções listas vazias/preenchidas, ordenação/nome/código/CH/markup literal; aviso pré fora. Botão adiciona ao centro visível livre, arestas incidentes surgem; preserva aluno e cor. Arrastar mouse cartão/fantasma, toque rola pelo corpo e arrasta alça 44 px; soltura mundo, menu/fora cancela, cancelar segundo dedo/Esc/perda captura/troca aba deixa sem fantasma/sem histórico.

### Tutorial
- [ ] ? abre tutorial.html vazio Importar. Registrar grade:v1 e grade:v1:ui antes, durante e depois, repetir sem chaves preexistentes.
- [ ] Percorrer 20 passos com botões/setas, Voltar/Avançar e limites, 1/20…20/20, Voltar desabilitado no 1º, Concluir último; Pular, Esc, Concluir voltam separadamente ao index.html.
- [ ] Matemática no 3º passo com ementas quando disponíveis, voltar 1/2 esvazia e avançar restaura. Simular falhas Matemática → Física → Químicas → todas; Retry/aviso/Pular.
- [ ] Passos 4/5 devem rolar painel e mostrar o alvo no recorte, inclusive ao voltar e tela estreita; demais alvos reais e centralização quando ausentes.
- [ ] Popovers reais nos passos 11/15; destaque, pan/ajuste, mover nó, checkbox, quina/face, remover/desfazer e lista Optativas mostram ações reais; cenas idempotentes ao voltar/avançar.
- [ ] Fundo inert, nem recorte interage com mouse/toque/pinça/teclado; Tab/Shift+Tab no balão, Enter/Espaço ativam botão, Ctrl/Cmd+Z não muda grade. Resize/altura do menu/retrato/paisagem, balão legível, rolável, safe-area, sem transbordamento.
- [ ] Completar, pular/Esc, inclusive carga em andamento, e comparar as duas chaves com o valor inicial (ou ausência).

## Aplicação

Na raiz do repositório: git apply --check 12-integracao.patch; git apply 12-integracao.patch; npm test. O checkpoint já está no patch como vibe/plan.md; a entrega separada é cópia idêntica. O plano de new-features também integra o patch. Relatório externo.

Sugestão de commit: integra os contratos das trilhas, ajusta a edição e o tutorial para toque, preserva o estado e documenta a verificação e as melhorias futuras
