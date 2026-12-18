# Trilha 07 — Importar/Exportar

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE.** Base `8ca2fe6` conforme prompt original; briefing citava `d49a95a`. 10 arquivos novos, conjuntos disjuntos das outras trilhas. O anexo só continha helpers e aba/CSS truncados; os módulos de dados, importação e pipeline e seus testes foram reconstruídos. O relato da IA anterior sobre testes/Chromium não equivale a resultados desta execução.

## Entrega

`js/dados.js`: leitura dos índices, grades e ementas por fetch injetável; cache de sessão, valida nomes de arquivos relativos, falha permite retry. `js/carregar.js`: valida, aplica ementas conforme D14, prepara layout/cor/rotas, abre estado, passa para Visualizar e ajusta. Confirma substituição, limita arquivo a 5 MiB, converte PDF localmente com pdf.js 3.11.174 e worker carregados sob demanda, mantém grade em falha fatal. Exportação/download, copiar, limpar, atualizar ementas e arrastar/soltar implementados na aba.

## Decisões

| ID | Estado | Decisão |
|---|---|---|
| T07-D1 | DECIDIDO | Testes de integração com módulos reais de 01–04 já na base; não corrigir arquivos alheios se houver bug. |
| T07-D2 | DECIDIDO | Fatais em caixa de erro e nada muda; warnings PDF, avisos de ementas e descartes agrupados; student descartado em nível erro. Resumo discreto das ementas, com até cinco códigos sem ementa e contagem restante. |
| T07-D3 | DECIDIDO | Atualizar ementas cria uma entrada se os quatro campos mudarem; sem mudança, informa que já estão atualizadas sem entrada vazia no histórico. |
| T07-D4 | DECIDIDO | Drag-and-drop de página inteira enquanto Importar estiver ativa. Fora do painel, modal de tipo; dentro, detecção direta. |
| T07-D5 | DECIDIDO | pdf.js falhando ao carregar informa e permite retry; cache só de leituras bem sucedidas; PDF sem %PDF- não aceito; copiar falhando sugere Exportar JSON. |
| T07-D6 | PROPOSTA | Modal lista só os tipos que a Fase 1 importa (matriz curricular PDF e grade JSON), explica que histórico escolar PDF e ementas avulsas XLS ainda não estão disponíveis. |
| T07-D7 | PROPOSTA | Operações de carga bloqueiam concorrência entre si; se a grade mudar durante fetch/conversão, não sobrescrevem essa alteração sem nova tentativa. Índice de grades lido na ativação da aba. |
| T07-D8 | PROPOSTA | Nome de índice validado como arquivo simples sem separadores nem caracteres de query; não inventa caminhos. PDF por magic bytes, JSON por extensão ou conteúdo; seleção do tipo no modal é checada contra a detecção. |

## Verificações

- Node v24.24.0; `node --check` em todos os JS da árvore; `git diff --check` e allowlist sem desvio.
- Clone limpo 8ca2fe6: `git apply --check`, aplicação e `npm test`: **479/479** (16 novos).
- Testes com dados reais das quatro matrizes: ementas preenchidas, posição e cor de nós, rotas calculáveis, round-trip após serializar e importar, sem buscar ementas no JSON. Falha de rede não impede abertura; cancelar substituição e validação fatal preservam grade; limite de bytes, atualizar/desfazer/idempotência e alteração concorrente testados.
- PDF: conversor e pdfjs injetados; warnings e falha testados, não houve conversão de PDF real ou acesso a CDN nesta execução. Testes de dados: cache, reenvio após falha, nomes maliciosos, índice/CSV inválidos.
- Mutações temporárias: limite tornado exclusivo e atualização idempotente tornada incondicional; ambas derrubadas por asserção, revertidas.
- Patches 05–08 em clone limpo, aplicados em ordem inversa: **630/630**, também após experimentos de mutação.
- Não rodado navegador, teste de download/clipboard/drop real, CDN, PDF real, Node 20/22.

## Defeitos da base, pedidos e recomendações

Nenhum bug em arquivos existentes foi exposto pelos testes desta trilha; sem patch corretivo externo. A Fase 1 não contém leitor de histórico escolar nem suporte a importação de .xls avulso; ampliar o modal e/ou inferir o tipo pelo formato (distinguir histórico de matriz curricular no texto PDF) fica recomendado para etapa posterior, sem implementar campos fora do schema. A rejeição de drop fora da aba ativa não foi interceptada: trocar para Importar antes de arrastar, conforme resposta 4. Atualizar ementas usa o cache da sessão; nova versão dos arquivos do site exige nova sessão/recarregamento. Nenhum PDF é enviado pela rede.

## Checklist manual

- [ ] Selecionar Matemática e as demais grades, grafo em colunas, ajuste e troca para Visualizar; confirmação ao substituir, cancelar preserva.
- [ ] Importar cada PDF de data/matriz-pdf, verificar worker, warnings, ParseError, ausência de envio de bytes.
- [ ] Exportar/baixar e Copiar JSON; importar de volta e restaurar dados/posições; erro de clipboard informado.
- [ ] Sem rede e com .xls inválido, aviso e abertura; Atualizar ementas idempotente/desfazível; Limpar tudo com confirmação.
- [ ] Arquivo >5 MiB rejeitado; drop dentro e fora do painel, modal de tipo, cancelamento e arquivo errado.

Aplicar: `git apply 07-importar.patch && npm test`.

Sugestão de commit: `adiciona pipeline de importação e exportação de grades, conversão local de pdf e carga idempotente de ementas com avisos e cache`.
