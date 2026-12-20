# Plano da Grade UFF — checkpoint 16 (desenho hierárquico e entorno)

> Briefing para uma IA que trabalha no repositório `grade`, **uma etapa por vez**.
> **Checkpoint 12:** trilhas 01–11 integradas contra `6b78b60`; ajustes de toque e documentação, decisões adicionais do autor e plano separado `13-new-features.md`. Ver relatório da integração para evidências e verificações pendentes. Checkpoint 04: Etapa 4 **CONCLUÍDA COM VERIFICAÇÃO PENDENTE** (snippet de console não rodado num navegador real); decisões D34–D41; Apêndice A: item 6 atualizado, itens 11–14 novos. Checkpoint 03: Etapa 3 **CONCLUÍDA**; decisões D24–D33; Apêndice A: item 5 resolvido (D27), itens 7–10 novos. Checkpoint 02: Etapa 2 **CONCLUÍDA**; decisões D20–D23 registradas; Apêndice A ganhou os itens 5 e 6. Checkpoint 01: Etapa 1 **CONCLUÍDA**; decisões D12 e D15–D19; Apêndice A novo. Revisão 1 (anterior): alinhado à descrição revisada (tudo no navegador; ementas lidas por `core/ementas.js`, sem script offline) e ao repositório reorganizado (`vibe/`, `data/matriz-json/`, `data/matriz-pdf/`, `data/ementas/`; raiz = raiz do site).
> Autoridade: `vibe/descricao-projeto-grade.md` (daqui em diante, **a spec**). Este arquivo **não a repete**: só divide o trabalho, registra decisões e estado. Se este plano e a spec divergirem, **a spec e as decisões explícitas do usuário prevalecem**.
> Única dependência: a árvore do repositório (commit-base da Etapa 1: `e854e08`, que difere do `c660fc4` da partida só em `vibe/`; da Etapa 2: `ff818ea`; da Etapa 3: `edb02ab`; da Etapa 4: `4a49415`). Outros projetos do usuário (Ovo/`pao`, Millipascal etc.) **não** são dependências.
> Cada etapa entrega um checkpoint como este arquivo, atualizado, pronto para substituir `vibe/plan.md`.


## Checkpoint 16 — NF16–NF20

Base `b23c851fdb03f6f41f08c5f94c6c12cd9e440698`, árvore limpa.
**CONCLUÍDA COM VERIFICAÇÃO PENDENTE**. Especificação:
`vibe/16-graph-drawing.md`; relatório:
`vibe/16-graph-drawing-relatorio.md`. O checkpoint 15 abaixo é histórico;
as decisões conflitantes dele e das etapas anteriores são substituídas
por estas:

- **DECIDIDO:** motor único de desenho hierárquico por camadas curriculares,
  sem simulação de forças; inversões ordinais, virtuais e co em blocos.
  Roteamento por obstáculos I1–I5, automaticamente após qualquer mudança
  de geometria. Sem edição de arestas (nem alças, hit areas, waypoints).
- **DECIDIDO:** candidatas exclusivamente obrigatórias, inclusive ocultas;
  eletivas e optativas não são previstas. Opcionais realmente concluídas
  contam para CH e requisitos. Pacote que dependa de opcional pendente não
  é recomendado.
- **DECIDIDO:** layout pessoal só reposiciona obrigatórias pendentes visíveis.
  Concluídas e opcionais visíveis são âncoras exatas, períodos futuros à
  direita da concluída mais à direita ou origem padrão; Oficial pode mover
  todas após confirmação. Borda verde integral em recomendações, sem símbolo.
- **DECIDIDO:** schema retrocompatível; faces/quinas legadas sem efeito no
  desenho, normalizadas ao preparar/exportar; metadado legado inválido não
  descarta posição válida. Movimento livre inclusive sobreposição e aviso
  de rota indisponível em vez de atravessar caixas.
- **Decisões técnicas:** margem 8 reduzível a 3, stub 16. Seis pares de
  varreduras, dois passes de trocas, três compactações limitadas, busca A*
  comprimida e custos/limites documentados no relatório. Caches derivados
  e busca rápida por quadro, busca completa ao concluir/cancelar.
- **Verificação:** Node 24.24.0, base 748/748, etapa 722/722. Nas seis
  matrizes 233→144 cruzamentos, 191→0 interseções nó–aresta; regressão
  Matemática (23→33) documentada. Testes de núcleo e DOM falso, benchmark
  real de núcleo, comparação geométrica estática; Chromium executável ausente,
  logo verificação interativa/móvel e metas de tempo de quadro pendentes.
- Próxima etapa só após o autor aplicar/testar a entrega. Não há escopo
  novo autorizado.

## Checkpoint 15 — rodada de melhorias

Base `d63a7d7`, árvore limpa do anexo `grades.tar`. **CONCLUÍDA COM
VERIFICAÇÃO EM APARELHOS REAIS PENDENTE**. Entregues NF10–NF15 de
`vibe/15-more-updates.md`. Relatório em
`vibe/15-more-updates-relatorio.md`.

**DECIDIDO pelo autor:** manter a solda apenas na origem das arestas de pré;
importar histórico IdUFF; catálogo por campus em barra de menus dropdown;
leitura padrão fora de Editar; remover as duas abas antigas mantendo suas
funções; optativas no topo de Editar; teto de CH por período; recomendar
por número de dependentes transitivos; duas opções de reorganização,
Oficial e de acordo com as preferências.

**Decisões complementares:** porta dupla somente em co; importação local,
prévia, transação única e idempotente; VS desconhecida não inferida.
Prioridades estruturais com conjuntos de descendentes e elegibilidade
acadêmica real; desempate obrigatória/período/código; co indivisíveis;
optativas ocultas podem ser candidatas, mas não entram no grafo sem ação
do usuário. Preferências e rótulos somente na sessão; JSON/schema
inalterados. Previsão simulada separada da geometria, sem alterar
períodos oficiais ou conclusões. Nenhuma promessa de integralização.

**Verificação:** Node 24.24.0, 748/748 testes (base 728/728). Planejamento
e geometria verificados nas seis matrizes. PDF real com 28 aprovações,
1.620 h e um aviso de VS; nenhum dado pessoal incorporado ao projeto.
Chromium headless em desktop/retrato/paisagem passou em importação,
recomendação, reorganização, undo/redo, exportação e tutorial (24 passos).
Capturas antes/depois e toque emulado verificados. Aparelhos físicos
e revisão estética pendentes.

**Próxima etapa:** nenhuma aprovada. Aguardar a revisão do autor.
Não iniciar outras funcionalidades das fases 2/3 automaticamente.

## Checkpoint 14 — rodada de melhorias

Base `768e183`, árvore limpa do anexo `grades.tar`. **CONCLUÍDA COM
VERIFICAÇÃO EM APARELHOS REAIS PENDENTE**. Entregues todos os NF5–NF9 de
`vibe/14-new-features.md` e o guia de estudos solicitado pelo autor. Ver
`vibe/14-new-features-relatorio.md` para dados, testes, limitações e checklist.

**DECIDIDO pelo autor:** cabeçalho único dos popovers; terminação discreta
das arestas e passo nominal 12; preservar setas, nós e seleção sobreposta;
árvore por campus, Geografia em Niterói, demais cursos em Volta Redonda;
pausa em caso de conflito de dados/tipo desconhecido; links sem importação
de XLS; filtro local nas três seções, persistente apenas na sessão;
`guiaDeEstudos` opcional por disciplina, após conteúdo programático, oculto
quando ausente/vazio, preservado em todos os fluxos.

**Decisões complementares:** margem de canto 8 (anterior), solda SVG
1 unidade externa/4 internas sem interação; fallback Outros e ordenação
pt-BR; campo guia não textual descartado isoladamente com aviso. Gerador
e snippet protegem grades enriquecidas e exigem revisão manual em caso
de divergência acadêmica. Nenhuma dependência ou fase nova.

**Dados e verificações:** seis PDFs convertidos com PDF.js 3.11.174 no
Chromium, 702 disciplinas (241 OB); cinco XLS, 466 códigos únicos, zero
conflitos. Cobertura 386/702, 183/241 OB. Administração tem 0/199
ementas porque o XLS contém apenas atividades complementares; manter
essa lacuna explícita até a chegada dos dados corretos. Matemática
preservada integralmente (81 guias). `npm test` 728/728 em Node 24.24.0.
Chromium headless em notebook, retrato e paisagem: UI, PDF, exportação e
tutorial passaram; capturas antes/depois das seis grades inspecionadas.
A ressalva histórica sobre indisponibilidade do Chromium foi superada
nesta etapa, mas as verificações físicas e a revisão estética do autor
continuam pendentes.

**Próxima etapa:** nenhuma aprovada. O autor revisará a entrega 14 antes de
definir novo escopo; não iniciar Busca/Semestre/Previsão automaticamente.

## Checkpoint 13 — rodada de melhorias (numeração dos arquivos vibe/)

A etapa 13 desta rodada é `vibe/13-new-features.md`, **não** o item histórico
"Etapa 13 — tutorial.html" do plano original abaixo. Base `4d200f8`, árvore
limpa. **CONCLUÍDA COM VERIFICAÇÃO VISUAL PENDENTE**: NF1 encaixe por colunas
durante arrasto, NF2 expansão/contração, NF3 suporte a ativo opcional sem arte,
NF4 alternativa incremental por coluna sem trocar o padrão. Relatório,
métricas, decisões e checklist em `vibe/13-new-features-relatorio.md`.
O comparador visual está em `vibe-scratch/comparar-layout.html`.
Node 24.24.0: 696/697 testes após a etapa (base 679/680; mesma falha de índice
de ementas). Verificação visual não executada: Chromium/Playwright sem binário.

**Decidido pelo autor:** snap ligado, x durante arrasto, coluna 1 a ilimitada,
y livre, preferência da sessão; fatores 1,15/recíproco em ambos os eixos,
quinas manuais transformadas; layout incremental alternativo e não
automático; suporte à imagem estática autorizada `assets/tutorial/clippy.png`
sem incluir imagem. Decisões complementares: pivô e régua de encaixe na origem
canônica do mundo, contração sem nova colisão, co rígido, fixos preservados,
futuros livres ignorados; ordem do JSON e coluna 0 preservadas. Sem alteração
de schema. Nenhum trabalho da Fase 2/3.

**Etapa 14 desta rodada:** encerrada conforme o checkpoint 14 acima.

A seguir, histórico completo do checkpoint 12 com protocolo preservado.

## 0. Escopo e protocolo (obrigatórios)

**Escopo = Fase 1 da spec (§1).** A IA **NÃO** implementa: aba **Busca** e aba **Semestre** (§9.1, §9.2); aba **Previsão** e seu algoritmo (§9.3, documento à parte); campos de schema além dos da spec; leitura de **atividades complementares** (`AC` não é nó do grafo, §4); tema escuro; build, bundler, TypeScript ou `npm install` para o site. **Não reescreve `core/ementas.js`** (§3.10): ele vem pronto (hoje `scripts/ementas.js`); a IA o move, escreve seus testes (grupo 12) e implementa só o que o rodeia (carga por `fetch` e UI). **O site não tem script de dados offline nem etapa de build** (Node serve só para `node --test`); scripts de **apoio ao desenvolvimento** (regenerar `data/matriz-json/` com Node, conferir no navegador) vivem em `vibe-scratch/`, fora do site e do `npm test` (D34). O `core/graph.js` implementa e testa `disponiveis`/`fechamentoCo` já na Fase 1 (§3.9), **sem UI** para elas. Se uma dependência exigir item proibido, parar e perguntar; nunca criar versão provisória.

Protocolo por etapa:
1. Uma etapa por vez; só começa depois de o usuário aplicar/testar a entrega anterior.
2. No início: ler a spec (seções indicadas em "Ler antes"), esta seção 0 e o estado da etapa; examinar a árvore real (incluindo alterações locais do usuário); enviar **uma única mensagem** com ≤ ~12 perguntas **numeradas**, agrupadas (contexto, opções, recomendação, se **bloqueia**), sem código; implementar só após a resposta. Não perguntar o que já está DECIDIDO.
3. Lacuna no meio da etapa: parar e perguntar. Escopo fechado: problemas fora da etapa são relatados, não corrigidos. Não reabrir decisões sem problema concreto + autorização. Sugestões retroativas vão em apêndice separado.
4. Entrega (DECIDIDO: o repositório é git): `git add -A -N . && git diff --binary HEAD > NN-nome.patch` (**com `HEAD`**: sem ele, remoções e renomeações já no índice ficam fora do patch; ajuste feito na Etapa 1, ver Apêndice A), gerado contra a árvore atual (registrar o commit-base e as alterações locais), sem binários nem arquivos do usuário alheios à etapa (`ignore.*` já está no `.gitignore`; `ignore.old/` nunca entra). Validar com `git apply --check` e aplicando numa **clone limpa** do commit-base, rodando os testes lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
5. Cada entrega = `NN-nome.patch` + `NN-nome-checkpoint.md` (este arquivo atualizado, pronto para substituir `vibe/plan.md`). Marcar a etapa **CONCLUÍDA** / **CONCLUÍDA COM VERIFICAÇÃO PENDENTE** / **PENDENTE**; registrar decisões como **DECIDIDO** / **PROPOSTA** / **ABERTO**.
6. Verificações que a IA **pode** rodar: `npm test` (que executa `node --test`; ver D12) com Node ≥ 20 e zero dependências; `node --check` em todo `.js`; `python3 -m http.server` só como apoio (não há mais script Python de dados). Verificações dependentes de disponibilidade do ambiente: navegador real (Chromium + Playwright) e **CDNs** (cdnjs/jsDelivr/unpkg ficam fora da rede liberada do sandbox). Nesta integração, Playwright está instalado, mas o binário do Chromium não está disponível. Por isso **toda etapa de UI termina "CONCLUÍDA COM VERIFICAÇÃO PENDENTE"** com uma **checklist manual** para o usuário; versões exatas de CDN vêm do usuário ou da spec (pdf.js `3.11.174`; as URLs exatas estão no `ignore.old/index.html`, que não é versionado), nunca de memória. **Nunca declarar teste que não rodou.**
7. Mensagem final curta: resumo; nome do pacote/checkpoint; comandos para aplicar/testar; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo); o que a próxima etapa pergunta.

