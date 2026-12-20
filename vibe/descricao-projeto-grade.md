# Grade UFF — descrição de projeto (interface e dados)

> Atualização da etapa 15: ver `15-more-updates.md` para requisitos específicos de importação do histórico, modos de interação e planejamento; o schema acadêmico permanece inalterado.

Documento para uma IA implementadora. A IA trabalha no repositório `grade` (código, dados e exemplos já existentes; a árvore atual e o que mudar nela estão em §4); este texto **não** repete o conteúdo do repositório, só diz o que mudar nele.

Convenções: **DEVE** = obrigatório; **DEVERIA** = padrão a seguir salvo motivo forte; **PODE / decisão livre** = a IA escolhe. Textos de UI, mensagens e comentários em pt-BR. Chaves do JSON são o contrato e estão em §3; nomes de identificadores no código são livres (siga o estilo do código existente).

---

## 1. Visão geral e escopo

Ferramenta para o estudante da UFF **inspecionar e montar a própria grade curricular**. Um grafo interativo (nós = disciplinas, arestas = pré-requisitos) ocupa a tela inteira; um menu inferior colapsável, com abas, dá acesso às operações. Todo o estado do usuário vive num único `.json` (§3), importável, exportável e salvo automaticamente no navegador.

Publicação: GitHub Pages, **100% estático**, todo o código roda no navegador (client side), inclusive a leitura das ementas (§3.10). Não há servidor nem ferramenta de dados fora do navegador: **Node é usado só para rodar os testes** (§2, §8). A **raiz do repositório é a raiz do site**: o `index.html` fica na raiz, ao lado de `tutorial.html`, `js/`, `css/` e `data/`. URLs-alvo: `padeir0.github.io/grade/` → `index.html`; `padeir0.github.io/grade/tutorial.html` → `tutorial.html`.

### Fases

| Fase | Conteúdo | Situação |
|---|---|---|
| 1 | Grafo (pan/zoom, nós, arestas ortogonais), menu inferior, abas **Importar/Exportar** e **Editar**; leitura é o modo padrão; optativas em Editar; PDF→JSON integrado; persistência; desfazer/refazer; tutorial; suporte a toque | **Implementar agora** |
| 2 | Aba **Busca**; aba **Semestre** (§9.1, §9.2) | Descrita, implementar depois |
| 3 | Previsão (algoritmo que conta quantas matérias cada matéria trava e monta uma grade) | Recomendação e reorganização implementadas dentro de Editar na etapa 15; não criar aba separada |

O schema (§3) já contém os campos das fases 2 e 3 que forem conhecidos (`cursando`), para não migrar depois. Não crie nada além deles.

---

## 2. Restrições técnicas

- **Tudo roda no navegador (client side).** Não há servidor, etapa de build nem script de dados offline (nem em Node, nem em Python): conversão de PDF, leitura das ementas, validação e layout são código do site. **Node serve só para executar os testes** (`node --test`), e é por isso que a lógica testável fica em `core/`, sem DOM e sem APIs de Node (ver "Separação obrigatória").
- **JavaScript puro, sem build, sem bundler, sem TypeScript.** ES modules (`<script type="module">`) carregados direto.
- **Toda dependência externa vem de CDN** (cdnjs, jsDelivr ou unpkg), com **versão exata fixada** na URL. Nada de `npm install` para o site. O pdf.js continua em `3.11.174` via cdnjs (script clássico que expõe o global `pdfjsLib`, que o conversor recebe por parâmetro). Bibliotecas de apoio são permitidas, mas o autor acha que a lógica é simples e que **a visualização é a parte difícil**; a IA deve preferir implementação própria para grafo/roteamento/layout e só usar lib onde economizar muito (ex.: CSS de tema, balões do tutorial).
- Navegadores **recentes** (desktop e celular). Use Pointer Events para unificar mouse e toque.
- **Caminhos sempre relativos** a partir da raiz do repositório, que é a raiz do site (o site vive em `/grade/`, não em `/`). Sem `/` inicial em URLs. Como o GitHub Pages publica a árvore inteira, `vibe/`, `tests/` e `data/matriz-pdf/` também ficam acessíveis, mas o site **não** depende deles.
- Para desenvolver localmente é preciso um servidor HTTP (`python3 -m http.server`), pois módulos e `fetch` não funcionam em `file://`.
- **Testes**: só unitários, em `.js`, com `node --test` (módulo `node:test` + `node:assert`), **zero dependências**. Exigem Node ≥ 20 e um `package.json` mínimo com `"type": "module"` e `"scripts": {"test": "node --test tests/"}`. Veja §8.
- **Separação obrigatória**: toda lógica que possa ser testada fica em módulos **sem DOM, sem imports de CDN e sem APIs de Node** (`core/`); a UI só orquestra. É isso que torna os testes possíveis.

### Estrutura de arquivos

As pastas `data/` (com as três subpastas abaixo) e `vibe/` já existem e são a organização do autor; o restante é **decisão livre**. Marcas `[existe]` / `[a mover]` indicam o estado atual (§4).

```
index.html            # NA RAIZ do repositório (= raiz do site); fino: só monta a UI (ver §7: tutorial.html é idêntico + flag)
tutorial.html
package.json
.gitignore            # [existe] ignore.*
css/                  # tema retrô (§5.9)
js/
  main.js
  core/               # puro, testado em Node
    schema.js         # validarGrade, normalização, serialização
    graph.js          # ancestrais, descendentes, ciclos
    rota.js           # faces, roteamento ortogonal, acúmulo de arestas
    layout.js         # colunas por período + simulação
    historico.js      # desfazer/refazer
    estado.js         # store + adaptador de persistência injetável
    viewport.js       # tela<->mundo, zoom no ponto, ajustar à tela
    aluno.js          # regras de média/VS/status
    iduff.js          # partes puras do conversor (cabeçalho, tipos, nomes)
    ementas.js        # leitura dos .xls de ementas e preenchimento dos textos (§3.10) [a mover de scripts/ementas.js; vem pronto]
  pdf/iduff2json.js   # leitura do PDF via pdfjsLib (global) [a mover de scripts/iduff2json.js]
  dados.js            # fetch de data/matriz-json/ e data/ementas/ (usa a rede, por isso fora de core/)
  ui/                 # DOM/SVG: grafo, nós, menu, popover, tutorial
data/
  matriz-json/        # index.json + um .json por curso (§4) [existe: 4 .json no formato antigo]
  matriz-pdf/         # PDFs de exemplo do IdUFF [existe]; o site não os usa
  ementas/            # .xls de ementas do IdUFF, como exportados [existe] + index.json (§3.10)
tests/
vibe/                 # [existe] esta descrição e o plan.md; não fazem parte do site
```

`index.html` e `tutorial.html` **não devem duplicar markup**: o DOM é construído por JS num único módulo; os dois HTMLs diferem apenas pela flag do tutorial (§7).

---

## 3. Modelo de dados (o `.json`)

Este é o único formato de entrada/saída e o único estado persistido.

### 3.1 Exemplo completo

```json
{
  "curso": "Matemática Computacional",
  "grade": "77.01.003",
  "periodos": 8,
  "maximoPeriodos": 12,
  "disciplinas": {
    "VFI00056": {
      "nome": "Introdução à Computação Científica",
      "tipo": "obrigatoria",
      "periodo": 3,
      "cargaHoraria": 30,
      "cargaHorariaMinima": 0,
      "ementa": "1. APROFUNDAMENTO AO SISTEMA OPERACIONAL LINUX 2. INTRODUÇÃO AO LATEX 3. VISUALIZAÇÃO E TRATAMENTO DE DADOS 4. PACOTES DE COMPUTAÇÃO SIMBÓLICA 5. SOLUÇÕES NUMÉRICAS PROGRAMANDO APLICAÇÕES SIMPLES",
      "conteudo": "1. SISTEMA OPERACIONAL LINUX 1.1 VERSÕES DO SISTEMA LINUX 1.2 COMANDOS BÁSICOS PARA MANIPULAÇÃO DE ARQUIVOS […] 5.3 ANÁLISE DE RESULTADOS USANDO O CONTEÚDO DO ITEM 3.",
      "bibBasica": "1. MOTA FILHO J. E.. DESCOBRINDO O LINUX ENTENDA O SISTEMA OPERACIONAL GNU/LINUX. NOVATEC 2007 2. P. M. C. OLIVEIRA S. M. M. OLIVEIRA FÍSICA EM COMPUTADORES ED. LIVRARIA DA FÍSICA 2010 3. LATEX WIKIBOOKS 2016.",
      "bibComp": "1. FARIN GERALD HANSFORD DIANNE. MATHEMATICAL PRINCIPLES FOR SCIENTIFIC COMPUTING AND VISUALIZATION. WELLESLEY A. K. PETERS C2008. […] 5. GODUNOV ALEXANDER KLEIN ANDI INTRODUCTORY COMPUTATIONAL PHYSICS CAMBRIDGE UNIVERSITY 2010",
      "pre": ["VFI00053", "VMA00010"],
      "co": [],
      "view": {
        "noGrafo": true,
        "color": "#FFFFFF",
        "x": 640,
        "y": 220,
        "arestas": {
          "VFI00053": { "saida": "E", "entrada": "W", "quinas": null },
          "VMA00010": { "saida": "E", "entrada": "W", "quinas": [[580, 90], [580, 220]] }
        }
      },
      "student": {
        "concluida": true,
        "media": 8.8,
        "notaVs": null,
        "cursando": false,
        "dificuldade": 2
      }
    }
  }
}
```

