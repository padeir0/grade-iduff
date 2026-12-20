# Relatório da etapa 16 — desenho hierárquico, entorno e planejamento

**Base:** `b23c851fdb03f6f41f08c5f94c6c12cd9e440698`, árvore limpa do anexo.
**Situação:** CONCLUÍDA COM VERIFICAÇÃO PENDENTE.
Escopo NF16–NF20 de `vibe/16-graph-drawing.md`. Nenhuma matriz, dado acadêmico,
PDF pessoal, chave de persistência, dependência de produção ou schema acadêmico
foi alterado. As quatro propostas da seção 2 foram confirmadas pelo autor.

## Implementação e decisões

- **NF16:** camadas curriculares fixas (períodos vazios preservados), vértices
  virtuais apenas para ordenação, união-busca para blocos de co, seis pares
  máximos de varreduras ordinais e dois passes de troca adjacente por coluna.
  A função de custo conta inversões entre segmentos de camadas adjacentes,
  excluindo pontas comuns, e desnível ordinal como critério secundário.
  Mantém a melhor ordem inclusive a inicial; não há velocidade, força,
  amortecimento nem iteração até equilíbrio de posições. A compactação Y
  tem três passes fixos com solver isotônico e vãos de obstáculos. Layout
  parcial mantém centros existentes; pessoal usa conjunto de fixos/colunas
  explicitamente. Quando há 15–60 nós livres nas medidas do app e nenhuma
  âncora, testa até três compactações da mesma ordem com o roteador completo,
  priorizando ausência de falhas, cruzamentos, coincidências, quinas e comprimento.
- **NF17:** caixa com margem de 8 unidades, alternativa de margem 3 quando
  necessário; stub de 16 preservado. Faces escolhidas por viabilidade e posição;
  contatos simétricos e revalidados após redistribuição. Reta/L/Z e canais nos
  limites expandidos, com A* implícito sobre linhas de visibilidade comprimidas
  e estado de direção (limite de 50 mil estados por busca, local e global).
  Custos: Manhattan + 24 por curva, 80 por cruzamento próprio, 2 por unidade
  de coincidência. Até 16 rodadas de redistribuição se falharem faces;
  ordem determinística por chave. A margem de conforto evita o interior real,
  incluindo as pontas; nenhuma rota inválida é fabricada. Diagnósticos
  separados em `rotas.indisponiveis` por chave, incluindo orçamento esgotado.
  Fase rápida de uma rodada durante arrasto, sem A*; utiliza caminho simples
  ou, em último caso, rota anterior com contatos idênticos e segmentos livres.
  Ao concluir/cancelar executa-se o roteamento completo, independente do histórico.
  Cache no renderizador por topologia e centros visíveis; atualização SVG por
  assinatura, checkboxes estáveis. Pan/zoom não recalculam rotas. Ajustar à tela
  inclui as rotas externas no retângulo envolvente.
- **NF18:** só obrigatórias pendentes são candidatas (mesmo ocultas); co opcional
  pendente invalida o pacote, pré opcional continua exigência real. CH de opcionais
  concluídas é contabilizada. Motivos incluem requisito opcional, pré, CH mínima,
  co e teto. Oficiais e dados acadêmicos intactos. No pessoal, concluídas e
  opcionais visíveis ficam exatamente nas posições atuais, futuros períodos
  começam um passo à direita da concluída visível mais à direita, ou na origem
  se não houver nenhuma. Períodos futuros vazios mantidos; pendências em coluna
  final. Rótulos apenas das obrigatórias pendentes efetivamente aplicadas.
- **NF19:** borda inteira verde #27c447 com traço interno escuro, preservando
  caixa externa/fundo/outline de seleção, sem símbolo. Legenda, lista textual
  e rótulo acessível. O aviso de requisito oculto continua.
- **NF20:** remove APIs e controles de quinas/contatos/hit areas; arestas não
  interceptam ponteiros. O arrasto de um nó usa o histórico existente e
  deslocamento inicial. Faces e quinas antigas são metadados sem efeito no
  novo desenho. A preparação/serialização normaliza faces e quinas;
  metadados inválidos são descartados separadamente do centro. Não persistir
  rotas, virtuais ou caches; a visita sem ação não regrava o armazenamento.
  Tutorial mantém 24 passos e demonstra movimento/desvio automático.
  O usuário pode escolher Oficial, Expandir/Contrair ou mover uma concluída
  manualmente; a proteção das âncoras ocorre no layout pessoal.

## Testes e métricas