Convenções de código (resumo da spec §2; ela manda): JavaScript puro, ES modules, sem build; **tudo roda no navegador**; **toda lógica testável em `core/`, sem DOM, sem import de CDN e sem APIs de Node** (os arquivos de teste, esses sim, podem usar `node:fs`/`node:vm`); UI só orquestra; textos de UI, mensagens e comentários em pt-BR; identificadores seguem o estilo do código existente; caminhos **relativos** (o site vive em `/grade/`); toda chave de `localStorage` com prefixo `grade:`; conteúdo do JSON é **não confiável** e sempre renderizado com `textContent`.

## 1. Contexto (estado do repositório; atualizado após a integração)

Ferramenta 100% estática (GitHub Pages: `padeir0.github.io/grade/` e `.../tutorial.html`) para o aluno da UFF inspecionar/montar a grade: grafo interativo de disciplinas (nós) e requisitos (arestas ortogonais), menu inferior com abas, estado único num `.json`.

Estado integrado (base `6b78b60`, árvore limpa no anexo): existem `index.html`, `tutorial.html`, `js/main.js`, `js/ui/`, `css/`, `js/core/`, `js/pdf/`, `js/dados.js`, `js/carregar.js`, testes e dados. As quatro abas e o tutorial foram entregues pelas trilhas 05–11. `npm test` da base: 672 aprovados; após os fixes e novos testes: 680 aprovados (Node 24.24.0). O autor testou a base em notebook Chrome e Moto G8 Plus Chrome, funcionando bem em geral, com as ressalvas registradas na integração; não verificou ainda este patch. O teste de fumaça Chromium foi impedido pelo binário ausente.
- `data/matriz-pdf/` (4 PDFs de exemplo), **`data/matriz-json/`** (4 `.json` **no formato novo**, regenerados pelo conversor, **enxutos** — sem `view`/`student` — e com os quatro textos vazios; **81 + 68 + 85 + 78 = 312 disciplinas** = 167 obrigatórias + 145 optativas/eletivas; mais `index.json`) e `data/ementas/` (3 `.xls`, na verdade CSV UTF-8, e `index.json`). Os 4 `.json` passam no `validarGrade` com `fatais` e `descartes` vazios.
- `ementas.js` sobre os `.json` regenerados: **155 de 167** obrigatórias com linha nos `.xls` (37 + 32 + 44 + 42, as mesmas 12 sem linha da spec), 0 avisos, idempotente; das **145 optativas/eletivas**, **15** ficam sem linha (Matemática 4, Física 0, Química Bacharelado 3, Química Licenciatura 8).
- PDFs de exemplo (contagem de linhas por tipo): Matemática `OB 34 · O 47 · AC 5`; Física `OB 39 · O 29 · AC 6`; Química Bacharelado `OB 47 · O 31 · ON 7 · AC 2`; Química Licenciatura `OB 47 · O 18 · ON 16 · AC 5` (as `AC` são omitidas do JSON). **Todas** as `O`/`ON`/`AC` caem na seção "Não periodizada". **Nenhum `EL`** aparece nos exemplos (o caminho `EL` só tem teste sintético).

Fases: 1 (este plano) · 2 (Busca, Semestre) e 3 (Previsão) **fora de escopo**.

## 2. Decisões (DECIDIDO, PROPOSTA e ABERTO)

- **D1.** Schema, validação, importação, exportação e persistência são os de §3 da spec; o `.json` é o único estado. Chave `grade:v1` (e opcional `grade:v1:ui`).
- **D2.** Estrutura de arquivos da spec (§2) é a base: `index.html` **na raiz** do repositório (= raiz do site) e `tutorial.html` ao lado, finos (DOM montado por JS num único módulo; diferem só pela flag `GRADE_MODO`), `js/core/` puro, `js/pdf/iduff2json.js`, `js/dados.js`, `js/ui/`, `css/`, `tests/`, `package.json` mínimo. As pastas `data/matriz-json/` (grades embutidas + `index.json`), `data/matriz-pdf/` (exemplos), `data/ementas/` (`.xls` + `index.json`) e `vibe/` **já existem** (organização do autor). Nomes finos de arquivos novos: decisão da IA, registrada no checkpoint.
- **D3.** Remover `scripts/iduff2json.py`, `scripts/test.js` e `scripts/ementas2json.py` (§4); descartar `ignore.old/index.html` (não versionado), reaproveitando só a mecânica (pdf.js por CDN + worker, drag-and-drop, `ParseError` na tela); `scripts/ementas.js` → `js/core/ementas.js` e `scripts/iduff2json.js` → `js/pdf/iduff2json.js` (`git mv`); `scripts/` desaparece ao fim.
- **D4.** Dependências externas só por CDN com **versão exata**; implementação **própria** para grafo, roteamento e layout; lib só para tema (ex. 98.css) e balões do tutorial, se couber (§2, §5.9, §7).
- **D5.** Testes: só unitários em `node --test`, zero dependências, sobre `core/`, sem PDF real (§8). Os 12 grupos de teste da spec são distribuídos pelas etapas (seção 4 deste plano).
- **D6.** Co-requisito = restrição de mesmo semestre, **não** dependência (fora de `ancestrais`/`descendentes`); `cargaHorariaMinima` = requisito global sobre `chConcluida` (§3.9). Constantes provisórias (média, VS, limites de CH) ficam **isoladas no topo** de `core/aluno.js` (e as de CH do semestre só entram na Fase 2).
- **D7.** Estética retrô (Windows 98 ou Platinum, **uma só**, a confirmar na Etapa 8), aplicada a UI e grafo; sem tema escuro.
- **D8.** Pointer Events para mouse e toque; celular é requisito de **primeira classe** em cada etapa de UI, não um remendo final (§5.11).
- **D9.** Aba define o comportamento do grafo (§5.8); pan/zoom funcionam em todas as abas; pan/zoom **não** são salvos no `.json`.
- **D10.** Desfazer/refazer: uma ação do usuário = uma entrada; profundidade ≥ 100; não persistido; importar/limpar zera (§5.10).
- **D11.** O conversor PDF→JSON recebe `pdfjsLib` **por parâmetro** (global do script clássico do pdf.js `3.11.174`); a saída nova é `{ curso, grade, periodos, maximoPeriodos, disciplinas }` sem `view`/`student` e com os quatro textos `""` (§4).
- **D12.** Comando de teste: `"test": "node --test"` **sem argumento**, com arquivos nomeados `*.test.js` dentro de `tests/`. Motivo (verificado no sandbox, Node 22): `node --test tests/` — a forma escrita na spec §2 — **falha** no Node 22 ("não encontra o módulo `tests`"), enquanto `node --test` sem argumento descobre `*.test.js` recursivamente e passa. Atenção: essa descoberta é **no repositório inteiro** e também executa arquivos chamados `test.js`, `test-*.js`, `*-test.js` ou `*_test.js` (verificado: o `scripts/test.js` atual **seria executado** e falharia) — por isso ele sai já na Etapa 1 e nenhum arquivo que não seja teste pode ter esses nomes. Isto **ajusta** a letra da spec §2 (`"node --test tests/"`, repetida em §10) mantendo sua intenção (Node ≥ 20, zero dependências). **DECIDIDO** (confirmado pelo usuário na Etapa 1); a spec **não** foi editada (ver Apêndice A).

- **D13.** Tudo roda no navegador; **não existe script de dados offline** (nem Node, nem Python). Node serve só para `node --test`. Por isso `core/` não usa APIs de Node (o teste de `ementas.js` confere isso rodando o módulo num `vm` isolado, grupo 12).
- **D14.** Ementas (spec §3.10): `lerEmentas`/`aplicarEmentas` aplicados (a) ao carregar **grade embutida**, (b) ao **converter PDF** e (c) no botão **Atualizar ementas** (uma entrada de histórico); **não** ao importar `.json` nem ao restaurar do `localStorage`. Carga por `fetch` em `js/dados.js`, sob demanda, com cache em memória na sessão; **falha nunca impede abrir a grade** (aviso na caixa de mensagens). Os textos fazem parte do estado e vão para o `.json` exportado e para `grade:v1`. Para atualizar ementas, o autor troca os `.xls` em `data/ementas/` (e `index.json`, se mudar a lista) e faz commit.

- **D15.** Isolamento de `ementas.js` (grupo 12): o teste lê `js/core/ementas.js` com `node:fs`, remove o prefixo `export ` das linhas e executa o texto como **script** num `vm` com contexto vazio (sem `process`, `require`, `document`, `fetch`…), comparando o resultado de um caso completo com o do módulo importado; também confere que o arquivo não tem `import` nem `export` fora de declarações. **Não** usa `vm.SourceTextModule`, que exige `--experimental-vm-modules` (verificado: indefinido sem a flag) e quebraria o `"node --test"` puro da D12. Vale para `ementas.js`, que não importa nada; os demais módulos de `core/` (que importam uns aos outros) são testados por `import` normal.
- **D16.** `engines.node >= 20` (spec). Todos os testes e verificações foram rodados **só no Node 22.23.5**; o Node 20 é suportado por declaração e **não foi verificado**.
- **D17.** `package.json`: `name: "grade"`, `private: true`, `type: "module"`, `engines.node: ">=20"`, `scripts.test: "node --test"`; **sem** campo `license` e sem arquivo LICENSE por ora (o autor decide depois). `README.md` curto em pt-BR (o que é, URLs do Pages, `python3 -m http.server`, `npm test`, estrutura; avisa que o `index.html` ainda não existe); a Etapa 14 o refaz.
- **D18.** `data/ementas/index.json` = `["Matematica-Ementas.xls", "Fisica-Ementas.xls", "Quimica-Ementas.xls"]` (ordem da spec §3.10); a ordem só afeta o `arquivo` de origem nas mensagens.
- **D19.** `tests/core/ementas.dados.test.js` é **temporário**: lê os `.json` do **formato antigo** de `data/matriz-json/` e os `.xls` reais, e confere 155/167, 0 avisos, idempotência, as 12 disciplinas em `sem` e o `index.json`. A **Etapa 4** o ajusta ou remove quando os `.json` mudarem de formato. **RESOLVIDO na Etapa 4 (D40):** removido e substituído por `tests/core/matrizes.dados.test.js`.

- **D20.** `core/graph.js`: funções puras, sem estado, com `grade` (objeto com `disciplinas`) como último argumento (exceto em `fechamentoCo`, D21); conjuntos devolvidos como `Set` em ordem determinística. Exporta `ancestrais`, `descendentes`, `coDe`, `coPor`, `chConcluida`, `disponiveis`, `fechamentoCo`, `selecaoValida`, `encontrarCicloPre`, `coIncompativeis`. Entrada tolerante: referência inexistente ignorada, código desconhecido devolve vazio, campo ausente vale vazio/zero, ciclos não causam laço. `cursando` não conta como concluída e continua candidata em `disponiveis`. `chConcluida` soma toda disciplina concluída. A regra "co satisfeito" fica só em `coSatisfeito`.
- **D21.** `fechamentoCo(selecao, grade, mudanca)`, com `mudanca` = `{ adicionou }` ou `{ removeu }`, devolve `{ selecao, adicionadas, removidas }` (Sets; os dois últimos só com efeitos colaterais). `mudanca` é o **terceiro** argumento (letra da pergunta 3 aprovada). Aceita a seleção de antes ou de depois do clique; desmarcar A não tira o co B; conserta também uma seleção que já chegou inválida; `mudanca` malformada lança `TypeError`.
- **D22.** `encontrarCicloPre` devolve um ciclo `[A, …, A]` (cada um exige o seguinte) ou `null`. `coIncompativeis` devolve todos os `{ a, b, caminho }` (caminho mais curto de B até A), só pela regra direta da spec §3.6.
- **D23.** A documentação das funções explica **os porquês** de o código ser feito daquela forma (pedido do usuário; vale para as próximas etapas). O usuário só vai revisar o código quando houver interface gráfica e/ou quiser modificar algo.

