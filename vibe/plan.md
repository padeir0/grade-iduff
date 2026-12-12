# Plano da Grade UFF — Fase 1 em etapas com checkpoints (checkpoint 00, antes da Etapa 1)

> Briefing para uma IA que trabalha no repositório `grade`, **uma etapa por vez**.
> Autoridade: `descricao-projeto-grade.md` (daqui em diante, **a spec**). Este arquivo **não a repete**: só divide o trabalho, registra decisões e estado. Se este plano e a spec divergirem, **a spec e as decisões explícitas do usuário prevalecem**.
> Única dependência: a árvore do repositório (`grades.tar` na partida). Outros projetos do usuário (Ovo/`pao`, Millipascal etc.) **não** são dependências.
> Cada etapa entrega um checkpoint como este arquivo, atualizado, pronto para substituir `plan.md`.

## 0. Escopo e protocolo (obrigatórios)

**Escopo = Fase 1 da spec (§1).** A IA **NÃO** implementa: aba **Busca** e aba **Semestre** (§9.1, §9.2); aba **Previsão** e seu algoritmo (§9.3, documento à parte); campos de schema além dos da spec; leitura de **atividades complementares** (`AC` não é nó do grafo, §4); tema escuro; build, bundler, TypeScript ou `npm install` para o site. **Não reescreve nem porta `ementas2json.py`** (§3.10): só o mantém em `scripts/` e o usa. O `core/graph.js` implementa e testa `disponiveis`/`fechamentoCo` já na Fase 1 (§3.9), **sem UI** para elas. Se uma dependência exigir item proibido, parar e perguntar; nunca criar versão provisória.

Protocolo por etapa:
1. Uma etapa por vez; só começa depois de o usuário aplicar/testar a entrega anterior.
2. No início: ler a spec (seções indicadas em "Ler antes"), esta seção 0 e o estado da etapa; examinar a árvore real (incluindo alterações locais do usuário); enviar **uma única mensagem** com ≤ ~12 perguntas **numeradas**, agrupadas (contexto, opções, recomendação, se **bloqueia**), sem código; implementar só após a resposta. Não perguntar o que já está DECIDIDO.
3. Lacuna no meio da etapa: parar e perguntar. Escopo fechado: problemas fora da etapa são relatados, não corrigidos. Não reabrir decisões sem problema concreto + autorização. Sugestões retroativas vão em apêndice separado.
4. Entrega: arquivos alterados contra a árvore atual, sem binários nem arquivos do usuário alheios à etapa. Formato **ABERTO** (pergunta 1 da Etapa 1): `NN-nome.patch` via `git diff --binary` validado com `git apply --check` numa clone limpa, **ou** `NN-nome.tar` só com os arquivos tocados (o `grades.tar` de partida não traz `.git`).
5. Cada entrega = pacote + `NN-nome-checkpoint.md` (este arquivo atualizado). Marcar a etapa **CONCLUÍDA** / **CONCLUÍDA COM VERIFICAÇÃO PENDENTE** / **PENDENTE**; registrar decisões como **DECIDIDO** / **PROPOSTA** / **ABERTO**.
6. Verificações que a IA **pode** rodar: `npm test` (que executa `node --test`; ver D12) com Node ≥ 20 e zero dependências; `node --check` em todo `.js`; `python3 scripts/ementas2json.py data/grades -x exemplos` (e uma 2ª execução que não altera nada); `python3 -m http.server` só como apoio. Verificações que a IA **não pode** rodar: **navegador** (sem DOM/toque) e **CDNs** (cdnjs/jsDelivr/unpkg ficam fora da rede liberada do sandbox). Por isso **toda etapa de UI termina "CONCLUÍDA COM VERIFICAÇÃO PENDENTE"** com uma **checklist manual** para o usuário; versões exatas de CDN vêm do usuário ou do `index.html` do `.tar` (pdf.js `3.11.174`), nunca de memória. **Nunca declarar teste que não rodou.**
7. Mensagem final curta: resumo; nome do pacote/checkpoint; comandos para aplicar/testar; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo); o que a próxima etapa pergunta.

Convenções de código (resumo da spec §2; ela manda): JavaScript puro, ES modules, sem build; **toda lógica testável em `core/`, sem DOM e sem import de CDN**; UI só orquestra; textos de UI, mensagens e comentários em pt-BR; identificadores seguem o estilo do código existente; caminhos **relativos** (o site vive em `/grade/`); toda chave de `localStorage` com prefixo `grade:`; conteúdo do JSON é **não confiável** e sempre renderizado com `textContent`.

