# Trilha 04 — `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno)

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T04-D1`, `T04-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `js/core/viewport.js`
- `js/core/paleta.js`
- `js/core/gestos.js`
- `js/core/preparar.js`
- `js/core/viewport-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/core/paleta-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/core/gestos-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/core/preparar-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/viewport.test.js`
- `tests/core/paleta.test.js`
- `tests/core/gestos.test.js`
- `tests/core/preparar.test.js`
- `tests/core/viewport-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/paleta-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/gestos-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/preparar-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(js/core/viewport\.js|js/core/paleta\.js|js/core/gestos\.js|js/core/preparar\.js|js/core/viewport-[^/]*\.js|js/core/paleta-[^/]*\.js|js/core/gestos-[^/]*\.js|js/core/preparar-[^/]*\.js|tests/core/viewport\.test\.js|tests/core/paleta\.test\.js|tests/core/gestos\.test\.js|tests/core/preparar\.test\.js|tests/core/viewport-[^/]*\.test\.js|tests/core/paleta-[^/]*\.test\.js|tests/core/gestos-[^/]*\.test\.js|tests/core/preparar-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 04)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento)
- **02 layout** — `core/layout.js` (colunas por período + simulação)
- **03 estado** — `core/estado.js` e `core/historico.js` (store, histórico, persistência)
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

**`js/core/viewport.js`** (trilha 04) — transformação pan/zoom (spec §5.2). `vp = { tx, ty, k }`; `tela = mundo·k + (tx, ty)`. "Tela" = coordenadas relativas ao elemento do grafo (que ocupa a janela inteira, então coincidem com `clientX/clientY`).

```js
export const ZOOM_MIN = 0.15, ZOOM_MAX = 3;
export function viewportInicial()                         // { tx:0, ty:0, k:1 }
export function mundoParaTela(vp, p) / telaParaMundo(vp, p)
export function panear(vp, dx, dy)
export function zoomarNoPonto(vp, pontoTela, fator)       // k limitado a [ZOOM_MIN, ZOOM_MAX]; o ponto sob o cursor não se move
export function pincar(vp, a0, b0, a1, b1)                // dois dedos: (a0,b0) -> (a1,b1); pan + zoom
export function limitesDosCentros(centros, lado)          // -> {x0,y0,x1,y1} | null
export function ajustarATela(limites, { largura, altura, margemInferior = 0, margem = 32 })  // enquadra na área acima do menu; limites null -> viewportInicial()
export function areaVisivel(vp, { largura, altura, margemInferior = 0 })                      // -> {x0,y0,x1,y1} em MUNDO
```
Todas puras (devolvem novo `vp`).

**`js/core/paleta.js`** (trilha 04) — cores (spec §5.3).

```js
export const PALETA                     // ≈ 10 { nome, cor: "#RRGGBB" } (maiúsculas), estética retrô
export function normalizarCor(cor)      // -> "#RRGGBB" maiúsculo | null
export function luminancia(cor) / contraste(corA, corB)     // WCAG
export function corDoTexto(corFundo)    // -> "#000000" | "#FFFFFF" (o que passa de 4,5:1; vale para QUALQUER cor)
export function corPadrao(codigo)       // cor da PALETA por prefixo de 3 letras do código (determinística)
```

**`js/core/gestos.js`** (trilha 04) — reconhecedores compartilhados (spec §5.11).

```js
export const TOQUE_LONGO_MS = 500, TOQUE_LONGO_TOLERANCIA = 8, ARRASTO_LIMIAR = 4;
export function criarToqueLongo({ aoDisparar, atrasoMs = TOQUE_LONGO_MS, tolerancia = TOQUE_LONGO_TOLERANCIA,
                                  agendar = setTimeout, cancelar = clearTimeout })
   // -> { iniciar(x, y), mover(x, y), terminar() -> boolean (true se já tinha disparado), cancelar(), get disparou }
   // mover() além da tolerância cancela. Só o reconhecimento; quem trata o PointerEvent é a UI.
