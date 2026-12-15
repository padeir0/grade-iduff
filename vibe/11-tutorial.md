# Trilha 11 — Módulo do tutorial guiado (`js/ui/tutorial.js`)

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T11-D1`, `T11-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `js/ui/tutorial.js`
- `js/ui/tutorial-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `css/tutorial.css`
- `js/core/tutorial.js`
- `js/core/tutorial-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/tutorial.test.js`
- `tests/core/tutorial-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(js/ui/tutorial\.js|js/ui/tutorial-[^/]*\.js|css/tutorial\.css|js/core/tutorial\.js|js/core/tutorial-[^/]*\.js|tests/core/tutorial\.test\.js|tests/core/tutorial-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 11)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento)
- **02 layout** — `core/layout.js` (colunas por período + simulação)
- **03 estado** — `core/estado.js` e `core/historico.js` (store, histórico, persistência)
- **04 utilitarios** — `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno)
- **05 grafo** — `ui/grafo.js` (renderizador do grafo: nós, arestas, pan/zoom)
- **06 casca** — Casca da UI: HTML, tema retrô, menu inferior, mensagens, popover
- **07 importar** — Aba Importar/Exportar, `dados.js` e `carregar.js`
- **08 visualizar** — Aba Visualizar e popover de leitura
- **09 editar** — Aba Editar: nós, faces, quinas, popover de edição
- **10 optativas** — Aba Optativas e `core/nografo.js`

**Convenções gerais dos contratos** (valem para todas as trilhas)

- Coordenadas de **mundo**: `x` cresce para a direita, `y` para baixo (como a tela). Ponto = `{ x, y }`; pontos de rota e `quinas` = pares `[x, y]` (como no schema). Face `N` = lado de cima (`y` menor), `E` = direita, `S` = baixo, `W` = esquerda.
- `grade` = saída de `validarGrade` (D24, D25): `grade.disciplinas[codigo] = { nome, tipo, periodo, cargaHoraria, cargaHorariaMinima, ementa, conteudo, bibBasica, bibComp, pre, co, view: { noGrafo, color?, x?, y?, arestas }, student }`.
- **Grade preparada** (invariante da camada de estado, D33): toda disciplina tem `view` e `student`; toda disciplina com `view.noGrafo === true` tem `x`, `y` numéricos e `color` (`#RRGGBB`); `view.arestas[mae]` existe para cada `pre`/`co` cujas duas pontas estão no grafo. Quem **consome** a grade ainda deve ser tolerante a entradas ausentes (D24c): calcula o padrão na hora, sem gravar.
- Constantes geométricas únicas (PROPOSTA; o autor muda numa linha, em `rota.js`): `LADO_NO = 128`, `STUB = 16`, `PASSO_CONTATO = 2`, `ESPESSURA_ARESTA = 4`. Só `rota.js` as define; o resto importa de lá (UI) ou recebe por parâmetro (`core/` das outras trilhas).
- Funções "que mutam" (`inserirQuina`, `adicionarAoGrafo`, …) operam **no rascunho recebido** (o que `estado.aplicar`/`gesto.atualizar` entregam) e não retornam a grade. Funções "puras" nunca mutam a entrada.
- Identificador de aresta: `chaveAresta(filho, mae)` de `rota.js` (`"FILHO:MAE"`). `filho` = quem declara o requisito; `mae` = a outra ponta.
- Textos de UI, mensagens e comentários em pt-BR. Conteúdo do JSON é **não confiável**: sempre `textContent`, nunca `innerHTML`.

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

**`js/ui/tutorial.js`** (trilha 11): `export function iniciarTutorial(app)` — chamado por `main.js` quando `app.modo === "tutorial"`. Passos = dados `{ alvo (seletor `[data-ui="…"]`), texto, antes?(app) }` em `js/ui/tutorial-passos.js`. Fim/Pular/`Esc` -> `index.html` (relativo).

## 4. Seu trabalho (plan Etapa 13)

**Ler antes:** spec §7, §5.1, §3.8 (adaptador em memória) e os contratos `[casca]` (**âncoras `data-ui`**, `app`), `[carregar]`, `[grafo]`, `[tutorial]`.

**Você fornece** `js/ui/tutorial.js` (`iniciarTutorial(app)`). O `tutorial.html` e a flag `GRADE_MODO` **são da casca (06)**; o modo tutorial do `app` (persistência em memória, nunca toca `grade:v1`) também. Você só escreve o módulo que `main.js` importa dinamicamente.

Entregáveis:
- **Passos como dados** em `js/ui/tutorial-passos.js`: `{ alvo, texto, antes?(app) }`, `alvo` por seletor `[data-ui="…"]` (use **só** as âncoras do contrato `[casca]`), idempotentes (Voltar restaura o estado certo). `antes` pode `app.menu.abrir()`, `app.menu.selecionarAba(id)`, `carregarEmbutida(app, "matematica.json")` (de `js/carregar.js`, contrato `[carregar]`) e `app.grafo.ajustarATela()`.
- Sequência: começa vazio (como primeira visita); um passo na aba Importar/Exportar **importa a grade embutida de Matemática** (leitura só de rede; o estado é em memória); depois grafo, pan/zoom, ajustar à tela, Visualizar, Editar (arrastar nós, checkbox, popover, quinas, ponto de contato, remover, desfazer) e Optativas. Os textos são proposta sua; o usuário revisa.
- **Balões** com tema retrô (apenas `--g-*` com fallback; estilo de dica amarela), ancorados ao alvo por seletor, reposicionados em `resize`, em `app.menu.aoMudarAltura` e em `grafo.aoMudarViewport`; alvo fora da tela ou ausente ⇒ centralizado. Sem biblioteca externa **a menos que o usuário forneça** URL e versão exata do CDN (plan: Driver.js vs própria, **bloqueia**; recomendação: implementação própria, os controles são simples).
- Controles: **← Voltar** (desabilitado no 1º), **Avançar →** (vira **Concluir** no último), `ArrowLeft`/`ArrowRight`, **Pular**, `Esc`, indicador **"n/N"**; Concluir/Pular/`Esc` ⇒ `location.href = "index.html"` (relativo).
- **UI não interativa** durante o tutorial: camada transparente sobre a página (o recorte/destaque do alvo é opcional); o teclado só controla o tutorial.
- Lógica pura em `js/core/tutorial.js` com testes: navegador de passos (`criarNavegador(passos)`: índice, avançar/voltar com limites, `ehUltimo`, rótulo "n/N") e o cálculo de posição do balão a partir de retângulos (alvo, balão, janela) escolhendo o lado com espaço e centralizando se faltar.

**Checklist manual**: percorre o fluxo com botões e setas; **não altera o `localStorage` do usuário** (confira `grade:v1` antes e depois); a grade de Matemática aparece no passo certo; Voltar restaura o estado; balões acompanham redimensionamento e mudança de altura do menu; Concluir/Pular/`Esc` vão para `index.html`; no celular os balões cabem na tela.

Perguntas sugeridas: (1) **Driver.js (CDN, versão fixa do usuário) vs implementação própria — bloqueia**; (2) texto dos balões (você propõe); (3) destacar o alvo com recorte?; (4) como um passo mostra uma ação sem alterar nada além da memória; (5) o que fazer se um `data-ui` do contrato faltar (outra trilha ainda não aplicada): centralizar e seguir.


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 11-tutorial.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `11-tutorial-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T11-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 11-tutorial.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