## 1. Contexto (estado do `.tar`, conferido na leitura)

Ferramenta 100% estática (GitHub Pages: `padeir0.github.io/grade/` e `.../tutorial.html`) para o aluno da UFF inspecionar/montar a grade: grafo interativo de disciplinas (nós) e requisitos (arestas ortogonais), menu inferior com abas, estado único num `.json`.

Conteúdo do `grades.tar` hoje:
- `descricao-projeto-grade.md` (a spec), `iduff2json.js` (conversor, IIFE para pdf.js 3.x), `iduff2json.py` (original em Python), `test.js` (compara a saída byte a byte com os `.json`), `index.html` (ferramenta PDF→JSON antiga, com checkbox `extras`), `ementas2json.py` (**pronto, fica**).
- 4 PDFs de matriz curricular, 3 `.xls` de ementas (na verdade CSV UTF-8) e 4 `.json` de grade no **formato antigo**: raiz = `código → disciplina`, com `nome, periodo, cargaHoraria, ementa, conteudo, bibBasica, bibComp, prerequisitos`. São 167 disciplinas (34 + 39 + 47 + 47), **só obrigatórias**; não têm `tipo`, `co`, `cargaHorariaMinima`, `view` nem `student`.
- `iduff2json.js` hoje: `toJson` filtra só `OB`; emite `descricao`/`bibliografia`/`prerequisitos`; `co` e `cargaHorariaMinima` só com `extras`; já tem `ParseError`, `validate` (conferências de carga horária e de requisitos, com `warnings`), `titleCase` e a constante `NOT_PERIODIZED = 0`.
- PDFs de exemplo (contagem de linhas por tipo): Matemática `OB 34 · O 47 · AC 5`; Física `OB 39 · O 29 · AC 6`; Química Bacharelado `OB 47 · O 31 · ON 7 · AC 2`; Química Licenciatura `OB 47 · O 18 · ON 16 · AC 5`. **Todas** as `O`/`ON`/`AC` caem na seção "Não periodizada". **Nenhum `EL`** aparece nos exemplos (o caminho `EL` não tem dado real para teste).

Fases: 1 (este plano) · 2 (Busca, Semestre) e 3 (Previsão) **fora de escopo**.

## 2. Decisões (DECIDIDO)

- **D1.** Schema, validação, importação, exportação e persistência são os de §3 da spec; o `.json` é o único estado. Chave `grade:v1` (e opcional `grade:v1:ui`).
- **D2.** Estrutura de arquivos da spec (§2) é a base: `index.html`/`tutorial.html` finos (DOM montado por JS num único módulo; diferem só pela flag `GRADE_MODO`), `js/core/` puro, `js/pdf/iduff2json.js`, `js/ui/`, `data/grades/`, `scripts/ementas2json.py`, `exemplos/`, `tests/`, `package.json` mínimo. Nomes finos de arquivos novos: decisão da IA, registrada no checkpoint.
- **D3.** Remover `iduff2json.py` e `test.js`; descartar o `index.html` atual reaproveitando só a mecânica (pdf.js por CDN + worker, drag-and-drop, `ParseError` na tela); **não** remover `ementas2json.py` (§4).
- **D4.** Dependências externas só por CDN com **versão exata**; implementação **própria** para grafo, roteamento e layout; lib só para tema (ex. 98.css) e balões do tutorial, se couber (§2, §5.9, §7).
- **D5.** Testes: só unitários em `node --test`, zero dependências, sobre `core/`, sem PDF real (§8). Os 11 grupos de teste da spec são distribuídos pelas etapas (seção 4 deste plano).
- **D6.** Co-requisito = restrição de mesmo semestre, **não** dependência (fora de `ancestrais`/`descendentes`); `cargaHorariaMinima` = requisito global sobre `chConcluida` (§3.9). Constantes provisórias (média, VS, limites de CH) ficam **isoladas no topo** de `core/aluno.js` (e as de CH do semestre só entram na Fase 2).
- **D7.** Estética retrô (Windows 98 ou Platinum, **uma só**, a confirmar na Etapa 8), aplicada a UI e grafo; sem tema escuro.
- **D8.** Pointer Events para mouse e toque; celular é requisito de **primeira classe** em cada etapa de UI, não um remendo final (§5.11).
- **D9.** Aba define o comportamento do grafo (§5.8); pan/zoom funcionam em todas as abas; pan/zoom **não** são salvos no `.json`.
- **D10.** Desfazer/refazer: uma ação do usuário = uma entrada; profundidade ≥ 100; não persistido; importar/limpar zera (§5.10).
- **D11.** O conversor PDF→JSON recebe `pdfjsLib` **por parâmetro** (global do script clássico do pdf.js `3.11.174`); a saída nova é `{ curso, grade, periodos, maximoPeriodos, disciplinas }` sem `view`/`student` e com os quatro textos `""` (§4).
- **D12.** Comando de teste: `"test": "node --test"` **sem argumento**, com arquivos nomeados `*.test.js` dentro de `tests/`. Motivo (verificado no sandbox, Node 22): `node --test tests/` — a forma escrita na spec §2 — **falha** no Node 22 ("não encontra o módulo `tests`"), enquanto `node --test` sem argumento descobre `*.test.js` recursivamente e passa. Isto **ajusta** a letra da spec §2 (`"node --test tests/"`) mantendo sua intenção (Node ≥ 20, zero dependências); confirmar com o usuário na pergunta 2 da Etapa 1.

