# Trilha 12 — Integração, celular e documentação (**depois** das trilhas 01–11)

> Briefing para uma IA que trabalha no repositório `grade`. **Esta é a única trilha que não roda em paralelo:** ela começa quando o usuário já aplicou, em commits, os patches `01` a `11` (e, idealmente, testou o que pôde no navegador). Cobre as Etapas **12** (celular e acabamento de toque) e **14** (documentação e fechamento) do `vibe/plan.md`, mais a **integração** do que as 11 trilhas fizeram em separado.
> Commit-base: o que o usuário disser (a árvore com os 11 patches aplicados). Autoridade: `vibe/descricao-projeto-grade.md` (a spec) e as decisões do usuário. Leia o plan §0 (escopo, convenções), §2 (D1–D41) e §6.
> Ao contrário das outras trilhas, **você pode editar qualquer arquivo** (as outras trilhas não podiam, para evitar conflitos). Mesmo assim, mude só o necessário e registre cada mudança em arquivo alheio no relatório.

## 1. Insumos

- Os relatórios `NN-nome-relatorio.md` das trilhas 01–11 (o usuário os entrega junto): decisões `TNN-Dn`, **pedidos de contrato**, defeitos achados em arquivos existentes, checklists manuais, itens "VERIFICAÇÃO PENDENTE".
- Os contratos entre trilhas (abaixo): são o que cada trilha prometeu cumprir. Divergências entre o contrato e o código entregue são **defeitos de integração** a corrigir aqui.
- Mapa de arquivos por trilha:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento): `js/core/rota.js`, `tests/core/rota.test.js`
- **02 layout** — `core/layout.js` (colunas por período + simulação): `js/core/layout.js`, `tests/core/layout.test.js`
- **03 estado** — `core/estado.js` e `core/historico.js` (store, histórico, persistência): `js/core/estado.js`, `js/core/historico.js`, `tests/core/estado.test.js`, `tests/core/historico.test.js`
- **04 utilitarios** — `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno): `js/core/viewport.js`, `js/core/paleta.js`, `js/core/gestos.js`, `js/core/preparar.js`, `tests/core/viewport.test.js`, `tests/core/paleta.test.js`, `tests/core/gestos.test.js`, `tests/core/preparar.test.js`
- **05 grafo** — `ui/grafo.js` (renderizador do grafo: nós, arestas, pan/zoom): `js/ui/grafo.js`, `css/grafo.css`, `js/core/apresentacao.js`, `tests/core/apresentacao.test.js`
- **06 casca** — Casca da UI: HTML, tema retrô, menu inferior, mensagens, popover: `index.html`, `tutorial.html`, `js/main.js`, `js/ui/app.js`, `js/ui/abas.js`, `js/ui/menu.js`, `js/ui/mensagens.js`, `js/ui/popover.js`, `js/ui/atalhos.js`, `js/ui/barra.js`, `css/tema.css`, `css/menu.css`, `js/core/menu.js`, `tests/core/menu.test.js`
- **07 importar** — Aba Importar/Exportar, `dados.js` e `carregar.js`: `js/dados.js`, `js/carregar.js`, `js/ui/aba-importar.js`, `css/aba-importar.css`, `js/core/importacao.js`, `tests/core/importacao.test.js`, `tests/dados.test.js`
- **08 visualizar** — Aba Visualizar e popover de leitura: `js/ui/aba-visualizar.js`, `css/aba-visualizar.css`, `js/core/leitura.js`, `tests/core/leitura.test.js`
- **09 editar** — Aba Editar: nós, faces, quinas, popover de edição: `js/ui/aba-editar.js`, `css/aba-editar.css`, `js/core/edicao.js`, `tests/core/edicao.test.js`
- **10 optativas** — Aba Optativas e `core/nografo.js`: `js/ui/aba-optativas.js`, `css/aba-optativas.css`, `js/core/nografo.js`, `tests/core/nografo.test.js`
- **11 tutorial** — Módulo do tutorial guiado (`js/ui/tutorial.js`): `js/ui/tutorial.js`, `css/tutorial.css`, `js/core/tutorial.js`, `tests/core/tutorial.test.js`

## 2. Seu trabalho

1. **Triagem.** Rode `npm test` e `node --check` em todo `.js`. Leia os 11 relatórios; faça uma tabela "pedido de contrato / defeito → resolvido aqui / relatado ao usuário". Confira cada contrato abaixo contra o código real (nomes, assinaturas, `data-ui`, classes CSS, caminhos dos `import`, nomes fixos dos CSS no `index.html`).
2. **Teste de integração** (novo, `tests/core/integracao.test.js`, só `core/`, sem DOM): para os 4 `.json` de `data/matriz-json/`: `validarGrade` ⇒ `aplicarEmentas` ⇒ `prepararGrade` (módulos **reais**: `layout`, `paleta`, `rota`) ⇒ toda disciplina no grafo tem `x`, `y`, `color`; nenhuma sobreposição; todas as rotas de `calcularRotas` obedecem I1–I3; `corDoTexto` passa de 4,5:1; `serializar` ⇒ `validarGrade` ⇒ mesma grade (round-trip); `estado` com adaptador falso: abrir, aplicar, desfazer, refazer, gravar, `carregarSalvo`; `removerDoGrafo` + `adicionarAoGrafo` estáveis; constantes `LADO_NO`/`STUB` usadas por `layout`, `viewport`, renderizador coerentes. Defeito achado: corrija na trilha dona e registre.
3. **Etapa 12 (celular).** Auditoria **estática** de todo o código de UI (`js/ui/`, `css/`) contra spec §5.11: mapeamento (botão esquerdo = toque; direito = toque longo ~500 ms/~8 px; pinça = zoom), alvos ≥ 44 px (alça, quinas, pontos de contato, checkbox, botões da mini-barra), nenhuma dependência de hover ou teclado, `safe-area-inset-*`, `<meta viewport>`, sem rolagem lateral da página, gesto de arrastar a alça × rolagem do painel, popover/painel de baixo em < 600 px, `touch-action`. **Só ajustes**: se achar falha estrutural nas trilhas 05–10, relate em apêndice em vez de refatorar. Pergunte ao usuário a lista de aparelhos/navegadores e a política de zoom da página.
4. **Se houver navegador disponível no seu ambiente** (Chromium + Playwright, rede só para o site local via `python3 -m http.server`; CDNs não acessíveis, então o pdf.js não carrega): faça um teste de fumaça de verdade — abrir `index.html`, escolher a grade de Matemática, capturar erros de console, conferir que há nós e arestas SVG, alternar as 4 abas, mover um nó no modo Editar, desfazer, e abrir `tutorial.html` conferindo que `grade:v1` não é tocado. Registre o que rodou e o que não rodou; **nunca declare o que não verificou**. Sem navegador: diga isso claramente.
5. **Etapa 14 (documentação e fechamento).** `README.md` final (desenvolvimento, testes, publicação no Pages, fluxo de dados: `iduff2json` no navegador ⇒ `data/matriz-json/`; ementas aplicadas pelo app ao carregar; como adicionar um curso novo; como atualizar as ementas; formato do `.json`; `npm test`; **limitações conhecidas** — texto das ementas do IdUFF, `AC` fora do `chConcluida`, constantes provisórias, regra de co-requisito "concluída ou junto"; **pontos de extensão** para as Fases 2 e 3, sem especificá-los). Revisão contra os **critérios de aceite** da spec §10 (cada item: verificado pela IA / verificado pelo usuário / pendente) e checklist manual **consolidada** a partir das 11 trilhas.
6. **Plano.** Atualize `vibe/plan.md` para um checkpoint novo: Etapas 5–14 marcadas conforme os relatórios (use **CONCLUÍDA COM VERIFICAÇÃO PENDENTE** onde só o navegador confirma), decisões das trilhas renumeradas em sequência a partir de D42 (mantenha o prefixo original, ex. "D42 (T05-D3)"), Apêndice A atualizado (inclua os defeitos de arquivos existentes relatados pelas trilhas). Não edite a spec sem autorização; sugestões retroativas vão em apêndice.

## 3. Contratos (referência para a auditoria)

**Convenções gerais dos contratos** (valem para todas as trilhas)

- Coordenadas de **mundo**: `x` cresce para a direita, `y` para baixo (como a tela). Ponto = `{ x, y }`; pontos de rota e `quinas` = pares `[x, y]` (como no schema). Face `N` = lado de cima (`y` menor), `E` = direita, `S` = baixo, `W` = esquerda.
- `grade` = saída de `validarGrade` (D24, D25): `grade.disciplinas[codigo] = { nome, tipo, periodo, cargaHoraria, cargaHorariaMinima, ementa, conteudo, bibBasica, bibComp, pre, co, view: { noGrafo, color?, x?, y?, arestas }, student }`.
- **Grade preparada** (invariante da camada de estado, D33): toda disciplina tem `view` e `student`; toda disciplina com `view.noGrafo === true` tem `x`, `y` numéricos e `color` (`#RRGGBB`); `view.arestas[mae]` existe para cada `pre`/`co` cujas duas pontas estão no grafo. Quem **consome** a grade ainda deve ser tolerante a entradas ausentes (D24c): calcula o padrão na hora, sem gravar.
- Constantes geométricas únicas (PROPOSTA; o autor muda numa linha, em `rota.js`): `LADO_NO = 128`, `STUB = 16`, `PASSO_CONTATO = 2`, `ESPESSURA_ARESTA = 4`. Só `rota.js` as define; o resto importa de lá (UI) ou recebe por parâmetro (`core/` das outras trilhas).
- Funções "que mutam" (`inserirQuina`, `adicionarAoGrafo`, …) operam **no rascunho recebido** (o que `estado.aplicar`/`gesto.atualizar` entregam) e não retornam a grade. Funções "puras" nunca mutam a entrada.
- Identificador de aresta: `chaveAresta(filho, mae)` de `rota.js` (`"FILHO:MAE"`). `filho` = quem declara o requisito; `mae` = a outra ponta.
- Textos de UI, mensagens e comentários em pt-BR. Conteúdo do JSON é **não confiável**: sempre `textContent`, nunca `innerHTML`.

