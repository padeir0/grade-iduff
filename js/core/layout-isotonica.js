// core/layout-isotonica.js
// Empilhamento 1D de uma coluna do layout (spec §5.7): dado onde cada bloco
// "gostaria" de ficar, devolve onde ele pode ficar sem sobreposição, mexendo o
// menos possível (mínimos quadrados ponderados).
//
// ES module sem imports, sem DOM e sem APIs de Node.
//
// Por que um solver exato e não "empurrar um pouco a cada passo": o layout
// repete esta operação dezenas de vezes por coluna. Empurrar pares sobrepostos
// um de cada vez depende da ordem das varreduras, treme de um passo para o
// outro e não garante que no fim ninguém se sobreponha. Aqui o problema é
// convexo (distância mínima entre vizinhos da pilha, ordem fixa) e tem solução
// única, que o algoritmo PAV (pool adjacent violators) acha numa varredura
// linear. Isso dá ao layout duas coisas que a spec pede: determinismo exato e
// garantia de "sem sobreposição" por construção, não por sorte.
//
// Por que a ordem é fixa: a spec manda a ordem inicial ser a do JSON, e numa
// coluna uma colisão não deixa um nó passar por cima do outro. Então a ordem
// do JSON vale do começo ao fim, e só a posição vertical muda.
//
// Itens fixos: os nós já posicionados que atravessam a coluna são obstáculos.
// Eles entram na cadeia como itens de peso infinito ("pinados"): quando um bloco
// livre os alcança, é ele quem cede. O chamador decide, antes, entre quais fixos
// cada bloco livre fica (ver `layout.js`); aqui a ordem já vem pronta.

// Tolerância para decidir que duas posições "se violam". Sem ela, o erro de
// arredondamento de uma soma faria dois blocos encostados parecerem sobrepostos
// e eles seriam fundidos à toa.
const EPS = 1e-9;

// `itens`: lista na ordem da pilha, de cima (y menor) para baixo. Cada item é
// `{ tamanho, alvo, peso, fixo }`:
//   - `tamanho`: quantos "quadrados de passo" o item ocupa (um nó = 1; um bloco
//     de 2 nós `co` = 2);
//   - `alvo`: o centro onde ele gostaria de ficar;
//   - `peso`: o quanto custa afastá-lo do alvo (ignorado se `fixo`);
//   - `fixo`: não se move.
// `passo`: distância mínima entre os centros de dois itens de tamanho 1, isto é,
// lado do quadrado + folga. Entre itens de tamanhos a e b a distância mínima é
// `passo * (a + b) / 2`: cada item ocupa `tamanho * passo` centrado no seu centro.
//
// Devolve os centros, na mesma ordem. Os itens fixos voltam exatamente em
// `alvo`.
//
// Por que a troca de variável: com o deslocamento acumulado S_i (soma das
// distâncias mínimas até o item i), "c_{i+1} - c_i >= distância mínima" vira
// "u_{i+1} >= u_i" para u_i = c_i - S_i. O problema fica uma regressão
// isotônica comum, que o PAV resolve fundindo vizinhos que violam a ordem.
//
// Se dois fixos tentarem se fundir (estão mais perto do que o passo permite),
// não há solução que respeite os dois: a fusão é recusada e eles ficam onde
// estão. Os blocos livres entre eles já foram afastados pelo chamador (esse vão
// tem capacidade zero), então isso só acontece com fixos sobrepostos de origem.
export function isotonicaComFixos(itens, passo) {
  const n = itens.length;
  const desloc = new Array(n);
  let acumulado = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) acumulado += (passo * (itens[i - 1].tamanho + itens[i].tamanho)) / 2;
    desloc[i] = acumulado;
  }

  // Cada aglomerado guarda um valor único (em u) para os itens `ini..fim`.
  // `peso` é a soma dos pesos (só vale se não houver fixo dentro).
  const pilha = [];
  for (let i = 0; i < n; i++) {
    const item = itens[i];
    pilha.push({
      ini: i,
      fim: i,
      valor: item.alvo - desloc[i],
      peso: item.fixo ? 0 : item.peso,
      fixo: item.fixo === true,
    });
    while (pilha.length >= 2) {
      const b = pilha[pilha.length - 1];
      const a = pilha[pilha.length - 2];
      if (b.valor >= a.valor - EPS) break;
      if (a.fixo && b.fixo) break; // fixos sobrepostos de origem: ver acima
      pilha.pop();
      pilha.pop();
      pilha.push(fundir(a, b));
    }
  }

  const centros = new Array(n);
  for (const aglomerado of pilha) {
    for (let i = aglomerado.ini; i <= aglomerado.fim; i++) {
      // Fixo devolve o alvo original, sem passar pela ida e volta u <-> c, que
      // pode errar na última casa e fazer o fixo "se mexer" de leve.
      centros[i] = itens[i].fixo ? itens[i].alvo : aglomerado.valor + desloc[i];
    }
  }
  return centros;
}

// Junta dois aglomerados vizinhos. Sem fixo, o valor é a média ponderada, que
// é o que minimiza o erro quadrado do grupo inteiro. Com fixo, o valor é o do
// fixo: ele não cede, então o grupo todo se acomoda a ele.
function fundir(a, b) {
  const fixo = a.fixo || b.fixo;
  let valor;
  let peso;
  if (fixo) {
    valor = a.fixo ? a.valor : b.valor;
    peso = 0;
  } else {
    peso = a.peso + b.peso;
    valor = (a.peso * a.valor + b.peso * b.valor) / peso;
  }
  return { ini: a.ini, fim: b.fim, valor, peso, fixo };
}
