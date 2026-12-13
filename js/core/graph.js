// core/graph.js
// Semântica de pré-requisitos, co-requisitos e carga horária mínima (spec §3.9).
//
// ES module sem imports, sem DOM e sem APIs de Node.
//
// Por que funções puras e sem estado: a grade é o único estado do app (spec §3).
// Um objeto com índices guardados precisaria ser reconstruído a cada edição, e
// esquecer de fazê-lo daria respostas velhas. Aqui cada chamada lê a grade que
// recebe. Recalcular índices custa pouco em grades de dezenas de disciplinas.
//
// Entrada: `grade.disciplinas` é um objeto `código → disciplina`, do qual só se
// lê `pre`, `co`, `cargaHoraria`, `cargaHorariaMinima` e `student.concluida`.
//
// Por que o módulo é tolerante em vez de lançar erro: quem rejeita uma grade
// ruim é o `validarGrade`, que usa `encontrarCicloPre`, `coIncompativeis` e
// `encontrarCicloMisto` daqui. Essas funções precisam rodar justamente sobre
// grades erradas. Por isso referência a código inexistente é ignorada, campo
// ausente vale "vazio" ou zero, e nenhuma função entra em laço com um ciclo.

// ---------- leitura da grade ----------

// `Object.hasOwn` em vez de `disciplinas[codigo] !== undefined`: os códigos vêm
// de um JSON não confiável, e um "constructor" ou "toString" acharia uma
// propriedade herdada de Object.prototype.
const existe = (codigo, disciplinas) => Object.hasOwn(disciplinas, codigo);

// Só `concluida === true` conta. `cursando` não vale em lugar nenhum, porque a
// disciplina em curso ainda pode ser reprovada.
const concluida = (codigo, disciplinas) =>
  existe(codigo, disciplinas) && disciplinas[codigo].student?.concluida === true;

// Ponto único de leitura de `pre` e `co`. Filtrar os inexistentes aqui evita que
// cada algoritmo tenha que lembrar disso.
function requisitos(codigo, campo, disciplinas) {
  if (!existe(codigo, disciplinas)) return [];
  return (disciplinas[codigo][campo] ?? []).filter((c) => existe(c, disciplinas));
}

// A grade guarda as arestas só do lado de quem exige. Perguntar "quem exige X?"
// pede o índice invertido, montado de uma vez para não varrer a grade inteira a
// cada passo de uma busca.
function inverso(campo, disciplinas) {
  const mapa = new Map(Object.keys(disciplinas).map((codigo) => [codigo, []]));
  for (const codigo of mapa.keys()) {
    for (const requisito of requisitos(codigo, campo, disciplinas)) {
      mapa.get(requisito).push(codigo);
    }
  }
  return mapa;
}

// A regra "co satisfeito = concluída ou cursada junto" mora só aqui. A spec §11
// avisa que o autor ainda vai confirmá-la: se virar "sempre junto", a troca é
// nesta função.
const coSatisfeito = (codigo, conjunto, disciplinas) =>
  concluida(codigo, disciplinas) || conjunto.has(codigo);

// ---------- dependências (só `pre`) ----------

// Busca em largura. O próprio Set serve de fila, porque a iteração de um Set
// visita também o que é inserido durante o laço, na ordem de inserção. Isso dá
// de graça uma ordem determinística e proteção contra ciclos (nada entra duas
// vezes). A origem sai no fim: ninguém é ancestral de si mesmo, nem num ciclo.
function alcancaveis(origem, vizinhos) {
  const vistos = new Set([origem]);
  for (const codigo of vistos) {
    for (const vizinho of vizinhos(codigo)) vistos.add(vizinho);
  }
  vistos.delete(origem);
  return vistos;
}

// Tudo o que precisa estar concluído, direta ou indiretamente, antes de
// `codigo`. `co` fica de fora de propósito: é restrição de mesmo semestre, não
// de ordem (spec §3.9).
export function ancestrais(codigo, grade) {
  const { disciplinas } = grade;
  return alcancaveis(codigo, (c) => requisitos(c, "pre", disciplinas));
}