## 3. Estado das etapas

Legenda de dependência: cada etapa só usa o que as anteriores entregaram. Estimativa não é dada (a spec não pede).

### Etapa 1 — Migração do `.tar` e esqueleto do repositório: PRÓXIMA

**Ler antes:** spec §2, §4 (itens 1–2 e 5, só a parte de pastas), §8 (cabeçalho).
Entregáveis: reorganizar o `.tar` na estrutura de D2 (`exemplos/` com PDFs e `.xls`; `scripts/ementas2json.py`; `data/grades/` recebe os 4 `.json` antigos **provisoriamente**, até a Etapa 4); remover `iduff2json.py` e `test.js`; **não** entregar ainda o novo `index.html` (a Etapa 8 o faz) — o antigo sai da raiz; `package.json` mínimo (`"type": "module"`, `"scripts": {"test": "node --test"}`, `engines.node >= 20`); `tests/` com **um** teste-fumaça trivial só para provar o comando; `.gitignore`; `README.md` curto (como desenvolver: `python3 -m http.server`, `npm test`).
Perguntas da etapa: (1) formato da entrega (patch git vs `.tar`) e se o repositório já está no GitHub `padeir0/grade`; (2) aceitar a correção D12 do comando de teste; (3) nome final das pastas (`js/` vs `src/`), mantendo `data/grades/`; (4) o que fazer com o `index.html` antigo (apagar de vez ou guardar em `exemplos/` até a Etapa 8); (5) `.gitignore`/licença/`README` desejados; (6) versão mínima de Node alvo (spec: ≥ 20).
Fora de escopo: qualquer código de `core/`, qualquer UI.

### Etapa 2 — `core/graph.js` (requisitos e disponibilidade): PENDENTE

**Ler antes:** spec §3.9, §5.5 (funções puras), §8 item 4.
Entregáveis: `ancestrais(código)`/`descendentes(código)` transitivos (só `pre`), detecção de ciclo em `pre`, detecção de **co incompatível com pre** (A declara `co` B, mas A é ancestral transitivo de B), `coDe`/`coPor`, `chConcluida`, `disponiveis` (eliminação iterativa; cobre cadeias e co mútuo), `fechamentoCo → { selecao, adicionadas, removidas }`. Opera sobre uma estrutura mínima `código → { pre, co, cargaHoraria, cargaHorariaMinima, student.concluida }`, **sem** depender de `validarGrade` (que, na Etapa 3, é quem usa ciclo/co-incompatível daqui). Testes do grupo 4 (diamante; `co` não concluído mas disponível; `co` cujo parceiro é indisponível; co mútuo; cadeia de `co`; `co` já concluído; CH mínima exata/insuficiente/`cursando` não conta; `fechamentoCo` em ida e volta).
Perguntas da etapa: (1) entrada das funções (objeto `disciplinas` direto ou wrapper de grade); (2) desempenho esperado (grades pequenas, ~50–150 nós; confirmar que O(n·e) basta); (3) ciclo em `co` mútuo de 3+ (confirmar que é aceito, como a spec diz); (4) formato do relato de ciclo (lista de códigos do ciclo) para a mensagem fatal; (5) `chConcluida` ignora `cursando`? (a spec diz que sim, só `concluida`).

