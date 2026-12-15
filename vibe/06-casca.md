# Trilha 06 — Casca da UI: HTML, tema retrô, menu inferior, mensagens, popover

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T06-D1`, `T06-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `index.html`
- `tutorial.html`
- `js/main.js`
- `js/ui/app.js`
- `js/ui/abas.js`
- `js/ui/menu.js`
- `js/ui/menu-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/ui/mensagens.js`
- `js/ui/mensagens-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/ui/popover.js`
- `js/ui/popover-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/ui/atalhos.js`
- `js/ui/barra.js`
- `css/tema.css`
- `css/tema-*.css` (qualquer nome com esse prefixo, se precisar de helpers)
- `css/menu.css`
- `js/core/menu.js`
- `js/core/menu-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/menu.test.js`
- `tests/core/menu-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(index\.html|tutorial\.html|js/main\.js|js/ui/app\.js|js/ui/abas\.js|js/ui/menu\.js|js/ui/menu-[^/]*\.js|js/ui/mensagens\.js|js/ui/mensagens-[^/]*\.js|js/ui/popover\.js|js/ui/popover-[^/]*\.js|js/ui/atalhos\.js|js/ui/barra\.js|css/tema\.css|css/tema-[^/]*\.css|css/menu\.css|js/core/menu\.js|js/core/menu-[^/]*\.js|tests/core/menu\.test\.js|tests/core/menu-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 06)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento)
- **02 layout** — `core/layout.js` (colunas por período + simulação)
- **03 estado** — `core/estado.js` e `core/historico.js` (store, histórico, persistência)
- **04 utilitarios** — `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno)
- **05 grafo** — `ui/grafo.js` (renderizador do grafo: nós, arestas, pan/zoom)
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

## 4. Seu trabalho (plan Etapa 8: casca, tema, menu)

**Ler antes:** spec §3.8, §5.1, §5.2, §5.8 (menu), §5.9, §5.10 (atalhos), §7 (a flag do tutorial), o plan §0, e o contrato `[casca]` (**é o que você fornece**).

**Você fornece** `montarApp`, o objeto `app`, as abas (moldura), o tema e as páginas. Todas as abas e o tutorial dependem de **cada nome do contrato `[casca]`**, então siga-o à letra.

Entregáveis:
- `index.html` e `tutorial.html` **finos** (sem duplicar markup): `<link>` de **todos** os CSS fixos do contrato, `<meta viewport>` (`viewport-fit=cover`), `<div id="raiz">`, `<script type="module" src="js/main.js">`; só o `tutorial.html` define antes `window.GRADE_MODO = "tutorial"` num script inline. Caminhos relativos. **Nenhuma** biblioteca de CDN aqui além do tema (se usar 98.css, versão exata fornecida pelo usuário). O pdf.js é carregado sob demanda pela trilha 07, não por você.
- `js/main.js`, `js/ui/app.js` (`montarApp`): monta o DOM, cria `estado` (com os adaptadores do contrato e `prepararGrade` com as dependências reais), `grafo` (`criarGrafo` de `js/ui/grafo.js`), menu, mensagens, popover; liga `menu.aoMudarAltura` a `grafo.definirMargemInferior`; início conforme o contrato; modo tutorial sem tocar `grade:v1`.
- **Menu inferior**: janela sobreposta ao grafo com **alça** (clique expande/recolhe), **botão direito** ou **segurar e arrastar** (usa `criarToqueLongo` de `gestos.js`) redimensiona (mín. 120 px, máx. 60 % da janela), abas no estilo de folha de propriedades, `safe-area-inset-bottom`, **mini-barra** sempre visível (ajustar, desfazer, refazer, `?`) com desfazer/refazer habilitados conforme `estado.podeDesfazer/podeRefazer` e dica com `rotuloDesfazer`. Alvos de toque ≥ 44 px.
- **Abas** (`abas.js`): import dinâmico com fallback (contrato); a aba é só uma moldura: o conteúdo é de cada trilha. Ordem: Importar/Exportar, Visualizar, Editar, Optativas.
- **Mensagens**: janelas de mensagem retrô (`mostrar`, `confirmar` assíncrono, `discreto`), com foco e `Esc`; linhas via `textContent`.
- **Popover** (`app.popover.ancorar`) conforme o contrato; pode usar `grafo.retanguloDoNo` e `grafo.aoMudarViewport`.
- **Atalhos**: `Ctrl/Cmd+Z` e `Ctrl/Cmd+Shift+Z`, exceto com o foco num `input`/`textarea`/`select`/`contenteditable`.
- **Tema** (`css/tema.css`, `css/menu.css`): as variáveis e classes `--g-*`/`.g-*` do contrato; estética retrô **uma só** (Windows 98 *ou* Platinum, spec §5.9), sem tema escuro; fundo do grafo verde-azulado (`#008080`) no Windows 98.
- Preferências de UI opcionais em `grade:v1:ui` (aba, altura), em `try/catch`; nunca no `.json`.
- Lógica pura em `js/core/menu.js` com testes (`tests/core/menu.test.js`): limitar a altura do menu, decidir alça (clique × arrasto), estado do botão desfazer etc.

**Checklist manual**: abre vazio com o menu na aba Importar/Exportar; recolher/expandir; redimensionar com botão direito e com toque longo; menu não redimensiona o grafo; `safe-area`; mini-barra funciona; `Ctrl+Z`; popover encosta no nó e vira painel em < 600 px; `Esc`; `tutorial.html` abre a mesma UI sem tocar `localStorage`; sem rolagem lateral; as abas ausentes mostram o texto de fallback (enquanto outras trilhas não forem aplicadas).

Perguntas sugeridas: (1) **Windows 98 vs Platinum — bloqueia**; uso do 98.css (URL/versão exata do usuário; você não consegue verificar CDN); (2) fonte pixelada (CDN/Google Fonts) ou de sistema; (3) texto das caixas de mensagem; (4) onde fica a legenda (pré contínua / co tracejada); (5) comportamento do menu em paisagem no celular; (6) `Esc` com popover **e** caixa de mensagem abertos.


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 06-casca.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `06-casca-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T06-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 06-casca.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
