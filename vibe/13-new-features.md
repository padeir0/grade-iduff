# Etapa 13 — melhorias de edição e apresentação (implementação entregue; verificação visual pendente)

> Resultado: ver `13-new-features-relatorio.md` e o checkpoint 13. A etapa 14 está planejada em `14-new-features.md`.
>
> Base: checkpoint 12-integração e respostas do autor. Este plano é separado dos fixes da Fase 1. Não aplicar novos campos ao schema nem mudar a spec sem autorização. As quatro propostas podem ser implementadas e testadas separadamente, após a verificação do patch de integração.

## 0. Escopo e protocolo

| ID | Pedido | Dependências |
|---|---|---|
| NF1 | Snap-to-grid em colunas de períodos sem limite da matriz | layout e Editar |
| NF2 | Expandir/contrair distribuição dos nós | layout, Editar e rotas |
| NF3 | Assistente visual nos balões do tutorial | tutorial e ativo fornecido pelo autor |
| NF4 | Layout incremental: simular um período, fixá-lo, avançar ao seguinte | layout e integração |

Em cada etapa: ler a spec e os módulos indicados, mandar uma rodada de perguntas de decisões abertas, preservar os contratos, manter núcleo puro, testar determinismo e invariantes, produzir patch/checkpoint/relatório. Não executar trabalho de Busca, Semestre ou Previsão. Respeitar o histórico e o JSON atual.

## NF1 — Snap-to-grid (IMPLEMENTADO)

**Objetivo:** durante o arrasto no modo Editar, encaixar a coordenada x na coluna de período mais próxima, permitindo 10 ou mais colunas sem alterar o período oficial da disciplina. `periodo` continua representando a matriz do IdUFF; a coluna de planejamento decorre de `view.x`, não modifica dados acadêmicos nem cria campo novo.

**Proposta:** centralizar cálculo da origem, passo (lado + folga), índice e coordenada de coluna em helper puro de layout. Snap ativável/desativável por botão da aba Editar, com indicação de coluna-alvo discreta enquanto arrasta; manter y livre. Encaixar no fim do gesto ou durante o arrasto (decisão do autor); cancelamento restaura exatamente a grade. Uma ação por arrasto no histórico. Não limitar por `periodos` nem por `maximoPeriodos`. A origem da grade precisa ser estável entre importação, expansão e reorganização; não inferir coluna pela disciplina oficial após mover.

**Perguntas:** (1) snap ligado por padrão? (2) permitir colunas negativas ou começar em 1? (3) preferir snap durante arrasto ou somente ao soltar? (4) tratar colisão como no arrasto livre ou buscar y vago? (5) manter passo/origem fixos ou integrá-los à densidade NF2? (6) preferência pode ser apenas da sessão sem novo schema?

**Testes:** índice e posição determinísticos inclusive colunas 10, 20 e além; snap ida/volta, zoom invariável; nenhuma alteração de período, requisitos ou aluno; histórico único, cancelar e round-trip.

## NF2 — Expandir/contrair a distribuição (IMPLEMENTADO)

Botões na aba Editar (não confundir com zoom). Aumentam ou reduzem distâncias entre centros em coordenadas de mundo, sem mudar dimensões do quadrado, conteúdo ou estado acadêmico. Operação pura calcula posições; aplicar em uma transação. Proposta de fatores recíprocos (ex. 1,15 e 1/1,15), centro de referência estável e mínimo que evite sobreposição na contração. Recalcular contatos/rotas com as novas posições. Para quinas manuais, decidir se transformam junto com os centros ou permanecem paradas; preservar faces, não apagar a edição.

**Perguntas:** escala em ambos os eixos ou só horizontal/vertical, pivô (centro geométrico ou origem do layout), fator e limites, conflito com sobreposição existente, tratamento de waypoints manuais, integração com snap e opção de reset. Evitar inventar persistência para fator: posições já persistem.

**Testes:** espaçamento aumenta/diminui, centros preservados conforme pivô; determinismo; a contração não cria nova colisão; I1–I3 inclusive quinas manuais, histórico, desfazer/refazer e reimportação.

## NF3 — Assistente visual no tutorial (SUPORTE IMPLEMENTADO; ativo aguardado)