### Etapa 3 — `core/aluno.js` e `core/schema.js` (`validarGrade`, normalização, serialização): PENDENTE

**Ler antes:** spec §3.1–§3.8, §8 itens 1–3, `core/graph.js` (Etapa 2).
Entregáveis: `aluno.js` com constantes no topo (`MEDIA_APROVACAO = 6`, mínimo de média para VS = 4, **provisórios**) e a função de validação de `student`; `schema.js`: `validarGrade(texto|objeto) → { grade|null, fatais[], descartes[] }` com todos os erros fatais da spec (inclui ciclo em `pre`, `co` incompatível, mesmo código em `pre` e `co`), descartes (campo desconhecido; `student` inválido ⇒ descartar **todos**; `view` inválido ⇒ descartar o daquela disciplina), regras para `view` ausente (obrigatória entra no grafo/optativa fora), normalização com defaults completos, `serializar` com ordem canônica, indentação 2, `disciplinas` por `periodo` e depois ordem original, newline final, nome de arquivo por slug. Testes dos grupos 1, 2 e 3 (inclui o exemplo de §3.1 como **fixture**, formato antigo rejeitado, round-trip idempotente).
Perguntas da etapa: (1) mensagens de erro: nível de detalhe e idioma (pt-BR) — exemplo de redação; (2) `view` presente com `noGrafo` mas sem `x`/`y` (regra para posição ausente); (3) `view.arestas` com chave que está em `pre` **e** `co` (impossível pela validação) — só descartar chaves órfãs? (4) `periodos`/`maximoPeriodos` coerentes com o maior `periodo` de obrigatória?; (5) `student` com `concluida = true` sem nota e VS (permitido, como a spec diz) — confirmar; (6) campos de texto grandes: limite de tamanho por campo?; (7) nome do arquivo exportado quando `curso` tem caracteres fora do slug (acentos: remover ou translitear).

### Etapa 4 — Conversor IdUFF (ES module) e regeneração dos dados: PENDENTE

**Ler antes:** spec §3.10, §4 (inteira), §8 item 10, `iduff2json.js`, `iduff2json.py`, `test.js`, `ementas2json.py` (cabeçalho), `core/schema.js`.
Entregáveis: `core/iduff.js` (partes **puras**: extração do cabeçalho — curso/ênfase/currículo/previsto/máximo; regra do nome do curso; mapeamento de tipo `OB→obrigatoria`, `O/ON→optativa`, `EL→eletiva`, `AC`/outros omitidos com aviso; `CHPre-Req` vazio ⇒ `0`; `titleCase`) e `pdf/iduff2json.js` como **ES module** que continua recebendo `pdfjsLib`. Saída nova da spec §4.4; `co` sempre presente; `extras` deixa de existir; mantém **todas** as conferências e `warnings`. Regeneração dos 4 `.json` em `data/grades/` (mesmos nomes) via **script local fora do repositório** com `pdfjs-dist@3.11.174` (`legacy/build/pdf.js`), `data/grades/index.json`, e depois `python3 scripts/ementas2json.py data/grades -x exemplos`. Teste do grupo 10; verificação extra **sem PDF no teste**: um teste (ou script) que faz `validarGrade` sobre cada `data/grades/*.json` regenerado (PROPOSTA; ver pergunta 7).
Perguntas da etapa: (1) **optativa/eletiva com período ≠ 0 no PDF** (não ocorre nos exemplos): forçar `0` com aviso ou erro? (**bloqueia**); (2) `EL` sem dado real nos exemplos: tratar como `O` e só documentar? (3) para optativas, as conferências de carga horária ficam restritas às `OB` (spec) — confirmar; (4) requisito de uma obrigatória apontando para optativa: vira `pre` normal (a optativa entra no JSON agora); (5) cobertura das **optativas** nos `.xls` de ementas (a spec só mediu as 167 obrigatórias): relatar o número de optativas sem linha no resumo do script; (6) como o usuário quer receber o script de regeneração (descartável ou mantido em `scripts/`); (7) teste de validação dos 4 JSONs regenerados: aceitar rodar no `npm test` (leitura de arquivo, zero dependências)?; (8) `index.json`: ordem e rótulo exibido (`curso` + `grade`).
Verificação desta etapa (a IA **pode** rodar): conversor real sobre os 4 PDFs (via script local), `validarGrade` sobre as saídas, `ementas2json.py` duas vezes (2ª sem alterações). Comparar contagens: 34/39/47/47 obrigatórias preservadas, mais as optativas/eletivas; `CHPre-Req` esperados 1600 h (Projeto de Monografia, Matemática), 120 h (Álgebra Linear I, Química Bacharelado), 2055 h (Monografia, Química Licenciatura).
Fora de escopo: portar `ementas2json.py`; UI de importação (Etapa 8).

