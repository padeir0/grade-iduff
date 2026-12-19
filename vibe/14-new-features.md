# Etapa 14 — acabamento visual, catálogo e busca de optativas (planejamento aprovado e executado)

> Escopo histórico aprovado pelo autor; NF5–NF9 implementados na etapa 14,
> com catálogo por campus e guia de estudos opcional. Ver relatório e
> checkpoint 14 para decisões efetivas, verificações e pendências de dados.
> As propostas abaixo registram o planejamento original.

## 0. Escopo e ordem

| ID | Pedido de `consideracoes` | Dependências |
|---|---|---|
| NF5 | X na linha do título da disciplina | popovers de leitura/edição |
| NF6 | Conexão visual de arestas com nós e distribuição de contatos | rota + renderizador + Editar |
| NF7 | ADM/Geografia e catálogo de grades por instituto | conversor, dados, importação, tutorial |
| NF8 | Links para obter matrizes e ementas no tutorial | tutorial, NF7 |
| NF9 | Pesquisa de optativas | aba Optativas |

Manter o código estático, puro no núcleo, sem dependências adicionais, em pt-BR.
Não alterar a spec/schema de grade sem autorização, não implementar a aba Busca,
Semestre ou Previsão. NF9 é apenas um filtro local da lista de disciplinas fora
do grafo, não a Busca da Fase 2. NF7 deve preceder NF8 para que as instruções
correspondam ao formato efetivamente aceito. Acompanhar cada NF por testes,
patch contra a base, relatório e checkpoint; repetir verificação em notebook
e telas 360 px/paisagem. Não esconder a falha preexistente do índice de ementas.

## NF5 — X alinhado ao título (IMPLEMENTADO)

**Ler:** spec §5.6, `js/ui/popover.js`, `js/ui/visualizar-ficha.js`,
`js/ui/editar-popover.js`, CSS de visualização, edição e popover compartilhado.

Substituir a barra vazia acima do conteúdo por uma linha flexível que junte o
nome da disciplina e o botão × à direita, no mesmo tamanho visual da fonte.
Nome longo pode quebrar linha, mas não empurra/encobre o botão; manter rótulo
acessível e área de toque ampliada quando necessário sem aumentar visualmente
o glifo. Compartilhar a montagem e o fechamento com o popover de contatos.
Não mudar salvar/cancelar, rolagem, seleção, Esc ou cliques fora.

**Aceite:** títulos curtos/longos e 360 px; leitura/edição/contatos; fechar sem
salvar; foco e teclado; nenhum cabeçalho duplicado.

## NF6 — Contatos e conexão de arestas (IMPLEMENTADO)

**Ler:** spec §5.4, `js/core/rota.js`, `js/core/apresentacao.js`,
`js/ui/grafo-desenho.js`, `css/grafo.css`, `css/aba-editar.css`.
Hoje `PASSO_CONTATO = 8`, espessura 4, redução do passo por capacidade da face.
A camada de nós recobre a aresta que termina na borda e há contorno/bisel.

**Proposta:** desenhar terminação discreta (p. ex. porta/cap alinhado à normal,
na cor do filho, por cima da borda apenas no ponto de contato) para que a linha
encontre o nó sem degrau ou fresta. Preservar coordenadas geométricas, distinção
pré contínuo/co tracejado, seta do pré, destaque e contraste. Ampliar o passo
nominal e usar a faixa útil da face; com muitas arestas, reduzi-lo de forma
determinística, sem ultrapassar cantos. Não aumentar área invisível das alças
a ponto de impedir selecionar o nó; manter escolha explícita para contatos
coincidentes. Não editar requisitos ou campos de faces/quinas automaticamente.

**Aceite:** I1–I4 durante arrasto, contatos simétricos, ordenados e distintos,
inclusive nós com uma face muito ocupada; sem oclusão do checkbox, seleção de
contato e nó a zoom distante; co mútuo único; inspecionar capturas antes/depois
das quatro matrizes e das duas novas. A alteração estética requer revisão visual,
não só aprovação numérica.

## NF7 — ADM, Geografia e catálogo expansível (IMPLEMENTADO)

**Diagnóstico verificado na base 13:** `js/pdf/iduff2json.js` (`CODE`) e
`js/core/iduff.js` (`REQUISITO` e `FIM_DE_REQUISITO`) exigem prefixo V;
o schema já aceita três letras maiúsculas e cinco dígitos. Nos PDFs do anexo,
Adm contém, por exemplo, GLC00292; Geografia contém GAP00112, GGO00081,
GGE00149 (pré-requisito GGO00081), DEI00025 etc. Não inventar um novo padrão
nem restringir departamentos à lista atual. Os arquivos `Adm-Ementas.xls`
e `geografia.xls` existem, mas o índice de ementas não os inclui; por isso um
teste de dados reais da base falha. Ainda não há JSON embutido das duas grades.

**Implementação proposta (três subpassos):**

1. Centralizar a expressão de código da disciplina com o schema (três letras
   A–Z e cinco algarismos), aplicando-a aos códigos de linhas e requisitos
   completos (inclusive o marcador terminal). Não afrouxar a detecção de
   requisitos mal lidos, ciclos, duplicatas ou referências inexistentes.
   Converter os dois PDFs de fato no navegador pelo fluxo existente e registrar
   contagens, warnings e eventuais incompatibilidades de formato adicionais.
   Não falsificar dados, remover disciplinas por conveniência ou ampliar
   silenciosamente o conjunto de tipos aceitos.
