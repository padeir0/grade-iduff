# Trilha 11 — tutorial guiado

**Estado: CONCLUÍDA COM VERIFICAÇÃO PENDENTE.**

**Base efetiva:** `8ca2fe644105604063ca51f34fb28cd403593e2c`, conforme instrução expressa do autor e o HEAD do anexo. O briefing ainda cita `d49a95a` (desatualizado). A árvore do anexo estava limpa.

## Entrega

- `js/core/tutorial.js`: navegador de passos, recorte visível e posicionamento do balão.
- `js/core/tutorial-cenario.js`: prioridades de carga, escolha de exemplo, posição livre para demonstração, planejamento de quina e remoção de exemplo.
- `js/ui/tutorial-passos.js`: 20 passos declarativos, com reconstrução determinística da cena por passo.
- `js/ui/tutorial.js`: modal de tutorial, controles, teclado, foco, máscara, observação do layout e modo degradado.
- `css/tutorial.css`: balão amarelo retrô, adaptado à tela e à área segura de celulares.
- `tests/core/tutorial.test.js` e `tests/core/tutorial-cenario.test.js`: 15 novos testes puros (sem DOM, rede ou módulos de trilhas pendentes).

Nenhum arquivo existente foi editado; os sete arquivos novos do patch pertencem à §2 da trilha. Não há dependências novas, binários, alterações na spec, na casca, nas abas ou no schema.

## Decisões

| ID | Estado | Decisão |
|---|---|---|
| T11-D1 | DECIDIDO | Implementação própria, sem biblioteca ou CDN para balões. |
| T11-D2 | DECIDIDO | Destacar o alvo por recorte iluminado e escurecer o restante. Mesmo o recorte bloqueia eventos. |
| T11-D3 | DECIDIDO | Ações de exemplo refletem na UI por operações reais do app e do núcleo existente, sem sintetizar cliques/arrastos. Seleção, pan, ajuste, movimento, conclusão, quina, face, remoção e desfazer usam a grade temporária. Popovers são explicados no nó enquanto não houver contrato para abertura programática dos popovers reais (ver abaixo). |
| T11-D4 | DECIDIDO | Textos sucintos e orientados à ação; a proposta de 20 passos está disponível para revisão do autor em `tutorial-passos.js`. |
| T11-D5 | DECIDIDO | Matemática como primeira escolha; se falhar, tentar Física, Química Bacharelado e Química Licenciatura. Se todas falharem, informar a falha, oferecer nova tentativa e permitir seguir/Pular. |
| T11-D6 | PROPOSTA | Guardar a grade preparada só na sessão do tutorial. Cada passo carrega/restaura a referência e, nas demonstrações de edição, reproduz as ações necessárias pelo store a partir dela. Voltar aos passos iniciais deixa a grade vazia; avançar novamente reutiliza o exemplo da memória. Controles de navegação ficam desabilitados durante a preparação (Pular e Esc continuam disponíveis). |
| T11-D7 | PROPOSTA | Integrar a carga pelo contrato `carregarEmbutida` com import dinâmico. Recolher mensagens emitidas pela carga e exibi-las no próprio balão (detalhes expansíveis), evitando caixas de mensagem inacessíveis sob a máscara. Não confirmar substituições: o tutorial esvazia o store antes de tentar uma grade. |
| T11-D8 | PROPOSTA | Escolher deterministamente uma aresta de pré-requisito desenhada (ou co/nó disponível) da grade carregada, para usar a mesma disciplina durante as demonstrações. Quina é movida perpendicularmente à reta e o contato troca uma face. A remoção de exemplo altera só `view` e arestas ligadas; não apaga dados acadêmicos. Ao desfazer, a disciplina volta. |
| T11-D9 | PROPOSTA | Balão tenta o lado de maior folga que comporte seu tamanho; centraliza se a âncora faltar, estiver fora da tela ou nenhum lado servir. O recorte usa a porção visível do alvo, descontando a sobreposição do menu no grafo. O alvo é revisto em resize, mudança do menu, viewport, renderizações e alterações dinâmicas no DOM. |
| T11-D10 | PROPOSTA | Bloqueio da UI por sobreposição e `inert` no fundo; captura das teclas e ciclo de foco no balão. Enter/Espaço preservam a ativação de controles nativos; setas/Voltar/Avançar só controlam o tutorial. Sem leitura ou gravação direta de localStorage; o modo memória é responsabilidade da casca conforme contrato. |

## Verificações executadas

Ambiente: Node **v24.24.0**, zero dependências instaladas.

- `npm test` no repositório de trabalho: **478 testes, 478 passaram**, zero falhas; 15 novos da trilha.
- `node --check` em todos os arquivos `.js` da árvore de trabalho: **OK**.
- Conferência de caminhos da §2: **nenhuma saída**; `git diff --check HEAD`: **OK**.
- Patch gerado por `git add -A -N . && git diff --binary HEAD > 11-tutorial.patch` (antes do relatório; a própria entrega não faz parte do diff).
- Clone separado, checkout destacado de `8ca2fe6`, estado inicialmente limpo: `git apply --check` **OK**, `git apply` **OK**, `npm test` **478/478 passaram**; `node --check` de todos os `.js` do clone **OK**. Validação feita com o patch final, sem as trilhas 05–10 aplicadas.

### Mutações deliberadas

Foram executadas isoladamente com `node --test` nos testes da trilha; todas foram revertidas antes da validação do patch.

| Mutação | Resultado observado |
|---|---|
| Permitir avançar além do último índice | Código de saída 1; 2 testes falharam. |
| Posicionar no canto em vez de centralizar quando o alvo falta | Código de saída 1; 2 testes falharam. |
| Tratar qualquer objeto retornado pela carga como sucesso, ignorando `ok` | Código de saída 1; 2 testes falharam. |
| Preservar a chave de uma aresta incidente na remoção (valor `null`) | Código de saída 1; 1 teste falhou. |
| Alterar o desvio de quinas verticais ao longo da própria reta | Código de saída 1; 1 teste falhou. |