- **D24.** Forma normalizada do `view` (respostas da Etapa 3). (a) `noGrafo` ausente ⇒ obrigatória `true`, optativa/eletiva `false`, também quando há `view` sem `noGrafo` (a spec só cobria "sem `view`"). (b) `x` e `y` opcionais, **ambos ou nenhum** (um só, ou não finito, invalida o `view`); `noGrafo = true` sem posição significa "precisa de layout", de qualquer tipo, e o schema não inventa posição. (c) `arestas` é sempre um objeto; entradas ausentes continuam ausentes (faces e rotas padrão são calculadas na renderização); chaves fora de `pre ∪ co` são descartadas com aviso; entrada malformada invalida o `view` inteiro da disciplina (letra da spec), que vira "sem `view`". (d) `color` fica **ausente** quando o JSON não a traz (cor padrão por departamento é da paleta, Etapa 7); `#rrggbb` em qualquer caixa é normalizado para maiúsculas. Consequência: o "view completo" de spec §3.7 vale na camada `estado.js`/exportação (D33), não na saída bruta do `validarGrade`.
- **D25.** Retorno de `validarGrade`: `{ grade|null, fatais, descartes, studentDescartado }`; as três primeiras chaves são as da spec e a quarta (booleano) existe porque a spec quer o descarte de `student` "em estilo de erro", diferente dos demais descartes. `grade` é `null` se, e somente se, há fatal.
- **D26.** Mensagens em pt-BR, com caminho (`disciplinas.VMA00010.pre[1]: …`), valor recebido (truncado, `descrever.js`) e o esperado. Todos os defeitos são coletados; cada lista guarda no máximo 50 mensagens (`LIMITE_MENSAGENS`) mais "… e mais K". Formato antigo (`prerequisitos` sem `pre`, `descricao` sem `ementa`, `bibliografia` sem `bibBasica`, na raiz ou em `disciplinas`) gera **uma** mensagem própria mandando reconverter o PDF e encerra a validação. O BOM do texto é ignorado.
- **D27.** Co impossível por cadeia indireta (Apêndice A.5, agora resolvido): **fatal**. Regra geral: `pre` = semestre estritamente anterior, `co` = mesmo semestre ou anterior; a grade é inviável sse há ciclo em `pre ∪ co` com ao menos uma aresta `pre`. Implementada em `graph.js` como `encontrarCicloMisto(grade)` (só **acrescentada**: funções e testes da Etapa 2 intactos), por componentes fortemente conexos iterativos (linear) e devolvendo um ciclo como lista de `{ de, para, tipo }`. No `validarGrade` ela roda **primeiro**; só se achar algo rodam `encontrarCicloPre` e `coIncompativeis` (mensagens específicas), e na falta delas vale a mensagem do ciclo misto. Motivo: `coIncompativeis` é quadrático (Apêndice A.9) e assim uma grade válida nunca passa por ele.
- **D28.** O exemplo de spec §3.1 **não valida como impresso** (o `pre` aponta para `VFI00053` e `VMA00010`, ausentes de `disciplinas`). O teste de aceitação usa o exemplo literal **mais** duas disciplinas mínimas; outro teste confirma que o literal sozinho é recusado exatamente por esses dois `pre`. Idem para o trecho `VFI00006`/`VFI00005`. A spec não foi editada (Apêndice A.7).
- **D29.** `nomeArquivo`: slug do `curso`, `-`, slug da `grade`, `.json`. Slug = NFD sem marcas (transliteração: `ç` → `c`), minúsculas, qualquer sequência fora de `[a-z0-9._-]` vira um `-`, `-` repetidos colapsam, sem `-` nem `.` nas pontas; letras sem decomposição (ß, ø, alfabetos não latinos) viram `-`. Slug do curso vazio ⇒ `grade`; slug da grade vazio ⇒ omitido. Ex.: `quimica-volta-redonda-77.01.003.json`.
- **D30.** `serializar` usa `JSON.stringify(_, null, 2)` + newline final. Disciplinas por período crescente, preservando ordem original dentro dele, **período 0 no fim** (DECIDIDO na integração, alinhado ao D36). Antes da integração, a exportação seguia a letra da spec com período 0 no início. Campos ausentes (`color`, `x`, `y`) são omitidos; campos desconhecidos nunca saem.
- **D31.** Premissas aceitas: só valem as regras de `student` da spec §3.4 (`concluida` sem nota é válido; média ≥ 6 com `concluida = false` também, nada é inferido); `student`/`view` parciais são completados com defaults (`media`/`notaVs`/`dificuldade` = `null`, `cursando`/`concluida` = `false`); campo desconhecido é descartado só no nível em que aparece; `nome`, `grade` e os quatro textos aceitam qualquer string (só `curso` exige não vazia); **sem** limite de tamanho por campo (o limite de 5 MB do arquivo é da Etapa 8); `periodos` maior que o maior período usado é aceito; `pre`/`co` mantêm a ordem dada, `arestas` sai na ordem de `pre` e depois `co`, `quinas` não são arredondadas; a entrada nunca é alterada e a saída não compartilha estruturas com ela. `aluno.js` exporta `MEDIA_APROVACAO = 6` e `MEDIA_MINIMA_VS = 4` (provisórios, D6), mais `NOTA_MINIMA`, `NOTA_MAXIMA`, `DIFICULDADES`, `CAMPOS_ALUNO`, `alunoPadrao`, `validarAluno` (devolve a lista de problemas) e `completarAluno`.
- **D32.** Decisões menores tomadas pela IA **sem pergunta** (PROPOSTA; reversíveis): (a) código repetido na mesma lista `pre`/`co` é **descartado com aviso**, não fatal; (b) aresta sem `quinas` vale `null`, mas `saida` e `entrada` são obrigatórias; (c) `curso` só com espaços conta como vazio; (d) `undefined` vale como **ausente** em todos os níveis (objetos montados por código), inclusive para campos desconhecidos; (e) `descrever.js` (helper de mensagens) é um módulo à parte para `aluno.js` e `schema.js` não dependerem um do outro; (f) se o `student` foi descartado, não se avisa de campos desconhecidos dentro dele; (g) formato antigo só vale se o campo substituto **não** está presente (`prerequisitos` ao lado de `pre` é só campo desconhecido).
- **D33.** Contrato para as Etapas 6, 7 e 10: a saída de `validarGrade` pode faltar `color`, `x` e `y`. Antes de **exportar** (spec §3.7), o `estado.js`/UI deve completar `color` (paleta) e `x`/`y` (layout), pois "view completo" é invariante dessa camada. O schema **mantém** `x`, `y` e `arestas` de uma disciplina com `noGrafo = false` quando válidos: quem os descarta é a operação **Remover do grafo** (Etapa 10), conforme spec §5.6.

- **D34.** `vibe-scratch/` (Etapa 4, resposta 1): pasta **versionada, fora do site e do `npm test`**, para ferramentas que outra IA possa reaproveitar. Tem `package.json` próprio (`type: module`, única dependência `pdfjs-dist@3.11.174`, a mesma versão do CDN), `README.md`, `gerar-matrizes.mjs` (Node: converte os 4 PDFs com o **mesmo** conversor do site e grava `data/matriz-json/*.json` e `index.json`; `--check` só compara e sai com 1 se algo diferir) e `snippet-console.js` (navegador: converte os PDFs com o pdf.js do CDN e diz se o resultado é idêntico ao que está em disco). `.gitignore` ganhou `vibe-scratch/node_modules/` e `vibe-scratch/package-lock.json` (sem lockfile: a versão já é exata). Nenhum arquivo ali pode se chamar `test.js`, `test-*.js`, `*-test.js` ou `*_test.js` (D12). Isto **esclarece** a frase da spec §4.5 "sem etapa de Node" (agora: sem etapa de **build** no site; spec editada, A.11).
- **D35.** Os `.json` embutidos saem **enxutos** (resposta 2, opção b): `curso, grade, periodos, maximoPeriodos, disciplinas`, cada disciplina com `nome, tipo, periodo, cargaHoraria, cargaHorariaMinima, ementa, conteudo, bibBasica, bibComp, pre, co`, **sem** `view` nem `student`. O texto vem de `serializarMatriz` (`core/iduff.js`: `JSON.stringify(_, null, 2)` + `\n`, mesmo estilo de D30), **não** de `serializar` (que grava `view`/`student` padrão, 11 linhas a mais por disciplina, contra a spec §4.6). `schema.js` não foi tocado. O teste de dados confere que cada arquivo em disco é **exatamente** `serializarMatriz(JSON.parse(arquivo))`.
- **D36.** Ordem de `disciplinas` nos embutidos (resposta 3, opção b): obrigatórias por `periodo` (ordem do PDF dentro do período) e, depois, as não periodizadas (ordem do PDF). Spec §4.5 editada de acordo. **Não** altera `serializar` (D30 continua ABERTO para a exportação do app).
- **D37.** Optativa/eletiva/`ON` que o PDF traga num período numerado: sai com `periodo 0` e **aviso** com o período original (resposta 4). `EL` é tratada exatamente como `O` (mapeia para `eletiva`); só tem teste sintético, sem PDF real. Não ocorre nos 4 PDFs.
- **D38.** (Respostas 5a/5b.) **Obrigatória** que tenha optativa/eletiva como pré **ou** co-requisito ⇒ `ParseError`, com **uma linha por caso**, no texto "disciplina obrigatória (CÓDIGO) não pode ter como pré-requisito uma disciplina optativa (CÓDIGO)" (ou "co-requisito"/"eletiva"); todos os casos entram na mesma mensagem. Nunca ocorre nos 4 PDFs. **Co-requisito declarado pela optativa** para uma obrigatória (5 casos reais) é mantido **sem aviso**; o aviso "co-requisito de outro período" continua só para obrigatórias. Requisito que aponta para tipo omitido (`AC`) é removido **com aviso**.
- **D39.** Nomes (resposta 6): `titleCase` separa a pontuação das pontas da palavra (`(Desativada)` deixa de virar `(desativada)`), junta o hífen de quebra de linha (`Teórico- Práticas` → `Teórico-Práticas`, mantendo o `" - "` separador) e reconhece algarismo romano entre parênteses. "(Desativada)" **permanece** no nome (VMD00055 nos dois cursos de Química). Regressão: nome, período, carga horária e `pre` das 167 obrigatórias idênticos aos `.json` antigos. `CORRECOES_DE_NOME` continua com os dois erros conhecidos; comparando os nomes dos PDFs com a coluna `Nome` dos `.xls` não apareceu outro erro de acento.
- **D40.** Teste de dados (resposta 7): `tests/core/ementas.dados.test.js` (D19) **removido**; `tests/core/matrizes.dados.test.js` o substitui: `index.json` das ementas e dos `.json`, formato canônico, `validarGrade` sem fatais nem descartes, contagens (34/39/47/47 obrigatórias; 47/29/38/31 optativas e eletivas), ordem, sem `view`/`student`, textos vazios, nenhuma obrigatória dependendo de optativa, `CHPre-Req` esperados (1600, 120, 2055), `aplicarEmentas` com **piso de 155 das 167** obrigatórias, 0 avisos, grade ainda válida e idempotência. As optativas **não** têm asserção de cobertura (só informadas no checkpoint). Se um PDF ou `.xls` for trocado, as constantes do teste são atualizadas de propósito.
- **D41.** Decisões menores da IA **sem pergunta** (PROPOSTA; reversíveis): (a) `core/iduff.js` guarda tudo que tem regra (`ParseError`, `exigir`, `extrairCabecalho`, `nomeDoCurso`, `mapearTipo`, `titleCase`, `lerChPreReq`, `lerRequisitos`, `finalizarLinhas`, `conferir`, `converter`, `serializarMatriz`); `js/pdf/iduff2json.js` só **lê** o PDF e exporta `iduff2json(pdfjsLib, bytes) → { json, warnings }` e `ParseError`; (b) cada campo do cabeçalho termina no **próximo rótulo conhecido** (e não num terminador fixo), porque a ordem de leitura do cabeçalho varia entre PDFs (a 1ª versão terminava o curso em "Versão:" e engolia "Titulação: LICENCIADO…" no PDF da Licenciatura; corrigido e coberto pelos 4 cabeçalhos reais usados como fixtures); (c) o cabeçalho é lido só até o primeiro "Nº período"; aceita "Enfâse" (sic, como no PDF) e "Ênfase"; (d) `ParseError` extra: obrigatória em período maior que o previsto, duração prevista < 1, máxima < prevista; (e) conferências de carga horária só para obrigatórias (spec), as de requisito (código existe, rótulo de período bate) para **todas** as linhas; (f) os avisos de `AC` são **um por tipo**, listando os códigos; (g) `CHPre-Req` vale para todos os tipos (visto em optativas: 1000 h); (h) `extras` deixou de existir.

### Decisões das trilhas 01–11 (renumeradas, prefixos preservados)

