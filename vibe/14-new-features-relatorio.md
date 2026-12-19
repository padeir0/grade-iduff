# Relatório da etapa 14 — apresentação, catálogo, optativas e guia de estudos

**Base:** `768e183`, árvore limpa do anexo `grades.tar`.
**Situação:** CONCLUÍDA COM VERIFICAÇÃO EM APARELHOS REAIS PENDENTE.
NF5–NF9 e suporte autorizado a `guiaDeEstudos`. Fases 2/3 não foram iniciadas.
Nenhuma dependência adicionada ao site; dados originais de Matemática intactos.

## Decisões e implementação

- NF5: cabeçalho compartilhado por leitura, edição e seletor de ponto de
  contato; título flexível, × com fonte de 1 rem, alvo de 24 px no desktop e
  44 px no toque/tela estreita. Preservados Escape, clique externo, foco e
  fechamento sem salvar. Títulos longos quebram sem cobrir o botão.
- NF6: passo nominal 12 unidades de mundo, margem de canto 8 (valor anterior
  da margem); passo reduzido deterministamente em faces densas. Porta SVG na
  cor da aresta, uma unidade para fora e quatro para dentro (cobre borda +
  bisel). Camada sem interação acima dos nós e abaixo das ferramentas;
  mantém setas, tracejado, destaque, associação, dimensões e semântica dos
  contatos; não altera posições, faces, quinas ou dados gravados.
- NF7: expressão de código compartilhada com schema (três letras A–Z e
  cinco dígitos), incluindo marcadores de requisitos; formas ilegíveis
  continuam sendo rejeitadas. Seis grades, árvore por **campus**, não por
  instituto: Niterói (Geografia), Volta Redonda (as outras cinco). Metadado
  opcional no índice; ausente ou branco => Outros. Pastas fechadas,
  ordenação determinística, limite de altura, fechamento ao selecionar,
  sair da aba, clicar fora ou Escape. Sem ampliação de tipos, sem conflito
  de ementas. O catálogo não altera o schema de raiz da grade.
- NF8: os dois links aprovados são declarativos, focáveis, em nova aba com
  noopener/noreferrer; tutorial abre a pasta de Matemática para destacar o
  item. Não existe importação individual de XLS nem transmissão de dados
  do aluno. GET aos dois destinos retornou HTTP 200 no ambiente; não foi
  validada a sequência logada de opções/exportação do portal, portanto o
  texto não afirma nomes de opções.
- NF9: substring de nome/código ignorando diacríticos, caixa e espaços
  externos nas três seções; lista integral separada da filtrada mantém os
  avisos. Sem histórico ou persistência da busca; permanece na sessão
  durante troca de aba. Consulta atualiza somente a lista e cancela o
  arrasto. A área toda rola em telas baixas, permitindo chegar a cada
  botão; em paisagem, o usuário pode ampliar o menu pela alça já existente.
- Guia: `guiaDeEstudos?: string` na disciplina (não no índice da grade).
  Após Conteúdo programático, apresenta texto literal e quebras de linha,
  omitindo a seção quando vazio/ausente. String inválida é descartada com
  aviso local; os 81 guias existentes, inclusive demais campos autorais,
  sobrevivem ao fluxo de estado, ementas e exportação. Nada é gerado
  automaticamente para outras grades.
- Ferramentas de desenvolvimento: gerador e snippet agora usam a mesma
  lista de seis PDFs com campus. Grades enriquecidas são protegidas de
  substituição; divergência acadêmica exige revisão manual. Isso evita
  perder os guias de Matemática em uma regeneração. Não há nova etapa de
  build. O comparador foi exercitado com a conversão real dos seis PDFs,
  e o snippet foi executado no Chromium; o gerador Node completo com
  pdfjs-dist instalado não foi executado nesta etapa.

## Dados reais

Conversão de cada PDF no Chromium via PDF.js 3.11.174, com a distribuição
original do CDN servida localmente no teste. Validação: zero fatais e zero
descartes por schema. Cada PDF emitiu um aviso esperado sobre AC, que nunca
constituem disciplina do grafo. Todos os cursos têm 8 períodos e máximo 12.
Campos acadêmicos gerados dos quatro PDFs antigos (inclusive nomes, CH,
CH mínima e pré/co) correspondem integralmente aos JSONs anteriores;
Matemática contém personalizações preservadas byte a byte.