## Verificações não rodadas

- Navegador, DOM real, toques, comportamento integrado das abas, layout visual, persistência real e CDN: **não executados**, em respeito ao briefing. O HTML, a montagem da casca e os módulos de UI/carga ainda não existem no commit-base; o clone comprova apenas independência do patch e testes puros.
- Node 20 e 22: não rodados.
- Fallback real por rede e ausência de alterações ao `grade:v1`: ainda dependem do checklist manual após as trilhas 05–10 e casca estarem integradas.

## Pedidos de contrato e limitações da integração

1. **Popovers reais:** o contrato de `app.popover.ancorar` hospeda um conteúdo dado, mas não expõe a operação da aba que constrói/abre o popover de leitura/edição para um código. O tutorial não simula eventos, não duplica esses popovers nem assume API de outra trilha; explica suas ações com o nó real em destaque. Caso se deseje mostrá-los abertos durante o tutorial, sugiro que a integração exponha explicitamente a abertura programática de cada popover, usando as mesmas funções dos cliques reais. A mesma ressalva vale para a abertura de um popover de remoção.
2. **Remoção:** o contrato desta trilha não oferece a assinatura de `removerDoGrafo` da trilha 10. Como contorno, a demonstração chama `estado.aplicar` com uma mutação local à grade de exemplo nos termos da spec §5.6; não depende de código de outra trilha pendente. Sugestão para a integração: compartilhar a operação real de remoção quando o contrato for ampliado.
3. **Atalhos globais:** o tutorial captura as teclas na janela e torna o fundo inerte. A casca deve conferir, no modo tutorial, que não tenha atalhos registrados em captura na janela antes do tutorial (em particular desfazer/refazer). O isolamento de teclado e o foco são pontos de aceite manual.
4. Se uma âncora do contrato não existir ou estiver fora da tela, o balão centraliza e o tutorial segue. Mostrar um popover verdadeiro e realizar gestos de zoom por uma API do viewport não fazem parte do contrato; o passo de pan/zoom usa centralização real e explica roda/pinça. O passo Ajustar à tela chama a operação real.

Nenhum defeito concreto de arquivo existente foi constatado nesta trilha. A discordância do hash do briefing foi resolvida seguindo a instrução explícita do autor, sem modificar o documento.

## Checklist manual (após aplicar as trilhas necessárias)

- [ ] Em `index.html`, clicar em `?` e conferir que a mesma UI abre em `tutorial.html`, iniciando vazia na aba Importar/Exportar, independentemente da grade normal.
- [ ] Registrar o valor de `grade:v1` antes de abrir (se possível, também `grade:v1:ui`); testar todo o tutorial, incluindo edições e tentativas de carga, e conferir que o valor continua idêntico após voltar a `index.html`. Testar também sem chave preexistente.
- [ ] Percorrer todos os passos pelos botões; repetir com ArrowLeft/ArrowRight, incluindo os limites, indicador 1/20…20/20, Voltar desabilitado no primeiro e Concluir no último.
- [ ] Confirmar a carga automática de Matemática no terceiro passo, com ementas quando disponíveis; a abertura não depende de sucesso das ementas. Voltar ao primeiro/segundo passo esvazia o grafo; avançar de novo restaura o exemplo.
- [ ] Simular falha só de Matemática: conferir Física como fallback. Se Física falhar, conferir Química (Bacharelado e, se necessário, Licenciatura). Se todas falharem, conferir aviso, Tentar novamente, navegação e Pular disponíveis. Restaurar a rede e tentar novamente.
- [ ] Confirmar que todas as abas/âncoras contratadas aparecem no passo devido. Com um alvo faltando ou fora da tela, o balão permanece centralizado e os controles funcionam.
- [ ] Confirmar mudança visual de centralização e ajuste, seleção com cores de requisitos existentes, posição do nó e arestas, checkbox concluída sem alteração da nota, quina, face e remoção; em seguida, Desfazer deve recuperar o nó, e Refazer deve estar indicado como disponível. Voltar e avançar repetidamente entre passos reconstrói a mesma cena, sem duplicar quinas ou ações.
- [ ] Confirme que a explicação dos popovers aponta para um nó real e que o passo Optativas exibe a lista real. Os popovers reais são abertos na UI normal, não programaticamente nesta trilha.
- [ ] Tentar clicar, arrastar, tocar, fazer pinça ou ativar controles da UI por teclado durante o tutorial: nem mesmo o recorte deve aceitar tais ações. Tab/Shift+Tab mantêm o foco nos controles do balão; Enter/Espaço ativam botões. Ctrl/Cmd+Z/Shift+Z não podem alterar a grade fora das demonstrações.
- [ ] Redimensionar janela e testar alteração da altura do menu/viewport; recorte e balão acompanham âncora (sem encobrir quando há espaço), inclusive após troca dinâmica de aba.
- [ ] Testar janela estreita e celular em retrato/paisagem: balão legível, rolagem interna se necessária, navegação tocável, área segura respeitada, sem transbordamento horizontal.
- [ ] Concluir, Pular e Esc retornam separadamente a `index.html` por caminho relativo, inclusive com carga em andamento.

## Aplicação

Na raiz do repositório, com o patch ao lado do relatório:

```sh
git apply --check 11-tutorial.patch
git apply 11-tutorial.patch && npm test
```

**Sugestão de commit:** `adiciona tutorial guiado com passos declarativos, demonstrações em memória, recorte de elementos da interface e posicionamento testável dos balões`.
