# Etapa 15 — histórico escolar, simplificação das abas e planejamento de períodos

> Planejamento da próxima etapa, ainda não implementado. Base examinada: `d63a7d7` do anexo `grades.tar`, após a etapa 14. Este documento complementa `descricao-projeto-grade.md` e substitui as decisões conflitantes da etapa 14. Ler também `14-new-features.md` e `14-new-features-relatorio.md`.

## 0. Escopo e ordem

| ID | Alteração | Dependência |
|---|---|---|
| NF10 | Porta visual somente na origem da aresta de pré-requisito | Renderizador |
| NF11 | Importação do histórico escolar do IdUFF | PDF.js, schema, store |
| NF12 | Catálogo de grades como barra de menus retrô | Catálogo por campus |
| NF13 | Leitura como modo padrão; apenas Importar/Exportar e Editar | Casca, leitura, edição, optativas |
| NF14 | Limites de CH e recomendação automática do próximo período | NF11, NF13, grafo |
| NF15 | Reorganização oficial ou conforme o planejamento | NF14, layout |

Manter JavaScript puro, ES modules, GitHub Pages, sem build ou servidor, sem dependências novas, UI em pt-BR, núcleo sem DOM e testes via `npm test`. Não refazer o conversor de matrizes, o roteador, o store ou o layout físico sem necessidade. Manter o schema atual de grade, ementas, guias de estudos, dados autorais, exportação e a chave `grade:v1`. Esta etapa autoriza a parte de Previsão descrita em NF14–NF15, não a implementação das abas Busca, Semestre ou Previsão separadas.

## NF10 — Corrigir a terminação visual da seta

**Ler:** spec §5.4, NF6 e relatório 14, `js/ui/grafo-desenho.js`, `js/core/apresentacao.js`, `css/grafo.css`, `tests/core/etapa14.test.js`.

**Diagnóstico verificado:** em `atualizarAresta`, os caminhos das portas são gerados por `[rota.contatoMae, rota.contatoFilho].map(caminhoDaPorta)`. Ambos são pintados na camada acima dos nós. Numa aresta `pre`, a porta no filho entra no nó após a ponta da seta, produzindo um quadrado indesejado.

**Implementação:** para pré-requisitos, gerar `portaContorno` e `portaLinha` somente a partir de `rota.contatoMae` (face `saida`, disciplina que é pré-requisito). Não desenhar a porta em `rota.contatoFilho` (face `entrada`, disciplina dependente); a seta termina no próprio contato do nó filho. Origem/destino são semânticos, nunca definidos pela posição esquerda/direita ou pelo sentido do segmento no plano.

Para `co`, preservar as duas terminações existentes: não há seta nem o defeito em questão, e a conexão é visualmente não direcionada. Preservar largura, cor do filho, contorno, tracejado, distribuição de contatos, geometria, destaque, alças e hit areas das **duas** pontas. Não deslocar a seta ou modificar `view.arestas`.

**Aceite:** pré com exatamente uma porta, sobre a mãe; co sem seta e com duas portas, inclusive co mútuo único; verificar todas as faces, rota invertida, zoom, seleção e arrasto de ambas as pontas. Comparação visual antes/depois no mesmo zoom, confirmando que não sobra traço/quadrado depois da seta. Preservar I1–I4.

## NF11 — Importar histórico escolar (PDF do IdUFF)

**Ler:** spec §3.4, §3.6–3.9, §5.8; `js/pdf/iduff2json.js`, `js/core/iduff.js`, `js/core/aluno.js`, `js/core/schema.js`, `js/core/importacao.js`, `js/carregar.js`, `js/ui/aba-importar*.js`, `js/core/estado.js`. O arquivo `historico.pdf` fornecido pelo autor é o caso real de referência; não é uma matriz curricular.

### Formato observado