// Tudo o que `codigo` trava, direta ou indiretamente.
export function descendentes(codigo, grade) {
  const exigidaPor = inverso("pre", grade.disciplinas);
  return alcancaveis(codigo, (c) => exigidaPor.get(c) ?? []);
}

// ---------- co-requisitos diretos ----------

// As duas direções são separadas porque `co` é dirigido (o laboratório declara a
// teoria, e não o contrário) e o popover mostra cada lado com um rótulo. Não são
// transitivas: o modo Visualizar pinta só os co diretos (spec §5.5).

// Os co-requisitos que `codigo` declara.
export function coDe(codigo, grade) {
  return new Set(requisitos(codigo, "co", grade.disciplinas));
}

// As disciplinas que declaram `codigo` como co-requisito.
export function coPor(codigo, grade) {
  return new Set(inverso("co", grade.disciplinas).get(codigo) ?? []);
}

// ---------- disponibilidade ----------

// Horas já concluídas. Soma todo tipo de disciplina, desenhada no grafo ou não:
// `view.noGrafo` é apresentação e não muda o que o aluno cursou.
export function chConcluida(grade) {
  const { disciplinas } = grade;
  return Object.keys(disciplinas)
    .filter((codigo) => concluida(codigo, disciplinas))
    .reduce((soma, codigo) => soma + (disciplinas[codigo].cargaHoraria ?? 0), 0);
}

// Remove de `conjunto` (alterando-o) quem tem co-requisito não satisfeito, até
// estabilizar. Usa uma fila porque uma remoção só pode afetar quem declara a
// disciplina removida: basta reexaminar essas, não o conjunto todo.
function eliminarSemCo(conjunto, disciplinas) {
  const exigidaPor = inverso("co", disciplinas);
  const fila = [...conjunto];
  for (let i = 0; i < fila.length; i++) { // a fila cresce durante o laço
    const codigo = fila[i];
    if (!conjunto.has(codigo)) continue;
    const ok = requisitos(codigo, "co", disciplinas)
      .every((co) => coSatisfeito(co, conjunto, disciplinas));
    if (ok) continue;
    conjunto.delete(codigo);
    fila.push(...exigidaPor.get(codigo));
  }
}

// O maior conjunto de disciplinas não concluídas que podem ser cursadas no
// próximo semestre.
//
// Por que eliminar em vez de acrescentar: com co mútuo, A só entra se B já
// entrou e vice-versa, e um algoritmo que parte do vazio nunca aceitaria o par.
// Partindo de todos os candidatos e removendo só quem comprovadamente viola a
// regra, o par sobrevive junto, ou cai junto se um deles estiver bloqueado.
//
// `pre` e carga horária dependem só do que já está concluído, que não muda
// durante o cálculo, então são filtrados uma vez, no começo. Apenas `co`
// depende do próprio conjunto.
export function disponiveis(grade) {
  const { disciplinas } = grade;
  const horas = chConcluida(grade);
  const conjunto = new Set(Object.keys(disciplinas).filter((codigo) =>
    !concluida(codigo, disciplinas) // `cursando` continua candidata (dá para desmarcar)
    && requisitos(codigo, "pre", disciplinas).every((p) => concluida(p, disciplinas))
    && (disciplinas[codigo].cargaHorariaMinima ?? 0) <= horas));
  eliminarSemCo(conjunto, disciplinas);
  return conjunto;
}

// ---------- seleção do semestre ----------

// Uma seleção só trata do que ainda será cursado. Códigos concluídos ou
// desconhecidos (restos de um estado antigo, por exemplo) são ignorados.
const pendentes = (selecao, disciplinas) => new Set([...selecao].filter((codigo) =>
  existe(codigo, disciplinas) && !concluida(codigo, disciplinas)));

// Todo co-requisito de tudo o que está selecionado está satisfeito? Não olha
// `pre` nem carga horária: isso é papel de `disponiveis`.
export function selecaoValida(selecao, grade) {
  const { disciplinas } = grade;
  const conjunto = pendentes(selecao, disciplinas);
  return [...conjunto].every((codigo) =>
    requisitos(codigo, "co", disciplinas)
      .every((co) => coSatisfeito(co, conjunto, disciplinas)));
}