Propostas permanecem PROPOSTA, conforme resposta 10; decisões substituídas têm ressalva explícita no novo bloco de integração. Justificativas e limitações completas nos relatórios de origem.

- **D42 (T01-D1) — DECIDIDO.** "Mesma coluna" é `|dx| < 160`; no empate de altura, `S→N`.
- **D43 (T01-D2) — DECIDIDO.** `quinas: []` tem a mesma geometria de `null` (continua `automatica: false`).
- **D44 (T01-D3) — DECIDIDO.** Quina nova fica entre os dois stubs; no empate, o trecho mais perto da mãe.
- **D45 (T01-D4) — DECIDIDO.** `LADO_NO` 128, `STUB` 16, `PASSO_CONTATO` 2, `ESPESSURA_ARESTA` 4.
- **D46 (T01-D5) — DECIDIDO.** Testes simples: mulberry32, 3000 casos de `rotear`, 300 grades com 8 edições cada.
- **D47 (T01-D6) — PROPOSTA.** **Ajuste no algoritmo da spec:** entre os dois conectores em L válidos, prefere o que não deixa o próximo alvo exatamente atrás.
- **D48 (T01-D7) — PROPOSTA.** Se inserir só a quina clicada mudaria o desenho (desvios), os cantos atuais também viram waypoints.
- **D49 (T01-D8) — PROPOSTA.** Operar pela direção ignorada de um co mútuo lança `TypeError`, em vez de editar sem efeito.
- **D50 (T01-D9) — PROPOSTA.** Materializar ou inserir em aresta não desenhada lança `TypeError`; idem `definirFace` sem entrada e sem posição. Índice de quina inválido lança `RangeError`.
- **D51 (T01-D10) — PROPOSTA.** `completarArestas` olha a posição, não `noGrafo` (letra do contrato).
- **D52 (T01-D11) — PROPOSTA.** `encaixarFace` sobre a diagonal escolhe `E`/`W`.
- **D53 (T02-D1) — DECIDIDO (resp. 1).** Passos fixos e parada antecipada. Constantes no topo: `ITERACOES_MAX = 500`, `LIMIAR_PARADA = 0.01`, `AMORTECIMENTO = 0.5`, `PESO_CENTRALIZACAO = 0.05`.
- **D54 (T02-D2) — DECIDIDO (resp. 2); o solver é escolha técnica minha, ver nota 1.** O empilhamento por coluna usa um solver exato (PAV, `layout-isotonica.js`) em vez de empurrões entre pares. A ordem dentro da coluna é a do JSON e nunca muda; só o `y` se move. Não há minimização de cruzamentos. Qualidade "bonita" fica para depois.
- **D55 (T02-D3) — DECIDIDO (resp. 3).** Folga horizontal borda a borda = `5·stub`; folga vertical = `2·stub`; `x` da coluna `c` = `c·(lado + 5·stub)`, com o período 1 em `x = 0`; `y` centrado em 0.
- **D56 (T02-D4) — DECIDIDO (resp. 4).** Coluna de período vazio é mantida: o `x` depende só do número do período.
- **D57 (T02-D5) — PROPOSTA, ver nota 2.** Período `0` no grafo: a optativa/eletiva vai para a coluna logo à direita do seu último pré-requisito desenhado; fica na mesma coluna de um co-requisito desenhado (em qualquer direção); sem nenhum dos dois vai para a coluna `periodos` (a primeira depois da última). Pré-requisito fora do grafo não conta. Cadeias e `co` mútuo resolvem por ponto fixo.
- **D58 (T02-D6) — DECIDIDO (resp. 6).** `co` entre colunas diferentes só atrai como vizinho comum (mesmo peso de `pre`).
- **D59 (T02-D7) — PROPOSTA, ver nota 3.** Pares e cadeias de `co` na mesma coluna formam um bloco rígido (posições consecutivas, na ordem do JSON), e o bloco anda junto. A atração tem o mesmo peso de `pre`; não há força extra.
- **D60 (T02-D8) — DECIDIDO (resp. 8).** `posicionar`: os fixos atraem os vizinhos novos e são obstáculos. O `x` de uma coluna com fixos é a mediana deles (no número par, a do meio de baixo). Fixo de outra coluna que invade a faixa horizontal também é obstáculo.
- **D61 (T02-D9) — DECIDIDO (resp. 9), com a ressalva da nota 4.** `posicaoLivre`: espiral de Arquimedes com passo `lado/4`; devolve o primeiro ponto livre (aproximação do mais próximo, com precisão de `lado/4`). A folga é `lado/4`, ver nota 4.
- **D62 (T02-D10) — DECIDIDO (resp. 10).** Tolerância (D24c): `noGrafo` ausente vale o padrão da spec na hora (obrigatória sim, optativa/eletiva não), sem gravar; `noGrafo` explícito sempre vale; só conta como posicionado quem tem `x` **e** `y` finitos.
- **D63 (T02-D11) — PROPOSTA.** Rede de segurança no fim: quem ainda sobrepõe algo já colocado vai para o ponto livre mais próximo. Só age com fixos em posições arbitrárias; na grade normal nunca age. A saída é arredondada em 2 casas.
- **D64 (T02-D12) — PROPOSTA.** Em `posicionar`, os blocos livres são distribuídos entre os vãos que os fixos deixam na coluna uma só vez, no começo, de forma gulosa e em ordem. Em empate vence o vão de cima.
- **D65 (T03-D1) — DECIDIDO.** Com gesto aberto, `desfazer`/`refazer`/`aplicar` lançam `Error`; `abrir`/`limpar`/`carregarSalvo` **cancelam** o gesto (sem evento de gesto; o handle fica inerte: `atualizar`/`concluir` lançam, `cancelar` é no-op). Getter novo `estado.emGesto`. `gravarAgora` grava sempre a grade **confirmada**, nunca o rascunho.
- **D66 (T03-D2) — DECIDIDO.** `abrir` **copia** a grade recebida; toda grade que vira atual é **deep-frozen** por padrão (mutar fora de `aplicar`/gesto lança `TypeError`). Parâmetro opcional `congelar = true` (aditivo ao contrato) para desligar.
- **D67 (T03-D3) — DECIDIDO.** `concluir` e `cancelar` notificam `{origem:"gesto"}`; todo evento de gesto traz o campo extra `fase`: `"andamento" | "concluido" | "cancelado"` (só eventos de gesto têm `fase`). Iniciar o gesto não notifica.
- **D68 (T03-D4) — PROPOSTA.** Mutador que lança (ou é assíncrono) em `gesto.atualizar` **cancela o gesto inteiro** e a exceção sobe: dá a mesma garantia de `aplicar` ("exceção ⇒ nada muda"); o rascunho vivo ficaria pela metade.
- **D69 (T03-D5) — PROPOSTA.** Cópia própria (`estado-copia.js`) em vez de `structuredClone`/JSON: compartilha strings (ver Peso) e **lança** diante de não-JSON (função, `Map`, classe) ou ciclo (`RangeError`, com mensagem). Trata a chave `__proto__` de um JSON não confiável.
- **D70 (T03-D6) — DECIDIDO.** `atrasoGravacaoMs = 300` (padrão do contrato); `<= 0` grava na hora (síncrono). Debounce *trailing*, sem teto máximo.
- **D71 (T03-D7) — PROPOSTA.** `aplicar` com mutador que não altera nada **cria entrada** mesmo assim (contrato literal: "sucesso = 1 entrada"); sem comparar grades.
- **D72 (T03-D8) — DECIDIDO.** `persistencia.semArmazenamento` vem de `ErroSemArmazenamento` (`adaptadorLocalStorage(null)` ou `SecurityError`; qualquer adaptador pode sinalizar com a propriedade `semArmazenamento`). Notifica `"persistencia"` **só em transição** (ok→falha, falha→ok, erro diferente). `persistencia` é um objeto novo e congelado a cada mudança; `erro` é o objeto lançado.
- **D73 (T03-D9) — PROPOSTA.** Ouvinte de `aoMudar` que lança não impede os outros nem desfaz a ação; o erro é relançado depois por `agendar(fn, 0)` (aparece no console). Eventos são congelados. `aoMudar` não chama o `cb` ao assinar.
- **D74 (T03-D10) — DECIDIDO.** `carregarSalvo`: `"vazio"` (null/""), `"aberta"`, `"invalida"` (mensagens = fatais), `"erro"` (leitura que lança, não-texto, `preparar` que lança ou devolve lixo). Em `"aberta"`, `mensagens` = descartes e o campo extra `studentDescartado`. **Não agenda gravação** em `"aberta"`. Cancela gravação pendente. Só `"aberta"` deixa grade; os outros esvaziam o estado e zeram o histórico.
- **D75 (T03-D11) — DECIDIDO.** **Limitação aceita:** depois de `"invalida"`, a próxima gravação sobrescreve o texto inválido da chave (a spec só proíbe apagá-lo automaticamente). Sem backup (exigiria método novo no adaptador e chave nova no `localStorage`).
- **D76 (T03-D12) — PROPOSTA.** `adaptadorLocalStorage` recusa chave que não comece com `grade:` (origem compartilhada com outros projetos). `adaptadorMemoria.escrever` recusa não-texto.
- **D77 (T03-D13) — PROPOSTA.** Mutador assíncrono (devolve `Promise`) em `aplicar` é recusado com `TypeError`. Rótulo vazio ou não-texto: `TypeError`. `aplicar`/`iniciarGesto` sem grade aberta: `Error`.
- **D78 (T03-D14) — PROPOSTA.** `podeDesfazer`/`podeRefazer`/rótulos refletem só o histórico (não o gesto), para não mudarem sem notificação quando um gesto começa; `desfazer`/`refazer` lançam durante o gesto (a UI checa `estado.emGesto`).
- **D79 (T04-D1) — DECIDIDO.** `ajustarATela` não amplia além de 1×; o zoom manual vai até 3×.
- **D80 (T04-D2) — DECIDIDO.** Grade que não cabe em 0,15 fica em 0,15, centralizada, com bordas cortadas.
- **D81 (T04-D3) — PROPOSTA.** `normalizarCor` aceita só `#RRGGBB`, como o `schema.js`. `luminancia`, `contraste` e `corDoTexto` lançam `TypeError` para cor inválida.
- **D82 (T04-D4) — PROPOSTA.** `terminar()` e `cancelar()` zeram `disparou`, para um clique de mouse não herdar o toque longo anterior.
- **D83 (T04-D5) — PROPOSTA.** `prepararGrade` lança `Error` (com o código) se o layout deixar um nó do grafo sem posição.
- **D84 (T04-D6) — DECIDIDO.** Paleta de 10 pastéis, todos com texto preto.
- **D85 (T04-D7) — DECIDIDO.** Cor fixa para os 9 prefixos das grades embutidas; hash para os demais.
- **D86 (T04-D8) — DECIDIDO.** Zoom entre 0,15 e 3.
- **D87 (T04-D9) — PROPOSTA.** Distâncias de gesto em linha reta. Cancela o toque longo só acima de 8 px; é arrasto só acima de 4 px.
- **D88 (T05-D1) — DECIDIDO.** Testes de integração podem consumir rota/paleta/preparar/layout reais, já na base. Não modificar módulos alheios.
- **D89 (T05-D2) — DECIDIDO.** Pré contínua com seta triangular 10 × 10, co tracejada 8/6 sem seta; contorno escuro e traço de ESPESSURA_ARESTA; destaque substitui a cor do traço.
- **D90 (T05-D3) — DECIDIDO.** Nome até 4 linhas com reticência; período, média com vírgula/selo VS e 1–3 pontos; fonte de sistema, sem esconder texto em zoom baixo.
- **D91 (T05-D4) — DECIDIDO.** Botão principal para pan/clique; modo que assume exclui outros ponteiros; segundo dedo converte pan em pinça e cancela clique.
- **D92 (T05-D5) — DECIDIDO.** Redesenho por conteúdo, agrupado por RAF; renderizar síncrono, ajuste instantâneo acima do menu, grade vazia restaura viewport inicial; sem ajuste automático ao abrir.
- **D93 (T05-D6) — PROPOSTA.** Cores #1e50c8, #d02020, #f0a000 (azul, vermelho, âmbar); destaque do nó por contorno espesso para conservar a cor definida pelo aluno e seu contraste. Em intersecções, âmbar tem precedência visual e selecionado tem contorno branco. Opacidade 0,23 nos esmaecidos.
- **D94 (T05-D7) — PROPOSTA.** Área invisível de 24 px de tela via vector-effect: non-scaling-stroke; não captura no modo fixo/visualizar. Roda do trackpad usa fator próprio.
- **D95 (T06-D1) — DECIDIDO.** Tema Windows 98, CSS próprio sem CDN; fundo #008080, fontes de sistema.
- **D96 (T06-D2) — DECIDIDO.** Legenda em quinto botão da mini-barra, incluindo contínua/tracejada e as três cores de destaque.
- **D97 (T06-D3) — DECIDIDO.** LocalStorage normal, adaptadorLocalStorage(null) para indisponibilidade; aviso único, falhas de gravação comunicadas por transição. Tutorial só em memória, sem preferências nem grade real.
- **D98 (T06-D4) — DECIDIDO.** Ctrl/Cmd+Z e Shift+Z; sem Ctrl+Y, campos editáveis ou gesto aberto. Esc trata a camada do topo, confirmação cancela; foco preso em modal.
- **D99 (T06-D5) — DECIDIDO.** Aviso discreto por 6 s; mensagens em pt-BR.
- **D100 (T06-D6) — DECIDIDO.** Selecionar aba não expande/recolhe; 120 px a 60% da janela (limite físico se menor que 120), também em paisagem. Preferência só de altura. Ajuste inicial de 40%.
- **D101 (T06-D7) — DECIDIDO.** Popover mobile (<600 px) no rodapé acima do menu, máximo 50% da área disponível, com rolagem; página com viewport-fit=cover sem bloquear zoom nativo.
- **D102 (T06-D8) — PROPOSTA.** Textos de avisos centralizados em core/menu-avisos.js. Descarte de student na restauração em nível erro. Mostra erro de montagem, inclusive falha de importação da trilha 05.
- **D103 (T06-D9) — PROPOSTA.** Em pagehide/visibilitychange drena o debounce se houve alteração desde a restauração: não regrava uma grade restaurada com descartes só por visitar e fechar.
- **D104 (T06-D10) — PROPOSTA.** Popover fecha por troca/limpeza de grade e por desfazer/refazer no Editar (formulário potencialmente obsoleto); em Visualizar mantém a ficha atualizável, de acordo com o controlador da trilha 08.
- **D105 (T06-D11) — PROPOSTA.** Teclado da alça: Enter/Espaço alternam e setas sobem/descem em 24 px.
- **D106 (T07-D1) — DECIDIDO.** Testes de integração com módulos reais de 01–04 já na base; não corrigir arquivos alheios se houver bug.
- **D107 (T07-D2) — DECIDIDO.** Fatais em caixa de erro e nada muda; warnings PDF, avisos de ementas e descartes agrupados; student descartado em nível erro. Resumo discreto das ementas, com até cinco códigos sem ementa e contagem restante.
- **D108 (T07-D3) — DECIDIDO.** Atualizar ementas cria uma entrada se os quatro campos mudarem; sem mudança, informa que já estão atualizadas sem entrada vazia no histórico.
- **D109 (T07-D4) — DECIDIDO.** Drag-and-drop de página inteira enquanto Importar estiver ativa. Fora do painel, modal de tipo; dentro, detecção direta.
- **D110 (T07-D5) — DECIDIDO.** pdf.js falhando ao carregar informa e permite retry; cache só de leituras bem sucedidas; PDF sem %PDF- não aceito; copiar falhando sugere Exportar JSON.
- **D111 (T07-D6) — PROPOSTA.** Modal lista só os tipos que a Fase 1 importa (matriz curricular PDF e grade JSON), explica que histórico escolar PDF e ementas avulsas XLS ainda não estão disponíveis.
- **D112 (T07-D7) — PROPOSTA.** Operações de carga bloqueiam concorrência entre si; se a grade mudar durante fetch/conversão, não sobrescrevem essa alteração sem nova tentativa. Índice de grades lido na ativação da aba.
- **D113 (T07-D8) — PROPOSTA.** Nome de índice validado como arquivo simples sem separadores nem caracteres de query; não inventa caminhos. PDF por magic bytes, JSON por extensão ou conteúdo; seleção do tipo no modal é checada contra a detecção.
- **D114 (T08-D1) — DECIDIDO.** Ocultar seções vazias; se as quatro vazias, só “Sem ementa disponível.”
- **D115 (T08-D2) — DECIDIDO.** Cabeçalho fixo, um corpo rolável; ordem nome/código/tipo/período/CH, situação, requisitos, ementa, conteúdo, bibliografias.
- **D116 (T08-D3) — DECIDIDO.** Fechar popover por pan/clique fora não limpa destaque; clique no fundo, Esc, troca de aba, outra grade ou nó que sai limpam; tocar mesmo nó reabre ficha. Roda acompanha nó.
- **D117 (T08-D4) — DECIDIDO.** Situação sempre; notas com vírgula sem arredondamento na ficha; dificuldade se definida; requisitos fora do grafo marcados.
- **D118 (T08-D5) — DECIDIDO.** Instrução curta e legenda pré/dependentes/co; texto IdUFF como vem; itens de requisitos somente texto, sem navegação.
- **D119 (T08-D6) — PROPOSTA.** CSS flex com cabeçalho no máximo 45% da ficha para permitir rolagem mesmo com nome muito longo, amostras usam variáveis da trilha 05; foco na rolagem do corpo em vez de seções aninhadas.
- **D120 (T09-D1) — DECIDIDO.** Marcar concluída, pelo checkbox ou pelo popover, implica desmarcar `cursando`. Desmarcar concluída não passa a marcar cursando.
- **D121 (T09-D2) — DECIDIDO.** Se as notas existentes não permitem conclusão, recusar o checkbox com aviso. Nenhuma nota é modificada; nenhuma entrada de histórico é criada.
- **D122 (T09-D3) — DECIDIDO.** Permitir remover obrigatória com dependentes desenhados, mediante confirmação que informa a quantidade de descendentes transitivos ainda no grafo. Delegar a remoção a `removerDoGrafo`; requisitos e dados continuam intactos.
- **D123 (T09-D4) — DECIDIDO.** Preservar a cor importada fora da paleta como opção do seletor de cor. O aluno pode substituí-la por uma cor da paleta.
- **D124 (T09-D5) — DECIDIDO.** Havendo vários contatos dentro do alvo tocado, apresentar um seletor de arestas. O usuário pode escolher e destacar uma alça para arrastar ou trocar sua face por um dos quatro botões.
- **D125 (T09-D6) — DECIDIDO (briefing/spec).** Média ou VS vazia vira `null`; movimento livre do nó (sem colisão nem layout durante o arrasto); quinas manuais permanecem em coordenadas de mundo.
- **D126 (T09-D7) — PROPOSTA.** Campos de texto para notas aceitam vírgula ou ponto decimal; rejeitam expoente/hexadecimal/texto e delegam a faixa e relações de notas a `validarAluno`. Campo de dificuldade vazio vira `null`. Campos omitidos preservam os dados anteriores.
- **D127 (T09-D8) — PROPOSTA.** Captura do ponteiro na raiz estável do grafo, não na alça que será destruída a cada redesenho. O gesto abre ao ultrapassar o limiar, exceto criação de quina (abre no pointerdown). Cancelamento do ponteiro, perda de captura, segundo dedo, perda de foco ou troca de aba cancela a edição pendente.
- **D128 (T09-D9) — PROPOSTA.** Preservar o deslocamento inicial de arrasto dos nós e quinas, evitando salto no início. Cancelar o toque longo assim que o movimento passar do limiar do arrasto compartilhado, evitando mover e excluir simultaneamente.
- **D129 (T09-D10) — PROPOSTA.** Checkbox nativo com rótulo acessível e foco recuperado após redesenho. Contato oferece troca de face também por botões; quina focada aceita Delete/Backspace como alternativa à remoção secundária.
- **D130 (T09-D11) — PROPOSTA.** Fechar popover se a grade sofrer outra alteração. Confirmação assíncrona de remoção/reorganização não age sobre uma grade ou ativação da aba diferentes daquelas para as quais foi pedida. Reorganizar mantém o viewport.
- **D131 (T10-D1) — DECIDIDO.** Exibir cartão fantasma no arrasto.
- **D132 (T10-D2) — DECIDIDO.** Cancelar o arrasto quando soltado sobre o menu ou fora do grafo visível, sem entrada no histórico.
- **D133 (T10-D3) — DECIDIDO.** Avisar sobre pré-requisitos fora do grafo, sem bloquear a adição.
- **D134 (T10-D4) — DECIDIDO.** Alça de arrasto de 44 px em cada item para toque, mantendo a rolagem natural pelo restante do item; mouse pode arrastar o cartão, exceto o botão.
- **D135 (T10-D5) — DECIDIDO (contrato).** Ordenação das três seções por nome sem acentos, depois código.
- **D136 (T10-D6) — PROPOSTA.** Colação pt-BR em sensibilidade primária (também ignora caixa), código em ordem lexicográfica; limiar de arrasto de 4 px; cancelar por segundo ponteiro, Escape, perda de captura, perda de foco ou desativação da aba.
- **D137 (T10-D7) — PROPOSTA.** O aviso aparece com `!` junto ao item da lista e, depois de adicioná-lo, como aviso discreto da casca que informa os códigos dos pré-requisitos faltantes. Ícone persistente no nó fica como recomendação de integração; não se altera o grafo de outra trilha.
- **D138 (T10-D8) — PROPOSTA.** Código desconhecido lança `TypeError`; adicionar disciplina já presente é no-op no núcleo, e a UI evita chamar aplicar nesse caso. Remover disciplina já fora limpa eventuais metadados de posição/arestas e pode ser repetido.
- **D139 (T10-D9) — PROPOSTA.** Não reconstruir a aba oculta em notificações de gesto do modo Editar; ao ativá-la, sempre reconstruir com a grade corrente. Ignorar notificações de persistência, que não alteram a lista.
- **D140 (T11-D1) — DECIDIDO.** Implementação própria, sem biblioteca ou CDN para balões.
- **D141 (T11-D2) — DECIDIDO.** Destacar o alvo por recorte iluminado e escurecer o restante. Mesmo o recorte bloqueia eventos.
- **D142 (T11-D3) — DECIDIDO.** Ações de exemplo refletem na UI por operações reais do app e do núcleo existente, sem sintetizar cliques/arrastos. Seleção, pan, ajuste, movimento, conclusão, quina, face, remoção e desfazer usam a grade temporária. Popovers são explicados no nó enquanto não houver contrato para abertura programática dos popovers reais (ver abaixo).
- **D143 (T11-D4) — DECIDIDO.** Textos sucintos e orientados à ação; a proposta de 20 passos está disponível para revisão do autor em `tutorial-passos.js`.
- **D144 (T11-D5) — DECIDIDO.** Matemática como primeira escolha; se falhar, tentar Física, Química Bacharelado e Química Licenciatura. Se todas falharem, informar a falha, oferecer nova tentativa e permitir seguir/Pular.
- **D145 (T11-D6) — PROPOSTA.** Guardar a grade preparada só na sessão do tutorial. Cada passo carrega/restaura a referência e, nas demonstrações de edição, reproduz as ações necessárias pelo store a partir dela. Voltar aos passos iniciais deixa a grade vazia; avançar novamente reutiliza o exemplo da memória. Controles de navegação ficam desabilitados durante a preparação (Pular e Esc continuam disponíveis).
- **D146 (T11-D7) — PROPOSTA.** Integrar a carga pelo contrato `carregarEmbutida` com import dinâmico. Recolher mensagens emitidas pela carga e exibi-las no próprio balão (detalhes expansíveis), evitando caixas de mensagem inacessíveis sob a máscara. Não confirmar substituições: o tutorial esvazia o store antes de tentar uma grade.
- **D147 (T11-D8) — PROPOSTA.** Escolher deterministamente uma aresta de pré-requisito desenhada (ou co/nó disponível) da grade carregada, para usar a mesma disciplina durante as demonstrações. Quina é movida perpendicularmente à reta e o contato troca uma face. A remoção de exemplo altera só `view` e arestas ligadas; não apaga dados acadêmicos. Ao desfazer, a disciplina volta.
- **D148 (T11-D9) — PROPOSTA.** Balão tenta o lado de maior folga que comporte seu tamanho; centraliza se a âncora faltar, estiver fora da tela ou nenhum lado servir. O recorte usa a porção visível do alvo, descontando a sobreposição do menu no grafo. O alvo é revisto em resize, mudança do menu, viewport, renderizações e alterações dinâmicas no DOM.
- **D149 (T11-D10) — PROPOSTA.** Bloqueio da UI por sobreposição e `inert` no fundo; captura das teclas e ciclo de foco no balão. Enter/Espaço preservam a ativação de controles nativos; setas/Voltar/Avançar só controlam o tutorial. Sem leitura ou gravação direta de localStorage; o modo memória é responsabilidade da casca conforme contrato.

