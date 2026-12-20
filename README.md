# Grade UFF

Ferramenta estática para inspecionar e montar a grade curricular da UFF. Disciplinas são nós; pré-requisitos são arestas contínuas com seta e co-requisitos são tracejados. O aluno organiza o grafo e registra seu progresso; o estado fica em um único JSON.

- Site: https://padeir0.github.io/grade/
- Tutorial: https://padeir0.github.io/grade/tutorial.html

## Desenvolvimento e publicação

Na raiz do repositório:

```sh
python3 -m http.server 8000
# em outro terminal, Node >= 20:
npm test
```

Abra `http://localhost:8000/` (não `file://`, pois módulos ES e fetch exigem HTTP).
Sem build, bundler, backend ou instalação de dependências para o site e testes. O teste usa `node --test`; arquivos de apoio não devem se chamar `test.js`, `test-*.js`, `*-test.js` ou `*_test.js`. Para publicar, configure o GitHub Pages para a raiz do branch escolhido, faça commit/push e mantenha caminhos relativos (o site roda em `/grade/`). A única biblioteca externa usada pelo app é pdf.js 3.11.174 e seu worker, por CDN, sob demanda ao importar PDF.

## Uso

- **Importar/Exportar:** escolher uma das seis grades embutidas, agrupadas por campus em uma barra de menus, abrir matriz curricular PDF do IdUFF ou JSON, importar histórico escolar PDF sobre a matriz correspondente, exportar/copiar JSON, atualizar ementas, limpar com confirmação.
- **Leitura (fora de Editar):** tocar no nó para ver relações e ficha com ementa, conteúdo, guia de estudos (quando disponível) e bibliografias; fechar a ficha pelo × ou tocar fora.
- **Editar:** mover nós (arestas automáticas), editar notas/cor/dificuldade, marcar conclusão, remover do grafo, reorganizar. Cada ação concluída é desfazível (barra ou Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z).
- **Optativas (no topo de Editar):** pesquisar por nome ou código e adicionar disciplinas fora do grafo por botão ou arrasto; requisitos ocultos são indicados por `!` nos dependentes diretos e transitivos. Remover do grafo não apaga os dados acadêmicos.
- **Planejamento (Editar):** informar o teto de horas comum e, opcionalmente, limites individuais. A borda verde marca somente obrigatórias recomendadas para o próximo período. Reorganizar permite escolher Oficial ou De acordo com as preferências do usuário; a previsão mantém concluídas e opcionais visíveis em seus centros atuais e não muda períodos oficiais nem conclusões.
- Fundo: arrastar para pan, roda/pinça para zoom. Na alça do menu, segurar e arrastar muda a altura. O corpo do menu rola normalmente. Em zoom muito distante, os alvos de edição diminuem para não encobrir o nó; aproxime para manipular os nós.

A grade é salva automaticamente em `grade:v1`; as preferências de altura do menu em `grade:v1:ui`. Se o navegador bloquear o armazenamento, exporte um backup. Histórico de desfazer, viewport e limites do planejamento são da sessão. A importação escolar salva apenas os campos de aluno compatíveis com o JSON, nunca o PDF ou os identificadores pessoais. O tutorial usa somente memória, sem carregar ou salvar o estado pessoal.

## Dados e novos cursos

O fluxo de conversão acontece no navegador: `js/pdf/iduff2json.js` recebe pdf.js e os bytes da matriz, e usa `js/core/iduff.js` para interpretar e validar os dados. Para adicionar uma grade embutida:

1. Obtenha a matriz curricular PDF do IdUFF e guarde-a em `data/matriz-pdf/` se desejar mantê-la como exemplo.
2. Rode o conversor no navegador (o snippet de apoio em `vibe-scratch/snippet-console.js` mostra como chamar `iduff2json` com pdf.js 3.11.174). Ele devolve `{ json, warnings }`; confira os avisos e salve o JSON enxuto em `data/matriz-json/<curso>.json`. Não é necessário extrair ementas aqui. O arquivo convertido não tem `view` nem `student`.
3. Adicione um registro `{"arquivo":"<curso>.json","curso":"Nome do curso","grade":"Código do currículo","campus":"Nome do campus"}` ao índice `data/matriz-json/index.json`. O campus é opcional (ausente: Outros). Preserve nos JSONs a ordem por período (0 ao final).
4. Atualize os testes de dados reais para refletir o novo catálogo e seu conteúdo. Abra o app pelo servidor local, selecione o curso e verifique a carga e o layout; execute `npm test`.