O PDF de exemplo é textual, com duas páginas, cabeçalho `HISTÓRICO ESCOLAR`, campo `CURRÍCULO` repetido e tabela `CÓDIGO | NOME DA DISCIPLINA | NOTA | VS | HORAS (T-P-E) | PERÍODO`. Há rodapé repetido com carga horária cursada, CR, observações e dados de autenticação. O código de currículo é `77.01.003`; todas as 28 linhas de disciplina correspondem a códigos presentes em `data/matriz-json/matematica.json`, e a soma das CH das linhas e das respectivas disciplinas do JSON é 1620 h.

Uma linha de disciplina tem o marcador literal `*` na coluna VS e uma nota numérica de aprovação na coluna NOTA. O documento **não** apresenta as duas notas originais separadamente nessa linha. As observações também definem `DISP` (dispensa), `AC` (atividade complementar) e `CURS` (disciplina em curso); o exemplar não contém linhas efetivas com esses estados. Não afirmar que todos os históricos têm exatamente este formato.

### Conversor e integração

1. Criar um conversor separado, p. ex. `js/pdf/historico2json.js`: `historico2json(pdfjsLib, bytes)` devolve dados intermediários estruturados (`curriculo`, linhas, avisos), **não** uma nova grade. Reutilizar o carregador de PDF.js 3.11.174 de `carregar.js`. Extrair funções puras de interpretação e aplicação para `js/core/historico-escolar.js`; não confundir com `core/historico.js`, que implementa desfazer/refazer.
2. Ler todas as páginas via `getTextContent()`, agrupar trechos por coordenadas Y e ordenar/agrupar colunas por X, usando os cabeçalhos de cada página como referência. Não concatenar todo o PDF e aplicar um regex que captura números de identidade ou rodapé. Aceitar separação de trechos e espaços variáveis, páginas/linhas consecutivas, nomes longos quebrados, decimal com ponto ou vírgula. Reutilizar `PADRAO_CODIGO` do schema. Conservar a distinção das colunas NOTA e VS, mesmo quando VS está vazia.
3. Validar identificação do documento, currículo consistente entre páginas e tabela reconhecida. Página escaneada, layout desconhecido, PDF corrompido/protegido, coluna ilegível, registro ambíguo ou nenhum código reconhecível: erro/aviso explícito, sem deduzir dados de fora da tabela. Nunca tratar falta de leitura como lista vazia bem-sucedida.
4. Adicionar seção dedicada **Importar histórico escolar** em Importar/Exportar, com input PDF, instrução para carregar antes a matriz do currículo correspondente e resumo de prévia. Desabilitar sem grade ou durante operação/gesto. Reaproveitar limite de arquivo, validação de assinatura, mensagens e bloqueio de concorrência do fluxo atual. O input de matriz continua separado. No drop global de PDF, distinguir matriz/histórico por identificação ou oferecer opção explícita no modal; não enviar histórico inadvertidamente ao pipeline que substitui a grade.
5. Comparar o currículo extraído com `grade.grade` antes de propor alterações. Se não corresponder ou não for identificável, interromper e solicitar a grade correta. Não adivinhar equivalências por nome, nem criar disciplinas ausentes. Códigos que não constam do JSON (inclusive AC) são listados como não importados. CH da linha (T+P+E) é conferência; divergência gera aviso, não sobrescreve `cargaHoraria`. CR, total do rodapé e cadastros pessoais não entram no JSON.
6. Mostrar uma prévia com quantidades de aprovações, disciplinas em curso, não aprovadas (se presentes), dispensas, não localizadas, conflitos e avisos, permitindo confirmar ou cancelar. Aplicar **somente** os campos acadêmicos de `student` dos códigos identificados. Preservar `student.dificuldade`, disciplinas ausentes do PDF, `view`, ementas, guias, requisitos e toda a estrutura acadêmica da grade. A importação atualiza o JSON no store, não edita os arquivos embutidos.

### Mapeamento para student

Usar as constantes e a validação de `core/aluno.js`, sem redefinir o regulamento.