- Baseline Node v24.24.0: **748/748**. Após alterações: **722/722**, sem
  falhas, skips ou cancelamentos. Patch validado com `git apply --check`,
  aplicado em clone limpo da base e suíte repetida: 722/722 (13,05 s).
  `node --check` passou nos módulos JavaScript. A redução líquida de contagem resulta
  da remoção dos testes de edição de arestas e duplicação dos dois motores
  legados, não de desativação de invariantes restantes. Novas regressões
  incluem 2.000 geometrias determinísticas I1–I5, colisão não incidente,
  contorno combinado, impossibilidade, diagnóstico, co mútuo, cache de
  fase rápida, fixos pessoais, política de opcionais e métrica geométrica.
  A suíte inclui propriedades de layout com centenas de grades aleatórias e
  todas as matrizes, schema, estado, integração e DOM falso.
- Métrica de desenho pura: cruzamentos próprios distintos por par de
  arestas/ponto, inclusive incidentes; contatos efetivamente compartilhados
  são excluídos; coincidências colineares, toques T/quina, Manhattan, quinas,
  pares nó-aresta, sobreposições de nós e ligações sem caminho em campos
  separados. A comparação usa exatamente o motor incremental do commit-base
  (Reorganizar Oficial anterior), não uma reconstrução. Mesmos dados, medidas
  e visibilidade, mesma árvore de base mantida para reprodução.

### Seis matrizes — antes → depois

Comprimentos em unidades de mundo, arredondados para uma casa. "Nó–aresta"
conta pares de nó/aresta que se intersectam no interior; não confunde arestas
que se tocam com cruzamentos próprios. Nenhuma sobreposição nó–nó ou aresta
sem rota válida no estado final das seis matrizes, em ambas as versões.

| Curso | Nós/arestas | Cruzamentos | Coincidência | Toques T/quina | Quinas | Manhattan | Nó–aresta |
|---|---:|---:|---:|---:|---:|---:|---:|
| administracao | 41/24 | 15 → 3 | 1211.5 → 46.5 | 20 → 4 | 48 → 58 | 10019.6 → 6860.7 | 19 → 0 |
| fisica | 39/58 | 48 → 25 | 11232.9 → 1348.5 | 104 → 53 | 110 → 134 | 19284.8 → 15370.0 | 27 → 0 |
| geografia | 33/12 | 4 → 0 | 209.1 → 109.1 | 4 → 2 | 24 → 34 | 5506.1 → 3813.3 | 16 → 0 |
| matematica | 34/38 | 23 → 33 | 1569.9 → 1736.2 | 34 → 48 | 76 → 122 | 14222.5 → 14847.8 | 28 → 0 |
| quimica_bacharelado | 47/60 | 81 → 43 | 10180.3 → 1615.9 | 115 → 28 | 110 → 138 | 26103.6 → 21396.9 | 59 → 0 |
| quimica_licenciatura | 47/54 | 62 → 40 | 6468.7 → 11285.0 | 75 → 89 | 100 → 120 | 20533.7 → 20716.0 | 42 → 0 |

Total: **233 → 144 cruzamentos próprios** (−38,2%); **191 → 0** pares nó–aresta.
A maior quantidade de quinas decorre dos desvios obrigatórios.

### Isolamento do efeito do layout (mesmo roteador novo)

| Curso | Cruzamentos antigo → novo | Coincidência antigo → novo | Manhattan antigo → novo | Quinas antigo → novo |
|---|---:|---:|---:|---:|
| administracao | 25 → 3 | 81.6 → 46.5 | 10564.3 → 6860.7 | 62 → 58 |
| fisica | 90 → 25 | 1483.2 → 1348.5 | 19974.9 → 15370.0 | 136 → 134 |
| geografia | 9 → 0 | 0.0 → 109.1 | 5793.5 → 3813.3 | 36 → 34 |
| matematica | 22 → 33 | 363.5 → 1736.2 | 15107.6 → 14847.8 | 114 → 122 |
| quimica_bacharelado | 132 → 43 | 3600.3 → 1615.9 | 27466.6 → 21396.9 | 162 → 138 |
| quimica_licenciatura | 77 → 40 | 1646.5 → 11285.0 | 21924.0 → 20716.0 | 154 → 120 |


**Regressão conhecida:** Matemática tem mais cruzamentos próprios após o layout
novo (23 → 33; 22 → 33 com o mesmo roteador). O critério ordinal considera
segmentos virtuais, mas não prevê exatamente a geometria ortogonal real, e a
compactação limitada não explora todas as ordens possíveis. A remoção de 28
travessias de caixas e o ganho agregado não tornam essa regressão inexistente.
É candidata a refinamento posterior da heurística sem reintroduzir forças.
O desenho não alega otimalidade global.

### Desempenho de núcleo (diagnóstico, não asserção temporal)

Ambiente: Linux x86_64, AMD EPYC 9V74, Node v24.24.0, host virtual compartilhado.
Dez amostras por layout/roteador (três no stress); 20 movimentos por curso, com
recomputação rápida sem DOM. Cada célula contém p50 / p95 / máximo em ms
(p95 por nearest rank; p50 discreto). A primeira série inclui o custo de
arranque/JIT. Benchmark reproduzível:
`node vibe-scratch/benchmark-desenho.mjs /caminho/clone-base [comparacao.html]`.