**`js/core/rota.js`** (trilha 01) — faces, pontos de contato, roteamento ortogonal (spec §5.4). Sem imports (ou só de módulos do commit-base).

```js
export const LADO_NO = 128, STUB = 16, PASSO_CONTATO = 2, ESPESSURA_ARESTA = 4;
export function chaveAresta(filho, mae)                      // "FILHO:MAE"
export function facesIniciais(centroMae, centroFilho)        // -> { saida, entrada }  (spec §5.4 "Faces iniciais")
export function rotear(A, faceA, waypoints, B, faceB)        // A,B = pontos de contato {x,y}; -> [[x,y],…] (I1–I3)
export function calcularRotas(grade)                         // -> Map<chave, Rota>
export function encaixarFace(centroNo, pontoMundo)           // -> "N"|"E"|"S"|"W" (face mais próxima)
export function completarArestas(grade, { refazer = false } = {})   // muta: cria view.arestas[mae] ausentes (faces iniciais, quinas:null) onde as duas pontas têm posição; refazer=true sobrescreve TODAS (Reorganizar)
export function materializarQuinas(grade, filho, mae)        // muta: quinas:null -> cantos da rota padrão como waypoints
export function inserirQuina(grade, filho, mae, pontoMundo)  // muta; materializa antes; -> índice inserido (ordem ao longo da rota)
export function moverQuina(grade, filho, mae, indice, pontoMundo)
export function removerQuina(grade, filho, mae, indice)      // remover o último deixa quinas: []
export function definirFace(grade, filho, mae, ponta, face)  // ponta: "saida"|"entrada"; cria a entrada se faltar
```