| Linha interpretada inequivocamente | Atualização |
|---|---|
| NOTA numérica sem VS, aprovada | `concluida=true`, `media=nota`, `notaVs=null`, `cursando=false` |
| NOTA numérica sem VS, reprovada | `concluida=false`, `media=nota`, `notaVs=null`, `cursando=false` |
| DISP (dispensa inequivocamente reconhecida) | `concluida=true`, `media=null`, `notaVs=null`, `cursando=false` |
| CURS (em curso inequivocamente reconhecida) | `concluida=false`, `media=null`, `notaVs=null`, `cursando=true` |
| Média e nota VS explicitamente separadas e compatíveis com o schema | Preencher ambas, derivar aprovação pelas regras de aluno |
| NOTA de aprovação com `*` em VS, como no exemplo | `concluida=true`, `media=nota exibida`, `notaVs=null`, `cursando=false`; aviso de que a média pré-VS/nota da VS não estão disponíveis, e o valor registrado é o exibido no histórico |

O último caso é uma aproximação explícita permitida pelo schema atual: não representa a aprovação por VS como se soubéssemos as duas notas. Mostrar a limitação na prévia, não usar asterisco como número, não deduzir artificialmente notas a partir do CR nem mudar as regras de validação. Se houver conflito com uma nota VS já preenchida manualmente e válida, preservar os dados mais completos ou pedir resolução explícita antes da confirmação. Para outros estados/formatos de VS não comprovados, não inventar valores; listar a linha para revisão e preservar a disciplina. DISP/CURS e VS numérica devem ter fixtures sintéticas e ser tratados como formatos a validar com novos exemplos reais.

Tentativas repetidas: deduplicar linhas idênticas pelo código/período, ordenar por ano e semestre (não pela ordem textual) e conservar aprovação/dispensa inequívoca anterior; para não aprovadas sem aprovação anterior, usar o registro mais recente interpretável. Se dois registros se contradizem, empataram no mesmo período ou implicam regressão de uma conclusão existente, pedir confirmação explícita ou excluir essa atualização da proposta com aviso. Não apagar conclusões ou notas por mera ausência de linha.

### Transação e privacidade

- Construir proposta pura sem mutar a grade. Validar cada `student` resultante e o conjunto contra o schema **antes** de aplicar; não deixar que uma linha inválida dispare o descarte de todos os students definido no §3.6.
- Confirmar que a grade não mudou durante leitura/prévia e que não há gesto ativo. Cancelamento, erro ou alteração concorrente não modifica o store. Uma importação confirmada com mudanças = uma chamada a `estado.aplicar("Importar histórico escolar", ...)`, desfazível/refazível; não usar `estado.abrir` nem zerar o histórico. Reimportação idêntica é no-op.
- O PDF nunca sai do navegador. Não guardar o PDF, nome civil, CPF, identidade, matrícula, nascimento, CR, código de autenticação ou cabeçalhos brutos em localStorage, JSON, logs, mensagens, fixtures ou no repositório público. Usar fixture textual sintética/anonimizada nos testes; o PDF pessoal é somente arquivo local de teste manual.
- Exportar JSON pelo botão já existente deve refletir as conclusões/notas importadas; após confirmação, as recomendações de NF14 são recalculadas.

**Aceite:** importar o PDF real sobre Matemática: 28 códigos reconhecidos, todos concluídos, 1620 h concluídas no JSON, 1 aviso de VS incompleta; 0 disciplinas criadas. Nenhuma alteração acadêmica ou de apresentação fora de `student`; testar currículo errado, PDF de matriz, arquivo inválido, limites, páginas repetidas, cabeçalho/rodapé, decimal, notas e VS válidas/inválidas, DISP/CURS, desconhecidos, duplicatas, cancelamento, undo/redo, reimportação, persistência e exportação/reimportação.

## NF12 — Grades embutidas como barra de menus

**Ler:** NF7, `js/core/catalogo.js`, `js/ui/aba-importar.js`, `css/aba-importar.css`, `js/ui/tutorial-passos.js`.