// Torna a seleção válida depois que o usuário marcou ou desmarcou `mudanca`:
// `{ adicionou: código }` ou `{ removeu: código }`.
//
// Por que `mudanca` é necessária: "A selecionada sem o co B" pode ser corrigida
// trazendo B ou tirando A, e só a intenção do usuário decide qual dos dois.
//
// `selecao` pode ser a de antes ou a de depois do clique: o código clicado é
// incluído ou excluído aqui de qualquer forma, o que tira da UI essa armadilha.
//
// Devolve Sets novos `{ selecao, adicionadas, removidas }`. Os dois últimos
// trazem só os efeitos colaterais, sem o código clicado, que é o que a UI
// precisa avisar. Desmarcar A não tira o co B que ela puxou: B sozinha é válida,
// e lembrar que "entrou automaticamente" exigiria um estado que não existe aqui.
//
// Lança TypeError para `mudanca` malformada. A tolerância do módulo é com os
// dados da grade; isto seria erro de programação, e calar o esconderia.
export function fechamentoCo(selecao, grade, mudanca) {
  const { disciplinas } = grade;
  const { adicionou, removeu } = mudanca ?? {};
  if ((adicionou === undefined) === (removeu === undefined)) {
    throw new TypeError("mudanca deve ter exatamente um de `adicionou` ou `removeu`");
  }

  const base = pendentes(selecao, disciplinas);
  let resultado;
  if (adicionou !== undefined) {
    for (const codigo of pendentes([adicionou], disciplinas)) base.add(codigo);
    resultado = new Set(base);
    // Puxa os co que faltam. Os recém-inseridos também são visitados por este
    // laço, o que resolve cadeias e termina em co mútuo.
    for (const codigo of resultado) {
      for (const co of requisitos(codigo, "co", disciplinas)) {
        if (!coSatisfeito(co, resultado, disciplinas)) resultado.add(co);
      }
    }
  } else {
    base.delete(removeu);
    resultado = new Set(base);
    eliminarSemCo(resultado, disciplinas);
  }

  return {
    selecao: resultado,
    adicionadas: new Set([...resultado].filter((c) => !base.has(c))),
    removidas: new Set([...base].filter((c) => !resultado.has(c))),
  };
}

// ---------- detecção de grade impossível (para o `validarGrade`) ----------

// Devolve um ciclo de `pre`, como `[A, B, C, A]` (cada um exige o seguinte), ou
// `null`. Um só basta: a mensagem fatal precisa mostrar um problema concreto, e
// listar todos os ciclos de um grafo pode explodir em tamanho. A ordem das
// chaves da grade torna a escolha determinística.
//
// Busca em profundidade com pilha explícita, e não recursiva: a função roda
// sobre JSON importado, antes de qualquer validação, e uma cadeia de milhares de
// disciplinas estouraria a pilha de chamadas.
export function encontrarCicloPre(grade) {
  const { disciplinas } = grade;
  const prontos = new Set(); // já explorados por inteiro: não levam a ciclo

  for (const raiz of Object.keys(disciplinas)) {
    if (prontos.has(raiz)) continue;
    const caminho = [];             // da raiz até o nó atual
    const posicao = new Map();      // código → índice em `caminho`
    const pilha = [];               // um iterador de `pre` por nó do caminho
    const entrar = (codigo) => {
      posicao.set(codigo, caminho.length);
      caminho.push(codigo);
      pilha.push(requisitos(codigo, "pre", disciplinas).values());
    };

    entrar(raiz);
    while (pilha.length > 0) {
      const { value: proximo, done } = pilha[pilha.length - 1].next();
      if (done) {
        pilha.pop();
        const codigo = caminho.pop();
        posicao.delete(codigo);
        prontos.add(codigo);
      } else if (posicao.has(proximo)) { // voltou a um nó do caminho: ciclo
        return [...caminho.slice(posicao.get(proximo)), proximo];
      } else if (!prontos.has(proximo)) {
        entrar(proximo);
      }
    }
  }
  return null;
}