`Rota` = `{ chave, filho, mae, tipo: "pre"|"co", pontos: [[x,y],…] (do contato na mãe ao contato no filho, inclusive), contatoMae: {x,y,face}, contatoFilho: {x,y,face}, quinas: null|[[x,y],…] (cópia do `view`), automatica: boolean (quinas === null), mutua: boolean }`.

`calcularRotas` só considera arestas com **as duas pontas** em `noGrafo === true` e com posição; entrada ausente em `view.arestas` usa faces iniciais e `quinas: null`. Co **mútuo** gera **uma** rota (a do menor código, `mutua: true`). As funções que mutam lançam `TypeError` se `mae` não está em `pre`/`co` de `filho`.

**`js/core/layout.js`** (trilha 02) — colunas por período + simulação (spec §5.7). Pode importar `graph.js`.

```js
export function posicionar(grade, { lado, stub })      // -> Map<codigo,{x,y}> só dos nós com noGrafo===true SEM x/y; os já posicionados ficam FIXOS (âncoras e obstáculos)
export function reorganizar(grade, { lado, stub })     // -> Map<codigo,{x,y}> de TODO nó com noGrafo===true, ignorando as posições atuais
export function posicaoLivre(grade, ponto, { lado })   // -> {x,y}: `ponto` se não sobrepõe nó desenhado; senão o ponto livre mais próximo (espiral determinística)
```