Trocar a árvore de `details/summary` com pastas expansíveis por uma **barra horizontal de menus**, semelhante ao padrão de menus clássicos de janelas desktop (coerente com a estética retrô já existente, sem copiar literalmente uma interface proprietária). Cada campus do catálogo atual é um botão de texto na barra: por exemplo, `Niterói`, `Volta Redonda`. Ao clicar/tocar, abrir uma lista suspensa abaixo do respectivo botão, sobrepondo o conteúdo em vez de empurrá-lo verticalmente; cada opção é um curso + código do currículo. Nada de pilha de pastas ou acordeões. Estado fechado normal, item ativo com realce e uma pequena borda chanfrada na lista.

- Preservar `agruparGrades`, os seis cursos, ordenação, campus e fallback Outros; não alterar índice ou JSON.
- No máximo um menu aberto. Clicar no mesmo fecha; clicar no próximo troca o menu. Escolher uma grade, sair da aba, clicar fora ou Esc fecha. Interação por toque e teclado (Tab, Enter/Espaço, setas, Esc, restauração do foco). Hover pode realçar, mas nunca ser necessário para abrir.
- Posicionar dentro do viewport, evitar clipping por overflow do painel rolável, manter a alça do menu inferior e as mensagens modais acima do dropdown. Em tela estreita, admitir quebra/rolagem da barra, dropdown com altura limitada e rolagem própria. Não bloquear pan/zoom fora do menu.
- Manter carregamento, retry, indisponibilidade/ocupado, confirmação de substituição e `data-ui="grade-embutida"`. Adaptar `revelarGrade(arquivo)` para abrir o campus correto/idempotentemente no tutorial.

**Aceite:** alternar menus sem acumular expansão; catálogo grande e campus ausente; escolher/cancelar grade; Esc fecha primeiro o menu e mantém foco; 1366×768, 360×800 e 800×360, mouse/teclado/toque; tutorial destaca o curso correto.

## NF13 — Comportamento padrão de leitura e unificação de Editar

**Ler:** spec §5.5–5.8, `js/ui/abas.js`, `js/ui/app.js`, `js/ui/aba-visualizar.js`, `js/ui/visualizar-controle.js`, `js/ui/visualizar-ficha.js`, `js/core/menu.js`, `js/carregar.js`, `js/ui/aba-editar.js`, `js/ui/aba-optativas.js`, `js/ui/optativas-arrasto.js`, CSS e tutorial.

| Aba restante | Modo do grafo |
|---|---|
| Importar/Exportar | Leitura, pan/zoom, destaque e ficha |
| Editar | Operações de edição existentes |

**Eliminar as abas Visualizar e Optativas da UI**, não suas funcionalidades.