No exemplo, `conteudo` e `bibComp` estão abreviados com `[…]` para caber; os textos reais vêm do `.xls` (§3.10).

Caso com co-requisito (trecho; dado real do IdUFF, Física): a experimental **declara** a teoria como co-requisito, e a aresta correspondente fica em `view.arestas` sob o código da teoria:

```json
"VFI00006": {
  "nome": "Física Experimental II", "tipo": "obrigatoria", "periodo": 3, "cargaHoraria": 30,
  "cargaHorariaMinima": 0, "ementa": "", "conteudo": "", "bibBasica": "", "bibComp": "",
  "pre": [], "co": ["VFI00005"],
  "view": { "noGrafo": true, "color": "#C6E2FF", "x": 640, "y": 380,
            "arestas": { "VFI00005": { "saida": "S", "entrada": "N", "quinas": null } } }
}
```

### 3.2 Campos

Raiz (todos obrigatórios): `curso` (string não vazia), `grade` (string, código do currículo, ex. `"77.01.003"`), `periodos` (inteiro ≥ 1, duração prevista), `maximoPeriodos` (inteiro ≥ `periodos`), `disciplinas` (objeto `código → disciplina`, não vazio).

Disciplina — chave = código, regex `^[A-Z]{3}\d{5}$`:

| Campo | Tipo | Obrig. | Observação |
|---|---|---|---|
| `nome` | string | sim | |
| `tipo` | `"obrigatoria"` \| `"optativa"` \| `"eletiva"` | sim | |
| `periodo` | inteiro | sim | obrigatória: `1..periodos`; optativa/eletiva: `0` ("não periodizada") |
| `cargaHoraria` | inteiro ≥ 0 | sim | horas |
| `cargaHorariaMinima` | inteiro ≥ 0 | sim | **carga horária mínima já concluída** exigida para cursar a disciplina (coluna CHPre-Req do IdUFF); `0` = sem exigência (semântica em §3.9) |
| `ementa` | string | sim | pode ser vazia; texto corrido da coluna *Ementa* do `.xls` (§3.10) |
| `conteudo` | string | sim | pode ser vazia; coluna *Conteúdo Programático* |
| `guiaDeEstudos` | string | não | texto suplementar do autor; não vem do IdUFF, preserva quebras de linha; oculto quando ausente/vazio |
| `bibBasica` | string | sim | pode ser vazia; coluna *Bibliografia Básica*; texto corrido com a numeração do IdUFF, **não** é lista |
| `bibComp` | string | sim | pode ser vazia; coluna *Bibliografia Complementar*; idem |
| `pre` | string[] | sim | **pré-requisitos**: códigos existentes em `disciplinas`; pode ser `[]` |
| `co` | string[] | sim | **co-requisitos**: disciplinas que devem ser cursadas **no mesmo semestre** que esta (semântica em §3.9); códigos existentes; pode ser `[]` |
| `view` | objeto | não | §3.3 |
| `student` | objeto | não | §3.4 |

Os quatro campos de texto (`ementa`, `conteudo`, `bibBasica`, `bibComp`) vêm dos `.xls` de ementas do IdUFF e são preenchidos **pelo próprio app, no navegador**, ao carregar uma grade embutida ou converter um PDF (§3.10); o app só os exibe, não os edita. A UI **DEVE** tratar vazio com elegância (§5.6). O campo opcional `guiaDeEstudos` é independente dos quatro textos oficiais: não é gerado pelo conversor, não é sobrescrito por atualizações de ementas e é preservado no histórico, exportação e persistência.

### 3.3 `view` (apresentação)

| Campo | Tipo | Observação |
|---|---|---|
| `noGrafo` | boolean | `true`: o nó está desenhado no grafo; `false`: está "fora do grafo" (listado em Editar, na seção de Optativas). Ausente ⇒ ver regra de importação (§3.6) |
| `color` | string `#RRGGBB` | fundo do nó; padrão: ver §5.3 |
| `x`, `y` | números finitos | **centro** do nó em **coordenadas de mundo** (não tela, não %) |
| `arestas` | objeto `códigoDaOutraPonta → aresta` | uma entrada por elemento de `pre` **e** de `co`; chaves que não estejam em `pre` nem em `co` são descartadas (um código nunca está nos dois, §3.6) |

Aresta (pertence à disciplina que **declara** o requisito, o "filho", e é identificada pelo código da outra ponta, que vem de `pre` ou de `co`; se é de pré ou de co sai de onde o código aparece, não de um campo da aresta):

| Campo | Valores | Observação |
|---|---|---|
| `saida` | `"N" \| "E" \| "S" \| "W"` | face do **outro** nó (pré-requisito ou co-requisito) de onde a aresta sai |
| `entrada` | `"N" \| "E" \| "S" \| "W"` | face do nó que **declara** o requisito (o "filho") onde a aresta entra |
| `quinas` | `null` ou `[[x,y], …]` | `null` = rota automática (recalculada a cada renderização a partir das posições e faces); lista = **waypoints definidos pelo usuário** (pontos por onde a rota passa, em coordenadas de mundo); `[]` = manual sem waypoints |

### 3.4 `student` (dados do aluno)

| Campo | Tipo | Observação |
|---|---|---|
| `concluida` | boolean | padrão `false` |
| `media` | número 0–10 ou `null` | média na disciplina |
| `notaVs` | número 0–10 ou `null` | nota da verificação suplementar; `null` = não fez VS |
| `cursando` | boolean | disciplina do semestre em curso (usado na fase 2); padrão `false` |
| `dificuldade` | `1 \| 2 \| 3 \| null` | 1 fácil, 2 média, 3 difícil; escolha do aluno; `null` = não definida |

Regras de validação do aluno ficam **isoladas numa função** (`core/aluno.js`) com os limites em constantes no topo do arquivo, porque o autor ainda vai conferir o regulamento. Valores **provisórios**:

- `media`/`notaVs` ∈ [0, 10].
- `notaVs ≠ null` exige `media ≠ null` e `media < MEDIA_APROVACAO` (`6`), e (provisório) `media ≥ 4`.
- `concluida = true` com nota: exige `media ≥ MEDIA_APROVACAO` **ou** `notaVs ≥ MEDIA_APROVACAO`. `concluida = true` **sem nenhuma nota** é permitido.
- `concluida` e `cursando` não podem ser ambos `true`.
- "Passou só na VS" é **derivado** (`notaVs ≠ null && concluida`); **não existe campo `vs`**.

### 3.5 Mudanças em relação ao rascunho do autor

`prerequisitos` → `pre`; **novo `co`** (co-requisitos, §3.9); **novo `cargaHorariaMinima`** (§3.9); `nota-vs` → `notaVs`; `maximo-periodos` → `maximoPeriodos` (um só estilo, camelCase, como `cargaHoraria`); `vs` removido (derivado); novos: `tipo`, `view.noGrafo`, `view.arestas`, `student.cursando`, `student.dificuldade`. Revisão posterior (§3.10): `descricao` → `ementa` (e novo `conteudo`); `bibliografia` (lista) → `bibBasica` e `bibComp` (strings). Os comentários `//` do rascunho eram anotações, o JSON real **não tem comentários**.

### 3.6 Validação e importação (`validarGrade`)

Função pura. Entrada: texto ou objeto. Saída: `{ grade | null, fatais: string[], descartes: string[] }`.