export function passouDoLimiar(x0, y0, x1, y1, limiar = ARRASTO_LIMIAR)   // distingue clique de arrasto
```
Mapeamento de entrada (spec §5.11): **ação secundária** = `PointerEvent.button === 2` (mouse) **ou** toque longo (toque).

**`js/core/preparar.js`** (trilha 04) — completa o `view` de uma grade recém-validada (D33). Dependências **injetadas** (para testar sem as outras trilhas):

```js
export function prepararGrade(grade, { posicionar, corPadrao, completarArestas, lado, stub })  // -> NOVA grade preparada; não muta a entrada
```
Ordem: para cada disciplina com `noGrafo === true` sem `color` → `corPadrao(codigo)`; `posicionar(grade, {lado, stub})` -> aplica x,y; `completarArestas(copia)`. A UI/`carregar.js` injeta `posicionar` de `layout.js`, `corPadrao` de `paleta.js`, `completarArestas`/`LADO_NO`/`STUB` de `rota.js`. Idempotente.

## 4. Seu trabalho (plan Etapa 7: `viewport.js` e `paleta.js`, mais `gestos.js` e `preparar.js`)

**Ler antes:** spec §5.2, §5.3, §5.11, §3.6 (regra de `view` ausente), §8 itens 9 e 11, `js/core/schema.js` e os contratos `[viewport]`, `[paleta]`, `[gestos]`, `[preparar]`.

**Você fornece** quatro módulos pequenos, **exatamente** como nos contratos. São usados pelo renderizador (05), pela casca (06), pela pipeline de carga (07), por Editar (09) e Optativas (10).

Entregáveis:
- `viewport.js`: tudo puro; zoom mantém o ponto sob o cursor (teste por propriedade); ida e volta tela↔mundo; `ajustarATela` respeita `margemInferior` (a altura do menu) e centraliza; `limites` nulos ⇒ `viewportInicial()`; `pincar` consistente com `panear` + `zoomarNoPonto`; limites de zoom 0,15–3 (spec; confirme).
- `paleta.js`: ≈ 10 cores retrô (**proponha ao usuário**, ele aprova), `corDoTexto` por contraste WCAG com limiar 4,5:1 e, **para toda a paleta e para uma varredura de milhares de cores arbitrárias**, o texto escolhido passa de 4,5:1; `corPadrao` determinística por prefixo (`VMA`, `VFI`, `VQI`, `VGT`, …; prefixo desconhecido ⇒ cor estável por hash simples).
- `gestos.js`: reconhecedor de toque longo com tempo e tolerância injetáveis (testar sem relógio real) e `passouDoLimiar`. Um **único** reconhecedor, compartilhado pelo menu (casca) e pelas quinas (Editar), conforme plan Etapa 10 pergunta 1.
- `preparar.js`: `prepararGrade` com dependências injetadas, conforme o contrato; **não muta** a entrada; idempotente; mantém posições e cores já presentes; nó fora do grafo não ganha posição; textos, `pre`, `co`, `student` intocados. Teste com `posicionar`/`completarArestas` falsos (por exemplo, posições por período × 200) e confira que a saída passa em `validarGrade(serializar(saída))` (round-trip) com `schema.js` real.

**Testes** (grupos 9 e 11 + os novos): `tests/core/viewport.test.js`, `paleta.test.js`, `gestos.test.js`, `preparar.test.js`.

Perguntas sugeridas: (1) as ≈ 10 cores da paleta (proponha uma lista; **bloqueia** só a aprovação final); (2) fórmula de contraste (WCAG) e limiar; (3) cor padrão por prefixo de departamento; (4) limites de zoom; (5) margem padrão de `ajustarATela`.


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 04-utilitarios.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `04-utilitarios-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T04-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 04-utilitarios.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