- Extrair a montagem do controlador de leitura para um comportamento de grafo independente das abas. A casca decide modo de acordo com a aba: somente `editar` ativa edição; todos os demais casos usam leitura. Não duplicar os controladores nem configurar modo fixo dentro da importação. `app.abrirPopover` delega à leitura no modo padrão e ao editor quando ativo.
- Conservar toda a ficha, incluindo situação, CH mínima, pré/co, ementas, guia, bibliografias e destaque azul/vermelho/âmbar. Preservar seleção durante pan e fechamento de popover, clique de fundo/Esc, e recomputar seleção/ficha em mudanças de estado. O painel de instruções de Visualizar pode desaparecer; manter legendas/instruções realmente necessárias, de modo que a funcionalidade permaneça acessível.
- Visita com grade restaurada: menu recolhido, aba Importar/Exportar selecionada, leitura ativa. Primeira visita sem grade: menu aberto em Importar/Exportar. Importar matriz/JSON ou escolher embutida mantém Importar/Exportar, ajusta à tela e passa a leitura (pode manter o menu aberto). Não chamar mais `selecionarAba("visualizar")`. Importar histórico não reorganiza nem altera zoom.
- Recolher/expandir o menu não troca a aba nem o modo. Ao entrar em Editar, limpar seleção/destaque de leitura e fechar ficha. Ao sair de Editar, cancelar gestos, fechar popover sem salvar, remover alças/checkboxes de edição e voltar à leitura; garantir ordem e ausência de listeners duplicados.
- Incluir **todo o conteúdo de Optativas no topo de Editar**, antes das opções de reorganizar: busca por nome/código, três seções Optativas/Eletivas/Removidas do grafo, dados de cada disciplina, alertas de requisitos ocultos, botão Adicionar ao grafo e arrastar/soltar. Extrair painel reutilizável, sem `definirModo({nome:"fixo"})` ao ativar e sem limpar destaque/mudar modo ao desativar.
- A lista e o painel de planejamento compartilham a rolagem com os controles de edição; usar área de lista com altura limitada quando extensa, assegurando que seja possível alcançar planejamento, Reorganizar, Encaixe, Expandir e Contrair em celular. Manter query da busca na sessão, separar lista completa da filtrada, atualização após adicionar/remover/desfazer/refazer. Não reconstruir a lista a cada pointermove dos nós; coordenar arrasto de optativa e edição para evitar dois gestos concorrentes.
- Atualizar `ABAS`, inicialização, atalhos/menus/legenda, tutorial e testes que pressupõem quatro abas. Remover seletores obsoletos, sem remover CSS ou funções de leitura/optativas que continuam úteis.

**Aceite:** apenas duas abas; selecionar nó e ler ficha enquanto Importar/Exportar está ativo (inclusive com menu recolhido); clicar/arrastar no modo leitura não edita; entrar/sair de Editar repetidamente mantém exatamente um controlador de gestos; todos os fluxos de optativas funcionam no topo de Editar; grade vazia, teclado, toque, histórico e tutorial.

## NF14 — Recomendação automática segundo limite de CH

**Ler:** spec §3.9 e §9.3; `js/core/graph.js` (`descendentes`, `disponiveis`, `chConcluida`, `fechamentoCo`), `js/core/aluno.js`, `js/ui/aba-editar.js`, `js/core/apresentacao.js`, `js/ui/grafo*.js`.

### Interface e estado

Depois de Optativas e antes de Reorganizar, incluir seção **Planejamento** com campo numérico **Carga horária máxima por período (h)**. É um teto inteiro positivo de horas, não quantidade de disciplinas nem limite mínimo obrigatório. Um valor padrão escolhido pelo usuário vale para todos os períodos futuros; permitir editar limites individuais (opcionalmente, numa lista compacta de períodos relativos: Próximo período, +2, +3…, com fallback para o teto comum). Sem valor válido ainda, mostrar orientação e não recomendar ou reorganizar por preferências. Não impor os valores provisórios de 180/360 h da antiga Fase 2 como regra.

Mostrar automaticamente lista ordenada das disciplinas recomendadas para o próximo período, total recomendado/limite, horas restantes e motivo quando não couber mais nenhuma. Para disciplinas desenhadas, usar marcador visual derivado e discreto, p. ex. borda/símbolo e legenda “Recomendada”, distinguível do concluído, da seleção e das cores azul/vermelho/âmbar. Não sobrescrever `view.color`, `student.cursando` ou `student.concluida`: recomendação é proposta, não inscrição. Se a disciplina recomendada estiver fora do grafo, mostrar na lista com essa indicação e permitir adicioná-la pelo fluxo existente, sem fazê-lo silenciosamente.

Recalcular a partir do estado confirmado quando o limite muda, uma grade abre, o histórico é importado, a conclusão de qualquer disciplina muda ou ocorre undo/redo. Evitar recomputar por pan/zoom ou durante cada movimento de um gesto de layout. Manter a recomendação também ao voltar à leitura, sem interferir no destaque transitivo. Não inserir entradas de undo para digitação ou recalcular algo derivado.