| Curso | Layout anterior | Layout novo | Rotas anteriores | Rotas novas | Arrasto rápido |
|---|---:|---:|---:|---:|---:|
| administracao | 0.25 / 2.38 / 2.38 | 8.25 / 14.45 / 14.45 | 0.24 / 1.69 / 1.69 | 1.35 / 2.72 / 2.72 | 1.68 / 7.08 / 18.55 |
| fisica | 0.25 / 0.58 / 0.58 | 30.32 / 37.28 / 37.28 | 0.44 / 1.88 / 1.88 | 2.35 / 2.68 / 2.68 | 2.84 / 9.94 / 10.11 |
| geografia | 0.23 / 0.43 / 0.43 | 2.03 / 3.26 / 3.26 | 0.05 / 0.12 / 0.12 | 0.24 / 0.44 / 0.44 | 0.20 / 0.29 / 0.69 |
| matematica | 0.36 / 0.57 / 0.57 | 15.43 / 23.92 / 23.92 | 0.32 / 0.38 / 0.38 | 1.92 / 3.07 / 3.07 | 1.30 / 1.74 / 1.95 |
| quimica_bacharelado | 0.41 / 0.72 / 0.72 | 38.01 / 52.66 / 52.66 | 0.26 / 0.89 / 0.89 | 8.08 / 10.39 / 10.39 | 3.05 / 4.43 / 4.69 |
| quimica_licenciatura | 0.19 / 0.70 / 0.70 | 34.64 / 88.79 / 88.79 | 0.17 / 1.72 / 1.72 | 3.77 / 7.23 / 7.23 | 2.38 / 2.53 / 2.63 |
| stress-administracao-100 | — | 1.90 / 2.09 / 2.09 | — | 1.27 / 1.27 / 1.27 | 0.86 / 1.71 / 2.60 |
| stress-sintetica-100 | — | 3.80 / 4.53 / 4.53 | — | 16.27 / 16.72 / 16.72 | 17.40 / 19.85 / 21.65 |


Stress de 100 nós: Administração com opcionais visíveis (24 relações); fixture
sintética de 100 obrigatórias e 180 relações. Ambos terminam com zero colisões
nó–aresta, sobreposições de nós e falhas de caminho. Na fixture sintética,
o p95 do arrasto do núcleo excede 16,7 ms. O benchmark não mede atualização
DOM/SVG, quadros perdidos ou hardware móvel, portanto **não demonstra** a
meta de quadros do app completo. A busca rápida pode indicar caminhos
transitoriamente indisponíveis em arrastos; a busca completa é limitada
pelo orçamento explícito e não prova impossibilidade matemática em todos
os casos de redistribuição. Não foi implementado índice espacial global:
as caixas são verificadas diretamente, e a malha implícita é construída sob
demanda em cada busca difícil.

## Comparação visual e verificações pendentes

A entrega contém uma comparação geométrica HTML estática derivada
dos centros e polilinhas reais das duas versões, com escala comum por curso
(inclui Matemática, Física e as duas Químicas). Não é captura da UI.
O Chromium instalado é somente um lançador: `/usr/lib/chromium/chromium`
não existe; nenhum binário executável encontrado. Portanto não houve
fumaça interativa em 1366×768 / 360×800 / 800×360, toque emulado ou aparelho
físico nesta etapa. Não reivindicamos revisão visual de contraste da borda,
gestos ou console real.

Checklist manual:
- [ ] Importar as seis grades, Oficial, ajustar à tela, pan/zoom e fichas.
- [ ] Arrastar obstáculos não incidentes, alinhando Cálculos e Análises;
      verificar desvio imediato, sobreposição impossível, feedback e reparo
      ao afastar os nós. Testar toque, pinça, cancelamento e perda de captura.
- [ ] Confirmar que arestas não capturam eventos e undo/redo tem uma ação por gesto.
- [ ] Marcar concluídas espalhadas e trazer opcionais; aplicar Preferências,
      conferir âncoras, a primeira coluna futura, impasses, limites e rótulos.
- [ ] Verificar borda recomendada, seleção simultânea, legenda e leitura
      no zoom normal e distante, nas três resoluções e aparelho físico.
- [ ] Testar exportação/reimportação/reload, histórico PDF local, tutorial
      completo e isolamento de grade:v1; observar console e medir quadros reais.
- [ ] Revisar Matemática: cruzamentos em comparação com as posições pessoais.

## Aplicação

```sh
git apply --check /caminho/16-graph-drawing.patch
git apply /caminho/16-graph-drawing.patch
npm test
python3 -m http.server 8000
```

O relatório e o checkpoint são parte do patch. Nenhuma publicação realizada.
Sugestão de commit: `substitui simulação por layout hierárquico e roteamento ortogonal automático, preserva âncoras pessoais e recomenda obrigatórias`.
