# Trilha 06 — Casca

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE.** Base efetiva `8ca2fe6` conforme prompt original; briefing citava `d49a95a`. 23 arquivos novos, sem alterações externas. O material recebido estava truncado em vários pontos e o núcleo `core/menu.js` e os HTMLs estavam ausentes. Reconstituí esses pontos e preservei os módulos completos.

## Entrega

Casca conforme contrato: páginas finas com CSS relativos e flag exclusiva do tutorial; montagem de estado, grafo, menu, mensagens, popover e barra; abas com import dinâmico e fallback; tema CSS próprio de inspiração Windows 98; toda mensagem não confiável por texto. A altura da alça é medida e publicada ao grafo, não o redimensiona. Popover em coordenadas da tela, com posicionamento limitado à área visível e atualização após render/viewport/menu/resize. Mensagens modais empilháveis e avisos discretos. O menu tem lógica pura para altura, preferências, alça e atalhos.

## Decisões e detalhes

| ID | Estado | Decisão |
|---|---|---|
| T06-D1 | DECIDIDO | Tema Windows 98, CSS próprio sem CDN; fundo #008080, fontes de sistema. |
| T06-D2 | DECIDIDO | Legenda em quinto botão da mini-barra, incluindo contínua/tracejada e as três cores de destaque. |
| T06-D3 | DECIDIDO | LocalStorage normal, adaptadorLocalStorage(null) para indisponibilidade; aviso único, falhas de gravação comunicadas por transição. Tutorial só em memória, sem preferências nem grade real. |
| T06-D4 | DECIDIDO | Ctrl/Cmd+Z e Shift+Z; sem Ctrl+Y, campos editáveis ou gesto aberto. Esc trata a camada do topo, confirmação cancela; foco preso em modal. |
| T06-D5 | DECIDIDO | Aviso discreto por 6 s; mensagens em pt-BR. |
| T06-D6 | DECIDIDO | Selecionar aba não expande/recolhe; 120 px a 60% da janela (limite físico se menor que 120), também em paisagem. Preferência só de altura. Ajuste inicial de 40%. |
| T06-D7 | DECIDIDO | Popover mobile (<600 px) no rodapé acima do menu, máximo 50% da área disponível, com rolagem; página com viewport-fit=cover sem bloquear zoom nativo. |
| T06-D8 | PROPOSTA | Textos de avisos centralizados em core/menu-avisos.js. Descarte de student na restauração em nível erro. Mostra erro de montagem, inclusive falha de importação da trilha 05. |
| T06-D9 | PROPOSTA | Em pagehide/visibilitychange drena o debounce se houve alteração desde a restauração: não regrava uma grade restaurada com descartes só por visitar e fechar. |
| T06-D10 | PROPOSTA | Popover fecha por troca/limpeza de grade e por desfazer/refazer no Editar (formulário potencialmente obsoleto); em Visualizar mantém a ficha atualizável, de acordo com o controlador da trilha 08. |
| T06-D11 | PROPOSTA | Teclado da alça: Enter/Espaço alternam e setas sobem/descem em 24 px. |

## Verificações

- Node v24.24.0, `node --check` em todos os JS da árvore; `git diff --check` e allowlist sem desvio.
- Clone limpo 8ca2fe6: `git apply --check`, aplicação do patch e `npm test`: **508/508** (45 novos).
- Testes de geometria do menu/popover, preferências, estados dos botões, atalhos, alça, prioridade de Esc, mensagens de persistência e fallback.
- Mutações temporárias: máximo da altura de 60% para 90%; fração do painel popover de 50% para 90%. Ambas derrubadas por asserção, revertidas.
- Os patches 05–08 em conjunto, ordem inversa, em clone limpo: **630/630**, também após experimentos de mutação.
- Sem navegador, CDN ou teste de toque real: não verificados aspecto, foco real, rolagem, safe-area, desempenho, redimensionamento. Node 20/22 não rodados.

## Contratos e problemas da base

Nenhum defeito nos módulos da base exposto por estes testes. Não há alteração de arquivo da trilha 05, 07, 08, 09, 10 ou 11. O app completo depende de 05 para desenhar; se 06 for aplicada sozinha, a ausência da 05 aparece como erro de inicialização, não como página vazia. Abas 09/10 ainda ausentes mostram o fallback. Tutorial sem 11 mostra aviso; a persistência de tutorial não toca a do usuário. Essas dependências são do plano, não bugs novos.

## Checklist manual

- [ ] Primeira visita: vazio, Importar aberto; visita subsequente: Visualizar, recolhido e ajustado.
- [ ] Alça alterna e redimensiona com botão direito/toque longo; altura persiste apenas em normal, respeita safe-area.
- [ ] Barra de ajuste, desfazer/refazer, legenda e ajuda funcionam; atalhos não afetam campos nem gestos.
- [ ] Abas ausentes exibem fallback; ordem de ativar/desativar; painel scroll sem rolagem lateral da página.
- [ ] Modais empilhados, Esc, confirmação, foco e avisos temporários; erro de storage e gravação ao sair.
- [ ] Popover ancorado e reposicionado com roda/viewport, painel móvel, rolagem e fechamento.
- [ ] Tutorial.html parte vazio, usa só memória; tutorial guiado requer patch 11.

Aplicar: `git apply 06-casca.patch && npm test`.

Sugestão de commit: `adiciona casca de interface retrô com menu inferior, abas dinâmicas, mensagens, popovers, atalhos e persistência isolada no tutorial`.