**Persistência proposta:** tratar limites como preferências locais da sessão, podendo persistir em `grade:v1:ui`, por currículo, em formato retrocompatível com a altura do menu. Se persistir, atualizar leitura/escrita sem apagar altura e sem ler/gravar na sessão de tutorial. Não introduzir campos acadêmicos nem ampliar schema/exportação nesta etapa: o JSON exportado contém posições aplicadas e dados do aluno, não os limites locais nem o marcador derivado. Não inventar valor padrão pessoal.

### Algoritmo de prioridade (guloso)

Criar núcleo puro `js/core/planejamento.js`, sem DOM, estado global ou aleatoriedade. O algoritmo especificado pelo autor é **priorizar as disciplinas que destravam mais disciplinas transitivamente**, e não maximizar CH por mochila, nem otimizar duração global.

1. Para cada código, calcular
   `prioridade(c) = descendentes(c, grade).size`.
   Contar dependentes distintos, diretos e indiretos, só através de `pre`, no grafo acadêmico completo (inclusive fora do grafo visual). Um diamante conta cada descendente uma vez; `co` não soma travas. A pontuação é estrutural, calculada antes de excluir concluídas; não recalcular usando um subgrafo que perca dependências transitivas.
2. Ordenar em prioridade decrescente. Desempate determinístico proposto: obrigatórias antes das demais, período oficial crescente quando houver, depois código lexicográfico. Não usar CH como pontuação.
3. Excluir todas as concluídas. Para que a recomendação seja de disciplinas realmente cursáveis, intersectar com `disponiveis(grade)`: pré-requisitos concluídos antes do início do período, CH mínima já atingida e co-requisitos concluídos ou cursáveis em conjunto. Incluir todos os tipos/códigos da grade nessa avaliação, como na regra do autor; `view.noGrafo` não modifica elegibilidade. Em especial, não excluir uma optativa apenas por ela estar fora do grafo.
4. Percorrer a lista ordenada. Para cada disciplina ainda não selecionada, calcular o conjunto adicional de co-requisitos não concluídos que ela puxa transitivamente (reutilizar `fechamentoCo`). Se todo o conjunto for disponível e sua soma de CH, descontadas as disciplinas já selecionadas, couber no restante, incluir o conjunto inteiro. Caso contrário, pular esse candidato e tentar o próximo. Nunca ultrapassar o teto, dividir uma disciplina, incluir co isoladamente contra sua disponibilidade ou usar CH adquirida no próprio período para liberar uma disciplina.
5. Terminar após percorrer a fila, ou quando todos os candidatos restantes exigirem mais CH que o restante. Uma disciplina de CH zero válida ainda pode entrar mesmo com teto atingido; não reprocessar selecionadas. Retornar a seleção e ordem, soma, saldo, pontuações e motivos de impedimento quando úteis.

```text
ranking = todas as disciplinas ordenadas por (-descendentes, desempates)
S = conjunto vazio
D = disponiveis(grade)
para c em ranking:
    se c não pertence a D ou c pertence a S: continuar
    T = fechamentoCo(S, grade, { adicionou: c }).selecao
    se T ⊆ D e somaCH(T) <= limite:
        S = T
retornar S
```

Exemplo sintético: A (90 h) destrava quatro disciplinas, B (60 h) destrava duas, C (30 h) destrava uma, todas disponíveis. Com limite 120 h, recomenda A e C; B é pulada por não caber. Caso A exija co de 60 h ainda pendente, o pacote A+co não cabe e é pulado. Não exigir preencher o limite exatamente: 90/120 h pode ser a melhor seleção compatível com a regra gulosa.

**Aceite:** cadeias, diamante, empate, nós ocultos, optativas, concluídas, nenhum disponível, CH zero, pacote de co mútuo/cadeia, co já concluído, CH mínima atingida exata, candidato grande pulado, saldo sem encaixe, limite inválido e repetição determinística. Garantir que a seleção não excede a CH e que cada pré já estava concluído antes do período; input original permanece intacto. Testar marcação visual, lista de ocultas e atualização após NF11/checkbox/undo/redo.