### Decisões do autor na integração

- **D150 (T12) — DECIDIDO.** Fixes agora: espaçamento dos contatos, checkbox dentro e alvos menores, tutorial com rolagem automática, aviso transitivo, fechar popovers e correções de contrato. Snap-to-grid sem limite de períodos, densidade, assistente visual e algoritmo incremental por período ficam no plano de new-features separado.
- **D151 (T12) — DECIDIDO.** Zoom nativo permitido fora da superfície interativa; alça com toque longo/redimensionamento, rolagem natural no painel. Áreas de edição podem ser menores em zoom distante (pedido do autor), 44 px quando houver espaço em toque.
- **D152 (T12) — DECIDIDO.** Exportação período 0 no fim (atualiza D30); spec não editada.
- **D153 (T12) — DECIDIDO.** posicaoLivre aceita stub opcional; folga 2·stub, fallback lado/4, passado na adição.
- **D154 (T12) — DECIDIDO.** completarArestas não cria ou refaz entradas envolvendo nós ocultos, preserva metadados válidos importados (substitui T01-D10).
- **D155 (T12) — DECIDIDO.** Pinça sobre controles/nós editáveis: cancela edição em curso e transfere os dois dedos ao renderizador; popovers rolam fora da superfície touch-action:none.
- **D156 (T12) — DECIDIDO.** Indicador ! nos dependentes diretos e transitivos de pré-requisito oculto (não co), derivado da grade; sem campo novo. Legenda explica.
- **D157 (T12) — DECIDIDO.** Tutorial abre popovers reais pela aba ativa, reutiliza removerDoGrafo, revela âncoras roláveis; isolamento em memória permanece.
- **D158 (T12) — DECIDIDO.** Pedidos de integração de estado/preparação são aceitos e auditados; preservar congelamento, adaptador injetado, debounce, sem Ctrl+Y (T06-D4) e identidade por conteúdo.
- **D159 (T12) — DECIDIDO.** Propostas das trilhas permanecem como implementadas (não ratificadas); nenhuma edição da spec. Limitações e sugestões vão no apêndice.
- **D160 (T12) — PROPOSTA.** Passo de contato nominal 8 (antes 2), limitado pela extensão de face com margem 8; áreas de edição limitadas pelo tamanho em mundo e teto em tela. Valores são escolhas técnicas e precisam de revisão visual.