**Erros fatais** (`grade = null`, **nada é importado**, mensagem clara com o código/campo): JSON inválido; tipos errados nos campos obrigatórios; código fora do padrão; `tipo` desconhecido; `periodo` incoerente com o `tipo`; `pre` ou `co` com código **inexistente**; `pre` ou `co` que referencia a própria disciplina; o mesmo código em `pre` **e** em `co` da mesma disciplina (ambíguo); **ciclo** em `pre` (os algoritmos de §5.5 e da fase 3 não terminariam); **co-requisito incompatível com pré-requisito**: A declara `co` B, mas A é pré-requisito transitivo de B (B exigiria A concluída antes, e A exigiria B junto ou antes: impossível). Ciclos em `co` **não** são erro (co mútuo é legítimo).

**Descartes** (importa, mas avisa):
- **Campo desconhecido** em qualquer nível: descartado. Ex.: um JSON no formato antigo, com `prerequisitos`, cai em erro fatal (falta `pre`) em vez de ser silenciosamente aceito sem dependências; idem para um JSON com `descricao`/`bibliografia` no lugar de `ementa`/`conteudo`/`bibBasica`/`bibComp`.
- **`guiaDeEstudos` inválido** (não é string): descarta somente o campo da disciplina, com aviso; ausência é válida.
- **`student` inválido** (tipo, faixa ou regra de §3.4) em **qualquer** disciplina: **todos** os `student` do arquivo são ignorados, a grade é importada sem eles, e o usuário vê um aviso em estilo de erro listando o problema. (Evita importar progresso parcial e inconsistente.)
- **`view` inválido** (números não finitos, face desconhecida, cor mal formada): o `view` daquela disciplina é descartado e ela é tratada como sem `view` (regra abaixo). Faces e `quinas` sempre geram rota ortogonal válida (§5.4), então não há "rota inválida".

**Regra para `view` ausente** (na importação, depois de validar):
- obrigatória sem `view` (ou sem `noGrafo`): entra no grafo e é posicionada pelo layout (§5.7); as que já têm posição ficam **fixas** durante esse layout;
- optativa/eletiva sem `view`: `noGrafo = false`.
- `view` presente sem `arestas`/faces: faces e rotas padrão são calculadas (§5.4).

**Normalização**: preencher defaults de `student` e `view`; garantir um `student` e um `view` completos em **todas** as disciplinas.

### 3.7 Exportação

Sempre a **grade completa**, com todos os campos válidos, incluindo `view` e `student` de todas as disciplinas. JSON com indentação de 2 espaços, ordem canônica de chaves (a do exemplo), `disciplinas` ordenadas por `periodo` e depois pela ordem original, newline final. Nome do arquivo: slug do `curso` + `-` + `grade` + `.json` (somente letras, dígitos, `.`, `_`, `-`).

### 3.8 Persistência no navegador

- O estado inteiro é o mesmo JSON de §3.7, salvo em `localStorage` sob a chave `grade:v1`.
- **Atenção**: `padeir0.github.io` é **uma única origem** compartilhada por todos os projetos do usuário, então **toda chave** usada deve ter prefixo `grade:`.
- Ao abrir: ler `grade:v1` → `validarGrade` → se válido, abre o grafo; senão, grafo vazio (não apagar a chave automaticamente; mostrar aviso discreto).
- Gravar após **cada ação concluída** (não a cada `pointermove`), com debounce curto.
- Toda leitura/escrita em `try/catch` (modo privado, cota, bloqueio): sem `localStorage`, o app funciona e só avisa uma vez que é preciso exportar.
- O módulo de estado recebe um **adaptador de persistência injetável** (o tutorial usa um adaptador em memória, §7; os testes usam um falso).
- Preferências de UI (menu aberto/altura/aba) **não** fazem parte do `.json`; podem ficar na chave `grade:v1:ui` (opcional).

### 3.9 Semântica de pré-requisitos e co-requisitos

O sistema **DEVE** entender os dois tipos de requisito, em `core/graph.js` (funções puras, **implementadas e testadas já na fase 1**, mesmo que a UI que as usa seja da fase 2):

- **Pré-requisito** (`A.pre ∋ B`): A só pode ser cursada depois de B estar `concluida`, em semestre anterior.
- **Co-requisito** (`A.co ∋ B`): A deve ser cursada **no mesmo semestre** que B ("puxadas ao mesmo tempo"). Satisfeito se B está `concluida` **ou** B é cursada no mesmo semestre que A (a segunda parte cobre também o aluno que já passou em B). A relação é **dirigida**, como nos dados do IdUFF: A declara B; B pode não declarar A. Se for mútua, vale nos dois sentidos. Nos 4 PDFs de `data/matriz-pdf/` (conferido): todos os co-requisitos estão no **mesmo período** da disciplina que os declara, e **nenhum é recíproco** (típico: laboratório/experimental declara a teoria).
- **Co não é dependência**: `co` não entra em `ancestrais`/`descendentes` (§5.5) nem conta como "trava" para o algoritmo de Previsão no sentido de ordem; é uma restrição de **mesmo semestre**.
- **Carga horária mínima** (`A.cargaHorariaMinima = N`): A só pode ser cursada quando as disciplinas **já concluídas** somam **pelo menos N horas** (`chConcluida(grade) ≥ N`). É um requisito **global** (não aponta para disciplina específica, então não gera aresta nem destaque) e vale no início do semestre: disciplinas `cursando` ou cursadas junto **não** contam. Dados reais: 1600 h (Projeto de Monografia, Matemática), 120 h (Álgebra Linear I, Química Bacharelado), 2055 h (Monografia, Química Licenciatura).

Funções:
- `chConcluida(grade)`: soma de `cargaHoraria` das disciplinas com `student.concluida = true`, de **todos** os tipos presentes no JSON (obrigatórias, optativas, eletivas). Atividades complementares não estão no JSON e portanto **não** entram (ver §11).
- `coDe(código)` (os `co` que ela declara) e `coPor(código)` (as que a declaram), para destaque e popover.
- `disponiveis(grade) → Set<código>`: o **maior conjunto S** de disciplinas **não concluídas** tal que, para todo A em S: todo `A.pre` está concluído, todo `A.co` está concluído ou em S **e** `A.cargaHorariaMinima ≤ chConcluida(grade)`. Como `chConcluida` é fixa durante o cálculo, a condição de CH só filtra os candidatos iniciais. Calcular por **eliminação iterativa** (começa com todas as não concluídas candidatas e remove quem viola até estabilizar), o que cobre cadeias e co mútuo.
- `fechamentoCo(selecao, grade) → { selecao, adicionadas, removidas }`: selecionar A **adiciona**, transitivamente, os `A.co` não concluídos; remover B **remove**, transitivamente, toda A não concluída com B em `A.co`. Uma seleção é **válida** sse para todo A nela, `A.co ⊆ concluídas ∪ seleção`. `adicionadas`/`removidas` permitem à UI **avisar** o que mudou automaticamente.

### 3.10 Ementas: de onde vêm e como `ementa`, `conteudo`, `bibBasica` e `bibComp` são preenchidos

Esses quatro campos não vêm do PDF da matriz, e sim dos `.xls` de **ementas** do IdUFF (em `data/ementas/`: `Matematica-Ementas.xls`, `Fisica-Ementas.xls`, `Quimica-Ementas.xls`, `Adm-Ementas.xls`, `geografia.xls`). Tudo acontece **no navegador**, em `core/ementas.js`, que **já está pronto** no repositório (hoje em `scripts/ementas.js`; os testes correspondentes ficam por escrever, §8): a IA **não** o reescreve; move-o para `js/core/` e implementa só o que o rodeia (carga dos arquivos e UI, abaixo). O módulo é puro (ES module, sem imports, sem DOM, sem `fetch`, sem APIs de Node) para poder ser testado com `node --test`. Não existe script offline nem passo manual: para atualizar as ementas, o autor troca os `.xls` em `data/ementas/` e faz commit.

**O arquivo.** Apesar da extensão, cada `.xls` é um **CSV em UTF-8** (separador vírgula, cabeçalho na 1ª linha, uma disciplina por linha, sem quebras de linha dentro dos campos), com as colunas `Nome`, `Código`, `Característica`, `Ano Vigência`, `Semestre Vigência`, `Status`, `Data Desativação`, `Motivo Desativação`, `CH Teorica`, `CH Prática`, `CH Estagio`, `CH Total`, `CH Extensão`, `Ementa`, `Conteúdo Programático`, `Bibliografia Básica` e `Bibliografia Complementar`. Cada arquivo traz um único prefixo de departamento (`VMA`, `VFI`, `VQI`) e inclui disciplinas que não estão em nenhuma grade (optativas, `Tópico Variável`, `Status` = `Desativada`). Como uma grade usa códigos de mais de um departamento (`matematica.json` mistura `VMA` e `VFI`, por exemplo), o app lê **todos** os arquivos de `data/ementas/` de uma vez e liga cada linha à disciplina **só pelo código**; o nome do arquivo não importa.