Ementas: substitua/adicione os arquivos do IdUFF em `data/ementas/` (extensão XLS, conteúdo CSV UTF-8), atualize `data/ementas/index.json` se os nomes mudarem e faça commit. O app lê todos os arquivos do índice por código de disciplina, em memória durante a sessão. Aplica os quatro textos na carga de embutidos/PDF e no botão **Atualizar ementas**, que cria histórico apenas se houver mudanças. Não reescreve os textos de JSON importado ou salvo. Falha nas ementas gera aviso sem impedir a abertura. Para ver arquivos novos, recarregue a página.

## Formato JSON

A raiz contém `curso`, `grade`, `periodos`, `maximoPeriodos` e `disciplinas` (mapa por código de três letras e cinco dígitos). Cada disciplina contém nome, tipo (obrigatoria/optativa/eletiva), período (0 para não periodizadas), CH, CH mínima já concluída, quatro textos (`ementa`, `conteudo`, `bibBasica`, `bibComp`), listas de códigos `pre` e `co`. O campo opcional `guiaDeEstudos` é texto livre do autor e preservado na exportação e nas atualizações de ementas. A apresentação (`view`) contém `noGrafo`, cor hexadecimal, centros x/y e `arestas` (faces N/E/S/W e quinas legadas, sem efeito sobre as rotas; exportação normaliza quinas para null). O registro `student` contém `concluida`, `media`, `notaVs`, `cursando` e `dificuldade`. A exportação é completa, por período e ordem original, com período 0 no fim; reimportar permite restaurar dados geométricos e acadêmicos. Veja a descrição integral em `vibe/descricao-projeto-grade.md`.

## Organização e pontos de extensão

- `js/core/`: regras puras, validação, grafo completo, layout/rotas, estado, históricos, aluno, paleta, viewport.
- `js/ui/`: DOM/SVG, gesto, menu e abas; `js/carregar.js` orquestra validação, ementas, preparação.
- `js/pdf/`: leitura PDF; `js/dados.js`: fetch/cache dos índices e arquivos.
- `css/`: tema retrô e estilo das abas. `index.html` e `tutorial.html` compartilham a montagem.
- `tests/`: testes de núcleo e integração sem dependências. `vibe/`: spec, plano e relatórios. `vibe-scratch/`: ferramentas opcionais de desenvolvimento; não entram no build (inexistente) nem no teste do site.
- Fase 2: as operações puras de disponibilidade, fechamento de co-requisitos e CH em `core/graph.js` servem a Busca/Semestre; o gerenciador de abas e o destaque do grafo permitem extensão. Etapa 15: a previsão gulosa e a recomendação vivem em `core/planejamento.js`, a interpretação do histórico em `core/historico-escolar.js`. A previsão inclui somente obrigatórias; opcionais são escolhidas manualmente; não é cálculo de integralização curricular.

## Limitações conhecidas

- O XLS atual de Administração contém somente atividades complementares; não há ementas para as disciplinas do curso.
- Ementas do IdUFF podem ter caixa alta, pontuação e acentos ausentes, e bibliografias sem estrutura regular. O app não tenta reescrever textos.
- Atividades complementares (AC) não são nós nem contam em `chConcluida`; regras de média/VS e futuros limites de CH são provisórios. Co-requisito conta como concluído **ou** cursado junto.
- O roteamento ortogonal contorna os nós; quando não há caminho válido, o grafo identifica a ligação indisponível. A heurística de camadas reduz cruzamentos sem garantir mínimo global.
- A geometria de contato, as áreas de toque e a rolagem após a integração ainda precisam de verificação em aparelhos reais. PDF depende de acesso ao CDN; quando indisponível, use os JSONs.

### Organização manual e layout alternativo

Na aba **Editar**, o encaixe fica ligado por padrão: arrastar uma disciplina
muda somente sua coluna de planejamento visual, nunca seu período oficial.
Desligue **Encaixe** para posicionar livremente. A régua usa a origem e o
espaçamento canônicos do layout automático; não se estende apenas à duração
da matriz. **Expandir** e **Contrair** modificam as distâncias reais entre
os nós, preservam suas dimensões; as rotas são recalculadas.
A contração não cria novas sobreposições; as posições persistem no JSON.
A régua de encaixe permanece fixa mesmo após uma dilatação.

**Reorganizar** usa a mesma heurística hierárquica (Sugiyama) nos modos Oficial e
De acordo com as preferências do usuário. No segundo, somente obrigatórias
pendentes visíveis são reposicionadas; as camadas futuras começam à direita
da concluída visível mais à direita. Os nós são livres para arranjos
horizontais e verticais. Para medir o antes/depois, execute
`node vibe-scratch/benchmark-desenho.mjs /caminho/clone-base`.

O tutorial aceita opcionalmente uma imagem estática autorizada em
`assets/tutorial/clippy.png`; sem esse arquivo funciona normalmente.
