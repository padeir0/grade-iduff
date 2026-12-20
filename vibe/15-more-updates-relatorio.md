# Relatório da etapa 15 — histórico escolar, navegação e planejamento

**Base:** `d63a7d7ffeeba4638e90cf3c5411ee465142977c`, árvore limpa do anexo
`grades.tar`.
**Situação:** CONCLUÍDA COM VERIFICAÇÃO EM APARELHOS REAIS PENDENTE.
Escopo NF10–NF15 de `vibe/15-more-updates.md`. Sem alteração do schema,
das matrizes embutidas ou das ementas. Nenhuma nova dependência de produção.

## Implementação

- **NF10 — setas:** em `js/ui/grafo-desenho.js`, pré-requisitos mantêm a
  solda SVG exclusivamente na saída da mãe. A entrada do filho é composta
  somente pela seta, sem porta sobreposta. Co-requisitos conservam as duas
  portas, por não possuírem seta. A geometria das arestas e a cor do filho
  continuam inalteradas.
- **NF11 — histórico:** o botão próprio em Importar/Exportar e a escolha no
  drop de PDF conduzem a `js/pdf/historico2json.js`, adaptador PDF.js, e
  `js/core/historico-escolar.js`, parser de tabela e proposta pura de
  atualização. O reconhecimento usa a posição das colunas, não espaços do
  texto corrido. Cruza código de currículo e códigos de disciplinas; não
  acrescenta disciplinas nem altera CH, nome, requisitos, ementas, guias,
  posições ou cores. Valida assinatura e tamanho do PDF; a prévia discrimina
  reconhecidas, aprovações, dispensas, reprovações, em curso, conflitos e
  ausências da matriz. Só a confirmação grava os campos de `student`,
  em uma transação desfazível. Duplicatas, resultados incompatíveis e dados
  manuais são tratados conservadoramente; uma reimportação idêntica não cria
  histórico de alteração. Troca de grade/aba durante a leitura interrompe
  a operação. O PDF e os dados de identificação pessoal não saem do navegador,
  nem entram no patch ou nos fixtures.
- **NF12 — catálogo:** barra de menus por campus, um dropdown de cursos de
  cada vez. Menu posicionado em relação ao acionador, com rolagem e abertura
  para cima quando falta espaço inferior; cabe nas resoluções verificadas.
  Navegação por teclado, clique externo, Escape, fechamento após seleção,
  mudança de aba e falha com opção de repetir. Índice e agrupamento dos seis
  currículos preservados.
- **NF13 — abas:** somente Importar/Exportar e Editar. A leitura é o modo
  padrão, desacoplada das abas e também ativa com o menu recolhido.
  Editar ativa as ferramentas de edição e incorpora o painel completo de
  optativas, eletivas e removidas, com busca, avisos, ações e arrasto no
  topo. A lista possui rolagem limitada; em paisagem a alça existente
  permite ampliar o menu. Tutorial atualizado para 24 passos, com histórico
  fictício e isolamento do armazenamento.
- **NF14 — recomendação:** `js/core/planejamento.js` calcula uma pontuação
  estrutural de descendentes distintos em `pre`, inclusive ocultas.
  Aplica ordenação decrescente; desempate por obrigatoriedade, período
  oficial e código. Filtra concluídas e indisponíveis; inclui atomicamente
  co-requisitos pendentes elegíveis e pula conjuntos que excederiam a CH.
  Nunca usa CH do próprio período para satisfazer limites de entrada.
  Exibe total, saldo, disciplinas e indicação de ocultas; o símbolo ◆
  distingue as recomendações das cores e dos estados acadêmicos. Recalcula
  quando mudam os limites, a grade ou as conclusões, incluindo undo/redo.
- **NF15 — reorganização:** seletor Oficial / De acordo com as preferências
  do usuário. O primeiro usa o layout incremental por período oficial; o
  segundo usa o mesmo motor geométrico com mapa de colunas calculado pela
  simulação de períodos sucessivos, sem mudar `d.periodo` nem as conclusões
  reais. Concluídas na coluna inicial, períodos futuros e pendências em
  coluna própria, quando houver. Limites individuais opcionais substituem
  o teto comum; simulação termina diante de impasse, salvo futuro limite
  maior explicitamente informado. As posições são aplicadas como uma
  ação desfazível após confirmação, sem inserir disciplinas ocultas.
  Rótulos refletem as posições efetivamente aplicadas, não previsões novas.

## Decisões complementares