| Coluna do `.xls` | Vira |
|---|---|
| `Código` | a chave da disciplina em `disciplinas` (o vínculo) |
| `Ementa` | `ementa` |
| `Conteúdo Programático` | `conteudo` |
| `Bibliografia Básica` | `bibBasica` |
| `Bibliografia Complementar` | `bibComp` |
| `CH Total` | nada; só conferência (aviso se diferir de `cargaHoraria`) |
| demais colunas | ignoradas |

**Onde ficam.** `data/ementas/` guarda os `.xls` **como o IdUFF os exporta** (sem converter; cerca de 370 KB no total hoje) e `data/ementas/index.json`, a lista de nomes: `["Matematica-Ementas.xls", "Fisica-Ementas.xls", "Quimica-Ementas.xls"]` (site estático não lista diretórios). Caminhos relativos, como o resto do site (§2).

**API de `core/ementas.js`** (pronta e testada):

| Função | Faz |
|---|---|
| `lerEmentas([{ nome, texto }, …])` | Lê os arquivos (texto já decodificado) e devolve um `Map` código → `{ campos, ch, arquivo }`. Lança `EmentasError` (mensagem em pt-BR) se algo estiver errado. |
| `aplicarEmentas(grade, ementas)` | Devolve `{ grade, total, preenchidas, sem, avisos, resumo }`: a grade com os quatro campos preenchidos, `sem` = `[{ codigo, nome }]` das disciplinas sem linha nos arquivos, `avisos` = conferências (carga horária divergente de `CH Total`) e `resumo` = texto pronto. |
| `parseCsv`, `limpar` | Auxiliares, exportadas para teste. |

**Fluxo no app** (código fora de `core/`):

1. **Carga**: `fetch("data/ementas/index.json")` e depois cada arquivo da lista, com `await resposta.text()` (que já decodifica UTF-8), e então `lerEmentas`. Feita **sob demanda** (na primeira vez que for preciso) e guardada em memória durante a sessão; o cache HTTP do navegador faz o resto.
2. **Quando aplicar**: (a) logo depois de carregar uma **grade embutida**; (b) logo depois de **converter um PDF** (a conversão sai com os quatro campos vazios, §4); (c) no botão **Atualizar ementas** da aba Importar/Exportar (§5.8), sobre qualquer grade carregada. **Não** se aplica ao importar um `.json` nem ao restaurar do `localStorage`: esses mantêm os textos que têm (§11).
3. **Histórico**: em (a) e (b) a aplicação faz parte do carregamento (histórico zerado, como em qualquer importação). Em (c) é **uma** entrada do histórico (§5.10).
4. **Falha nunca impede abrir a grade**: erro de rede, `index.json` ausente ou `EmentasError` ⇒ aviso na mesma caixa de mensagens dos `warnings` do conversor, e a grade abre com os campos como estavam. `avisos` de `aplicarEmentas` vão para essa caixa; as disciplinas em `sem` aparecem só como informação discreta, não como erro.
5. **Persistência**: os textos fazem parte do estado, portanto vão para o `.json` exportado (§3.7) e para `grade:v1` (§3.8). Peso hoje (só obrigatórias): cerca de 80 a 100 KB por grade, longe do limite do `localStorage`; a gravação já é protegida por `try/catch` (§3.8).

**Regras do preenchimento** (implementadas no módulo; a UI não as repete):

- **Texto**: normalização Unicode NFC, e qualquer sequência de espaços vira um só (pontas aparadas). Nada além disso muda: nem caixa, nem pontuação.
- **Placeholders**: campo inteiro igual a `EMENTA NÃO INFORMADA`, `CONTEÚDO PROGRAMÁTICO NÃO INFORMADO` ou `BIBLIOGRAFIA NÃO INFORMADA` (qualquer caixa, ponto final opcional) vira `""`, para a UI tratar como vazio (§5.6). Textos que informam algo (`VARIÁVEL DEPENDE DO TÓPICO ESCOLHIDO`, `A EMENTA SERÁ DEFINIDA…`) são mantidos.
- **Bibliografia não é dividida em itens**: a numeração do IdUFF é irregular (`1.`, `1` sem ponto, ausente), e dividir por heurística corromperia entradas (`2. ed.` seria lido como item 2). Fica como texto corrido.
- **Disciplina com linha nos arquivos**: os quatro campos são sobrescritos. **Sem linha**: a disciplina fica como está. Códigos sem linha não são erro.
- `aplicarEmentas` só toca nesses quatro campos (nunca em `view`, `student`, `pre`…), **não muta** a grade recebida (devolve outra; só as disciplinas alteradas são objetos novos) e é **idempotente**.
- `lerEmentas` exige o texto decodificado como UTF-8: ignora o BOM e rejeita `U+FFFD` (o que `text()` põe no lugar de bytes inválidos, por exemplo num `.xls` binário de verdade). Lança `EmentasError` se: não há arquivos; falta alguma coluna; uma linha tem número de colunas errado; uma linha está sem código; o mesmo código aparece com conteúdos diferentes (com conteúdo igual, é aceito).

Cobertura hoje: das 167 disciplinas (só obrigatórias) dos 4 `.json` de `data/matriz-json/` (no formato antigo, hoje), 155 têm linha nos `.xls`. As 12 restantes ficam com os campos vazios: `VGT00001/2` (Matemática), `VGF00001/2` (Física), `VGQ00011/12/13` (Química Bacharelado), `VLQ00001/2` e `VMD00002/3/5` (Química Licenciatura); são monografias, projetos e extensão, mais Didática, Psicologia da Educação e Organização da Educação no Brasil.

**Qualidade dos textos do IdUFF** (o módulo **não** corrige nada disto; a UI mostra o texto como está):

- Só `.` e `/` sobraram como pontuação: vírgulas, dois-pontos, ponto-e-vírgula, hífens, parênteses, aspas e `&` foram removidos na exportação (em geral viraram espaço). Ex.: `FÍSICO QUÍMICA`, autores sem vírgula entre si.
- Alguns acentos se perderam (`Blücher` virou `Bl ncher`) e em poucos casos restou `AMP` no lugar do `&` (resto de `&amp;`).
- A maioria dos campos está em CAIXA ALTA.
- `Conteúdo Programático` às vezes só repete a ementa com o prefixo `EMENTA ` (14 de 236 linhas).
- Não há quebras de linha nesses campos; não esperar parágrafos nem itens de lista.

---

## 4. O que mudar no repositório

O repositório tem hoje (na raiz): `data/matriz-pdf/` (4 PDFs de exemplo), `data/matriz-json/` (os 4 `.json` gerados, **no formato antigo**: `matematica`, `fisica`, `quimica_bacharelado`, `quimica_licenciatura`), `data/ementas/` (3 `.xls` de ementas, §3.10), `scripts/` (`iduff2json.js`, conversor porte do `.py` para pdf.js 3.x; `ementas.js`, pronto, §3.10; e restos: `iduff2json.py`, `test.js`, `ementas2json.py`), `vibe/` (esta descrição e `plan.md`) e `.gitignore` (`ignore.*`). Existe ainda `ignore.old/index.html` (a página-ferramenta PDF→JSON antiga), **fora do git** (ignorada pelo `.gitignore`): a IA não a versiona nem a altera. **Ainda não existem** `index.html`, `package.json`, `js/`, `css/` nem `tests/`.

