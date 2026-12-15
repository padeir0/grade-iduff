# Plano da Grade UFF em trilhas paralelas — mapa

Base: commit `d49a95a`. O `vibe/plan.md` (Etapas 5–14) vira **11 trilhas simultâneas** + **1 trilha final** (a única sequencial).

| Trilha | Slug | Etapas do plano | Conteúdo |
|---|---|---|---|
| 01 | `rota` | Etapa 5 | `core/rota.js` (faces, pontos de contato, roteamento) |
| 02 | `layout` | Etapa 6 | `core/layout.js` (colunas por período + simulação) |
| 03 | `estado` | Etapa 7 (parte) | `core/estado.js` e `core/historico.js` (store, histórico, persistência) |
| 04 | `utilitarios` | Etapa 7 (parte) | `viewport`, `paleta`, `gestos` e `preparar` (núcleo pequeno) |
| 05 | `grafo` | Etapa 8 (parte) | `ui/grafo.js` (renderizador do grafo: nós, arestas, pan/zoom) |
| 06 | `casca` | Etapa 8 (parte) | Casca da UI: HTML, tema retrô, menu inferior, mensagens, popover |
| 07 | `importar` | Etapa 8 (parte) | Aba Importar/Exportar, `dados.js` e `carregar.js` |
| 08 | `visualizar` | Etapa 9 | Aba Visualizar e popover de leitura |
| 09 | `editar` | Etapa 10 | Aba Editar: nós, faces, quinas, popover de edição |
| 10 | `optativas` | Etapa 11 | Aba Optativas e `core/nografo.js` |
| 11 | `tutorial` | Etapa 13 | Módulo do tutorial guiado (`js/ui/tutorial.js`) |
| 12 | `integracao` | 12 e 14 | **depois** das 01–11: integração, celular, README, plano |

## Por que não há conflito de merge

- Cada trilha **só cria arquivos novos**, em caminhos que só ela pode usar (listados no próprio briefing e conferidos por script: nenhum arquivo nem padrão de nome aparece em duas trilhas, e nenhum coincide com arquivo já existente).
- Nenhuma trilha edita `package.json`, `README.md`, `.gitignore`, `vibe/plan.md`, a spec ou módulos existentes. Os checkpoints não substituem o `plan.md`: cada trilha entrega um **relatório** à parte, e a trilha 12 consolida.
- Cada patch se aplica sozinho sobre `d49a95a` e deixa o `npm test` verde; a ordem de aplicação dos patches 01–11 é indiferente.
- As trilhas dependem umas das outras **só por contrato** (assinaturas escritas nos briefings, idênticas em todos): código testado em Node só importa o commit-base e o próprio código; dependências de outra trilha entram por injeção ou em arquivos de UI. As abas são carregadas por `import()` dinâmico: com um patch faltando, só aquela aba mostra um aviso.

## Limites

- Sem conflito **textual** não significa sem incompatibilidade **lógica**: se uma IA se desviar do contrato, o erro aparece na integração. A trilha 12 audita cada contrato contra o código entregue e roda um teste de integração com os módulos reais.
- Nenhuma IA consegue rodar navegador: as trilhas de UI (05–11) terminam "CONCLUÍDA COM VERIFICAÇÃO PENDENTE", como no plano.
- Decisões que cruzam trilhas já estão no contrato (constantes `LADO_NO = 128`, `STUB = 16`, `PASSO_CONTATO = 2`, `ESPESSURA_ARESTA = 4`, nomes de CSS, `data-ui`, API do `estado`, do `grafo` e do `app`). **Mude-as nos briefings antes de despachar as IAs**, nunca depois.

## Ordem sugerida

1. Despache as trilhas 01–11 juntas. As maiores são **05 (grafo)**, **06 (casca)** e **09 (editar)**; **01 (rota)** é a mais difícil algoritmicamente.
2. Cada IA fará uma rodada de perguntas antes de codar. Bloqueios do usuário: 06 (Windows 98 × Platinum, 98.css), 11 (Driver.js × própria), 04 (aprovar a paleta).
3. Aplique os 11 patches em qualquer ordem, um commit por patch, rode `npm test`, e então despache a trilha 12 junto com os 11 relatórios.