Puras: nunca mutam `grade`; quem chama grava as posições no rascunho. Determinísticas. `lado` e `stub` são **obrigatórios** (sem valor padrão no módulo): a UI passa `LADO_NO` e `STUB` de `rota.js`; os testes passam os seus.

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

**`js/ui/grafo.js`** (trilha 05) — renderizador do grafo. Assina `estado.aoMudar` e redesenha sozinho.

```js
export function criarGrafo({ estado })      // -> grafo
grafo.elemento                              // <div class="grafo" data-ui="grafo" data-modo="…">; position:fixed; inset:0; touch-action:none; contextmenu suprimido; wheel não passivo
grafo.camadas = { mundo, arestas, nos, ferramentas, tela }
   // mundo: div com transform (translate+scale, origin 0 0) e CSS vars --k e --k-inv (zoom e inverso). Filhos, de baixo p/ cima: arestas (<svg>), nos (div), ferramentas (div, espaço de mundo, SEM conteúdo do renderizador: é do modo Editar).
   // tela: div irmão de mundo, absolute inset 0, pointer-events:none (filhos opt-in), espaço de TELA (popovers).
grafo.viewport                              // { tx, ty, k } (leitura)
grafo.aoMudarViewport(cb) -> off            // cb(vp)
grafo.aoRenderizar(cb) -> off               // cb({ grade, rotas }) após cada redesenho
grafo.rotas                                 // Map<chave, Rota> do último desenho (de rota.calcularRotas)
grafo.ajustarATela()                        // usa viewport.js e a margem inferior
grafo.centralizarEm(pontoMundo)
grafo.definirMargemInferior(px)             // altura do menu
grafo.areaVisivel()                         // {x0,y0,x1,y1} em mundo, descontada a margem
grafo.telaParaMundo(p) / grafo.mundoParaTela(p)
grafo.elementoDoNo(codigo) / grafo.retanguloDoNo(codigo)   // HTMLElement | null  /  DOMRect em coordenadas de tela | null
grafo.definirDestaque({ selecionado, pre, dependentes, co } | null)   // Sets de códigos; o renderizador pinta nós e arestas e esmaece o resto
grafo.definirModo(modo | null)
grafo.renderizar()                          // força
```

`modo` (ganchos opcionais; o renderizador só consulta):
```js
{ nome: "fixo"|"visualizar"|"editar",
  aoClicarNo(codigo, ev), aoClicarFundo(ev),             // pointerup sem arrasto (passouDoLimiar) e sem o modo ter assumido o gesto
  aoPressionarNo(ev, codigo) -> boolean,                 // pointerdown; true = o modo assume o gesto (setPointerCapture é dele); o renderizador não faz pan
  aoPressionarAresta(ev, filho, mae) -> boolean }        // só no modo "editar" as arestas têm área de clique (~24 px de largura de tela, invisível)
```
Sem gancho assumindo, arrastar (fundo **ou nó**) faz pan; dois dedos = pinça; roda = zoom no cursor. Pointerdown cujo alvo está dentro de `camadas.ferramentas` ou `camadas.tela` **não** é tratado pelo renderizador.

DOM e classes (estáveis; o tutorial e o CSS dependem): nó `<div class="no" data-ui="no" data-codigo data-tipo>` com modificadores `no--concluida`, `no--selecionado`, `no--destaque-pre`, `no--destaque-dependente`, `no--destaque-co`, `no--esmaecido`; aresta `<g class="aresta aresta--pre|aresta--co" data-filho data-mae>` com `aresta--destaque-pre|-dependente|-co` e `aresta--esmaecida`. A aresta herda a cor do filho; `co` tracejada sem seta; `pre` com seta no filho; contorno escuro fino permitido. Destaques fixos: pré = azul, dependente = vermelho, co = âmbar (variáveis `--g-destaque-pre`, `--g-destaque-dependente`, `--g-destaque-co` em `css/grafo.css`).

**Casca da UI** (trilha 06): `index.html`, `tutorial.html`, `js/main.js`, `js/ui/app.js`, menu, mensagens, popover.

