# Trilha 01 — `core/rota.js` (faces, pontos de contato, roteamento)

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T01-D1`, `T01-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `js/core/rota.js`
- `js/core/rota-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/rota.test.js`
- `tests/core/rota-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(js/core/rota\.js|js/core/rota-[^/]*\.js|tests/core/rota\.test\.js|tests/core/rota-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 01)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **02 layout** — `core/layout.js` (colunas por período + simulação)
- **03 estado** — `core/estado.js` e `core/historico.js` (store, histórico, persistência)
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

## 4. Seu trabalho (plan Etapa 5, ampliada)

**Ler antes:** spec §5.4 inteira, §8 item 5, §3.3 (`view.arestas`), `js/core/schema.js` (forma normalizada do `view`, D24) e o contrato `[rota]`.

**Você fornece** o módulo `[rota]` **exatamente** com os nomes e assinaturas do contrato (pode acrescentar exports; não pode mudar nem remover). É a base visual de todo o resto: o renderizador (trilha 05) desenha o que `calcularRotas` devolve e o modo Editar (trilha 09) só chama as funções de quina/face daqui.

Entregáveis:
- Faces iniciais (pré à esquerda ⇒ `E→W`; à direita ⇒ `W→E`; mesma coluna ⇒ `S→N`/`N→S` por proximidade vertical).
- Pontos de contato com **acúmulo** `(i − (n−1)/2)·PASSO_CONTATO` e ordem determinística (coordenada da outra ponta, desempate por código). Uma face recebe arestas como "saída" (de quem é mãe) **e** como "entrada" (de quem é filho): conte as duas.
- **Rota padrão** `quinas: null` (meio–vertical–meio; simétrico para N/S) e o roteador geral `rotear` pelo algoritmo recomendado de §5.4 (conectores em L, descarte de variante que inverte, Z de emergência, chegada perpendicular, simplificação de repetidos/colineares). I1–I3 valem **sempre**, para qualquer posição de waypoint.
- `calcularRotas(grade)` completo (só arestas com as duas pontas no grafo; entrada ausente ⇒ padrão; co mútuo ⇒ uma só rota). Deve ser rápido: o renderizador o chama a cada `pointermove` de um arrasto (alvo: grade de ~100 nós e ~200 arestas em poucos milissegundos; meça e registre).
- Operações de quina e face do contrato (`materializarQuinas`, `inserirQuina` na ordem correta ao longo da rota, `moverQuina`, `removerQuina`, `definirFace`, `encaixarFace`) e `completarArestas` (inclusive `refazer: true`, usado pelo Reorganizar).
- **Não** implemente o deslocamento opcional do `x` do trecho vertical de arestas diferentes (spec §5.4 deixa para depois) salvo ordem.
- Constantes nomeadas no topo, documentadas. Coordenadas: `rota.js` só conhece **mundo**.

**Testes (grupo 5 da spec §8)** em `tests/core/rota.test.js`: PRNG próprio de semente fixa (~10 linhas) e número de casos por teste (decida e registre); propriedade I1–I3 sobre muitas entradas (inclusive waypoints absurdos e nós sobrepostos); rota padrão E→W é meio-vertical-meio (cantos em `x` = ponto médio); acúmulo de *n* arestas ⇒ *n* pontos distintos e simétricos em torno do centro; inserir/arrastar/remover quina preservam as invariantes; `encaixarFace`; `completarArestas` idempotente; co mútuo ⇒ uma rota; `calcularRotas` não muta a grade. Use grades montadas à mão (não precisa de `layout.js`).

Perguntas sugeridas ao usuário: (1) PRNG e nº de casos; (2) confirmar `STUB = 16`, `PASSO_CONTATO = 2`, `ESPESSURA_ARESTA = 4`, `LADO_NO = 128` (propostos no contrato); (3) como `inserirQuina` escolhe entre dois segmentos equidistantes; (4) o que `calcularRotas` faz com nós sobrepostos ou faces iguais (aceitar, sem tratar?).


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 01-rota.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `01-rota-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T01-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 01-rota.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