### Etapa 5 — `core/rota.js` (faces, pontos de contato, roteamento): PENDENTE

**Ler antes:** spec §5.4 inteira, §8 item 5, §3.3 (`view.arestas`).
Entregáveis: faces iniciais (pré à esquerda ⇒ `E→W`; à direita ⇒ `W→E`; mesma coluna ⇒ `S→N`/`N→S` por proximidade vertical); pontos de contato com **acúmulo** `(i − (n−1)/2)·passo` e ordem determinística; **rota padrão** `quinas: null` (meio–vertical–meio, e o simétrico para N/S); `rotear(A, faceA, waypoints, B, faceB) → pontos[]` pelo algoritmo recomendado de §5.4 (conectores em L, descarte de variante que inverte, Z de emergência, chegada perpendicular, simplificação de repetidos/colineares); operações de quinas (**materializar** a rota padrão, **inserir** na ordem correta ao longo da rota, **remover**, `[]` = manual sem waypoints); encaixe do ponto de contato na face mais próxima; co **mútuo** = uma só aresta (a do menor código). Parâmetros (`stub`, `passo`, lado do nó) como constantes nomeadas. Testes do grupo 5 (propriedade com semente fixa e PRNG próprio: I1–I3 sempre; "meio-vertical-meio"; *n* pontos distintos e simétricos; inserir/arrastar/remover preservam invariantes).
Perguntas da etapa: (1) PRNG da semente fixa (próprio, ~10 linhas) e nº de casos por teste; (2) `stub` e `passo` iniciais; (3) refinamento opcional de deslocar o `x` do trecho vertical de arestas diferentes (a spec o deixa para depois: **não implementar** salvo ordem); (4) como representar "aresta mútua ignorada" na saída; (5) coordenadas de tela vs mundo no encaixe de face (confirmar que `rota.js` só conhece **mundo**).

### Etapa 6 — `core/layout.js` (colunas por período + simulação): PENDENTE

**Ler antes:** spec §5.7, §3.6 (regra de `view` ausente), §8 item 6, `core/rota.js`.
Entregáveis: uma coluna por `periodo` com `x` fixo e espaçamento ≥ `4·stub`; `y` por simulação física **determinística** própria (atração ao baricentro de vizinhos pré/filhos, colisão na coluna, leve centralização em `y = 0`, passos e amortecimento fixos); pares `co` do mesmo período adjacentes (atração extra); nós já posicionados **fixos**; só obrigatórias no layout inicial; função de posição inicial de optativa que entra no grafo (centro da área visível ou ponto de soltura). Testes do grupo 6 (mesmo `x` por período; sem sobreposição; determinismo em duas execuções; nós fixos não se movem; `co` adjacentes).
Perguntas da etapa: (1) número de passos/constantes de amortecimento e critério de parada; (2) aceitar que a qualidade "bonita" é refinada depois (a spec diz que o autor quer refinar); (3) lado do nó (parâmetro único, ex. 128) e folga entre quadrados; (4) como tratar período sem nenhuma obrigatória; (5) `co` entre períodos diferentes (o conversor só avisa): layout só junta pares do mesmo período?

### Etapa 7 — `core/estado.js`, `historico.js`, `viewport.js`, `paleta.js`: PENDENTE

**Ler antes:** spec §3.8, §5.2, §5.3 (cor e contraste), §5.10, §8 itens 7, 8, 9 e 11.
Entregáveis: `estado.js` (store + adaptador de persistência **injetável**; carga válida abre, inválida deixa vazio **sem apagar** a chave, falha de escrita não derruba; gravação com debounce após ação concluída; chave `grade:v1`); `historico.js` (instantâneos ou patches inversos — decisão da IA; limite ≥ 100; ação nova invalida "refazer"); `viewport.js` (tela↔mundo, zoom no ponto, limites de zoom, **ajustar à tela** com altura do menu descontada); `paleta.js` (≈ 10 cores retrô e cor de texto por contraste, passando ≥ 4,5:1 para **toda** a paleta). Testes dos grupos 7, 8, 9 e 11.
Perguntas da etapa: (1) instantâneos vs patches no histórico (recomendação: instantâneos, grade pequena); (2) formato do adaptador (`ler()/escrever()/limpar()` síncrono); (3) as ~10 cores da paleta (propor, o usuário aprova); (4) fórmula de contraste (WCAG) e limiar; (5) cor padrão por prefixo de departamento; (6) limites de zoom iniciais (spec sugere 0,15–3).