1. **Remover** `scripts/iduff2json.py` e `scripts/test.js` (existiam só para portar o Python; os testes do projeto são os de §8, sem comparar com outro script) e `scripts/ementas2json.py` (substituído por `core/ementas.js`, §3.10). Ao fim, `scripts/` deixa de existir (`iduff2json.js` e `ementas.js` vão para `js/`, itens 3 e 7).
2. **Descartar** `ignore.old/index.html`: a página-ferramenta passa a ser a aba **Importar/Exportar** (§5.8), e o novo `index.html` nasce **na raiz**. Reaproveitar do antigo só a mecânica (pdf.js por CDN + worker, drag-and-drop, `ParseError` mostrado ao usuário).
3. **Converter `scripts/iduff2json.js` para ES module** e movê-lo para `js/pdf/iduff2json.js` (hoje é uma IIFE que exporta para `module.exports` ou para o global). A função continua recebendo `pdfjsLib` por parâmetro. Extrair as partes puras (cabeçalho, mapeamento de tipo, `titleCase`) para `core/iduff.js`, para teste.
4. **Nova saída**: `{ curso, grade, periodos, maximoPeriodos, disciplinas }` (§3), **sem** `view` e **sem** `student` (o app os acrescenta ao importar) e com os quatro campos de texto vazios (`ementa`, `conteudo`, `bibBasica`, `bibComp` = `""`; o PDF não os traz, §3.10):
   - Cabeçalho do PDF → raiz. Ex. (Matemática): `Curso: MATEMÁTICA(VOLTA REDONDA)`, `Enfâse: MATEMÁTICA COMPUTACIONAL`, `Currículo: 77.01.003`, `PREVISTO - 8`, `MÁXIMO - 12` ⇒ `grade "77.01.003"`, `periodos 8`, `maximoPeriodos 12`. Falha no cabeçalho ⇒ `ParseError`.
   - `curso`: a **Ênfase** quando existir (como no exemplo do autor, "Matemática Computacional"); se for `-` (ex.: Licenciatura), o **Curso** em title case com espaço antes do parêntese ("Química (Volta Redonda)"). Cursos distintos com mesmo nome se distinguem por `grade`.
   - `prerequisitos` → `pre`; **co-requisitos entram como `co`** (lista de códigos na ordem do PDF; `[]` se não houver).
   - **Passa a incluir optativas e eletivas**, hoje descartadas. Mapeamento da coluna "Tipo": `OB → obrigatoria`; `O`, `ON → optativa`; `EL → eletiva`; `periodo` = `0` para as não periodizadas (o conversor já usa essa constante). Tipos **não mapeados** (inclusive `AC`, atividade complementar, que não é nó do grafo) são omitidos com aviso listando os códigos.
   - Requisitos (`pre` ou `co`) que apontam para disciplinas omitidas: aviso, sem quebrar.
   - **Co-requisitos são mantidos**: `co` sai **sempre**, e a opção `extras` deixa de existir como opção. A coluna **CHPre-Req** vira `cargaHorariaMinima` (inteiro; `0` se vazia), para todos os tipos.
   - Manter todas as conferências de carga horária (restritas às obrigatórias) e de requisitos (pré e co, inclusive a conferência do rótulo de período), e os `warnings` (inclusive o de co-requisito em período diferente do da disciplina).
5. **Regenerar os 4 `.json`** em `data/matriz-json/` com o conversor novo (mesmos nomes de arquivo) e criar `data/matriz-json/index.json`: `[{ "arquivo": "matematica.json", "curso": "...", "grade": "..." }, …]` (site estático não lista diretórios). Como regenerar é livre, desde que o site continue sem etapa de build em Node (§2): o conversor é uma função de navegador e pode ser chamada por uma página local ou pelo console; scripts de apoio (por exemplo, um script de Node que roda o mesmo conversor, e um snippet de console) ficam em `vibe-scratch/`, fora do site. Os JSONs embutidos saem **enxutos** (sem `view` nem `student`, item 6) e com os quatro campos de texto **vazios**; quem os preenche é o app, ao carregá-los (§3.10), então não há passo de preenchimento aqui. Ordem de `disciplinas` nesses arquivos: primeiro as obrigatórias por `periodo` (dentro de cada período, na ordem do PDF) e, depois, as não periodizadas (`periodo` 0, também na ordem do PDF). A etapa 14 amplia o catálogo a seis PDFs (inclui Administração e Geografia), com `campus` opcional no índice. Matrizes personalizadas, como Matemática, podem conter os textos, guia, `view` e `student`; não devem ser sobrescritas pela regeneração. Os PDFs ficam em `data/matriz-pdf/` (o site não os usa); os `.xls` ficam em `data/ementas/`.
6. Os JSONs embutidos **não** precisam de `view` nem `student`: o layout automático os posiciona ao serem escolhidos.
7. **Mover** `scripts/ementas.js` para `js/core/ementas.js` (já pronto, §3.10; `git mv`) e criar `data/ementas/index.json` com os nomes dos 3 `.xls` (que já estão em `data/ementas/`).

---

## 5. Interface

### 5.1 Estrutura da tela

- **Fundo**: o grafo, em `position: fixed; inset: 0`, ocupando a tela toda.
- **Menu inferior**: janela sobreposta ao grafo (não redimensiona o grafo), com alça, abas e painel.
- **Mini-barra** ao lado da alça, sempre visível mesmo com o menu recolhido: **ajustar à tela**, **desfazer**, **refazer**, **`?`** (abre `tutorial.html`). Desfazer/refazer na barra são necessários porque no celular não há teclado.
- Estado vazio (nenhuma grade carregada): grafo **sem nada desenhado**, menu aberto na aba Importar/Exportar. Com grade carregada do `localStorage`: abre com o menu recolhido e a grade ajustada à tela.

### 5.2 Viewport do grafo

- **Coordenadas de mundo** com transformação pan/zoom. Pan: arrastar o fundo (um dedo no toque). Zoom: roda do mouse centrada no cursor; pinça no toque. Limites de zoom (ex.: 0.15–3).
- Pan e zoom funcionam **em todas as abas**.
- **Ajustar à tela**: enquadra o retângulo envolvente de todos os nós com margem, considerando a **área visível acima do menu** (altura atual do menu descontada). Função pura em `core/viewport.js`.
- Implementação de renderização livre. Recomendação: nós como elementos HTML posicionados dentro de um contêiner com `transform` (texto, checkbox e popover ficam fáceis) e **uma camada SVG única** para as arestas, no mesmo espaço de mundo. No elemento do grafo: `touch-action: none`, `contextmenu` suprimido, listener de `wheel` não passivo.
- A posição de pan/zoom **não** é salva no `.json`.

### 5.3 Nó

- **Quadrado** (lado em unidade de mundo, ex. 128; parâmetro único). Centro em `view.x/y`.
- Conteúdo: **nome** (quebra em linhas, truncar com reticências; nome completo no popover), **período** (`3º`, ou "Opt." para período `0`), **nota** (`media` com vírgula decimal, ex. `8,8`; se houver `notaVs`, indicar "VS"), **dificuldade** em pontinhos (1, 2 ou 3 pontos; nenhum se `null`).
- **Cor**: fundo = `view.color`, escolhida em uma **paleta predefinida** (≈ 10 cores no tema retrô). A **cor do texto é calculada pelo contraste** (preto ou branco, o que passar de 4,5:1), então qualquer cor importada à mão continua legível. Cor padrão de nó sem `view.color`: decisão livre (sugestão: uma cor da paleta por prefixo de código do departamento).
- **Concluída**: aplica uma camada cinza "inativa" semitransparente sobre a cor do nó, sem prejudicar a leitura do texto.
- Optativa/eletiva: distinguir visualmente (ex.: borda tracejada). Decisão livre.
- Estados de destaque (cores fixas e distintas entre si): **pré-requisitos transitivos = azul**, **dependentes transitivos = vermelho** (§5.5), **co-requisitos diretos = âmbar**, **resultados de busca = verde** (fase 2).

### 5.4 Arestas

**Semântica**: uma aresta por elemento de `pre` **e** por elemento de `co`, entre a outra disciplina ("mãe") e a que declara o requisito ("filho"). Só é desenhada se **ambos** os nós estão no grafo. Não existe remover aresta (é o requisito); remover um **nó** é possível (§5.6).
- **Pré-requisito** (`pre`): linha **contínua**; seta na ponta do filho (decisão livre).
- **Co-requisito** (`co`): linha **tracejada**, **sem seta** (é "cursar junto", não ordem). Mesma cor, pontos de contato, quinas e invariantes das demais arestas. Se o `co` for **mútuo** (A em `B.co` e B em `A.co`), desenhar **uma só** aresta (usar a entrada de `arestas` do menor código; a outra é ignorada). Legenda opcional (contínua = pré, tracejada = co).

**Geometria — invariantes (DEVEM valer sempre, inclusive durante o arrasto)**:
- I1. Todo segmento é **horizontal ou vertical**; todas as quinas são de **90°** (cantos vivos, sem arredondar).
- I2. Nenhuma **inversão de 180°** (a rota nunca volta sobre si mesma) e nenhum segmento de comprimento zero ou colinear com o vizinho (simplificar).
- I3. O primeiro segmento **sai perpendicular** à face de saída, para fora do nó, com comprimento mínimo `stub` (ex. 16); o último **chega perpendicular** à face de entrada, vindo de fora.
- I4. A aresta **herda a cor do nó filho** (`view.color` dele). Uma mãe com vários filhos tem arestas de cores diferentes.