## 3. Estado das etapas

Legenda de dependência: cada etapa só usa o que as anteriores entregaram. Estimativa não é dada (a spec não pede).

### Etapa 1 — Migração do repositório, esqueleto e testes de `ementas.js`: CONCLUÍDA

Entregue em `01-migracao-ementas.patch` (commit-base `e854e08`, árvore sem alterações locais): `git rm` de `scripts/iduff2json.py`, `scripts/test.js` e `scripts/ementas2json.py`; `scripts/ementas.js` → `js/core/ementas.js` (renomeação 100 %, **conteúdo idêntico**, conferido com `cmp`); `data/ementas/index.json` (D18); `package.json` (D12, D16, D17); `README.md` (D17); `tests/core/ementas.test.js` (grupo 12 inteiro, 48 testes: constantes, `parseCsv`, `limpar`, `lerEmentas`, `aplicarEmentas` e isolamento em `vm`, D15); `tests/core/ementas.dados.test.js` (D19, 4 testes). `scripts/iduff2json.js` **fica** até a Etapa 4. Nenhum `index.html`, nenhuma UI.

Verificações rodadas (Node 22.23.5): `npm test` → **52 testes, 52 passam, 0 falham**, no repositório de trabalho **e** numa **clone limpa** do `e854e08` com o patch aplicado (`git apply --check` e `git apply` sem erros; árvore resultante idêntica à de trabalho); `node --check` em `js/core/ementas.js`, `scripts/iduff2json.js` e nos dois testes. Sanidade dos testes: 6 mutações de `ementas.js` numa cópia (sem NFC; `aplicarEmentas` mutando a entrada; uso de `process` no módulo; sem tratamento de placeholder; sem rejeitar `U+FFFD`; aceitar código repetido com conteúdo diferente) — **todas** derrubam ao menos um teste. **Nenhum teste do grupo 12 expôs defeito em `ementas.js`.**
**Não verificado:** Node 20 (D16). Não há UI nesta etapa, portanto nada de navegador.

Como aplicar: na raiz do repositório, `git apply 01-migracao-ementas.patch && npm test`.

### Etapa 2 — `core/graph.js` (requisitos e disponibilidade): CONCLUÍDA

Entregue em `02-graph.patch` (commit-base `ff818ea`, árvore sem alterações locais): `js/core/graph.js` (ES module sem imports; D20–D22) e `tests/core/graph.test.js` (grupo 4 inteiro, tolerância, pureza e um oráculo de força bruta: 2000 grafos aleatórios de até 8 nós, semente fixa). O oráculo confere `disponiveis` e, em `fechamentoCo`, validade, idempotência e que nada é mexido além do necessário (esta última conferência é um acréscimo ao que foi aprovado). Nenhuma UI; `validarGrade`, `schema.js` e `ementas.js` não foram tocados.

Verificações rodadas (Node 22.23.5): `npm test` → **83 testes, 83 passam, 0 falham** (31 novos), na árvore de trabalho e numa clone limpa do `ff818ea` com o patch aplicado; `node --check` nos dois arquivos; o módulo roda num `vm` sem globais; 13 mutações de `graph.js`, todas derrubam os testes (uma sobreviveu na primeira rodada e ganhou um teste); nos 4 `.json` antigos (`prerequisitos` → `pre`) não há ciclo.
**Não verificado:** Node 20 (D16).

Como aplicar: na raiz do repositório, `git apply 02-graph.patch && npm test`.

### Etapa 3 — `core/aluno.js` e `core/schema.js` (`validarGrade`, normalização, serialização): CONCLUÍDA

Entregue em `03-schema.patch` (commit-base `edb02ab`, árvore sem alterações locais; 7 arquivos, +2089/−4): `js/core/aluno.js` (constantes provisórias D6, `validarAluno`, `completarAluno`, `alunoPadrao`), `js/core/descrever.js`, `js/core/schema.js` (`validarGrade`, `serializar`, `nomeArquivo` e constantes do formato; D24–D33), `encontrarCicloMisto` acrescentado ao fim de `js/core/graph.js` (mais um parágrafo do comentário de cabeçalho; nenhuma função existente mudou), `tests/core/aluno.test.js` (16 testes, grupo 3), `tests/core/schema.test.js` (53 testes, grupos 1 e 2, com uma propriedade de round-trip sobre 400 grades válidas sorteadas e um fuzz de 1500 corrupções aleatórias que exige "nunca lança" e "o que passa é estável") e `tests/core/graph.test.js` (+7 testes, com um oráculo independente: 3000 grafos de até 5 nós, em que a grade é realizável se, e só se, existe atribuição de semestres que satisfaz `pre` (estrito) e `co` (≤)). Nenhuma UI; `ementas.js` e o restante de `graph.js` não foram tocados. As funções exportadas e as internas não triviais têm comentário com os porquês (D23); só os helpers de uma linha (`ehObjeto`, `finito`, `presente`) ficam sem.

Verificações rodadas (Node 22.23.5): `npm test` → **159 testes, 159 passam, 0 falham** (83 anteriores + 76 novos), na árvore de trabalho **e** numa clone limpa do `edb02ab` com o patch aplicado (`git apply --check` e `git apply` sem erros; árvore resultante idêntica à de trabalho); `node --check` em todos os `.js`; suíte também passa com heap limitado a 200 MB (pico medido de RSS: 171 MB nos testes de cadeias de 30 000 e 50 000 nós). **Sanidade dos testes:** 26 mutações do código novo (limites de `aluno.js`, BOM, descarte do `student`, posição tudo-ou-nada, ordenação, caixa da cor, chamada do ciclo misto, teto de mensagens, remoção de acentos, ordem de `arestas`, cópia de `quinas`, componentes conexos, caminho de volta etc.), **todas derrubadas** por asserção (conferido nas três do `graph.js`; a do caminho de volta é pega por um único teste). A primeira rodada deixou uma sobreviver (`presente` com `in`), o que revelou **um defeito real**, já corrigido: campo desconhecido com valor `undefined` gerava aviso de descarte; agora há helper único e teste. Medição de desempenho do `validarGrade`: grade normal de 2000 disciplinas em ~30 ms; no pior caso adversarial (cadeia de 8000 `pre` com 4000 `co` para o fim dela) caiu de ~10 s para ~100 ms depois de rodar o detector linear primeiro (D27).
**Não verificado:** Node 20 (D16). Não há UI nesta etapa, portanto nada de navegador.

Como aplicar: na raiz do repositório, `git apply 03-schema.patch && npm test`.

### Etapa 4 — Conversor IdUFF (ES module) e regeneração dos dados: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

Entregue em `04-conversor-iduff.patch` (commit-base `4a49415`, árvore sem alterações locais; 18 arquivos, +5880/−2372, quase tudo os 4 `.json` regenerados): `js/core/iduff.js` (partes puras, D41), `git mv scripts/iduff2json.js js/pdf/iduff2json.js` reescrito como ES module (`scripts/` deixou de existir), os 4 `.json` regenerados e `data/matriz-json/index.json` (D35, D36), `vibe-scratch/` (D34), `tests/core/iduff.test.js` (grupo 10, 29 testes), `tests/core/matrizes.dados.test.js` (D40, 12 testes; remove `ementas.dados.test.js`), `README.md` (estrutura), `.gitignore` e uma edição **autorizada** da spec §4.5 (ordem de `disciplinas` nos embutidos e esclarecimento de "sem etapa de Node"; A.11). `schema.js`, `graph.js`, `aluno.js` e `ementas.js` **não foram tocados**.

Regras implementadas: D37–D39 e D41; `AC` e tipos desconhecidos omitidos com um aviso por tipo; `co` sempre presente; `CHPre-Req` vazio ⇒ 0; todas as conferências do conversor antigo mantidas.

Verificações rodadas (Node 22.23.5): `npm test` → **196 testes, 196 passam, 0 falham** (159 − 4 do teste removido + 29 + 12), na árvore de trabalho **e** numa clone limpa do `4a49415` com o patch aplicado (`git apply --check` e `git apply` sem erros; árvore idêntica); `node --check` em todo `.js`/`.mjs`. **Dados reais:** `node gerar-matrizes.mjs` converte os 4 PDFs sem erro (81/68/85/78 disciplinas; 1 aviso por curso, o de `AC`); `--check` depois da geração diz "sem mudanças"; cada saída passa no `validarGrade` sem fatais nem descartes; **regressão**: nome, período, carga horária e requisitos das 167 obrigatórias idênticos aos `.json` antigos, na mesma ordem. **Sanidade dos testes:** 24 mutações de `core/iduff.js` (terminador do campo, pontuação e hífen do `titleCase`, correções de nome, ordenação, erro obrigatória→optativa só para `pre`, período forçado, aviso de `co` de optativa, mapeamento de `AC`/`EL`, remoção de requisito omitido, `CHPre-Req` vazio, `co` ausente, período além do previsto, newline final, nome do curso, soma de CH, rótulo de período, mensagem com um só caso, `grade`), **todas derrubadas**. **Defeitos reais achados:** (1) o campo `Curso` do PDF da Licenciatura engolia "Titulação: LICENCIADO…" (visto ao gerar o `index.json`; corrigido, D41b); (2) `"(Desativada)"` saía `"(desativada)"` e `Teórico- Práticas` ficava com o espaço (corrigidos, D39).
**Verificação pendente (usuário):** `snippet-console.js` **não rodou num navegador real**; só numa simulação em Node com `document`, `fetch` e `location` falsos (carregou o "script", converteu os 4 PDFs e deu "idêntico" nos 5 arquivos). O pdf.js do CDN também não foi verificado (fora da rede do sandbox). **Não verificado:** Node 20 (D16); `npm install` dentro de `vibe-scratch/` depende de rede.
Checklist manual: (1) `python3 -m http.server` na raiz; (2) abrir `http://localhost:8000/`, abrir o console e colar `vibe-scratch/snippet-console.js`; (3) esperar `idêntico` nas 5 linhas e "OK: o navegador gera exatamente os arquivos do repositório."; (4) opcional: `cd vibe-scratch && npm install && node gerar-matrizes.mjs --check` (as mensagens `Cannot polyfill DOMMatrix/Path2D` são do pdfjs-dist no Node e podem ser ignoradas).

Como aplicar: na raiz do repositório, `git apply 04-conversor-iduff.patch && npm test`; depois substituir `vibe/plan.md` por `04-conversor-iduff-checkpoint.md`.

### Etapa 5 — `core/rota.js` (faces, pontos de contato, roteamento): CONCLUÍDA

**Checkpoint 12:** entregue pela(s) trilha(s) 01; consultar os relatórios e a auditoria da integração. Verificação de núcleo na árvore integrada: 680/680 testes.

**Ler antes:** spec §5.4 inteira, §8 item 5, §3.3 (`view.arestas`).
Entregáveis: faces iniciais (pré à esquerda ⇒ `E→W`; à direita ⇒ `W→E`; mesma coluna ⇒ `S→N`/`N→S` por proximidade vertical); pontos de contato com **acúmulo** `(i − (n−1)/2)·passo` e ordem determinística; **rota padrão** `quinas: null` (meio–vertical–meio, e o simétrico para N/S); `rotear(A, faceA, waypoints, B, faceB) → pontos[]` pelo algoritmo recomendado de §5.4 (conectores em L, descarte de variante que inverte, Z de emergência, chegada perpendicular, simplificação de repetidos/colineares); operações de quinas (**materializar** a rota padrão, **inserir** na ordem correta ao longo da rota, **remover**, `[]` = manual sem waypoints); encaixe do ponto de contato na face mais próxima; co **mútuo** = uma só aresta (a do menor código). Parâmetros (`stub`, `passo`, lado do nó) como constantes nomeadas. Testes do grupo 5 (propriedade com semente fixa e PRNG próprio: I1–I3 sempre; "meio-vertical-meio"; *n* pontos distintos e simétricos; inserir/arrastar/remover preservam invariantes).
Perguntas da etapa: (1) PRNG da semente fixa (próprio, ~10 linhas) e nº de casos por teste; (2) `stub` e `passo` iniciais; (3) refinamento opcional de deslocar o `x` do trecho vertical de arestas diferentes (a spec o deixa para depois: **não implementar** salvo ordem); (4) como representar "aresta mútua ignorada" na saída; (5) coordenadas de tela vs mundo no encaixe de face (confirmar que `rota.js` só conhece **mundo**).