Clippy em cada balão, usando **imagem fornecida pelo autor e com permissão de uso**. Preferir inicialmente imagem estática transparente; não extrair nem copiar arte proprietária por conta própria. Nome solicitado para o ativo: `assets/tutorial/clippy.png` (ou `clippy.webp`, caso prefira). Se o autor quiser animação, solicitar explicitamente os arquivos `clippy-idle.gif`, `clippy-point.gif` e/ou `clippy-celebrate.gif` (ou alternativas autorizadas), e confirmar quais existem antes de implementar. Nenhuma animação é condição para a versão estática.

Integrar à UI compartilhada do tutorial (não ao site normal), com layout flexível de imagem e texto, sem cobrir o alvo ou sacrificar a rolagem; em telas estreitas redimensionar/posicionar. Imagem decorativa (alt vazio). Sem CDN e sem bibliotecas novas; respeitar `prefers-reduced-motion` se houver animação.

**Perguntas:** dimensão/posição por dispositivo, imagem única vs poses diferentes, comportamento em modo de movimento reduzido, licença do ativo.

**Aceite:** todos os balões exibem a imagem quando arquivo disponível, degradação sem imagem/mídia falha, alvo e navegação continuam alcançáveis em 360px e paisagem; isolamento de persistência e teclado intacto.

## NF4 — Layout incremental por período (ALTERNATIVA IMPLEMENTADA; aprovação visual pendente)

O algoritmo atual otimiza simultaneamente os y das colunas, com empilhamento isotônico determinístico. O pedido será uma **alternativa de algoritmo**, não mero ajuste de constante.

**Proposta:** calcular colunas conservando regras de período 0; processar em ordem crescente de coluna. Coluna inicial parte da ordem do JSON e é empilhada/centralizada. Para cada coluna posterior, construir destinos verticais pela média de vizinhos já fixados, com atração dentro da coluna (inclusive co), centralização leve e colisão tratada pelo solver isotônico existente. Rodar iterações/amortecimento até o limite/parada, fixar posições e passar à próxima. Arestas para período posterior não puxam colunas já resolvidas. Para co-requisitos entre períodos e nós sem vizinho já fixado, documentar fallback determinístico. Em `posicionar`, respeitar posições existentes como obstáculos/âncoras de qualquer coluna; em `reorganizar`, ignorar posições antigas.

**Perguntas:** (1) a primeira coluna permanece na ordem/centro inicial? (2) co na mesma coluna continua bloco rígido? (3) vizinhos futuros são ignorados ou usados por uma estimativa sem mover a coluna anterior? (4) quer comparação/alternância com layout atual ou trocar após aprovação visual? (5) como posicionar optativas no período 0 e colunas vazias? (6) otimizar número de cruzamentos também ou deixar para outra etapa?

**Validação:** 4 matrizes reais e grades aleatórias determinísticas; ausência de sobreposição, x por período, adjacência de co, I1–I3, fixos intocados; comparar cruzamentos, extensão vertical, soma do comprimento das arestas e tempo com algoritmo atual, com gráficos/snapshots para revisão do autor. Não afirmar qualidade visual só pelo número de testes. Migrar somente após aprovação.

## Ordem recomendada

NF4 primeiro (define cálculo de colunas), NF1 e NF2 em seguida, coordenando origem/passo, e NF3 independente. Nenhum deles foi implementado na integração 12.

## Decisões da etapa 13 (confirmadas)

- NF1: ligado por padrão, só x, durante o arrasto; começa na coluna 1 sem
  limite de matriz; preferência de sessão. Sobreposição deliberada segue
  a política do arrasto livre. Origem canônica x = 0, passo lado + 5 stubs;
  expandir/contrair não muda essa régua nem reencaixa posições já editadas.
- NF2: escala ambos os eixos por 1,15 ou seu recíproco, em torno da origem
  do mundo; contração limitada para não introduzir sobreposição; quinas
  manuais de arestas visíveis transformadas junto, faces preservadas.
- NF3: suporte ao arquivo local `assets/tutorial/clippy.png` sem adicionar arte.
- NF4: simultâneo continua padrão (inclusive importação); incremental
  disponível no seletor de Reorganizar após confirmação. Primeira coluna
  centrada em ordem de blocos do JSON quando não há fixos; co mantém bloco
  rígido, vizinhos livres futuros ignorados, fixos de qualquer coluna
  respeitados. Mantém regras da coluna 0 e colunas vazias; não otimiza
  cruzamentos diretamente. Não migrar automaticamente.