**Pontos de contato** (onde a aresta toca o nó):
- O nó tem 4 faces; as arestas de cada face se distribuem simetricamente em torno do centro: o ponto de contato da aresta *i* de *n* é deslocado por `(i − (n−1)/2) · passo`. O passo nominal é 12 unidades de mundo, reduzido deterministicamente conforme a capacidade da face, com margem de canto de 8 unidades. Uma terminação discreta na cor da aresta atravessa a borda apenas na saída de pré-requisito; co-requisitos conservam ambas as portas, sem mudar a geometria da rota. Ordem das arestas na face: determinística, por coordenada da outra ponta (menos cruzamentos), desempate por código.
- No modo Editar, o usuário **arrasta o ponto de contato** (em cada ponta da aresta) para outra face do mesmo nó: ao soltar/ao passar para outra região, ele **encaixa na face mais próxima** (N/E/S/W). Só aquela ponta muda; atualiza `saida` ou `entrada`.

**Rota padrão (`quinas: null`)**: para `saida=E`/`entrada=W` com pré à esquerda do filho, a rota anda **metade do caminho na horizontal, depois todo o desnível na vertical, depois a metade restante na horizontal** (dois cantos em `x = (xA + xB)/2`). Simétrico (vertical–horizontal–vertical) para faces N/S opostas. Demais combinações de faces: conector em "L" do roteador geral. Refinamento opcional (o autor quer refinar depois): deslocar o `x` do trecho vertical de arestas diferentes por um pequeno passo determinístico para não coincidirem totalmente.

**Faces iniciais** (ao posicionar): pré à esquerda do filho ⇒ `saida=E`, `entrada=W`; à direita ⇒ `saida=W`, `entrada=E`; mesma coluna ⇒ por proximidade vertical (`S`→`N` ou `N`→`S`); é o caso típico das arestas de co-requisito.

**Roteamento geral (função pura, a especificar e testar)**: `rotear(A, faceA, waypoints, B, faceB) → pontos[]` onde `A`/`B` são os pontos de contato. O usuário "arrasta a quina para onde quiser"; o roteador mantém I1–I3 em qualquer posição. Algoritmo **recomendado** (já prototipado e verificado em 200 mil casos aleatórios, sem violar I1–I3):
1. `A1 = A + stub·dirA`, `B1 = B + stub·dirB` (`dir` = vetor unitário para fora da face).
2. Alvos = `[A1, ...waypoints, B1]`; direção corrente inicial = `dirA`.
3. Entre alvos consecutivos `P→Q`, gerar um **conector em L**: primeiro seguir o **eixo da direção corrente** até alinhar com `Q`, depois virar (a outra variante, perpendicular primeiro, é o plano B). Descartar a variante cujo primeiro trecho **inverta** a direção corrente. Se as duas invertem (Q "atrás" de P), usar um Z de emergência com desvio perpendicular de 1 `stub`.
4. Ao chegar em `B1`: se a direção corrente for `dirB` (afastando-se do nó), refazer o trecho final passando por dois alvos extras (`B1 + stub·dirB + stub·perp`, depois `B1 + stub·dirB`), de modo que a chegada seja perpendicular; então `B1 → B` reto.
5. Remover pontos repetidos e colineares.

**Quinas (waypoints) no modo Editar**:
- Clique (toque) sobre uma aresta **introduz uma quina** no ponto clicado, projetado no segmento mais próximo (a geometria não muda no instante da criação; no mesmo gesto o usuário já pode arrastar). Se a aresta era automática (`quinas: null`), primeiro **materializa** os cantos da rota padrão como waypoints e então insere a nova na ordem correta ao longo da rota.
- Arrastar uma quina move o waypoint livremente; o roteador reajusta o resto (podem surgir cantos extras automáticos, que não são alças).
- **Botão direito** (toque longo) sobre uma quina **remove** o waypoint. Remover o último deixa `quinas: []`.
- Alças das quinas visíveis no modo Editar (área de toque ≥ 44 px em tela de toque, mesmo com marcador pequeno).
- Ao arrastar **um nó**, as arestas automáticas acompanham; os waypoints manuais ficam parados (o roteador se adapta). Limitação aceita.

### 5.5 Modo Visualizar: destaque e "ver mais"

Clique/toque num nó: seleciona-o, pinta seus **pré-requisitos transitivos de azul** e seus **dependentes transitivos de vermelho** (e as arestas envolvidas), esmaece o resto, e abre o popover "ver mais" (§5.6). Clicar no fundo limpa a seleção. Funções puras `ancestrais(código)`/`descendentes(código)` em `core/graph.js` (só `pre`). Além disso, pinta de **âmbar** os **co-requisitos diretos** do nó selecionado, nos dois sentidos (`coDe` e `coPor`, §3.9), e suas arestas tracejadas. O cálculo usa o grafo completo de dados (todas as disciplinas, inclusive as fora do grafo); só são pintados os nós e arestas efetivamente desenhados.

### 5.6 Popover do nó

O nó **se expande** (popover ancorado ao nó, em espaço de tela, sem escalar com o zoom); em telas estreitas (< 600 px) vira painel ancorado na parte de baixo/centro. Fecha ao clicar fora, `Esc` ou trocar de aba (sem salvar). O botão × fica ao lado do título, inclusive no seletor de contato.

- **Visualizar (somente leitura)**: nome completo, código, tipo, período, carga horária, pré-requisitos (nome + código), **co-requisitos** ("Cursar junto com:" a lista de `coDe`; e "Exigida como co-requisito por:" a de `coPor`), **ementa**, **conteúdo programático**, **guia de estudos** (se disponível), **bibliografia básica** e **bibliografia complementar** (cada um em sua seção, como texto corrido que preserva quebras de linha, com rolagem interna; a bibliografia é uma string, não lista), situação do aluno (concluída/média/VS) e, se `cargaHorariaMinima > 0`, "Exige N h concluídas" (com o total atual do aluno, `chConcluida`). Campo de texto vazio: ocultar a seção ou mostrar texto discreto (ex.: "Sem ementa disponível.").
- **Editar**: `concluída` (checkbox), `média`, `notaVs`, `dificuldade` (1/2/3/nenhuma), `cor` (paleta), botão **Remover do grafo**, **Salvar** e **Cancelar**. Salvar roda a validação de §3.4; se falhar, mostra o erro **no próprio popover** e não aplica. Salvar vira **uma** entrada do histórico (§5.10).
- **Segurança**: o conteúdo vem de JSON importável, portanto **não confiável**. Renderizar nome, ementa, conteúdo programático e bibliografias sempre como **texto** (`textContent`), nunca como HTML.

**Remover do grafo**: define `view.noGrafo = false`, descarta posição e rotas dele, e remove as arestas ligadas a ele (as entradas `pre` e os dados continuam intactos; os dados da disciplina **não** são apagados). A disciplina passa a aparecer em Editar, na seção de Optativas, de onde pode voltar ao grafo.

**Modo Editar, atalho**: cada nó mostra um **checkbox** de "concluída"; clicar nele alterna `concluida` direto (sem popover), um por vez, o que permite marcar várias em sequência. Não altera `media`.

### 5.7 Layout automático

Roda: ao importar/converter uma grade sem posições, e no botão **Reorganizar** (aba Editar; pede confirmação, descarta quinas manuais e posições, entra no histórico). No botão, o layout Oficial usa os períodos curriculares e o layout De acordo com as preferências do usuário usa as colunas calculadas pelo planejamento (NF15), sem alterar os períodos oficiais.

- **Uma coluna por `periodo`** (coluna 1 = período 1, da esquerda para a direita); `x` das colunas fixo e igual para todos os nós do período. Espaço entre colunas ≥ `4·stub`, para caber o trecho vertical da rota padrão.
- **`y` por simulação física própria** (sem lib): ordem inicial = ordem no JSON; forças de (a) **atração** de cada nó ao baricentro vertical de seus vizinhos (pré e filhos), (b) **colisão** entre quadrados da mesma coluna (sem sobreposição e com folga), (c) leve centralização em `y = 0`. Passos e amortecimento fixos. **Determinística** (sem aleatoriedade), para ser testável.
- **Co-requisitos** no mesmo período ficam em posições **verticalmente adjacentes** na coluna (atração extra entre os pares `co`), para a aresta tracejada ser curta.
- Nós já posicionados (`view` válido) ficam **fixos** quando só parte do grafo precisa de layout.
- Só obrigatórias entram no layout inicial. Optativas/eletivas entram quando o usuário as traz (§5.8, seção de Optativas em Editar), no centro da área visível ou no ponto de soltura, e as arestas dela aparecem automaticamente (rota padrão) quando os pré-requisitos já estão no grafo, assim como as arestas dos nós já presentes que a têm como pré-requisito.
- O layout não roda durante o arrasto: no modo Editar o nó se move livremente.

