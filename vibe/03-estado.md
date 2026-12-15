# Trilha 03 — `core/estado.js` e `core/historico.js` (store, histórico, persistência)

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T03-D1`, `T03-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `js/core/estado.js`
- `js/core/historico.js`
- `js/core/estado-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/core/historico-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/estado.test.js`
- `tests/core/historico.test.js`
- `tests/core/estado-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/historico-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(js/core/estado\.js|js/core/historico\.js|js/core/estado-[^/]*\.js|js/core/historico-[^/]*\.js|tests/core/estado\.test\.js|tests/core/historico\.test\.js|tests/core/estado-[^/]*\.test\.js|tests/core/historico-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 03)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento)
- **02 layout** — `core/layout.js` (colunas por período + simulação)
- **04 utilitarios** — `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno)
- **05 grafo** — `ui/grafo.js` (renderizador do grafo: nós, arestas, pan/zoom)
- **06 casca** — Casca da UI: HTML, tema retrô, menu inferior, mensagens, popover
- **07 importar** — Aba Importar/Exportar, `dados.js` e `carregar.js`
- **08 visualizar** — Aba Visualizar e popover de leitura
- **09 editar** — Aba Editar: nós, faces, quinas, popover de edição
- **10 optativas** — Aba Optativas e `core/nografo.js`
- **11 tutorial** — Módulo do tutorial guiado (`js/ui/tutorial.js`)

**Convenções gerais dos contratos** (valem para todas as trilhas)

- Coordenadas de **mundo**: `x` cresce para a direita, `y` para baixo (como a tela). Ponto = `{ x, y }`; pontos de rota e `quinas` = pares `[x, y]` (como no schema). Face `N` = lado de cima (`y` menor), `E` = direita, `S` = baixo, `W` = esquerda.
- `grade` = saída de `validarGrade` (D24, D25): `grade.disciplinas[codigo] = { nome, tipo, periodo, cargaHoraria, cargaHorariaMinima, ementa, conteudo, bibBasica, bibComp, pre, co, view: { noGrafo, color?, x?, y?, arestas }, student }`.
- **Grade preparada** (invariante da camada de estado, D33): toda disciplina tem `view` e `student`; toda disciplina com `view.noGrafo === true` tem `x`, `y` numéricos e `color` (`#RRGGBB`); `view.arestas[mae]` existe para cada `pre`/`co` cujas duas pontas estão no grafo. Quem **consome** a grade ainda deve ser tolerante a entradas ausentes (D24c): calcula o padrão na hora, sem gravar.
- Constantes geométricas únicas (PROPOSTA; o autor muda numa linha, em `rota.js`): `LADO_NO = 128`, `STUB = 16`, `PASSO_CONTATO = 2`, `ESPESSURA_ARESTA = 4`. Só `rota.js` as define; o resto importa de lá (UI) ou recebe por parâmetro (`core/` das outras trilhas).
- Funções "que mutam" (`inserirQuina`, `adicionarAoGrafo`, …) operam **no rascunho recebido** (o que `estado.aplicar`/`gesto.atualizar` entregam) e não retornam a grade. Funções "puras" nunca mutam a entrada.
- Identificador de aresta: `chaveAresta(filho, mae)` de `rota.js` (`"FILHO:MAE"`). `filho` = quem declara o requisito; `mae` = a outra ponta.
- Textos de UI, mensagens e comentários em pt-BR. Conteúdo do JSON é **não confiável**: sempre `textContent`, nunca `innerHTML`.

**`js/core/estado.js`** (+ `historico.js`, interno) (trilha 03) — store, histórico e persistência (spec §3.8, §5.10). Pode importar `schema.js`.