### Etapa 8 — UI: casca, tema retrô, grafo, menu inferior, Importar/Exportar: PENDENTE (**verificação manual**)

**Ler antes:** spec §5.1, §5.2, §5.3, §5.4 (só desenho), §5.8 (Importar/Exportar), §5.9, §6 (fluxos 1, 2, 4, 5), todo `core/`, `pdf/iduff2json.js`.
Entregáveis: `index.html` fino + módulo único que monta o DOM; tema retrô (CSS próprio e, se aprovado, 98.css com versão fixa); grafo em `position: fixed; inset: 0` (nós HTML num contêiner com `transform` + **uma camada SVG** de arestas, `touch-action: none`, `wheel` não passivo); pan/zoom por Pointer Events (inclui pinça); nós com nome/período/nota/pontinhos de dificuldade, cor e contraste, "concluída" cinza, optativa tracejada; arestas contínuas (pré, com seta) e tracejadas (co, sem seta) na cor do filho; menu inferior com alça (clique expande/recolhe; **botão direito** ou **segurar e arrastar** redimensiona), abas, mini-barra (ajustar à tela, desfazer, refazer, `?` → `tutorial.html`), `safe-area-inset-bottom`; aba **Importar/Exportar** completa (grades embutidas por `data/grades/index.json`; importar `.json`/`.pdf` por seleção ou arrastar; avisos e `ParseError` em caixa; exportar JSON e copiar; limpar tudo com confirmação; limite de 5 MB); persistência ligada ao `estado.js`; estado vazio e retomada do `localStorage`; abas Visualizar/Editar/Optativas existem como **abas vazias** (só pan/zoom). **Checklist manual** de aceite (critérios 1–3 da spec §10).
Perguntas da etapa: (1) Windows 98 vs Platinum (**bloqueia**) e uso do 98.css (URL/versão exata de CDN fornecida pelo usuário; a IA não consegue verificá-la); (2) nome e API do módulo de montagem do DOM (para o tutorial reaproveitar); (3) fonte pixelada (CDN/Google Fonts ou fonte de sistema); (4) texto exato das caixas de mensagem; (5) onde fica a legenda (pré contínua / co tracejada); (6) como a IA se auto-verifica sem navegador (apenas `node --check` + revisão estática; **jsdom não entra no repositório**; PROPOSTA: nenhuma); (7) comportamento ao importar quando já existe grade (confirmação + zera histórico).
Fora de escopo: interação de Visualizar/Editar/Optativas.

### Etapa 9 — Modo Visualizar e popover de leitura: PENDENTE (**verificação manual**)

**Ler antes:** spec §5.5, §5.6 (modo Visualizar e segurança).
Entregáveis: clicar/tocar num nó seleciona, pinta **pré transitivos azul**, **dependentes vermelho**, **co diretos âmbar** (ambos os sentidos, incl. arestas tracejadas), esmaece o resto; clicar no fundo limpa; popover ancorado ao nó em espaço de tela (sem escalar com o zoom; painel na parte de baixo em telas < 600 px; fecha com clique fora/`Esc`/trocar de aba) com nome, código, tipo, período, CH, pré e co ("Cursar junto com:" e "Exigida como co-requisito por:"), **ementa, conteúdo, bibliografia básica e complementar** (texto corrido, preserva quebras, rolagem interna; vazio ⇒ ocultar ou "Sem ementa disponível."), situação do aluno e "Exige N h concluídas" com `chConcluida`; sempre `textContent`. Cálculo no grafo **completo de dados**, pintando só o que está desenhado.
Perguntas da etapa: (1) texto das ementas em CAIXA ALTA sem pontuação: exibir como está (spec §11 diz que sim); (2) ocultar vs "Sem ementa disponível." por seção; (3) posição do popover quando o nó está na borda; (4) interação entre popover e pan/zoom (mantém aberto?); (5) cores fixas azul/vermelho/âmbar: valores exatos.

### Etapa 10 — Modo Editar: nós, faces, quinas, popover de edição, histórico na UI: PENDENTE (**verificação manual**)