### 5.8 Menu inferior (abas)

- Janela com **barra de título que funciona como alça**. Recolhido: mostra **só a alça**. **Clique na alça expande; clique de novo recolhe.** A altura é redimensionável **arrastando a alça com o botão direito** (toque: **segurar e arrastar**), com altura mínima e máxima (ex.: 120 px a 60 % da tela). O menu **sobrepõe** o grafo; respeita `safe-area-inset-bottom`.
- Abas (Fase 1). **Somente Editar desvia do comportamento padrão de leitura**:

| Aba | Grafo |
|---|---|
| **Importar/Exportar** | pan/zoom; clicar num nó destaca e abre "ver mais" (§5.5) |
| **Editar** | arrastar nós, ponto de contato e quinas; clicar aresta para criar quina; popover de edição; checkbox de concluída; desfazer/refazer; Reorganizar |

- Aba **Importar/Exportar**: (1) **Grades embutidas**: lista lida de `data/matriz-json/index.json` (curso + grade, `campus` opcional no índice, agrupado em uma barra de menus por campus, dropdown flutuante e fallback Outros); escolher uma carrega-a (com confirmação se já houver grade) e preenche as ementas (§3.10). (2) **Importar arquivo**: aceita `.json` **ou** `.pdf` da Matriz Curricular do IdUFF (detectar pelo conteúdo/extensão), também por arrastar-e-soltar. PDF ⇒ conversão (§4) ⇒ ementas (§3.10) ⇒ layout ⇒ grafo aberto. Mostrar `warnings` do conversor e `ParseError` em caixa de mensagem. (3) **Exportar JSON** (download; opcional "Copiar JSON"). (4) **Limpar tudo** (com confirmação; apaga `grade:v1`). (5) **Atualizar ementas**: busca `data/ementas/` e aplica à grade carregada (§3.10), mostrando o resumo e os avisos; desabilitado sem grade. Substituir uma grade zera o histórico. Limite razoável de tamanho de arquivo (ex. 5 MB).
- No topo de **Editar**, a seção de Optativas lista as disciplinas com `noGrafo = false`, em seções **Optativas**, **Eletivas** e **Removidas do grafo** (obrigatórias que o usuário tirou). Nome, código, CH. Filtro local por substring de nome ou código, sem caixa/acentos, preservado na sessão. Trazer ao grafo: **arrastar** (mouse) para o grafo, ou **tocar** no item ("Adicionar ao grafo", que serve também no celular). Entra no histórico.
- Importar histórico escolar: PDF separado da matriz, com prévia, correspondência de currículo e uma ação desfazível sobre `student`. Dados pessoais e o PDF permanecem fora do JSON. Ver NF11.
- Planejamento em Editar: teto de CH por período e overrides locais da sessão; recomendação derivada a partir de todos os códigos, marcada com ◆ e listada. Ver NF14–NF15.

### 5.9 Estética

**Retrô, clássica: Windows 98 / Mac OS clássico (Platinum)**, aplicada à **UI inteira**, **inclusive o grafo**: cinza `#C0C0C0`, bordas chanfradas (bevel), barras de título, abas no estilo de folha de propriedades, botões com relevo, fonte pixelada ou de sistema retrô, caixas de mensagem no estilo do sistema, balões do tutorial no estilo de dica amarela. **Sem tema escuro.** A IA escolhe **uma** das duas referências e mantém coerência; sugestão: Windows 98, pois existe CSS por CDN (`98.css`, versão fixa) com janela, abas e botões prontos; fundo do grafo pode ser o verde-azulado de área de trabalho (`#008080`). Garantir contraste das arestas com o fundo (contorno escuro fino é permitido).

### 5.10 Desfazer / refazer

`Ctrl+Z` desfaz; `Ctrl+Shift+Z` refaz (também `Cmd` no macOS), exceto quando o foco está num campo de texto (aí vale o desfazer nativo). Botões equivalentes na mini-barra. **Granularidade: uma ação do usuário = uma entrada**: um arrasto inteiro (não cada `pointermove`), um "Salvar" do popover, uma remoção, um checkbox, criar/remover quina, trazer disciplina, Reorganizar, Atualizar ementas. Profundidade ≥ 100. Importar/substituir a matriz ou limpar zera o histórico; importar histórico escolar constitui uma ação desfazível sem substituir a matriz. O histórico **não** é persistido. Implementação por instantâneos do estado (a grade é pequena) ou por patches inversos: decisão livre.

### 5.11 Celular (requisito de primeira classe)

A maioria dos alunos usa só celular. Mapeamento: **botão esquerdo = toque simples; botão direito = toque longo (~500 ms, tolerância de movimento ~8 px)**; arrastar funciona igual; pinça = zoom. Alvos de toque ≥ 44 px (alças, quinas, pontos de contato, checkbox); menu inferior e popover adaptados (§5.6); sem depender de hover; sem depender de teclado.

---

## 6. Fluxos principais

1. **Primeira visita**: grafo vazio + menu na aba Importar/Exportar → usuário escolhe grade embutida ou envia PDF/JSON → grafo aparece, ajustado à tela → o app mantém Importar/Exportar e o modo de leitura.
2. **Visita seguinte**: lê `grade:v1`; se válido, abre direto no grafo.
3. **Editar**: aba Editar → mover, marcar concluídas, popover, quinas → tudo salvo automaticamente e desfazível.
4. **Backup/compartilhar**: Exportar JSON; importar o mesmo arquivo em outro dispositivo restaura **tudo** (layout e dados do aluno).
5. **PDF**: o PDF nunca sai do navegador; a conversão roda localmente.

---

## 7. Tutorial interativo

- `tutorial.html` carrega **a mesma UI** com uma flag definida em script inline **antes** do módulo principal (ex.: `window.GRADE_MODO = "tutorial"`). Balões **ancorados a elementos reais** da UI (por seletor), com tema retrô (§5.9).
- Controles: botões **← Voltar** e **Avançar →**, teclas `ArrowLeft`/`ArrowRight`, **Pular** e `Esc`, e indicador **"n/N"**. No primeiro passo, "Voltar" fica desabilitado; no último, "Avançar" vira **Concluir**. **Concluir, Pular e Esc redirecionam para `index.html`** (caminho relativo).
- Os passos são **dados** (lista de `{ alvo, texto, antes?(), links? }`), não código espalhado; adicionar um passo = adicionar um item. `antes` pode abrir o menu, trocar de aba e carregar a grade de exemplo. Cada passo deve ser **idempotente**, para "Voltar" restaurar o estado certo.
- **Não toca no estado do usuário**: persistência em memória (§3.8); nunca lê nem grava `grade:v1`.
- Começa como a primeira visita (vazio); um passo na aba Importar/Exportar **importa a grade embutida de Matemática** (de `data/matriz-json/`); os passos seguintes explicam o grafo, pan/zoom, ajustar à tela, leitura padrão, Editar (arrastar nós, checkbox, popover, quinas, ponto de contato, remover, desfazer), optativas, histórico fictício e planejamento. A UI fica **não interativa** durante o tutorial (camada sobre a página; um "recorte"/destaque do alvo é opcional).
- Balões se reposicionam em redimensionamento e quando o menu muda de altura; se o alvo estiver fora da tela, centralizar.
- A UI principal tem o ícone **`?`** na mini-barra (§5.1), que leva a `tutorial.html`.
- Lib permitida (ex.: Driver.js por CDN, versão fixa) se atender ao tema e aos controles acima; senão, implementação própria.

---

## 8. Testes (essenciais, unitários, `node --test`)

Poucos, focados em **invariantes**, sobre `core/` (sem DOM, sem CDN, sem PDF real):