1. A preferência de CH comum e os limites individuais permanecem na sessão,
   separados por currículo; não inventamos teto inicial. Os rótulos do
   layout aplicado também são da sessão (undo/redo os restaura enquanto a
   grade permanece aberta). O JSON continua registrando posições e os
   campos acadêmicos originais, não preferências ou rótulos de simulação.
2. O algoritmo é guloso, não um solucionador de mochila; pode sobrar CH.
   Considera todas as disciplinas, inclusive as optativas/eletivas ocultas,
   conforme o escopo aprovado. Não estima integralização ou data de formatura.
3. O histórico real contém VS marcada com asterisco sem valor numérico
   recuperável. Importa a nota exibida da disciplina, deixa a VS desconhecida
   como `null`, avisa na prévia e conserva uma nota de VS manual mais completa.
   Não tenta inferir nota a partir de média ou da situação.
4. A rotina geométrica simultânea permanece disponível internamente para
   compatibilidade e regressões, mas não é opção da interface.

## Verificações executadas

- Node v24.24.0: 728/728 testes antes; **748/748** depois (20 adicionais
  líquidos). Sem falhas, skips ou cancelamentos. Inclui parser sintético,
  conflitos e múltiplas tentativas, idempotência, confirmação/cancelamento,
  integração de store e recomendação; cadeia, diamante, empate, CH zero,
  co-requisitos encadeados, CH mínima, limites e impasses; planejamento
  de seis matrizes, colunas, não colisão e invariantes I1–I3 de rota.
  Testes de apresentação existentes protegem a cor I4 e o destaque.
- PDF real: PDF.js 3.11.174 processou as colunas geométricas no Node e no
  Chromium; 28 disciplinas reconhecidas/aprovadas, 1.620 h de disciplinas
  concluídas, um único aviso de VS sem valor. Sem disciplina desconhecida
  ou conflito. O documento pessoal não é fixture.
- Chromium headless 143.0.7499.0, com a distribuição original de PDF.js
  servida localmente durante os testes (o site continua usando o CDN):
  1366×768, 360×800 e 800×360. Em cada resolução: dropdown e Escape;
  seleção de Matemática (34 nós, 38 pré-requisitos com uma única porta);
  ficha por clique em leitura; busca e adição de optativa com undo; teto
  de 300 h e marcador; reorganização pessoal, undo/redo e retorno ao
  oficial; importação do histórico real e desfazer/refazer; JSON exportado
  com 28 conclusões; todos os 24 passos do tutorial; armazenamento pessoal
  intacto após o tutorial; zero erros JS/console não esperados. A ausência
  opcional já conhecida do ativo `assets/tutorial/clippy.png` produz o
  404 esperado e não impede o tutorial. Toque emulado (tap em 360×800)
  também abriu o catálogo e a ficha de uma disciplina.
- Capturas reais antes/depois do catálogo, e da mesma seta
  VFI00053 → VFI00017 no mesmo recorte/escala: a terminação na entrada
  deixou de avançar sobre o nó. Capturas adicionais de catálogo, grafo e
  planejamento em três resoluções foram produzidas antes de importar
  o documento pessoal. A comparação visual confirma o defeito corrigido;
  em paisagem, a pequena altura do painel recolhível exige rolagem ou
  ampliação para examinar a lista inteira.

## Limitações e revisão pendente

- O parser usa o formato textual de histórico IdUFF recebido; não é OCR
  universal, não promete funcionar com digitalizações, PDFs protegidos ou
  layouts diferentes. Situações e colunas ausentes do exemplar real
  foram exercitadas por fixtures sintéticos; futuros exemplos reais
  podem revelar variações de formato.
- Testes móveis foram conduzidos por emulação; verificar gestos de arrasto,
  pinça, alça e usabilidade em aparelhos físicos. Não foi testada a rede
  pública do CDN nesta rodada de navegador (foi utilizada a própria
  distribuição original localmente). A revisão estética final é do autor.
- Nada foi publicado, e a Lacuna de ementas de Administração da etapa 14
  não foi tratada por estar fora do escopo.

## Aplicação

Em uma árvore limpa de `grades` na base indicada, na raiz do repositório:

```sh
git apply --check /caminho/15-more-updates.patch
git apply /caminho/15-more-updates.patch
npm test
python3 -m http.server 8000
```

Abrir `http://localhost:8000/`. Para testar o histórico, escolher a matriz
correspondente antes de selecionar o PDF em Importar histórico escolar.
Para o planejamento, abrir Editar, informar o teto de horas e, se desejado,
escolher o layout de preferências antes de Reorganizar. O arquivo compactado
da entrega oferece também uma cópia integral dos arquivos rastreados após
o patch, sem o PDF pessoal e sem o diretório Git.