```js
// js/ui/app.js
export async function montarApp({ modo })   // modo = window.GRADE_MODO === "tutorial" ? "tutorial" : "normal"
app = {
  modo, estado, grafo,
  menu: { abrir(), recolher(), alternar(), get aberto, get altura, selecionarAba(id), get abaAtiva,
          aoMudarAltura(cb) -> off, aoMudarAba(cb) -> off },
  mensagens: { mostrar({ nivel: "erro"|"aviso"|"info", titulo, linhas: string[] }) -> { fechar() },
               confirmar({ titulo, texto, rotuloSim = "Sim", rotuloNao = "Não" }) -> Promise<boolean>,
               discreto(texto) },                       // aviso discreto (ex.: "só 12 disciplinas sem ementa")
  popover: { ancorar({ codigo, conteudo: HTMLElement, aoFechar }) -> { fechar(), atualizar() } },
}
```
- `estado` = `criarEstado` com `adaptadorLocalStorage` (em `try/catch`; sem storage -> `adaptadorMemoria` + aviso único) ou, em `modo === "tutorial"`, **só** `adaptadorMemoria`. `preparar` injetado = `prepararGrade` já com `posicionar`/`corPadrao`/`completarArestas`/`LADO_NO`/`STUB` reais.
- `popover.ancorar`: coloca `conteudo` em `grafo.camadas.tela` ao lado do nó (vira painel na parte de baixo em janela < 600 px), acompanha o nó em pan/zoom, fecha com `Esc`, `pointerdown` fora do `conteudo` e troca de aba, e então chama `aoFechar`.
- Atalhos: `Ctrl/Cmd+Z` desfaz, `Ctrl/Cmd+Shift+Z` refaz (exceto em campo de texto). Mini-barra: ajustar, desfazer, refazer, `?` -> `tutorial.html` (relativo).
- Início: `estado.carregarSalvo()`; vazio -> menu aberto na aba `importar`; aberta -> menu recolhido, aba `visualizar`, grade ajustada; inválida/erro -> grafo vazio, aviso discreto. `modo === "tutorial"`: nunca carrega nem grava `grade:v1`; depois de montar, `main.js` faz `(await import("./ui/tutorial.js")).iniciarTutorial(app)`.

**Abas** (`js/ui/abas.js` é da casca; cada aba é de uma trilha). A casca importa cada módulo com `import()` **dinâmico** e, se falhar, mostra "Esta aba não pôde ser carregada: <erro>" no painel (assim cada patch funciona sozinho):
```js
// js/ui/aba-importar.js | aba-visualizar.js | aba-editar.js | aba-optativas.js   (ids: importar, visualizar, editar, optativas; títulos: "Importar/Exportar", "Visualizar", "Editar", "Optativas")
export function criarAba(app)   // -> { id, titulo, painel: HTMLElement, aoAtivar(), aoDesativar() }
```
A casca chama `aoDesativar()` da anterior antes de `aoAtivar()` da nova. Cada aba chama `app.grafo.definirModo(...)` em `aoAtivar` (abas "só pan/zoom": `{ nome: "fixo" }`) e limpa destaque/ferramentas em `aoDesativar`.

**CSS** (nomes **fixos**; `index.html` e `tutorial.html` fazem `<link>` de todos; um arquivo ausente só dá 404 inofensivo): `css/tema.css`, `css/menu.css` (casca), `css/grafo.css`, `css/aba-importar.css`, `css/aba-visualizar.css`, `css/aba-editar.css`, `css/aba-optativas.css`, `css/tutorial.css`.
Tema (a casca define; as demais trilhas **só usam**, sempre com fallback, ex. `var(--g-janela, #c0c0c0)`): variáveis `--g-janela`, `--g-texto`, `--g-borda-clara`, `--g-borda-escura`, `--g-titulo-fundo`, `--g-titulo-texto`, `--g-fundo-grafo`, `--g-fonte`; classes `.g-janela`, `.g-barra-titulo`, `.g-botao`, `.g-campo`, `.g-sulcado`, `.g-lista`, `.g-caixa-mensagem`. As trilhas **não** usam classes de 98.css/Platinum diretamente.