## NF15 — Reorganizar conforme grade oficial ou planejamento pessoal

**Ler:** spec §5.7, §9.3, `js/core/layout.js`, `js/core/layout-isotonica.js`, `js/core/edicao.js`, `js/ui/aba-editar.js`, testes de layout. O seletor atual “Layout ao reorganizar” expõe Simultâneo e Incremental por período; são algoritmos geométricos, não planos acadêmicos.

Substituir as opções visíveis por apenas:

- **Oficial:** organizar as obrigatórias nas colunas de seus períodos oficiais e optativas/eletivas como no layout oficial existente. Usar o motor incremental por coluna já disponível; não modificar o período da disciplina.
- **De acordo com as preferências do usuário:** calcular uma previsão acadêmica e passar as colunas planejadas ao mesmo motor incremental de posicionamento. A primeira coluna futura deve corresponder à recomendação de NF14 com o mesmo teto. Não executar o layout até o usuário escolher Reorganizar e confirmar o descarte de posições/faces/quinas manuais.

Remover Simultâneo do dropdown, não necessariamente a rotina interna: preservá-la se ainda for usada pela importação/layout parcial ou testes de regressão. Não misturar a escolha de semestres (NF14–NF15) com a distribuição vertical/roteamento de nós (layout atual).

### Previsão por períodos sucessivos

Expor função pura, p. ex. `planejar(grade, limites)` → `{ periodos, naoPlanejadas, motivos }` e mapeamento código → coluna.

- Usar cópia de trabalho ou conjunto de concluídas **simulado**, inicializado com todas as conclusões reais, incluindo disciplinas ocultas. Pontuação estrutural continua a mesma em todos os períodos.
- Em cada período futuro, executar NF14 com o limite daquele período. A lista selecionada é o semestre inteiro. Só depois de fechá-lo simular suas conclusões: no próximo período, recalcular `disponiveis` e CH acumulada. `student.cursando` não significa aprovado, portanto não libera pré-requisitos.
- Repetir enquanto houver pendentes e progresso; se nenhuma disciplina couber ou estiver disponível, informar impasse e respectivas causas (CH mínima impossível, orçamento insuficiente, pacote de co muito pesado etc.). Se houver limite futuro individual explicitamente maior, pode-se avançar até esse período com os períodos vazios identificados. Fora isso, parar com pendências, não gerar uma sequência infinita de períodos vazios. Limitar o horizonte de cálculo pelo nº de disciplinas e pelo último override explicitamente informado.
- Como o algoritmo usa todos os códigos conforme NF14, optativas/eletivas também podem integrar a previsão. Isso é uma simulação da fila de disciplinas, **não** certificado de integralização curricular (o JSON não informa quantas optativas são necessárias). Mostrar essa distinção e identificar disciplinas ocultas na lista de previsão. O layout reorganiza apenas os nós que o usuário manteve no grafo, sem incluir/remover optativas automaticamente.
- Não impor `grade.maximoPeriodos` como número de períodos futuros restantes: o schema não guarda quanto tempo o estudante já cursou. Se a previsão exceder a duração nominal, informar sem prometer uma data de formatura. Não escrever conclusões simuladas no JSON.

### Colunas e geometria