### Etapa 6 — `core/layout.js` (colunas por período + simulação): CONCLUÍDA

**Checkpoint 12:** entregue pela(s) trilha(s) 02; consultar os relatórios e a auditoria da integração. Verificação de núcleo na árvore integrada: 680/680 testes.

**Ler antes:** spec §5.7, §3.6 (regra de `view` ausente), §8 item 6, `core/rota.js`.
Entregáveis: uma coluna por `periodo` com `x` fixo e espaçamento ≥ `4·stub`; `y` por simulação física **determinística** própria (atração ao baricentro de vizinhos pré/filhos, colisão na coluna, leve centralização em `y = 0`, passos e amortecimento fixos); pares `co` do mesmo período adjacentes (atração extra); nós já posicionados **fixos**; só obrigatórias no layout inicial; função de posição inicial de optativa que entra no grafo (centro da área visível ou ponto de soltura). Testes do grupo 6 (mesmo `x` por período; sem sobreposição; determinismo em duas execuções; nós fixos não se movem; `co` adjacentes).
Perguntas da etapa: (1) número de passos/constantes de amortecimento e critério de parada; (2) aceitar que a qualidade "bonita" é refinada depois (a spec diz que o autor quer refinar); (3) lado do nó (parâmetro único, ex. 128) e folga entre quadrados; (4) como tratar período sem nenhuma obrigatória; (5) `co` entre períodos diferentes (o conversor só avisa): layout só junta pares do mesmo período?

### Etapa 7 — `core/estado.js`, `historico.js`, `viewport.js`, `paleta.js`: CONCLUÍDA

**Checkpoint 12:** entregue pela(s) trilha(s) 03/04; consultar os relatórios e a auditoria da integração. Verificação de núcleo na árvore integrada: 680/680 testes.

**Ler antes:** spec §3.8, §5.2, §5.3 (cor e contraste), §5.10, §8 itens 7, 8, 9 e 11.
Entregáveis: `estado.js` (store + adaptador de persistência **injetável**; carga válida abre, inválida deixa vazio **sem apagar** a chave, falha de escrita não derruba; gravação com debounce após ação concluída; chave `grade:v1`); `historico.js` (instantâneos ou patches inversos — decisão da IA; limite ≥ 100; ação nova invalida "refazer"); `viewport.js` (tela↔mundo, zoom no ponto, limites de zoom, **ajustar à tela** com altura do menu descontada); `paleta.js` (≈ 10 cores retrô e cor de texto por contraste, passando ≥ 4,5:1 para **toda** a paleta). Testes dos grupos 7, 8, 9 e 11. **Contrato herdado da D33:** `estado.js` completa `color` (paleta) e `x`/`y` (layout) antes de exportar.
Perguntas da etapa: (1) instantâneos vs patches no histórico (recomendação: instantâneos, grade pequena); (2) formato do adaptador (`ler()/escrever()/limpar()` síncrono); (3) as ~10 cores da paleta (propor, o usuário aprova); (4) fórmula de contraste (WCAG) e limiar; (5) cor padrão por prefixo de departamento; (6) limites de zoom iniciais (spec sugere 0,15–3).

### Etapa 8 — UI: casca, tema retrô, grafo, menu inferior, Importar/Exportar: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

**Checkpoint 12:** entregue pela(s) trilha(s) 05/06/07; consultar os relatórios e a auditoria da integração. Verificação interativa do patch pendente (Chromium indisponível).

**Ler antes:** spec §3.10 (fluxo no app), §5.1, §5.2, §5.3, §5.4 (só desenho), §5.8 (Importar/Exportar), §5.9, §6 (fluxos 1, 2, 4, 5), todo `core/`, `js/pdf/iduff2json.js`.
Entregáveis: `index.html` fino **na raiz** + módulo único que monta o DOM; `js/dados.js` (`fetch` de `data/matriz-json/index.json`, das grades e de `data/ementas/`, sob demanda, cache em memória); tema retrô (CSS próprio e, se aprovado, 98.css com versão fixa); grafo em `position: fixed; inset: 0` (nós HTML num contêiner com `transform` + **uma camada SVG** de arestas, `touch-action: none`, `wheel` não passivo); pan/zoom por Pointer Events (inclui pinça); nós com nome/período/nota/pontinhos de dificuldade, cor e contraste, "concluída" cinza, optativa tracejada; arestas contínuas (pré, com seta) e tracejadas (co, sem seta) na cor do filho; menu inferior com alça (clique expande/recolhe; **botão direito** ou **segurar e arrastar** redimensiona), abas, mini-barra (ajustar à tela, desfazer, refazer, `?` → `tutorial.html`), `safe-area-inset-bottom`; aba **Importar/Exportar** completa (grades embutidas por `data/matriz-json/index.json`, **com ementas aplicadas ao carregar**; importar `.json` (sem aplicar ementas) ou `.pdf` (converte e aplica ementas) por seleção ou arrastar; avisos de conversor/ementas e `ParseError` em caixa; **Atualizar ementas** (desabilitado sem grade; uma entrada de histórico; idempotente); exportar JSON e copiar; limpar tudo com confirmação; limite de 5 MB); persistência ligada ao `estado.js`; estado vazio e retomada do `localStorage`; abas Visualizar/Editar/Optativas existem como **abas vazias** (só pan/zoom). **Checklist manual** de aceite (critérios 1–3 e o das ementas, spec §10), incluindo: sem rede ou com `.xls` inválido, aparece aviso e a grade **abre mesmo assim**.
Perguntas da etapa: (1) Windows 98 vs Platinum (**bloqueia**) e uso do 98.css (URL/versão exata de CDN fornecida pelo usuário; a IA não consegue verificá-la); (2) nome e API do módulo de montagem do DOM (para o tutorial reaproveitar); (3) fonte pixelada (CDN/Google Fonts ou fonte de sistema); (4) texto exato das caixas de mensagem; (5) onde fica a legenda (pré contínua / co tracejada); (6) como a IA se auto-verifica sem navegador (apenas `node --check` + revisão estática; **jsdom não entra no repositório**; PROPOSTA: nenhuma); (7) comportamento ao importar quando já existe grade (confirmação + zera histórico); (8) API de `js/dados.js` e quando disparar a carga das ementas (D14); (9) como exibir `resumo`, `avisos` e `sem` de `aplicarEmentas` na caixa de mensagens (as disciplinas em `sem` são informação discreta, não erro); (10) peso dos textos em `grade:v1` (a spec estima 80–100 KB por grade) e comportamento se a gravação falhar.
Fora de escopo: interação de Visualizar/Editar/Optativas.

### Etapa 9 — Modo Visualizar e popover de leitura: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

**Checkpoint 12:** entregue pela(s) trilha(s) 08; consultar os relatórios e a auditoria da integração. Verificação interativa do patch pendente (Chromium indisponível).

**Ler antes:** spec §5.5, §5.6 (modo Visualizar e segurança).
Entregáveis: clicar/tocar num nó seleciona, pinta **pré transitivos azul**, **dependentes vermelho**, **co diretos âmbar** (ambos os sentidos, incl. arestas tracejadas), esmaece o resto; clicar no fundo limpa; popover ancorado ao nó em espaço de tela (sem escalar com o zoom; painel na parte de baixo em telas < 600 px; fecha com clique fora/`Esc`/trocar de aba) com nome, código, tipo, período, CH, pré e co ("Cursar junto com:" e "Exigida como co-requisito por:"), **ementa, conteúdo, bibliografia básica e complementar** (texto corrido, preserva quebras, rolagem interna; vazio ⇒ ocultar ou "Sem ementa disponível."), situação do aluno e "Exige N h concluídas" com `chConcluida`; sempre `textContent`. Cálculo no grafo **completo de dados**, pintando só o que está desenhado.
Perguntas da etapa: (1) texto das ementas em CAIXA ALTA sem pontuação: exibir como está (spec §11 diz que sim); (2) ocultar vs "Sem ementa disponível." por seção; (3) posição do popover quando o nó está na borda; (4) interação entre popover e pan/zoom (mantém aberto?); (5) cores fixas azul/vermelho/âmbar: valores exatos.

### Etapa 10 — Modo Editar: nós, faces, quinas, popover de edição, histórico na UI: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

**Checkpoint 12:** entregue pela(s) trilha(s) 09; consultar os relatórios e a auditoria da integração. Verificação interativa do patch pendente (Chromium indisponível).