**Âncoras estáveis** (`data-ui`; a trilha dona **deve** pôr, o tutorial usa): casca: `menu`, `menu-alca`, `menu-abas`, `aba-importar`, `aba-visualizar`, `aba-editar`, `aba-optativas`, `painel-<id>`, `btn-ajustar`, `btn-desfazer`, `btn-refazer`, `btn-ajuda`; grafo: `grafo`, `no` (+ `data-codigo`); importar: `grades-embutidas`, `grade-embutida` (+ `data-arquivo`), `importar-arquivo`, `exportar-json`, `copiar-json`, `limpar-tudo`, `atualizar-ementas`; visualizar: `popover-leitura`; editar: `btn-reorganizar`, `popover-edicao`, `ed-concluida` (+ `data-codigo`), `ed-quina`, `ed-contato`; optativas: `lista-optativas`, `btn-adicionar-ao-grafo` (+ `data-codigo`).

**`js/carregar.js`** e **`js/dados.js`** (trilha 07) — pipeline de carga (spec §3.10, §6). Usados pela aba Importar e pelo tutorial.

```js
// js/carregar.js — todos mostram as caixas de mensagem via app.mensagens e, em sucesso, fazem app.estado.abrir(…), app.menu.selecionarAba("visualizar") e app.grafo.ajustarATela()
export async function carregarEmbutida(app, arquivo)   // ex.: "matematica.json"; fetch -> validarGrade -> aplicarEmentas (falha NÃO impede abrir) -> prepararGrade -> abrir
export async function carregarArquivo(app, file)       // File .json (sem ementas) ou .pdf (iduff2json + ementas); limite 5 MB; confirma antes de substituir uma grade existente
export async function atualizarEmentas(app)            // sobre a grade atual; UMA entrada de histórico (estado.aplicar); idempotente
// -> { ok: boolean }
```
Se já há grade, `carregarEmbutida`/`carregarArquivo` pedem `app.mensagens.confirmar` (o tutorial passa a página sem grade, então não vê a pergunta).

**`js/core/nografo.js`** (trilha 10) — entrar e sair do grafo (spec §5.6, §5.8). Dependências **injetadas** (testes sem as outras trilhas).

```js
export function listarForaDoGrafo(grade)   // -> { optativas: [{codigo,nome,cargaHoraria}], eletivas: […], removidas: […] }  (removidas = obrigatórias com noGrafo=false); ordem: nome sem acento, depois código
export function adicionarAoGrafo(grade, codigo, ponto, { posicaoLivre, corPadrao, completarArestas, lado })   // muta o rascunho: noGrafo=true, x/y = posicaoLivre(grade, ponto, {lado}), color se faltar, e completarArestas(grade) (arestas dela E dos nós presentes que a têm como requisito)
export function removerDoGrafo(grade, codigo)   // muta o rascunho: noGrafo=false; apaga x,y e view.arestas dela; apaga view.arestas[codigo] nas outras; NÃO toca em pre/co/student/color/textos
```

**`js/ui/tutorial.js`** (trilha 11): `export function iniciarTutorial(app)` — chamado por `main.js` quando `app.modo === "tutorial"`. Passos = dados `{ alvo (seletor `[data-ui="…"]`), texto, antes?(app) }` em `js/ui/tutorial-passos.js`. Fim/Pular/`Esc` -> `index.html` (relativo).

## 4. Protocolo

1. **Início:** leia tudo acima, examine a árvore real e envie **uma única mensagem** com até ~10 perguntas numeradas (aparelhos, zoom da página, decisões **ABERTAS** dos relatórios que só o usuário resolve, o que fazer com cada pedido de contrato). Só implemente depois da resposta.
2. **Entrega:** `12-integracao.patch` (`git add -A -N . && git diff --binary HEAD > 12-integracao.patch`, contra a árvore com os patches aplicados; validar com `git apply --check` e aplicando numa clone limpa dessa árvore; `npm test` lá) e `12-integracao-checkpoint.md` (o `vibe/plan.md` atualizado, pronto para substituí-lo) e `12-integracao-relatorio.md` (o que mudou em arquivo alheio e por quê; o que foi e o que não foi verificado; checklist manual consolidada).
3. Verificações que você pode rodar: `npm test` (Node ≥ 20, zero dependências), `node --check`; navegador só se existir no seu ambiente (§2.4). **Nunca declare teste que não rodou.**
4. Mensagem final curta: resumo; arquivos; comandos; testes e resultados; decisões; o que fica para o usuário verificar; sugestão de commit (uma frase longa, minúscula, sem prefixo).