| Curso | Currículo | OB | O/ON | AC omitidas | Ementas (total) | Ementas OB |
|---|---|---:|---:|---:|---:|---:|
| Matemática | 77.01.003 | 34 | 47 | 5 | 75/81 | 32/34 |
| Física | 76.01.003 | 39 | 29 | 6 | 66/68 | 37/39 |
| Química bach. | 78.01.002 | 47 | 38 | 2 | 79/85 | 44/47 |
| Química lic. | 78.02.005 | 47 | 31 | 5 | 65/78 | 42/47 |
| Administração | 53.01.002 | 41 | 158 | 14 | 0/199 | 0/41 |
| Geografia | 3.01.004 | 33 | 158 | 2 | 101/191 | 28/33 |
| **Total** | | **241** | **461** | **34** | **386/702** | **183/241** |

Os cinco CSVs (extensão XLS) em `data/ementas/` estão no índice, com
466 códigos únicos e nenhuma ementa conflitante. **Limitação dos dados:**
`Adm-Ementas.xls` tem somente 15 códigos VGD de atividades complementares,
14 omitidos pelo conversor e um não presente na matriz. Não contém uma
única ementa correspondente às 199 disciplinas de Administração. O dado
não foi inventado ou copiado de outras fontes. O resumo de ementas indica
a ausência, sem impedir abrir a grade. A correção exige que o mantenedor
obtenha as ementas das disciplinas desse curso.

## Verificações

- Node v24.24.0, `npm test`: 728/728 aprovados; testes adicionais de
  preservação dos guias, códigos não V e rejeição de requisitos ilegíveis,
  catálogo com dezenas de entradas, dados reais, filtro, portas e links.
  Testes anteriores que pressupunham Matemática enxuta foram ajustados
  para respeitar o arquivo enriquecido já existente na base; os exercícios
  de layout automático removem explicitamente apresentação autoral da
  fixture quando esse é o objeto do teste.
- Chromium headless 151 + Playwright, três viewports: 1366×768 (mouse),
  360×800 e 800×360 (toque emulado). Pré-requisitos de NF5 conferidos
  por geometria DOM; título longo único, × sem sobreposição, 44 px em
  toque, fechamento por teclado sem alterações. Seletor de contatos abre
  e fecha por teclado. Árvore expandida por teclado/clique, Escape e
  clique fora fecham. Filtro por código, desfazer com filtro, consulta na
  troca de aba e atalho nativo no input; 81 guias persistidos.
- Importação pelo input real de Adm.pdf e geografia.pdf, seguida de
  download de JSON válido, passou no navegador. Tutorial abre grupo
  correto, links focáveis por Tab e estado pessoal não gravado nas três
  resoluções. Zero erros JS no roteiro automatizado.
- Comparação visual: capturas gerais e zoom idêntico do nó de maior
  concentração de contatos para cada grade, antes e depois. Para Adm/Geo
  o renderer antigo recebe o JSON já convertido (o conversor antigo não
  suporta os códigos). Nós/arestas antes e depois: Matemática 34/38,
  Física 39/58, Química bach. 47/60, Química lic. 47/54, Administração
  41/24, Geografia 33/12. Inspeção das comparações confirma passo ampliado
  e solda na borda, mantendo layout e setas. Rotas ortogonais podem
  mudar de trajeto localmente por causa dos pontos de contato.
  As capturas estão no pacote `14-comparacao-visual.zip`.
- A validação headless usa o binário real do Chromium, mas toque em
  dispositivo físico, pinça, teclado virtual e preferência estética
  ainda precisam de revisão pelo autor. Asset do tutorial da etapa 13
  continua opcional e não incluído.

## Checklist manual remanescente

- Notebook e Moto G8 Plus: toque, rolagem e teclado virtual nas optativas,
  catálogo com as pastas fechadas e altura de menu ajustável em paisagem.
- Visualizar/Editar: título longo, fechar sem salvar, guia legível na
  ficha, seleção de nó/checkbox e alças em zoom distante.
- Em Editar, arrastar contatos para faces concorridas, criar/remover
  quinas, arrastar nós; conferir as portas unidas às linhas, cor, setas e
  co-requisitos tracejados, inclusive no destaque.
- Tutorial: Voltar/Avançar, links abrem outra aba e retorno não altera
  armazenamento pessoal; conferir os portais numa conta se necessário.
- Administração: substituir/atualizar XLS de ementas quando disponível
  e atualizar os testes de cobertura a partir dos novos dados, não antes.

## Aplicação

Na raiz do repositório com a base indicada:

```sh
git apply --check 14-new-features.patch
git apply 14-new-features.patch
npm test
```

O checkpoint atualizado pode substituir `vibe/plan.md`. Sugestão de commit:
`refina contatos e popovers, amplia catálogo por campus e adiciona filtro de optativas e guias de estudos`.