1. **`validarGrade`**: aceita o exemplo de §3.1; erro fatal para `pre` ou `co` inexistente, auto-referência, ciclo em `pre`, mesmo código em `pre` e `co`, `co` incompatível com `pre` (e **aceita** `co` mútuo e ciclos em `co`), `tipo` inválido, `periodo` incoerente, `cargaHorariaMinima` ausente, negativa ou não inteira, JSON no formato antigo (`prerequisitos`, ou `descricao`/`bibliografia` no lugar dos quatro campos de texto), `ementa`/`conteudo`/`bibBasica`/`bibComp` ausente ou de tipo errado (inclusive `bibBasica` como lista); campo desconhecido é descartado; `student` inválido ⇒ grade importada **sem** nenhum `student` + descarte registrado; `view` inválido ⇒ `view` daquela disciplina descartado.
2. **Normalização/serialização**: *round-trip* (`serializar(validar(x))` estável e idempotente); ordem canônica de chaves; defaults completos em todas as disciplinas.
3. **`aluno.js`**: cada regra de §3.4 (aceita/rejeita), com as constantes importadas (não repetir números no teste).
4. **`graph.js`**: `ancestrais`/`descendentes` transitivos (inclui diamante), detecção de ciclo; `coDe`/`coPor`; **`disponiveis`** (pré concluído; `co` não concluído mas disponível ⇒ disponível; `co` cujo parceiro não é disponível ⇒ indisponível; co mútuo; cadeia de `co`; `co` já concluído; CH mínima atingida exatamente, não atingida, e que `cursando` não conta); `chConcluida`; **`fechamentoCo`** (selecionar puxa o parceiro; remover o parceiro remove quem depende dele; seleção válida).
5. **`rota.js`**: propriedade (muitas entradas pseudo-aleatórias com semente fixa): I1–I3 sempre; rota padrão E→W é o "meio-vertical-meio" esperado (cantos em `x` = ponto médio); acúmulo de *n* arestas na face gera *n* pontos distintos e simétricos em torno do centro; arrastar/remover/inserir quina preserva as invariantes; encaixe do ponto de contato na face mais próxima.
6. **`layout.js`**: nós do mesmo período com o mesmo `x`; nenhuma sobreposição; **determinístico** (duas execuções, mesmo resultado); nós fixos não se movem; pares `co` do mesmo período ficam adjacentes.
7. **`historico.js`**: desfazer/refazer, ação nova invalida o "refazer", limite de profundidade.
8. **`estado.js`** com adaptador de persistência falso: carregar válido abre; carregar inválido deixa vazio sem apagar; falha de escrita não derruba.
9. **`viewport.js`**: tela↔mundo (ida e volta), zoom mantém o ponto sob o cursor, "ajustar à tela" respeita a altura do menu.
10. **`iduff.js`** (partes puras): extrair cabeçalho de um texto de exemplo (curso/ênfase/currículo/previsto/máximo), regra do nome do curso, mapeamento de tipo (`OB/O/ON/EL/AC/outros`), `CHPre-Req` vazio ⇒ `0`, `titleCase`.
11. **Paleta**: toda cor da paleta tem contraste ≥ 4,5:1 com o texto calculado.
12. **`ementas.js`** (§3.10), com fixtures em strings (sem ler arquivo): `parseCsv` (aspas, `""`, vírgula e quebra de linha dentro de campo, CRLF, BOM, sem newline final; aspas não fechadas ⇒ erro); `limpar` (NFC, colapso de espaços, placeholders `… NÃO INFORMAD[AO]` ⇒ `""`, outros textos preservados); `lerEmentas` (coluna faltando, nº de colunas errado, código vazio e `U+FFFD` ⇒ erro; código repetido igual ⇒ ok, diferente ⇒ erro); `aplicarEmentas` (sobrescreve quem tem linha, mantém quem não tem, **não muta** a entrada, idempotente, aviso de carga horária divergente, `resumo`/`sem`/`total`); e que o módulo **roda sem nenhum global de Node ou DOM** (executar o código num `vm` isolado).

---

## 9. Fora do escopo desta entrega (para orientar o desenho)

### 9.1 Fase 2 — Busca
Aba que pesquisa por nome ou código (sem acento, sem diferenciar maiúsculas), **pinta de verde** os resultados no grafo e lista os resultados; tocar num resultado centraliza o grafo nele.

### 9.2 Fase 2 — Semestre
Seleção das matérias do próximo semestre. Mostra/permite selecionar **apenas disciplinas disponíveis** (`disponiveis`, §3.9: pré-requisitos concluídos e co-requisitos concluídos ou também disponíveis, e carga horária mínima atingida). Disciplina indisponível por carga horária mostra o motivo ("exige 1600 h concluídas; você tem 1230 h"). **Selecionar uma disciplina seleciona junto os seus co-requisitos não concluídos; desselecionar um co-requisito desseleciona quem o exige** (`fechamentoCo`), com **aviso** do que foi adicionado/removido automaticamente. Seleção = `student.cursando = true`. Contador de **horas totais** selecionadas. **Avisos** (não bloqueio) para total < **180 h** ou > **360 h** (valores do autor, "se não me engano"; ficam em constantes, a confirmar no regulamento).

### 9.3 Fase 3 — Previsão (parte implementada na etapa 15)
O algoritmo de NF14–NF15 de `15-more-updates.md` ordena por nº de descendentes transitivos de `pre`, exclui concluídas, respeita disponibilidade, co-requisitos e CH mínima cumulativa, e usa seleção gulosa dentro do teto. Repetir a seleção a cada período futuro simulando conclusões apenas após o fechamento do período. Reorganizar usa colunas derivadas, sem mudar `periodo`, e não modifica `student.cursando` nem as conclusões reais. Todos os códigos entram na simulação, inclusive optativas ocultas; não é cálculo de integralização. A aba Semestre segue fora desta etapa.

---

## 10. Critérios de aceite da Fase 1

- Abrir sem dados mostra grafo vazio e menu; escolher "Matemática" nas grades embutidas desenha o grafo em colunas por período, com arestas H/V de quinas de 90°, ajustado à tela.
- Enviar um dos PDFs de `data/matriz-pdf/` produz um JSON do novo schema (com optativas), valida, e abre o grafo.
- Recarregar a página restaura exatamente o último estado, incluindo posições, quinas, faces e dados do aluno; exportar e reimportar o JSON reproduz o mesmo estado.
- No modo Editar: mover nós; criar, arrastar e remover quinas (botão direito/toque longo); trocar a face de um ponto de contato; marcar concluída pelo checkbox; editar média/VS/dificuldade/cor com validação no "Salvar"; remover nó (vai para Optativas em Editar e volta); `Ctrl+Z`/`Ctrl+Shift+Z` e os botões.
- No modo Visualizar: clicar num nó destaca pré-requisitos (azul) e dependentes (vermelho) e mostra ementa, conteúdo programático e bibliografias (quando existirem).
- Tudo acima funciona no celular com toque.
- `tutorial.html` percorre o fluxo com botões e setas do teclado, não altera o `localStorage` do usuário e termina em `index.html`.
- `npm test` (ou `node --test tests/`) passa, sem dependências instaladas.
- Escolher uma grade embutida (ou converter um PDF) preenche ementa, conteúdo e bibliografias das disciplinas que têm linha em `data/ementas/`, e isso aparece no popover do modo Visualizar. Sem rede, ou com `.xls` inválido, aparece um aviso e a grade **abre mesmo assim**. **Atualizar ementas** é idempotente e entra no histórico.
- Nada no site depende de rede além do pdf.js (e libs opcionais) por CDN com versão fixa.

---

## 11. Pontos que o autor ainda confirmará

- Regras exatas de média/VS e limites de CH do semestre (constantes provisórias em §3.4 e §9.2).
- **Satisfação de co-requisito** (§3.9): implementei "B concluída **ou** cursada junto". Se a regra do autor for estritamente "sempre junto", basta trocar a condição em `disponiveis`/`fechamentoCo`.
- **O que conta em `cargaHorariaMinima`** (§3.9): interpretei CHPre-Req como horas já concluídas somando obrigatórias, optativas e eletivas **presentes no JSON**. Atividades complementares (`AC`) não estão no JSON e **não somam**, o que pode subestimar o total do aluno. Se o IdUFF as contar, é preciso decidir como o aluno informa as horas de AC (campo novo; não incluído).
- **Texto das ementas** (§3.10): vem do IdUFF em caixa alta, sem vírgulas nem hífens, às vezes sem acentos; hoje é exibido como está. Se o autor quiser limpar ou normalizar, é decisão dele.
- **Quando aplicar as ementas** (§3.10): decidi aplicar ao carregar grade embutida, ao converter PDF e sob demanda (botão); não ao importar `.json` nem ao restaurar do `localStorage`. Se o autor preferir aplicar sempre, basta mudar os pontos de chamada.
- Refinamento do layout e do desvio de arestas coincidentes (§5.4, §5.7).
- Escolha final de referência estética (Windows 98 ou Platinum, §5.9).
