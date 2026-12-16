// core/historico.js
// Pilhas de desfazer/refazer, puras (spec §5.10). Interno do `estado.js`: a UI só
// fala com a API do `estado`.
//
// ES module, sem DOM e sem APIs de Node. Não sabe o que é uma grade: guarda
// "instantâneos" opacos e rótulos.
//
// Modelo. Uma ação do usuário = uma entrada. Cada entrada é `{ rotulo, grade }`:
//   - na pilha de DESFAZER, `grade` é o estado ANTES da ação;
//   - na pilha de REFAZER, `grade` é o estado DEPOIS da ação.
// Assim desfazer e refazer são simétricos: tira a entrada de uma pilha, põe na
// outra o estado que estava valendo (`atual`) e devolve o estado da entrada.
//
// Por que instantâneos e não patches inversos (decisão do plan, Etapa 7): a grade
// é pequena (≈100 KB), instantâneo é trivial de acertar e, com a cópia que
// compartilha strings (`estado-copia.js`), cada um custa pouco. Patches
// precisariam de um formato de diferença e de prova de que `inverso(aplicar(x)) = x`.
//
// Por que o histórico não copia nada: quem o usa (o `estado`) entrega objetos que
// ninguém mais altera (congelados, ou por convenção). Copiar de novo dobraria o
// custo sem ganho.

// Cria um histórico com no máximo `profundidade` ações desfazíveis. Quando uma
// ação nova estoura o limite, a entrada MAIS ANTIGA é descartada: perder o
// começo da sessão é melhor que recusar a ação nova.
//
// `profundidade` aceita qualquer inteiro >= 1 (a spec pede >= 100 para o app,
// mas o teste precisa de limites pequenos para exercitar o descarte). `RangeError`
// se não for.
export function criarHistorico(profundidade = 100) {
  if (!Number.isInteger(profundidade) || profundidade < 1) {
    throw new RangeError(`profundidade deve ser um inteiro >= 1, veio ${String(profundidade)}`);
  }
  let desfazer = []; // entradas { rotulo, grade antes }, a mais recente por último
  let refazer = [];  // entradas { rotulo, grade depois }, a próxima a refazer por último

  const topo = (pilha) => (pilha.length > 0 ? pilha[pilha.length - 1] : null);

  return {
    // Registra uma ação já concluída. `anterior` é o estado ANTES dela. Ação nova
    // invalida o "refazer": o futuro alternativo deixou de existir (se não, refazer
    // reaplicaria algo que não leva mais ao estado atual).
    registrar(rotulo, anterior) {
      desfazer.push({ rotulo, grade: anterior });
      if (desfazer.length > profundidade) desfazer.shift();
      refazer = [];
    },

    // `atual` é o estado que vale agora (vai para a pilha de refazer). Devolve
    // `{ rotulo, grade }` com o estado de ANTES da ação, ou `null` sem nada a desfazer.
    desfazer(atual) {
      const entrada = desfazer.pop();
      if (!entrada) return null;
      refazer.push({ rotulo: entrada.rotulo, grade: atual });
      return { rotulo: entrada.rotulo, grade: entrada.grade };
    },

    // Espelho de `desfazer`: devolve o estado de DEPOIS da ação desfeita.
    refazer(atual) {
      const entrada = refazer.pop();
      if (!entrada) return null;
      desfazer.push({ rotulo: entrada.rotulo, grade: atual });
      return { rotulo: entrada.rotulo, grade: entrada.grade };
    },

    // Importar/limpar zera o histórico (spec §5.10): os instantâneos pertencem à
    // grade anterior e desfazer "voltaria" para um curso que não está mais aberto.
    zerar() {
      desfazer = [];
      refazer = [];
    },

    get podeDesfazer() { return desfazer.length > 0; },
    get podeRefazer() { return refazer.length > 0; },
    get rotuloDesfazer() { return topo(desfazer)?.rotulo ?? null; },
    get rotuloRefazer() { return topo(refazer)?.rotulo ?? null; },
    get tamanhoDesfazer() { return desfazer.length; },
    get tamanhoRefazer() { return refazer.length; },
    get profundidade() { return profundidade; },
  };
}