// A cadeia de `pre` mais curta de `de` até `ate` (cada um exige o seguinte), ou
// `null`. Em largura justamente para a mensagem de erro sair a mais curta.
function caminhoPre(de, ate, disciplinas) {
  const veioDe = new Map([[de, null]]);
  for (const codigo of veioDe.keys()) { // o Map também cresce durante o laço
    for (const anterior of requisitos(codigo, "pre", disciplinas)) {
      if (veioDe.has(anterior)) continue;
      veioDe.set(anterior, codigo);
      if (anterior !== ate) continue;
      const caminho = [];
      for (let c = ate; c !== null; c = veioDe.get(c)) caminho.unshift(c);
      return caminho;
    }
  }
  return null;
}

// Co-requisitos impossíveis (spec §3.6): A declara `co` B, mas A é pré-requisito,
// direto ou indireto, de B. Devolve todos os casos como `{ a, b, caminho }`, com
// `caminho` indo de B até A. Todos de uma vez, porque são poucos e assim o autor
// do JSON os corrige numa só passada.
//
// Só a regra da spec, sobre o `co` direto: B ser ancestral de A é redundante,
// mas legítimo.
export function coIncompativeis(grade) {
  const { disciplinas } = grade;
  const casos = [];
  for (const a of Object.keys(disciplinas)) {
    for (const b of coDe(a, grade)) {
      const caminho = caminhoPre(b, a, disciplinas);
      if (caminho) casos.push({ a, b, caminho });
    }
  }
  return casos;
}

// ---------- ciclo misto (pre + co): a regra geral da grade impossível ----------

// Os dois detectores acima cobrem os casos que a spec nomeia, mas há um terceiro:
// A co B, B co C, C pre A. Não há ciclo só de `pre` e nenhum `co` direto bate com
// um ancestral, e mesmo assim A, B e C jamais ficam disponíveis (Apêndice A.5 do
// plano; conferido rodando `disponiveis`).
//
// A regra geral sai de ver `pre` e `co` como desigualdades entre semestres. Se
// A.pre ∋ B, B precisa vir num semestre ESTRITAMENTE anterior ao de A. Se
// A.co ∋ B, B precisa vir no MESMO semestre ou antes. As duas desigualdades,
// juntas, têm solução se, e somente se, nenhum ciclo do grafo `pre ∪ co` contém
// uma aresta `pre`: dar a volta num ciclo faria um semestre ser estritamente
// menor que ele mesmo. Ciclo só de `co` (co mútuo, por exemplo) é legítimo,
// porque `≤` volta ao ponto de partida sem contradição.
//
// Isto contém as outras duas regras (ciclo em `pre` é um ciclo com arestas `pre`;
// "A co B com A ancestral de B" é um ciclo com um `co` e uma cadeia de `pre`),
// que continuam existindo porque dão mensagens mais específicas.