- Concluídas visíveis: uma coluna inicial “Concluídas”; o esquema não guarda o período real cursado, portanto não fingir reconstruir o passado. Futuras: uma coluna por período calculado, da esquerda para a direita. Pendentes inviáveis: coluna final separada, identificada como “Sem previsão”, e aviso de motivos. A lista de planejamento distingue número de período futuro do período oficial.
- Adicionar entrada opcional ao motor de layout (ex.: `colunasPorCodigo`) para sobrescrever a coluna **de apresentação**. Não alterar temporária ou permanentemente `d.periodo` para calcular e depois tentar restaurar. Suportar optativas de período 0 e eventuais colunas além da duração nominal. Preservar distribuição vertical, folgas, blocos de co do mesmo período, determinismo e encaixe sem colisões.
- A operação só aplica posições visuais nos nós desenhados via `aplicarReorganizacao`, refazendo faces e quinas com `completarArestas`. Preservar `pre`, `co`, nomes, tipos, CH, período oficial, cores, `noGrafo`, guias e students. Confirmar a perda de posições/rotas manuais; uma ação desfazível, inclusive ao voltar ao layout Oficial. Recomendar/editar os limites não move nós automaticamente.
- Não persistir rótulo falso de período oficial: a ficha continua mostrando o período curricular; a posição das colunas e o resumo exibem a projeção. Se houver rótulos sobre colunas, tratá-los como apresentação derivada do layout efetivamente aplicado, não de uma nova simulação que ainda não foi confirmada.

**Aceite:** primeira coluna futura coincide com NF14, limites comuns e individuais respeitados, todas as relações `pre` entre disciplinas planejadas são estritamente anteriores (ou concluídas antes do início), co pendentes juntos ou já concluídos, CH mínima cumulativa, impasses finitos, conclusão real inalterada. Sem colisões, rotas I1–I4, opção Oficial restaura colunas acadêmicas, cancelamento e undo/redo restauram apresentação completa. Testar seis matrizes e casos sintéticos (inclusive previsão além de maximoPeriodos, colunas vazias/pendentes e co com nó oculto).

## 1. Integração e verificações finais

- Atualizar documentação/spec nos trechos superados (§5.4, §5.7–5.8, §6, §7, §9.3), sem reescrever documentos históricos 14. Atualizar tutorial para ensinar o catálogo dropdown, o clique padrão para leitura, as duas abas restantes, importação de histórico com dados fictícios, optativas dentro de Editar e os dois layouts. Manter passos idempotentes, alvos presentes, links NF8 e isolamento do armazenamento pessoal.
- Rodar `npm test` antes/depois. Acrescentar testes puros próximos dos módulos responsáveis, incluindo integração do store, importação de histórico, recomendação, previsão e colunas de layout; ajustar testes que dependiam das quatro abas e de dois algoritmos expostos, não suprimir invariantes.
- Verificar no navegador: 1366×768, 360×800 e 800×360. Capturas antes/depois da seta e do catálogo; leitura em Importar/Exportar; edição e arrasto de optativa; PDF real local; limites baixos/altos, recomendação com CH residual, reorganização Oficial/pessoal, exportação, reload, undo/redo, tutorial e zero erros de console. Conferir toque em aparelho real quando possível.
- Entregar patch contra a base, relatório `15-more-updates-relatorio.md` (decisões, testes, contagens, limitações, resultados visuais), checkpoint `15-more-updates-checkpoint.md` e instruções de aplicação. Não declarar sucesso de teste visual, PDF ou aparelho sem executá-lo.

## 2. Decisões de implementação a conferir com o autor

1. A porta do co-requisito permanece nas duas pontas; o defeito reportado é exclusivo do pré.
2. O histórico não guarda a nota VS original no caso observado: importar a nota exibida, indicar a perda de informação na prévia e preservar informação manual mais completa.
3. A recomendação é uma marca derivada, não `cursando`. A prioridade conta todos os descendentes antes de excluir concluídas; a disponibilidade acadêmica limita os candidatos. Em empate, obrigatória/período/código.
4. Todas as disciplinas são candidatas, inclusive as opcionais ocultas; a previsão não equivale à integralização mínima. Caso se queira planejar apenas obrigatórias e optativas explicitamente escolhidas, isso deve ser uma mudança explícita no escopo dos candidatos, não na pontuação transitiva.
5. As preferências de teto ficam fora do schema/exportação, preservando a compatibilidade; o layout aplicado permanece exportável. Se o autor desejar carregar esses limites em outro dispositivo junto com o JSON, discutir extensão opcional do schema.
