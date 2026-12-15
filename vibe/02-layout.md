# Trilha 02 — `core/layout.js` (colunas por período + simulação)

> Briefing para uma IA que trabalha no repositório `grade`. **Outras IAs trabalham ao mesmo tempo nas outras trilhas**, cada uma no seu conjunto de arquivos. O usuário vai aplicar o `.patch` de cada trilha em commits separados e **não quer resolver conflitos de merge**.
> Commit-base de todas as trilhas: `d49a95a` (estado após a Etapa 4 do `vibe/plan.md`). Gere o seu patch contra ele.
> Autoridade: `vibe/descricao-projeto-grade.md` (**a spec**) e as decisões do usuário. Este arquivo divide o trabalho do `vibe/plan.md` (Etapas 5 a 14), não o repete: leia o `plan.md` §0 (escopo e convenções de código, **valem integralmente**), §2 (decisões D1–D41) e §6 (fora de escopo). Onde o protocolo do plan §0 diverge do "Protocolo desta trilha" abaixo, vale este arquivo.

## 1. Regras de convivência (obrigatórias)

1. **Só crie arquivos novos, e só nos caminhos da sua trilha** (lista abaixo). **Não edite nenhum arquivo existente** — nem `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec, nem os módulos de `js/core/` ou testes que já existem. Se precisar de algo que um deles não oferece, escreva uma função nova num arquivo seu; se for defeito num arquivo existente, **relate** no relatório (§5, item 6), não corrija.
2. **Não toque nos arquivos de outras trilhas**, mesmo que você ache que "falta uma função lá". O que você pode assumir das outras trilhas é **só** o que está em "Contratos" (§3): nomes, assinaturas e semântica exatos. Se o contrato for insuficiente, **não improvise** uma API em arquivo alheio: contorne no seu código e registre um "pedido de contrato" no relatório.
3. **Independência em tempo de teste.** O que você testa em Node só pode importar módulos que **já existem no commit-base** (`js/core/{aluno,descrever,ementas,graph,iduff,schema}.js`) e os **seus**. Dependência de módulo de outra trilha entra **por injeção** (parâmetro) em código testado, ou fica em arquivo de UI/fiação (não testado em Node, só `node --check`) que importa o módulo pelo caminho do contrato. Nunca crie "versão provisória" de módulo alheio no seu patch.
4. Seu patch deve aplicar-se **sozinho** num clone limpo de `d49a95a` e deixar `npm test` verde ali. Os patches das outras trilhas se aplicam em qualquer ordem, porque os conjuntos de arquivos são disjuntos.
5. Nomes novos de decisão: `T02-D1`, `T02-D2`… (as `D1–D41` são do plano; não reabra sem problema concreto + autorização).

## 2. Arquivos da sua trilha

- `js/core/layout.js`
- `js/core/layout-*.js` (qualquer nome com esse prefixo, se precisar de helpers)
- `tests/core/layout.test.js`
- `tests/core/layout-*.test.js` (qualquer nome com esse prefixo, se precisar de helpers)

Conferência antes de entregar (não deve imprimir nada):
```
git add -A -N . && git diff --name-only HEAD | grep -vE '^(js/core/layout\.js|js/core/layout-[^/]*\.js|tests/core/layout\.test\.js|tests/core/layout-[^/]*\.test\.js)$'
```

## 3. Contratos

Você **fornece** os módulos marcados "(trilha 02)" e **consome** os demais, **só** pelo que está escrito aqui. Outras trilhas em paralelo:

- **01 rota** — `core/rota.js` (faces, pontos de contato, roteamento)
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

**`js/core/layout.js`** (trilha 02) — colunas por período + simulação (spec §5.7). Pode importar `graph.js`.

```js
export function posicionar(grade, { lado, stub })      // -> Map<codigo,{x,y}> só dos nós com noGrafo===true SEM x/y; os já posicionados ficam FIXOS (âncoras e obstáculos)
export function reorganizar(grade, { lado, stub })     // -> Map<codigo,{x,y}> de TODO nó com noGrafo===true, ignorando as posições atuais
export function posicaoLivre(grade, ponto, { lado })   // -> {x,y}: `ponto` se não sobrepõe nó desenhado; senão o ponto livre mais próximo (espiral determinística)
```

Puras: nunca mutam `grade`; quem chama grava as posições no rascunho. Determinísticas. `lado` e `stub` são **obrigatórios** (sem valor padrão no módulo): a UI passa `LADO_NO` e `STUB` de `rota.js`; os testes passam os seus.

## 4. Seu trabalho (plan Etapa 6)

**Ler antes:** spec §5.7, §3.6 (regra de `view` ausente), §8 item 6, `js/core/graph.js` (`ancestrais`, `coDe`, …) e o contrato `[layout]`.

**Você fornece** `posicionar`, `reorganizar` e `posicaoLivre` **exatamente** como no contrato. Você **não** depende de `rota.js`: `lado` e `stub` chegam por parâmetro (a UI passa `LADO_NO = 128` e `STUB = 16`).

Entregáveis:
- Uma coluna por `periodo` com `x` fixo e igual para todos do período; espaçamento entre colunas ≥ `4·stub` (e ≥ `lado` + folga: os quadrados não podem se tocar na horizontal).
- `y` por **simulação física determinística própria**: atração ao baricentro vertical dos vizinhos (pré e filhos), colisão na coluna (sem sobreposição, com folga), leve centralização em `y = 0`; passos e amortecimento fixos; ordem inicial = ordem no JSON. Pares `co` do mesmo período ficam **adjacentes** (atração extra).
- Nós já posicionados ficam **fixos** (e atraem os vizinhos novos). Só `noGrafo === true` entra.
- `reorganizar` ignora as posições atuais de todos os `noGrafo === true`, inclusive optativas/eletivas trazidas ao grafo (período `0`: proponha onde ficam, por exemplo uma coluna própria, e registre).
- `posicaoLivre`: espiral determinística a partir de `ponto` até não sobrepor nenhum nó desenhado.
- Constantes (passos, amortecimento, folgas) nomeadas no topo. Qualidade "bonita" é refinada depois (spec §11): faça sem sobreposição, determinística e razoável. Desempenho: grade de 85 disciplinas e uma de 400 em tempo curto (meça e registre).

**Testes (grupo 6)** em `tests/core/layout.test.js`: mesmo `x` por período; nenhuma sobreposição (inclusive com nós fixos no meio); duas execuções idênticas; nós fixos não se movem; pares `co` do mesmo período adjacentes; `co` entre períodos diferentes não quebra; período sem nenhuma obrigatória; grafo vazio; `posicaoLivre`. Grades à mão e, se quiser, os `.json` de `data/matriz-json/` lidos com `node:fs` + `validarGrade` (os testes podem usar `node:fs`).

Perguntas sugeridas: (1) nº de passos, amortecimento e critério de parada; (2) aceitar que a qualidade "bonita" é refinada depois; (3) folga entre quadrados; (4) período sem obrigatória e período `0` no `reorganizar`; (5) `co` entre períodos diferentes: só junta pares do mesmo período?


## 5. Protocolo desta trilha

1. **Início.** Leia as seções da spec indicadas, o plan §0/§2/§6, este arquivo e examine a árvore real. Envie **uma única mensagem** com até ~10 perguntas **numeradas** (contexto, opções, recomendação, se **bloqueia**), sem código. Não pergunte o que já está **DECIDIDO** (no plano ou aqui) nem nada que dependa de outra trilha: para isso vale o contrato. Só implemente depois da resposta; lacuna no meio: pare e pergunte. Escopo fechado: problemas fora da trilha são relatados, não corrigidos.
2. **Escopo.** O do plan §0 e §6 (nada de Busca, Semestre, Previsão, tema escuro, build, TypeScript, atividades complementares). Dependência que exija item proibido: pare e pergunte.
3. **Qualidade.** Documente as funções exportadas explicando os **porquês** (D23). Todo teste que declarar deve ter rodado; **nunca declare teste que não rodou**. Faça mutações no código novo para conferir que os testes as derrubam, como nas etapas anteriores.
4. **Verificações que você pode rodar:** `npm test` (Node ≥ 20, zero dependências), `node --check` em todo `.js`. **Não pode:** navegador, CDNs. Trilha de UI termina **CONCLUÍDA COM VERIFICAÇÃO PENDENTE**, com **checklist manual** para o usuário. Versões de CDN só do usuário ou da spec (pdf.js `3.11.174`).
5. **Entrega**, na raiz do repositório limpo no commit-base `d49a95a`: `git add -A -N . && git diff --binary HEAD > 02-layout.patch`; sem binários nem arquivos alheios à trilha; valide com `git apply --check` e aplicando numa **clone limpa** de `d49a95a`, rodando `npm test` lá. Se o Git reclamar de "dubious ownership": `git config --global --add safe.directory <caminho>`.
6. **Relatório** `02-layout-relatorio.md` (**fora** do patch, ao lado dele): estado (CONCLUÍDA / CONCLUÍDA COM VERIFICAÇÃO PENDENTE / PENDENTE), decisões `T02-Dn` (DECIDIDO / PROPOSTA / ABERTO), verificações rodadas e não rodadas, **pedidos de contrato**, defeitos achados em arquivos existentes, checklist manual (se UI) e como aplicar (`git apply 02-layout.patch && npm test`). A trilha 12 consolidará os relatórios no `plan.md`.
7. **Mensagem final** curta: resumo; nomes do patch e do relatório; comandos; testes e resultados; decisões; itens fora de escopo; sugestão de commit (uma frase longa, minúscula, sem prefixo).