// Componentes fortemente conexos (Tarjan), com pilha explícita pelo mesmo motivo
// de `encontrarCicloPre`: a função roda sobre JSON importado e uma cadeia de
// milhares de disciplinas estouraria a pilha de chamadas. Devolve um Map
// código → número do componente; dois códigos com o mesmo número estão num
// ciclo comum. `saidas` mapeia código → lista de arestas `{ de, para, tipo }`.
function componentesConexos(codigos, saidas) {
  const indice = new Map();     // ordem de descoberta
  const baixo = new Map();      // menor índice alcançável pelo que está abaixo
  const pilha = [];             // nós descobertos e ainda sem componente
  const naPilha = new Set();
  const componente = new Map();
  let proximoIndice = 0;
  let proximoComponente = 0;

  const descobrir = (codigo) => {
    indice.set(codigo, proximoIndice);
    baixo.set(codigo, proximoIndice);
    proximoIndice++;
    pilha.push(codigo);
    naPilha.add(codigo);
  };

  for (const raiz of codigos) {
    if (indice.has(raiz)) continue;
    descobrir(raiz);
    const chamadas = [[raiz, 0]]; // [nó, posição da próxima aresta a seguir]
    while (chamadas.length > 0) {
      const quadro = chamadas[chamadas.length - 1];
      const [v] = quadro;
      const arestas = saidas.get(v);
      if (quadro[1] < arestas.length) {
        const w = arestas[quadro[1]++].para;
        if (!indice.has(w)) {
          descobrir(w);
          chamadas.push([w, 0]);
        } else if (naPilha.has(w)) {
          baixo.set(v, Math.min(baixo.get(v), indice.get(w)));
        }
        continue;
      }
      // Acabaram as arestas de v: devolve o `baixo` ao pai e, se v é a raiz de
      // um componente, tira o componente inteiro da pilha.
      chamadas.pop();
      if (chamadas.length > 0) {
        const pai = chamadas[chamadas.length - 1][0];
        baixo.set(pai, Math.min(baixo.get(pai), baixo.get(v)));
      }
      if (baixo.get(v) !== indice.get(v)) continue;
      let w;
      do {
        w = pilha.pop();
        naPilha.delete(w);
        componente.set(w, proximoComponente);
      } while (w !== v);
      proximoComponente++;
    }
  }
  return componente;
}

// O caminho mais curto, como lista de arestas, de `de` até `ate` (lista vazia se
// forem o mesmo nó), ou `null`. Em largura para a mensagem sair a mais curta.
function caminhoMisto(de, ate, saidas) {
  if (de === ate) return [];
  const chegouPor = new Map([[de, null]]); // código → aresta que levou a ele
  for (const codigo of chegouPor.keys()) { // o Map também cresce durante o laço
    for (const aresta of saidas.get(codigo)) {
      if (chegouPor.has(aresta.para)) continue;
      chegouPor.set(aresta.para, aresta);
      if (aresta.para !== ate) continue;
      const caminho = [];
      for (let a = aresta; a !== null; a = chegouPor.get(a.de)) caminho.unshift(a);
      return caminho;
    }
  }
  return null;
}

// Devolve um ciclo impossível, como lista de arestas `{ de, para, tipo }` em
// ordem (o `para` de cada uma é o `de` da seguinte, e a última volta à primeira),
// ou `null` se a grade for realizável. `tipo` é "pre" ou "co", e `de` é quem
// declara o requisito sobre `para`. O ciclo sempre tem ao menos uma aresta "pre".
//
// Por que componentes conexos em vez de uma busca por ciclo: a pergunta é "alguma
// aresta `pre` fecha um ciclo?", e uma aresta u→v fecha ciclo se, e somente se,
// u e v estão no mesmo componente. Isso custa uma passada linear no grafo todo.
// Testar a alcançabilidade de v até u para cada aresta `pre` custaria uma busca
// por aresta, o que explode em arquivos grandes e mal-intencionados.
//
// Só um ciclo é devolvido (o da primeira aresta `pre` problemática, na ordem das
// chaves da grade, completado pelo caminho mais curto de volta), pelo mesmo
// motivo de `encontrarCicloPre`: a mensagem fatal precisa de um caso concreto, e
// a ordem das chaves torna a escolha determinística.
export function encontrarCicloMisto(grade) {
  const { disciplinas } = grade;
  const codigos = Object.keys(disciplinas);
  const saidas = new Map(codigos.map((de) => [de, [
    ...requisitos(de, "pre", disciplinas).map((para) => ({ de, para, tipo: "pre" })),
    ...requisitos(de, "co", disciplinas).map((para) => ({ de, para, tipo: "co" })),
  ]]));
  const componente = componentesConexos(codigos, saidas);

  for (const de of codigos) {
    for (const aresta of saidas.get(de)) {
      if (aresta.tipo !== "pre") continue;
      if (componente.get(aresta.de) !== componente.get(aresta.para)) continue;
      // Mesmo componente: existe caminho de `para` de volta a `de`.
      return [aresta, ...caminhoMisto(aresta.para, aresta.de, saidas)];
    }
  }
  return null;
}