```js
export function criarEstado({ adaptador, preparar = (g) => g, profundidade = 100,
                              atrasoGravacaoMs = 300, agendar = setTimeout, cancelar = clearTimeout })
export function adaptadorLocalStorage(storage, chave = "grade:v1")  // storage INJETADO (nada de global em core/)
export function adaptadorMemoria(textoInicial = null)               // tutorial e testes
// adaptador = { ler() -> string|null, escrever(texto), limpar() }  (síncrono; qualquer um pode lançar)

estado.grade                    // grade atual (objeto) ou null. NÃO mutar fora de aplicar/gesto. Identidade muda a cada aplicar/abrir/desfazer/refazer.
estado.carregarSalvo()          // lê o adaptador -> validarGrade -> preparar; -> { situacao: "vazio"|"aberta"|"invalida"|"erro", mensagens: string[] }. Inválida NÃO apaga a chave.
estado.abrir(grade)             // grade já validada e preparada; zera histórico; agenda gravação
estado.limpar()                 // grade = null; zera histórico; adaptador.limpar()
estado.aplicar(rotulo, mutador) // mutador(rascunho) muta uma CÓPIA; sucesso = 1 entrada no histórico; se mutador lançar, nada muda e a exceção sobe
estado.iniciarGesto(rotulo)     // -> gesto = { grade (rascunho vivo, igual a estado.grade durante o gesto), atualizar(mutador), concluir(), cancelar() }
                                //    atualizar() notifica {origem:"gesto"} mas NÃO grava; concluir() = 1 entrada (nenhuma se atualizar nunca foi chamado) e grava; não aninha (lança Error)
estado.desfazer() / estado.refazer()      // -> rotulo | null
estado.podeDesfazer, estado.podeRefazer, estado.rotuloDesfazer, estado.rotuloRefazer
estado.aoMudar(cb)              // cb({ origem: "abrir"|"limpar"|"aplicar"|"gesto"|"desfazer"|"refazer"|"persistencia", grade }) -> função que cancela
estado.persistencia             // { ok, erro, semArmazenamento }; falha de gravação NÃO lança: notifica origem "persistencia"
estado.gravarAgora()
```

Gravação = `serializar(grade)` (schema.js) após ação concluída, com debounce. Chave `grade:v1`. Histórico por instantâneos, profundidade ≥ 100, não persistido, ação nova invalida "refazer".

## 4. Seu trabalho (plan Etapa 7: `estado.js` e `historico.js`)

**Ler antes:** spec §3.8, §5.10, §8 itens 7 e 8, `js/core/schema.js` (`validarGrade`, `serializar`) e o contrato `[estado]`.

**Você fornece** `criarEstado`, `adaptadorLocalStorage` e `adaptadorMemoria` **exatamente** como no contrato. Todas as UIs (renderizador, casca, abas, tutorial) só falam com o resto do app por esta API.

Decisões já tomadas (não pergunte): histórico por **instantâneos** (grade pequena) com profundidade ≥ 100; adaptador **síncrono** `{ ler, escrever, limpar }`; `storage` injetado (nenhum global em `core/`); gravação com debounce após ação concluída (nunca a cada `atualizar` de gesto); chave `grade:v1`; `preparar` injetável (a casca passa `prepararGrade`).

Entregáveis:
- `historico.js` puro (desfazer/refazer, ação nova invalida "refazer", limite de profundidade, rótulos) e `estado.js` sobre ele.
- Semântica exata de `aplicar` (cópia profunda como rascunho; exceção ⇒ nada muda), de `iniciarGesto` (rascunho vivo, `estado.grade` aponta para ele durante o gesto; `atualizar` notifica `"gesto"` sem gravar; `concluir` cria **uma** entrada e grava; `cancelar` restaura; sem `atualizar` ⇒ sem entrada; aninhar lança) e de `desfazer`/`refazer` durante um gesto (proponha: lança `Error`; registre).
- `carregarSalvo`: ler ⇒ `validarGrade` ⇒ `preparar`; inválida **não apaga** a chave e devolve as mensagens (`fatais`/`descartes`); falha do adaptador ⇒ `"erro"` sem lançar.
- Falha de escrita (cota, bloqueio) não derruba: `persistencia.ok = false`, notifica `"persistencia"`; sem storage ⇒ `semArmazenamento`.
- Peso: a spec estima 80–100 KB por grade; com as optativas pode passar disso: meça o tempo de `aplicar` e de `serializar` numa grade de 85 disciplinas com textos e registre.

**Testes (grupos 7 e 8)** com adaptador falso e `agendar`/`cancelar` falsos (o debounce deve ser testável sem relógio): carregar válido abre; inválido deixa vazio sem apagar a chave; falha de escrita não derruba; histórico (profundidade, invalidação do refazer, instantâneos independentes: mutar depois não altera o passado); gesto (uma entrada, cancelar, nenhuma entrada sem mudança); notificações com `origem` correta; `aplicar` com mutador que lança; round-trip `abrir` → gravar → `carregarSalvo`.

Perguntas sugeridas: (1) comportamento de `desfazer` com gesto aberto; (2) o que `estado.grade` devolve entre `abrir` e a primeira ação (a própria grade recebida ou cópia?); (3) rótulos do histórico: formato; (4) valor de `atrasoGravacaoMs`.


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 03-estado.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `03-estado-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T03-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 03-estado.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
