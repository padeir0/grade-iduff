# Relatório da etapa 13 — melhorias de edição e apresentação

**Base:** `4d200f8`, árvore limpa do anexo `grades.tar`.
**Situação:** implementação concluída com verificação visual pendente.
Escopo: NF1–NF4 exclusivamente; especificação da próxima rodada NF5–NF9 em
`14-new-features.md`. A spec original, o schema, dados embutidos e arquivos
do autor não foram alterados.

## Implementação e decisões

- NF1: `encaixarColuna` e `passoColunas` puros, origem 0, passo 208 (lado
  128 + 5 stubs de 16), índice a partir de 1, sem teto de períodos. Centro x
  encaixa durante o arrasto, y livre, indicação na camada de ferramentas;
  botão com estado acessível, preferência em memória, uma ação no histórico
  e cancelamento pelo mecanismo já compartilhado de gestos. Colisão no
  arrasto segue a política livre anterior; régua fixa independente da densidade.
- NF2: `distribuir` retorna fator efetivo e posições sem mutar a grade;
  pivot (0, 0), expansão por 1,15 e contração recíproca até o limite que
  impede nova sobreposição de quadrados. Não altera dimensão nem zoom. Se a
  contração não pode prosseguir, não insere histórico; sobreposições existentes
  não são corrigidas automaticamente. `aplicarDistribuicao` transforma as
  quinas de arestas entre nós desenhados, mantém faces, quinas automáticas,
  metadados dos nós ocultos e dados acadêmicos. Não há campo novo. O roteador
  usa novamente os centros/contatos transformados.
- NF3: um único componente compartilhado de imagem decorativa no balão do
  tutorial, responsivo e oculto em erro/ausência. O ativo **não** foi incluído,
  conforme resposta do autor; a posição será validada quando ele o fornecer.
  Novos passos apresentam os controles de Editar.
- NF4: o solver isotônico e a atribuição de colunas/blocos são compartilhados.
  Modo incremental ordena as colunas, conserva a inicial centrada em ordem de
  blocos na ausência de fixos, simula e congela as seguintes, ignora vizinhos
  livres ainda não resolvidos, usa vizinhos já fixados/da mesma coluna e todos
  os fixos importados como âncoras/obstáculos. Sem vizinhos o alvo é 0.
  Preserva a regra de período 0. Disponível por seletor no Reorganizar,
  conservando o simultâneo como padrão; não migra imports/estado existente.
  Ambos reorganizam somente nós desenhados e seguem a confirmação prévia de
  descarte de posições, faces e quinas.

**Decisões complementares de implementação:** passo/origem do snap canônicos
mesmo após importação ou distribuição; pivô no mundo e não centro geométrico
para manter referência estável; não há reset adicional (Reorganizar e desfazer
já existem). Colisões anteriores não bloqueiam dilatação/contração; limites
vêm da geometria, não de constante de semestres. A ordem de blocos é preservada
e não há otimização direta de cruzamentos.

## Evidências

Node v24.24.0, sem dependências novas. Base: **679/680** testes aprovados.
Única falha: índice de ementas lista 3 arquivos enquanto a pasta contém
também `Adm-Ementas.xls` e `geografia.xls` (pedido explícito para etapa 14).
Após implementação: **696/697** testes aprovados, a mesma única falha.
Patch validado com `git apply --check` e aplicado em clone limpa de
`4d200f8`; execução no clone reproduziu exatamente 696/697.
17 testes adicionais: snap/zoom/round-trip/histórico/cancelamento, densidade,
quinas manuais, prevenção de novas sobreposições,
incremental e I1–I3 nas quatro matrizes; execução das propriedades de layout
também no modo incremental (250 grades aleatórias, 250 cenários parcialmente
fixos, quatro matrizes com obrigatórias e com optativas).
`node --check` em módulos JavaScript de js/, tests/ e vibe-scratch/: sem erros.
Não houve teste de navegador: wrapper de Chromium presente, binário ausente;
Playwright default sem executável também. Logo, não afirmar verificação
interativa ou de toque real.

### Comparação NF4

Obrigatórias das quatro matrizes existentes, roteamento padrão do app.
Cruzamentos = interseções H/V estritamente no interior de segmentos de arestas
distintas; não conta sobreposições colineares, extremos/quinas. Altura inclui
lado do nó; comprimento = soma das distâncias Manhattan das rotas. Tempo
mediano (15 execuções do algoritmo, sem renderização; varia por máquina):

| Matriz | Layout | Cruzamentos | Altura | Comprimento | ms |
|---|---|---:|---:|---:|---:|
| Matemática | Simultâneo | 24 | 928,00 | 13889,94 | 1,73 |
| Matemática | Incremental | 23 | 962,65 | 14310,51 | 0,15 |
| Física | Simultâneo | 43 | 1024,27 | 19218,56 | 1,56 |
| Física | Incremental | 48 | 1022,04 | 19416,85 | 0,13 |
| Química bach. | Simultâneo | 72 | 1248,00 | 25705,41 | 0,65 |
| Química bach. | Incremental | 81 | 1248,00 | 26183,60 | 0,17 |
| Química lic. | Simultâneo | 68 | 1223,75 | 21102,37 | 0,29 |
| Química lic. | Incremental | 62 | 1274,37 | 20649,70 | 0,17 |

Comparação reproduzível: `python3 -m http.server` na raiz; abrir
`http://localhost:8000/vibe-scratch/comparar-layout.html`. Mostra os oito
grafos para inspeção, usando mesma escala por curso e as métricas do
roteador; as duas opções têm trade-offs, não há superioridade universal.
O incremental foi mais rápido nesta amostra, mas aumentou cruzamentos em
Física e Química Bacharelado. Por isso mantém-se a alternativa, não migração.

### Checklist interativo pendente

- [ ] Aba Editar: mouse e toque, arrastar para coluna 10/20, y livre, zoom/pan,
  guia temporária, cancelar (perda de captura/pinça), desfazer/refazer único;
  desligar snap e mover livremente, recarregar e reimportar.
- [ ] Expandir/Contrair: quadrados e zoom inalterados, quinas manuais e
  automáticas, faces; contração limitada, histórico e JSON restaurados.
- [ ] Reorganizar: cancelar confirmação; alternar simultâneo/incremental,
  comparar visualmente os quatro resultados; desfazer/refazer e exportar.
- [ ] Tutorial: arquivo ausente não mostra ícone quebrado; colocar imagem
  autorizada em assets/tutorial/clippy.png, verificar todos os balões em
  360 px e paisagem, navegação e isolamento do armazenamento.
- [ ] Retomar checklist visual e de toque da integração 12, ainda pendente.

**Fora de escopo:** resolução do índice e dos PDFs ADM/Geografia, design de
contatos, X, links do IdUFF e busca da lista de optativas (todos planejados na
etapa 14), as fases 2/3 e alterações de schema/spec. Nenhuma arte de terceiros.

**Commit sugerido:** adiciona encaixe por colunas, distribuição dos nós, layout
incremental optativo e suporte a assistente no tutorial, testa invariantes e
planeja as melhorias da etapa 14.