**Ler antes:** spec §5.4 (pontos de contato e quinas), §5.6 (popover de edição, remover, checkbox), §5.7 (Reorganizar), §5.10, `core/rota.js`, `core/historico.js`, `core/aluno.js`.
Entregáveis: arrastar nós (arestas automáticas acompanham, waypoints manuais ficam parados); arrastar o **ponto de contato** de uma ponta para outra face (encaixa na mais próxima; só aquela ponta muda `saida`/`entrada`); clicar na aresta **cria quina** (materializa a rota padrão antes, se `quinas: null`; no mesmo gesto já arrasta); arrastar/**remover** quina (botão direito/toque longo); alças visíveis com alvo ≥ 44 px; checkbox "concluída" em cada nó; popover de edição (`concluída`, `média`, `notaVs`, `dificuldade`, `cor`, **Remover do grafo**, **Salvar** com validação de `aluno.js` e erro no próprio popover, **Cancelar**); **Reorganizar** com confirmação; desfazer/refazer por `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` (exceto em campo de texto) e botões, uma ação = uma entrada; Salvar = **uma** entrada. Invariantes I1–I3 valem **durante** o arrasto.
Perguntas da etapa: (1) 'toque longo' (~500 ms, tolerância ~8 px) em quinas **e** na alça do menu: um só reconhecedor de gesto compartilhado?; (2) hit-area das arestas para clique (espessura invisível); (3) o que acontece ao arrastar um nó sobre outro (sem colisão no modo livre, spec); (4) "Remover do grafo" de obrigatória com dependentes desenhados: confirmar que as arestas somem e os dados ficam; (5) foco de teclado e rótulos de acessibilidade dos checkboxes; (6) ordem exata das entradas de histórico ao criar quina e arrastar no mesmo gesto.

### Etapa 11 — Aba Optativas: PENDENTE (**verificação manual**)

**Ler antes:** spec §5.7 (último bullet), §5.8 (Optativas), §3.6 (regra de optativa sem `view`).
Entregáveis: lista das disciplinas com `noGrafo = false` em seções **Optativas**, **Eletivas** e **Removidas do grafo** (nome, código, CH); **arrastar** para o grafo (mouse) e **tocar** em "Adicionar ao grafo" (celular); a disciplina entra no centro da área visível ou no ponto de soltura, com arestas automáticas quando os pré/co já estão desenhados e para nós presentes que a têm como requisito; entra no histórico.
Perguntas da etapa: (1) ordenação das listas (por nome/código/CH); (2) busca/filtro na lista **não** entra (Fase 2); (3) disciplina com `pre` fora do grafo: arestas só aparecem quando ambas as pontas estão desenhadas — confirmar sem aviso extra; (4) feedback visual do arrasto (fantasma) vs só soltar.

### Etapa 12 — Celular e acabamento de toque: PENDENTE (**verificação manual**)

**Ler antes:** spec §5.11, §5.2, §5.6, §5.8, critério de aceite "tudo funciona no celular".
Entregáveis: auditoria e correção do mapeamento (botão esquerdo = toque; direito = toque longo ~500 ms/~8 px; pinça = zoom); alvos ≥ 44 px (alça, quinas, pontos de contato, checkbox); nenhuma dependência de hover ou teclado; menu e popover adaptados; `safe-area-inset-*`; sem rolagem lateral da página. Só **ajustes** — se a auditoria achar falha estrutural nas Etapas 8–11, relatar em apêndice em vez de refatorar.
Perguntas da etapa: (1) lista de aparelhos/navegadores que o usuário testará; (2) zoom da página/`viewport` meta (bloquear pinça da página?); (3) comportamento do gesto de arrastar a alça vs rolagem do painel.

### Etapa 13 — `tutorial.html` e fluxo guiado: PENDENTE (**verificação manual**)

**Ler antes:** spec §7, §5.1, §3.8 (adaptador em memória).
Entregáveis: `tutorial.html` com a **mesma UI** + flag `window.GRADE_MODO = "tutorial"` definida em script inline **antes** do módulo; passos como **dados** `{ alvo, texto, antes?() }`, idempotentes; balões ancorados por seletor, tema retrô, reposicionados no resize e na mudança de altura do menu (centralizados se o alvo estiver fora da tela); controles **← Voltar** (desabilitado no 1º), **Avançar →** (vira **Concluir** no último), `ArrowLeft/Right`, **Pular**, `Esc`, indicador "n/N"; Concluir/Pular/Esc ⇒ `index.html` (relativo); UI não interativa durante o tutorial; persistência **em memória** (nunca lê/grava `grade:v1`); primeiro passo vazio, passo seguinte importa a grade embutida de **Matemática**; passos cobrem grafo, pan/zoom, ajustar à tela, Visualizar, Editar (arrastar nós, checkbox, popover, quinas, ponto de contato, remover, desfazer) e Optativas.
Perguntas da etapa: (1) Driver.js (CDN, versão fixa fornecida pelo usuário) vs implementação própria (**bloqueia**); (2) texto dos balões (a IA propõe, o usuário revisa); (3) como destacar o alvo (recorte opcional); (4) como os passos disparam ações do menu sem tocar o estado real.

### Etapa 14 — Documentação e fechamento: PENDENTE

Entregáveis: `README.md` final (desenvolvimento, testes, publicação no Pages, fluxo de dados: `iduff2json` → `ementas2json.py` → `data/grades/`), como adicionar um curso novo, formato do `.json`, comandos `npm test` e `ementas2json.py`, **limitações conhecidas** (texto das ementas do IdUFF, `AC` fora do `chConcluida`, constantes provisórias, regra de co-requisito "concluída ou junto") e **pontos de extensão** para as Fases 2 e 3 (sem especificá-los); revisão contra os **critérios de aceite** da spec §10 (cada item marcado como verificado pela IA, verificado pelo usuário ou pendente); checkpoint final.

## 4. Cobertura de testes por etapa (spec §8)

| Grupo da spec | Onde entra |
|---|---|
| 1 `validarGrade` · 2 normalização/serialização · 3 `aluno.js` | Etapa 3 |
| 4 `graph.js` (`ancestrais`, `descendentes`, `coDe/coPor`, `disponiveis`, `chConcluida`, `fechamentoCo`) | Etapa 2 |
| 5 `rota.js` | Etapa 5 |
| 6 `layout.js` | Etapa 6 |
| 7 `historico.js` · 8 `estado.js` · 9 `viewport.js` · 11 paleta | Etapa 7 |
| 10 `iduff.js` (partes puras) | Etapa 4 |

Convenções: arquivos `tests/**/*.test.js`; `node:test` + `node:assert`; constantes de `aluno.js` **importadas** (não repetir números); aleatoriedade só com PRNG próprio de semente fixa; sem PDF real, sem rede, sem DOM.

## 5. Critérios de aceite da Fase 1 e onde são fechados

Os critérios da spec §10 são verificados na **Etapa 14**, mas cada um nasce antes: grafo vazio + Matemática em colunas (Etapas 4, 6, 8) · PDF do `.tar` produz JSON novo, valida e abre (4, 8) · recarregar/exportar/reimportar restaura tudo (3, 7, 8) · Editar completo (10) · Visualizar com cores e ementas (9) · celular (12) · `tutorial.html` sem tocar o `localStorage` (13) · `npm test` sem dependências (todas) · `ementas2json.py` idempotente (4) · nada de rede além de pdf.js/libs opcionais por CDN com versão fixa (8, 13).

## 6. Fora de escopo (não implementar nem preparar)

Aba Busca e aba Semestre; aba Previsão e seu algoritmo; campos novos no schema (`cursando` já existe; nada além); contagem de atividades complementares em `chConcluida` ou campo para o aluno informá-las; limpeza/normalização do texto das ementas do IdUFF; tema escuro; build/bundler/TypeScript; backend ou rede além de CDN; reescrever `ementas2json.py`; alterações não autorizadas na spec.

## 7. Pontos que o autor ainda confirmará (herdados da spec §11, para as etapas indicadas)

Regras exatas de média/VS e limites de CH do semestre (Etapa 3; constantes isoladas) · satisfação de co-requisito "concluída **ou** cursada junto" (Etapa 2; troca localizada em `disponiveis`/`fechamentoCo`) · o que conta em `cargaHorariaMinima` (Etapa 2) · texto das ementas em caixa alta (Etapa 9) · refinamento do layout e do desvio de arestas coincidentes (Etapas 5 e 6) · escolha final Windows 98 × Platinum (Etapa 8).

**Precedência:** a spec (`descricao-projeto-grade.md`) e as decisões explícitas do usuário prevalecem sobre este documento. **Única divergência deliberada deste plano em relação à letra da spec: D12 (comando de teste), a confirmar na pergunta 2 da Etapa 1.**
