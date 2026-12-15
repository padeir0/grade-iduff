# Trilha 09 — Aba Editar: nós, faces, quinas, popover de edição

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T09-D1`, `T09-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `js/ui/aba-editar.js`
- `js/ui/aba-editar-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `js/ui/editar-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `css/aba-editar.css`
- `js/core/edicao.js`
- `js/core/edicao-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/edicao.test.js`
- `tests/core/edicao-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(js/ui/aba-editar\.js|js/ui/aba-editar-[^/]*\.js|js/ui/editar-[^/]*\.js|css/aba-editar\.css|js/core/edicao\.js|js/core/edicao-[^/]*\.js|tests/core/edicao\.test\.js|tests/core/edicao-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 09)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento)
- **02 layout** — `core/layout.js` (colunas por período + simulação)
- **03 estado** — `core/estado.js` e `core/historico.js` (store, histórico, persistência)
- **04 utilitarios** — `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno)
- **05 grafo** — `ui/grafo.js` (renderizador do grafo: nós, arestas, pan/zoom)
- **06 casca** — Casca da UI: HTML, tema retrô, menu inferior, mensagens, popover
- **07 importar** — Aba Importar/Exportar, `dados.js` e `carregar.js`
- **08 visualizar** — Aba Visualizar e popover de leitura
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

**`js/core/nografo.js`** (trilha 10) — entrar e sair do grafo (spec §5.6, §5.8). Dependências **injetadas** (testes sem as outras trilhas).

```js
export function listarForaDoGrafo(grade)   // -> { optativas: [{codigo,nome,cargaHoraria}], eletivas: […], removidas: […] }  (removidas = obrigatórias com noGrafo=false); ordem: nome sem acento, depois código
export function adicionarAoGrafo(grade, codigo, ponto, { posicaoLivre, corPadrao, completarArestas, lado })   // muta o rascunho: noGrafo=true, x/y = posicaoLivre(grade, ponto, {lado}), color se faltar, e completarArestas(grade) (arestas dela E dos nós presentes que a têm como requisito)
export function removerDoGrafo(grade, codigo)   // muta o rascunho: noGrafo=false; apaga x,y e view.arestas dela; apaga view.arestas[codigo] nas outras; NÃO toca em pre/co/student/color/textos
```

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

## 4. Seu trabalho (plan Etapa 10)

**Ler antes:** spec §5.4 (pontos de contato e quinas), §5.6 (popover de edição, remover, checkbox), §5.7 (Reorganizar), §5.10, §5.11, §3.4, `js/core/aluno.js` e os contratos `[rota]`, `[layout]`, `[paleta]`, `[gestos]`, `[nografo]`, `[estado]`, `[grafo]`, `[casca]`.

**Você fornece** a aba `editar` (`criarAba(app)`) e `js/core/edicao.js`. A parte geométrica (quinas, faces) **já está em `rota.js`** (trilha 01): você chama `inserirQuina`, `moverQuina`, `removerQuina`, `definirFace`, `encaixarFace` e `completarArestas`; **não** reimplemente roteamento. "Remover do grafo" é `removerDoGrafo` de `nografo.js` (trilha 10).

Entregáveis:
- Modo `{ nome: "editar", aoPressionarNo, aoPressionarAresta, … }`:
  - **Arrastar nós**: `estado.iniciarGesto("Mover disciplina")`; `gesto.atualizar` a cada `pointermove` (arestas automáticas acompanham, waypoints manuais ficam); `concluir` no `pointerup`; clique sem arrasto (`passouDoLimiar`) abre o popover de edição.
  - **Clicar numa aresta** (`aoPressionarAresta`): cria quina no ponto (`inserirQuina` já materializa a rota padrão) e, **no mesmo gesto**, já arrasta (uma entrada de histórico só para criar+arrastar).
  - **Camada `grafo.camadas.ferramentas`** (espaço de mundo; use `--k-inv` para manter ≥ 44 px de tela): para cada rota de `grafo.aoRenderizar`: alça em cada **quina** (`data-ui="ed-quina"`), alça em cada **ponto de contato** (`ed-contato`) e um **checkbox "concluída"** por nó (`ed-concluida`, `data-codigo`; alterna `student.concluida` direto, sem popover, **sem** alterar `media`; uma entrada por clique; rótulo acessível). A camada se reconstrói em `aoRenderizar`.
  - **Arrastar ponto de contato** para outra face: `encaixarFace` ao vivo, `definirFace` no gesto; só aquela ponta muda.
  - **Remover quina**: botão direito (`ev.button === 2`) ou toque longo (`criarToqueLongo`, ~500 ms/~8 px) sobre a alça.
  - Invariantes I1–I3 valem **durante** o arrasto (garantidas por `rota.js`).
- **Popover de edição** (`app.popover.ancorar`, `data-ui="popover-edicao"`): `concluída`, `média`, `notaVs`, `dificuldade` (1/2/3/nenhuma), `cor` (paleta de `paleta.js`), **Remover do grafo**, **Salvar** (valida com `aluno.js`; erro **no próprio popover**; **uma** entrada de histórico) e **Cancelar**. Campos `input` com o foco: `Ctrl+Z` nativo (a casca já exclui campos de texto).
- **Reorganizar** (`data-ui="btn-reorganizar"`, no painel da aba): confirmação (`app.mensagens.confirmar`), `layout.reorganizar` ⇒ grava posições, `completarArestas(grade, { refazer: true })` (descarta quinas e faces manuais), **uma** entrada.
- `js/core/edicao.js` (puro, testado, dependências injetadas): `marcarConcluida`, `salvarAluno(grade, codigo, campos) -> { ok, erros }` (usa `validarAluno`/`completarAluno`), `definirCor`, `moverNo`, `aplicarReorganizacao(grade, posicoes, { completarArestas })`. Regras de borda que você deve decidir e registrar: marcar `concluida` com `cursando = true` (aluno.js proíbe os dois), `media` vazia ⇒ `null`.
- `css/aba-editar.css` só com `--g-*` com fallback. Painel da aba: instruções curtas e o botão Reorganizar.

**Checklist manual**: mover nós (arestas acompanham); criar/arrastar/remover quina (botão direito e toque longo); trocar a face de um contato; checkbox marca em sequência; editar média/VS/dificuldade/cor com validação no Salvar; remover nó (some do grafo e das arestas, aparece em Optativas e volta); Reorganizar com confirmação; `Ctrl+Z`/`Ctrl+Shift+Z` e botões, uma ação = uma entrada; tudo no celular (alvos de 44 px).

Perguntas sugeridas: (1) reconhecedor de toque longo compartilhado: confirmar o de `gestos.js`; (2) largura da área de clique das arestas; (3) arrastar um nó sobre outro (sem colisão no modo livre); (4) "Remover do grafo" de obrigatória com dependentes desenhados; (5) foco de teclado e rótulos dos checkboxes; (6) `concluida` × `cursando`.


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 09-editar.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `09-editar-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T09-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 09-editar.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