2. Gerar JSONs enxutos válidos de Administração e Geografia pelos mesmos
   mecanismos dos atuais; atualizar `data/matriz-json/index.json` e
   `data/ementas/index.json` (adicionar os dois arquivos). Conferir leitura
   conjunta dos cinco CSVs reais e conflitos de códigos antes de publicar;
   se houver conflito, perguntar ao autor sobre resolução em vez de escolher
   silenciosamente uma ementa. Recalcular testes de contagem e cobertura a
   partir dos resultados; manter regressão das quatro matrizes anteriores.
3. Catálogo compacto: dropdown ou árvore expansível retrô (estilo dos
   controles clássicos), agrupada por instituto. Recomenda-se manter a lista
   plana de entradas e acrescentar metadado opcional `instituto` **apenas no
   índice do catálogo**, não no JSON da grade. Ausente → "Outros". ICEx para
   Matemática/Física/Química e ICHS para Administração (informados pelo autor);
   instituto de Geografia a confirmar. Mostrar curso e código de currículo no
   item; pastas fechadas por padrão, permite abrir/fechar por clique, toque e
   teclado sem depender de hover. Limitar altura/rolar sem ocupar o grafo;
   fechar ao escolher/clicar fora/Esc, respeitar confirmação de substituição
   e estados ocupado/erro/repetir. Não mudar os caminhos relativos nem a
   validação de nomes de arquivo. Tutorial deve revelar o grupo do exemplo antes
   de tentar destacar o item `data-ui="grade-embutida"`.

**Testes:** código V e não V tanto em linhas como em requisitos (e rejeição de
códigos truncados/ilegíveis), regressão de nomes, totais, tipos, CH mínima e
pré/co; seis matrizes validadas sem descartes indevidos; catálogo de dezenas
de entradas, instituto ausente, ordenação determinística, índice malformado,
caminho inseguro; ementas dos cinco arquivos e aviso quando faltam; importação
via PDF real, seleção de embutida, exportação/reimportação, histórico e tutorial.

## NF8 — Obter os arquivos do IdUFF (IMPLEMENTADO)

**Ler:** spec §3.10, §4, §7; `js/ui/tutorial-passos.js`,
`js/ui/tutorial.js`. Incluir links reais e focáveis nos passos do tutorial:

- Matrizes curriculares: https://app.uff.br/iduff/consultaMatrizCurricular.uff
  (arquivo PDF da matriz curricular; não histórico escolar).
- Ementas: https://app.uff.br/graduacao/quadrodehorarios/relatorios
  (relatório de ementas exportado em .xls no formato CSV UTF-8 usado pela
  ferramenta). Explicar que os XLS atualmente são dados embutidos do site,
  atualizados pelo mantenedor; não prometer importação individual de ementas
  no navegador sem autorização para ampliar a UI de importação.

Verificar os passos/formato no portal antes de afirmar nomes de opções;
se o portal não puder ser consultado, registrar essa limitação. Representar
links declarativamente no modelo de passos (texto/URL confiável), não inserir
HTML arbitrário. Abrir portal em outra aba, sem abandonar o tutorial
(`rel="noopener noreferrer"`); integrar ao foco modal e Enter/Espaço sem
quebrar Voltar/Avançar/Esc. Não importar automaticamente nem enviar informações
pessoais. Manter a sessão em memória.

**Aceite:** links exatos usados pelo autor, clicáveis e acessíveis em toque/teclado,
fluxo e rolagem do tutorial intactos, retorno do portal não contamina grade:v1.

## NF9 — Filtro pesquisável de optativas (IMPLEMENTADO)

**Ler:** spec §5.8, `js/core/nografo.js`, `js/ui/aba-optativas.js`,
`js/ui/optativas-arrasto.js`. Adicionar campo de pesquisa com rótulo claro
acima da lista, filtrando por nome e código (sem diferença de caixa/acentos,
substring, espaços aparados). Aplica às três seções; manter a ordem interna,
lista de todos os códigos fora do grafo para os avisos de pré-requisitos
(não confundir fora com filtrado). Distinguir ausência de disciplinas e
nenhum resultado. Manter Adicionar ao grafo e arrasto, inclusive ao desfazer;
consulta da sessão não cria histórico, não persiste no JSON e não colore o
grafo. Campo de texto preserva atalhos nativos; cancelar arrasto em curso
se o resultado desaparecer.

**Testes:** busca vazia, acento/caixa, código, whitespace, nenhum resultado,
lista mista e pré-requisito fora mas ocultado pelo filtro; adicionar e desfazer
com filtro ativo; foco, teclado, toque, 360 px e grade vazia.

## 1. Perguntas para a rodada inicial (antes de implementar)

1. NF5: mesmo cabeçalho visual para leitura, edição e seletor de contato?
2. NF6: prefere a porta/solda discreta na face ou continuidade da linha por
   cima de pequena faixa da borda? Qual passo nominal (proposta 12 unidades,
   com redução por capacidade) e margem dos cantos?
3. NF6: preservar o tamanho atual das setas e dos nós, e o seletor de contatos
   sobrepostos? Proposta: sim.
4. NF7: em qual instituto/campus colocar Geografia? Aceita o metadado opcional
   `instituto` no índice (não no schema da grade) e "Outros" como fallback?
5. NF7: prefere árvore de pastas colapsáveis ou seletor de instituto + dropdown
   de cursos (proposta: árvore com grupos fechados)?
6. NF7: se houver ementas conflitantes ou tipo novo de disciplina, pausar e
   solicitar a decisão; confirma?
7. NF8: apenas instruções e links para download de PDF/XLS, ou também quer
   importação de XLS pelo usuário (novo escopo, requer especificação)?
8. NF9: pesquisar nas três seções por nome/código e manter consulta durante
   a sessão ou limpar ao trocar de aba? Proposta: três seções, manter na sessão.

**Entregáveis futuros:** patch 14, relatório com testes e dados reais,
checkpoint com decisões, comparação visual de contatos e checklist de aceite.
