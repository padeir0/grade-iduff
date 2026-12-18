# Trilha 05 — Grafo

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE.** Base efetiva: `8ca2fe6`, a do anexo e do prompt original (o briefing antigo citava `d49a95a`). Patch independente, 8 arquivos novos; nenhum arquivo pré-existente ou de outra trilha alterado.

## Entrega

Recuperei os quatro módulos JS do anexo, revendo a integração com a base, e completei `css/grafo.css` e os três arquivos de testes. O renderizador tem uma camada SVG, nós HTML, camadas de ferramentas e tela vazias para os respectivos consumidores, pan/zoom, ganchos dos modos, rotas reais, destaque, enquadramento e redesenho incremental por assinatura. A captura de término/cancelamento do gesto também evita que um modo que consuma o pointerup deixe o renderizador travado. O DOM recebe textos não confiáveis por textContent. A API e as âncoras seguem o §3 do briefing.

## Decisões

| ID | Estado | Decisão |
|---|---|---|
| T05-D1 | DECIDIDO | Testes de integração podem consumir rota/paleta/preparar/layout reais, já na base. Não modificar módulos alheios. |
| T05-D2 | DECIDIDO | Pré contínua com seta triangular 10 × 10, co tracejada 8/6 sem seta; contorno escuro e traço de ESPESSURA_ARESTA; destaque substitui a cor do traço. |
| T05-D3 | DECIDIDO | Nome até 4 linhas com reticência; período, média com vírgula/selo VS e 1–3 pontos; fonte de sistema, sem esconder texto em zoom baixo. |
| T05-D4 | DECIDIDO | Botão principal para pan/clique; modo que assume exclui outros ponteiros; segundo dedo converte pan em pinça e cancela clique. |
| T05-D5 | DECIDIDO | Redesenho por conteúdo, agrupado por RAF; renderizar síncrono, ajuste instantâneo acima do menu, grade vazia restaura viewport inicial; sem ajuste automático ao abrir. |
| T05-D6 | PROPOSTA | Cores #1e50c8, #d02020, #f0a000 (azul, vermelho, âmbar); destaque do nó por contorno espesso para conservar a cor definida pelo aluno e seu contraste. Em intersecções, âmbar tem precedência visual e selecionado tem contorno branco. Opacidade 0,23 nos esmaecidos. |
| T05-D7 | PROPOSTA | Área invisível de 24 px de tela via vector-effect: non-scaling-stroke; não captura no modo fixo/visualizar. Roda do trackpad usa fator próprio. |

## Verificações

- Node v24.24.0; `node --check` em todos os JS da árvore (inclusive os das demais trilhas recuperadas): sem erro.
- `git diff --check`; lista de caminhos comparada com a expressão permitida do briefing, sem desvios.
- Clone limpo do commit 8ca2fe6: `git apply --check`, `git apply`, `npm test`: **475/475** (12 novos).
- Testes: textos, contraste sobre camada cinza, caminho e seta nos quatro sentidos, destaque de relações/diferenciais, roda, clique/pan/pinça/cancelamento e modo dono; DOM falso verifica reutilização de nós, HTML literal, camadas, ganchos; rotas reais de Matemática verificam contato e ortogonalidade.
- Mutações temporárias em cópia: trocar tipo pre da regra de destaque por co; permitir clique depois de arrasto. As duas derrubadas por asserção, depois revertidas.
- Conjunto 05–08 aplicado em ordem inversa num clone limpo: **630/630**, inclusive após reverter mutações. Nenhum navegador, CDN ou dispositivo móvel testado. O DOM falso não comprova aparência, captura real, latência ou área de toque. Node 20/22 não executados.

## Pedidos de contrato e defeitos existentes

Nenhum defeito da base exposto pelos testes desta trilha; nenhuma correção externa. A trilha Editar deve usar exatamente as camadas e o contrato de captura do renderizador. A qualidade visual de rotas coincidentes e o limite de enquadramento vêm da base; não foram refinados.

## Checklist manual (trilha 12)

- [ ] Nós quadrados centralizados, nome truncado e contraste de cores, concluída cinza e optativa/eletiva tracejada.
- [ ] Pré com seta no contato do filho, co tracejada sem seta; quinas vivas e contorno legível.
- [ ] Pan sobre fundo/nó, clique sem arrastar; roda no cursor; pinça; interrupção/captura em toque e mouse.
- [ ] Editar: hit-area compensa zoom; ferramentas e popovers não iniciam pan.
- [ ] Azul/vermelho/âmbar, seleção e esmaecimento; nome contendo `<b>x</b>` literal.
- [ ] Ajuste descontando menu; arrastos fluídos para grade grande (não cronometrado em navegador).

Aplicar: `git apply 05-grafo.patch && npm test`.

Sugestão de commit: `adiciona renderizador incremental do grafo com nós html, rotas svg, destaque de requisitos e viewport controlado por gestos`.