**Ler antes:** spec §5.4 (pontos de contato e quinas), §5.6 (popover de edição, remover, checkbox), §5.7 (Reorganizar), §5.10, `core/rota.js`, `core/historico.js`, `core/aluno.js`.
Entregáveis: arrastar nós (arestas automáticas acompanham, waypoints manuais ficam parados); arrastar o **ponto de contato** de uma ponta para outra face (encaixa na mais próxima; só aquela ponta muda `saida`/`entrada`); clicar na aresta **cria quina** (materializa a rota padrão antes, se `quinas: null`; no mesmo gesto já arrasta); arrastar/**remover** quina (botão direito/toque longo); alças visíveis com alvo ≥ 44 px; checkbox "concluída" em cada nó; popover de edição (`concluída`, `média`, `notaVs`, `dificuldade`, `cor`, **Remover do grafo**, **Salvar** com validação de `aluno.js` e erro no próprio popover, **Cancelar**); **Reorganizar** com confirmação; desfazer/refazer por `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` (exceto em campo de texto) e botões, uma ação = uma entrada; Salvar = **uma** entrada. Invariantes I1–I3 valem **durante** o arrasto.
Perguntas da etapa: (1) 'toque longo' (~500 ms, tolerância ~8 px) em quinas **e** na alça do menu: um só reconhecedor de gesto compartilhado?; (2) hit-area das arestas para clique (espessura invisível); (3) o que acontece ao arrastar um nó sobre outro (sem colisão no modo livre, spec); (4) "Remover do grafo" de obrigatória com dependentes desenhados: confirmar que as arestas somem e os dados ficam; (5) foco de teclado e rótulos de acessibilidade dos checkboxes; (6) ordem exata das entradas de histórico ao criar quina e arrastar no mesmo gesto.

### Etapa 11 — Aba Optativas: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

**Checkpoint 12:** entregue pela(s) trilha(s) 10; consultar os relatórios e a auditoria da integração. Verificação interativa do patch pendente (Chromium indisponível).

**Ler antes:** spec §5.7 (último bullet), §5.8 (Optativas), §3.6 (regra de optativa sem `view`).
Entregáveis: lista das disciplinas com `noGrafo = false` em seções **Optativas**, **Eletivas** e **Removidas do grafo** (nome, código, CH); **arrastar** para o grafo (mouse) e **tocar** em "Adicionar ao grafo" (celular); a disciplina entra no centro da área visível ou no ponto de soltura, com arestas automáticas quando os pré/co já estão desenhados e para nós presentes que a têm como requisito; entra no histórico.
Perguntas da etapa: (1) ordenação das listas (por nome/código/CH); (2) busca/filtro na lista **não** entra (Fase 2); (3) disciplina com `pre` fora do grafo: arestas só aparecem quando ambas as pontas estão desenhadas — confirmar sem aviso extra; (4) feedback visual do arrasto (fantasma) vs só soltar.

### Etapa 12 — Celular e acabamento de toque: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

**Checkpoint 12:** entregue pela(s) trilha(s) 12; consultar os relatórios e a auditoria da integração. Verificação interativa do patch pendente (Chromium indisponível). Correções de toque e contratos concluídas estaticamente; alvos adaptativos por pedido do autor.

**Ler antes:** spec §5.11, §5.2, §5.6, §5.8, critério de aceite "tudo funciona no celular".
Entregáveis: auditoria e correção do mapeamento (botão esquerdo = toque; direito = toque longo ~500 ms/~8 px; pinça = zoom); alvos ≥ 44 px (alça, quinas, pontos de contato, checkbox); nenhuma dependência de hover ou teclado; menu e popover adaptados; `safe-area-inset-*`; sem rolagem lateral da página. Só **ajustes** — se a auditoria achar falha estrutural nas Etapas 8–11, relatar em apêndice em vez de refatorar.
Perguntas da etapa: (1) lista de aparelhos/navegadores que o usuário testará; (2) zoom da página/`viewport` meta (bloquear pinça da página?); (3) comportamento do gesto de arrastar a alça vs rolagem do painel.

### Etapa 13 — `tutorial.html` e fluxo guiado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE

**Checkpoint 12:** entregue pela(s) trilha(s) 11; consultar os relatórios e a auditoria da integração. Verificação interativa do patch pendente (Chromium indisponível).

**Ler antes:** spec §7, §5.1, §3.8 (adaptador em memória).
Entregáveis: `tutorial.html` com a **mesma UI** + flag `window.GRADE_MODO = "tutorial"` definida em script inline **antes** do módulo; passos como **dados** `{ alvo, texto, antes?() }`, idempotentes; balões ancorados por seletor, tema retrô, reposicionados no resize e na mudança de altura do menu (centralizados se o alvo estiver fora da tela); controles **← Voltar** (desabilitado no 1º), **Avançar →** (vira **Concluir** no último), `ArrowLeft/Right`, **Pular**, `Esc`, indicador "n/N"; Concluir/Pular/Esc ⇒ `index.html` (relativo); UI não interativa durante o tutorial; persistência **em memória** (nunca lê/grava `grade:v1`); primeiro passo vazio, passo seguinte importa a grade embutida de **Matemática** (de `data/matriz-json/`, com ementas aplicadas; a leitura é só de rede, não toca o estado do usuário); passos cobrem grafo, pan/zoom, ajustar à tela, Visualizar, Editar (arrastar nós, checkbox, popover, quinas, ponto de contato, remover, desfazer) e Optativas.
Perguntas da etapa: (1) Driver.js (CDN, versão fixa fornecida pelo usuário) vs implementação própria (**bloqueia**); (2) texto dos balões (a IA propõe, o usuário revisa); (3) como destacar o alvo (recorte opcional); (4) como os passos disparam ações do menu sem tocar o estado real.

### Etapa 14 — Documentação e fechamento: CONCLUÍDA

**Checkpoint 12:** entregue pela(s) trilha(s) 12; consultar os relatórios e a auditoria da integração. Documentação e checklist consolidado entregues; critérios interativos pendentes.

Entregáveis: `README.md` final (desenvolvimento, testes, publicação no Pages, fluxo de dados: `iduff2json` no navegador → `data/matriz-json/`; ementas aplicadas pelo app ao carregar), como adicionar um curso novo, como atualizar as ementas (trocar os `.xls` em `data/ementas/` e o `index.json`), formato do `.json`, comando `npm test`, **limitações conhecidas** (texto das ementas do IdUFF, `AC` fora do `chConcluida`, constantes provisórias, regra de co-requisito "concluída ou junto") e **pontos de extensão** para as Fases 2 e 3 (sem especificá-los); revisão contra os **critérios de aceite** da spec §10 (cada item marcado como verificado pela IA, verificado pelo usuário ou pendente); checkpoint final.

## 4. Cobertura de testes por etapa (spec §8)

| Grupo da spec | Onde entra |
|---|---|
| 1 `validarGrade` · 2 normalização/serialização · 3 `aluno.js` | Etapa 3 (**feito**: 53 + 16 testes, mais 7 em `graph.test.js` para `encontrarCicloMisto`) |
| 4 `graph.js` (`ancestrais`, `descendentes`, `coDe/coPor`, `disponiveis`, `chConcluida`, `fechamentoCo`) | Etapa 2 |
| 5 `rota.js` | Etapa 5 |
| 6 `layout.js` | Etapa 6 |
| 7 `historico.js` · 8 `estado.js` · 9 `viewport.js` · 11 paleta | Etapa 7 |
| 10 `iduff.js` (partes puras) | Etapa 4 (**feito**: 29 testes, mais 12 de dados reais em `matrizes.dados.test.js`) |
| 12 `ementas.js` (`parseCsv`, `limpar`, `lerEmentas`, `aplicarEmentas`, execução em `vm`) | Etapa 1 (**feito**, 48 testes) |

Convenções: arquivos `tests/**/*.test.js` (podem usar `node:fs`/`node:vm`; os módulos de `core/` não usam APIs de Node); `node:test` + `node:assert`; constantes de `aluno.js` **importadas** (não repetir números); aleatoriedade só com PRNG próprio de semente fixa; sem PDF real, sem rede, sem DOM.

## 5. Critérios de aceite da Fase 1 e onde são fechados

Os critérios da spec §10 são verificados na **Etapa 14**, mas cada um nasce antes: grafo vazio + Matemática em colunas (Etapas 4, 6, 8) · PDF de `data/matriz-pdf/` produz JSON novo, valida e abre (4, 8) · recarregar/exportar/reimportar restaura tudo (3, 7, 8) · Editar completo (10) · Visualizar com cores e ementas (9) · celular (12) · `tutorial.html` sem tocar o `localStorage` (13) · `npm test` sem dependências (todas) · ementas aplicadas ao carregar grade embutida/PDF, aviso sem quebrar a abertura e **Atualizar ementas** idempotente (1, 8, 9) · nada de rede além dos arquivos do próprio site e de pdf.js/libs opcionais por CDN com versão fixa (8, 13).

## 6. Fora de escopo (não implementar nem preparar)

Aba Busca e aba Semestre; aba Previsão e seu algoritmo; campos novos no schema (`cursando` já existe; nada além); contagem de atividades complementares em `chConcluida` ou campo para o aluno informá-las; limpeza/normalização do texto das ementas do IdUFF; tema escuro; build/bundler/TypeScript; backend ou rede além de CDN; reescrever `ementas.js` ou criar qualquer script de dados offline (Node/Python); alterações não autorizadas na spec.

## 7. Pontos que o autor ainda confirmará (herdados da spec §11, para as etapas indicadas)

Regras exatas de média/VS e limites de CH do semestre (Etapa 3; constantes isoladas) · satisfação de co-requisito "concluída **ou** cursada junto" (Etapa 2; troca localizada em `disponiveis`/`fechamentoCo`) · o que conta em `cargaHorariaMinima` (Etapa 2) · texto das ementas em caixa alta (Etapa 9) · refinamento do layout e do desvio de arestas coincidentes (Etapas 5 e 6) · escolha final Windows 98 × Platinum (Etapa 8) · **quando aplicar as ementas** (D14: grade embutida, PDF e botão; não no `.json` importado nem no `localStorage`; Etapa 8).

**Precedência:** a spec (`descricao-projeto-grade.md`) e as decisões explícitas do usuário prevalecem sobre este documento. **Divergências autorizadas em relação à letra da spec:** D12 (comando de teste), D30 (período 0 no fim), espaçamento dos contatos e adaptação dos alvos em zoom distante na integração. A superfície touch-action:none foi separada do popover rolável; metadados importados de nós ocultos preservados sem criação de novas entradas. A spec fica intacta.

## Apêndice A — Sugestões retroativas e observações (não aplicadas)

Observações acumuladas; itens resolvidos são identificados. A spec permanece intacta.

1. **Spec §2 e §10 citam `node --test tests/`**, forma que falha no Node 22 (D12). Sugestão: trocar por `node --test` (ou por `npm test`) nos dois lugares.
2. **Comentário de cabeçalho de `js/core/ementas.js`**: a lista de casos em que `lerEmentas` lança erro omite "linha sem código" e "`U+FFFD`" (ambos implementados e cobertos pelos testes; a spec §3.10 os cita). O arquivo foi movido **sem alterar o conteúdo**, como pedido.
3. **Comando do patch (protocolo, item 4)**: `git add -A -N . && git diff --binary` deixa de fora remoções e renomeações, porque `git add -A` as põe no índice e `git diff` compara com o índice. Na Etapa 1 o comando foi **trocado por `git diff --binary HEAD`** (já refletido na seção 0). Se preferir manter o texto original, é só desfazer.
4. **Node 20** não foi testado (D16); se for importante, vale rodar `npm test` nele antes de depender dessa faixa.
5. **A regra de `co` incompatível da spec §3.6 não pega cadeias indiretas.** Exemplo: A `co` B, B `co` C, C `pre` A. Não há ciclo em `pre` nem caso direto, então a grade passaria na validação, mas A, B e C nunca ficam disponíveis (conferido rodando `graph.js`). A forma geral é um ciclo no grafo que junta `pre` (semestre estritamente anterior) e `co` (mesmo semestre ou anterior) e contém ao menos um `pre`. Só teórico nos dados atuais, se os `.json` regenerados repetirem o que se viu nos PDFs (`co` no mesmo período e não recíproco). **RESOLVIDO na Etapa 3 (D27):** fatal, por `encontrarCicloMisto`.
6. **Tamanho das grades.** A premissa "dificilmente mais de 50 disciplinas" vale para as obrigatórias (34 a 47), mas, com as optativas que a Etapa 4 passou a incluir, os 4 cursos de exemplo têm de 68 a 85 disciplinas no JSON (81, 68, 85 e 78). Não muda nada em `graph.js`; vale lembrar no layout, na aba Optativas e no histórico.
7. **O exemplo de spec §3.1 é inválido como impresso** (e o trecho de `VFI00006` também): o `pre` de `VFI00056` aponta para `VFI00053` e `VMA00010`, que não estão em `disciplinas`, e `VFI00006` precisa de `VFI00005`. Sugestão: acrescentar essas disciplinas ao exemplo ou avisar que ele é um trecho. Contorno nos testes: D28.
8. **Ordem de `disciplinas` na exportação (spec §3.7).** "Ordenadas por `periodo`" faz o período `0` (optativas e eletivas, até ~40 por curso) vir antes do período 1 no arquivo. **RESOLVIDO na integração:** exportação passa a período 0 no fim, por decisão explícita (D30). Os embutidos já seguiam D36.
9. **`coIncompativeis` (Etapa 2) é quadrático** no pior caso: uma busca por `co` declarado, cada uma varrendo os ancestrais (medido: ~10 s com cadeia de 8000 `pre` e 4000 `co`). Não alterei a função; o `validarGrade` só a chama quando o detector linear já achou problema (D27), então só uma grade **inválida e hostil** paga o custo. Se ela passar a ser chamada em outro lugar, vale reescrevê-la.
10. **Lacunas da spec §3.6 resolvidas por decisão** (D24, D32): `view` presente sem `noGrafo` numa optativa/eletiva; posição ausente com `noGrafo = true`; `view` de disciplina com `noGrafo = false` e `x`/`y`; código repetido em `pre`/`co`; `quinas` ausente numa aresta. Sugestão: incorporar à spec o que o autor aprovar.
11. **Edição da spec §4.5 (autorizada na Etapa 4).** Acrescentei a ordem de `disciplinas` dos embutidos (D36), que eles saem enxutos e que scripts de apoio ficam em `vibe-scratch/`, e troquei "sem etapa de Node" por "sem etapa de build em Node" (o script de Node de `vibe-scratch/` é apoio, não build do site). Nada além disso foi mexido.
12. **Ordem da exportação × ordem dos embutidos.** Os embutidos têm as não periodizadas no fim (D36), mas `serializar` (D30, spec §3.7) as põe **antes** do 1º período. Reexportar uma grade embutida reordena o arquivo. **RESOLVIDO na integração:** os dois formatos usam período 0 no fim.
13. **Regras da Etapa 4 que a spec §4 ainda não registra:** D37 (período forçado), D38 (obrigatória exigindo optativa é erro; `co` de optativa sem aviso), D39 (nomes). Sugestão: incorporar à spec o que o autor aprovar.
14. **Leitura de requisitos é deliberadamente leniente em um ponto.** `lerRequisitos` só falha se um código aparece sem o padrão `[N - CÓDIGO]`; texto solto na coluna que não pareça requisito é ignorado (comportamento herdado do conversor antigo). Tornar estrito (qualquer resto vira erro) é possível, mas arrisca recusar PDFs legítimos de outros cursos que ainda não vimos; deixei como estava.

15. Relatórios 01–11 não identificaram defeitos concretos nos arquivos pré-existentes das respectivas bases; relatam limitações e pedidos. T03 mede 162–182 KiB com ementas (não 80–100 KB); Node 20 foi verificado pela trilha 04 isoladamente, não nesta árvore integrada. T02 folga de posição livre e T01/T04/T10 metadados de ocultos harmonizados na integração. T09 densidade de alças e toque sobre elementos editáveis ajustados; T11 abertura de popovers e remoção compartilhada integradas.
16. Testes do autor sobre a base (Chrome notebook e Chrome Moto G8 Plus): aplicação funciona bem em geral, mas contatos próximos/bounding boxes bloqueavam nós, checkbox fora, âncoras 4/5 do tutorial fora da área rolada, ausência de aviso de grade incompleta e botão fechar popover. Ajustes entregues; repetir checklist após aplicar.
17. **New-features da rodada 13 entregues:** snap expansível, distribuição dos centros/quinas, suporte a ativo de assistente (aguarda imagem autorizada) e layout incremental alternativo. Ver relatório 13 e seção inicial deste checkpoint. Próxima rodada: `vibe/14-new-features.md`.
18. Comando de navegador tentou lançar Chromium via Playwright mas `/usr/lib/chromium/chromium` não existe; zero navegações rodadas. PDF real/CDN, DOM, toque físico, localStorage real e testes Node 20/22 pendentes desta integração.
