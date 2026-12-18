# Trilha 08 — Visualizar

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE.** Base real `8ca2fe6` (briefing antigo citava `d49a95a`). 8 arquivos novos; nenhum outro caminho alterado. O anexo continha os módulos de leitura, controle, ficha, aba e três arquivos de testes completos; preservei-os, conferi o contrato e completei o CSS ausente.

## Entrega

Aba Visualizar com cálculo de pré e dependentes transitivos e co diretos nos dois sentidos sobre a grade completa, integração com destaque do renderizador, ficha ancorada em coordenadas de tela e seleção reativa a mudanças de estado. Cabeçalho fixo, corpo rolável, texto corrido com white-space: pre-wrap, requisitos com código/nome e indicador fora do grafo. Fallback único sem ementa, situação do aluno e carga mínima com CH concluída. A ficha e o painel usam textContent e não interpretam conteúdo importado como HTML.

## Decisões

| ID | Estado | Decisão |
|---|---|---|
| T08-D1 | DECIDIDO | Ocultar seções vazias; se as quatro vazias, só “Sem ementa disponível.” |
| T08-D2 | DECIDIDO | Cabeçalho fixo, um corpo rolável; ordem nome/código/tipo/período/CH, situação, requisitos, ementa, conteúdo, bibliografias. |
| T08-D3 | DECIDIDO | Fechar popover por pan/clique fora não limpa destaque; clique no fundo, Esc, troca de aba, outra grade ou nó que sai limpam; tocar mesmo nó reabre ficha. Roda acompanha nó. |
| T08-D4 | DECIDIDO | Situação sempre; notas com vírgula sem arredondamento na ficha; dificuldade se definida; requisitos fora do grafo marcados. |
| T08-D5 | DECIDIDO | Instrução curta e legenda pré/dependentes/co; texto IdUFF como vem; itens de requisitos somente texto, sem navegação. |
| T08-D6 | PROPOSTA | CSS flex com cabeçalho no máximo 45% da ficha para permitir rolagem mesmo com nome muito longo, amostras usam variáveis da trilha 05; foco na rolagem do corpo em vez de seções aninhadas. |

## Verificações

- Node v24.24.0; `node --check` em todos os JS da árvore; `git diff --check` e allowlist sem desvio.
- Clone limpo 8ca2fe6: `git apply --check`, aplicação e `npm test`: **557/557** (94 novos recuperados).
- Testes de cadeias, diamantes, co nos dois sentidos, seleção desconhecida, ficha sem student/textos, CH mínima, grade não mutada, coerência das quatro matrizes reais. Controle com objetos falsos cobre cliques, reabertura, troca de aba, Esc, atualização e remoção; DOM falso cobre seções, texto literal, segurança, rolagem preservada e âncoras.
- Mutações em cópia: retirar coPor do cálculo de destaque e trocar Escape por Enter no controlador, ambas derrubadas por asserção, revertidas.
- Patches 05–08 em clone limpo, ordem inversa: **630/630**, também após experimentos de mutação.
- Não testado navegador real, layout/rolagem/ancoragem efetivos, toque ou Node 20/22.

## Defeitos e pedidos de contrato

Nenhum defeito existente detectado por esta suíte. Dependências da casca e renderizador respeitam os contratos. Na conclusão conjunta, a 06 foi ajustada no próprio patch para manter o popover de leitura atualizável em desfazer/refazer (o de edição fecha por segurança); clicar botão da mini-barra ainda fecha a ficha por pointerdown externo, conforme contrato. A cor de nó simultaneamente pré e co é decidida pelo renderer (âmbar precede no contorno); todos os conjuntos são preservados.

## Checklist manual

- [ ] Clicar em nó e confirmar azul/vermelho/âmbar, arestas da cadeia e esmaecimento.
- [ ] Clicar fundo, Esc, trocar de aba; pan fecha ficha mas não destaque, mesmo nó reabre.
- [ ] Roda com ficha aberta acompanha nó; em largura <600 px vira painel embaixo.
- [ ] Nome/código/tipo/período/CH, requisitos, CH mínima, situação e notas, campos opcionais, ementas e bibliografias.
- [ ] Cabeçalho visível e rolagem real; texto IdUFF em caixa alta intacto, quebras e HTML literal; requisitos fora do grafo identificados.

Aplicar: `git apply 08-visualizar.patch && npm test`.

Sugestão de commit: `adiciona modo visualizar com destaque transitivo de requisitos e dependentes, ficha de leitura e ementas em popover responsivo`.
