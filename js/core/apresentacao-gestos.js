// core/apresentacao-gestos.js
// A máquina de estados dos ponteiros do grafo (spec §5.2, §5.11): quem manda no
// gesto, quando um toque vira clique, arrasto ou pinça. Só a LÓGICA: o
// `PointerEvent`, o `setPointerCapture` e o DOM são de `ui/grafo.js`, que
// traduz cada evento numa chamada daqui.
//
// ES module puro, sem imports. `passouDoLimiar` (de `gestos.js`, trilha 04)
// chega por parâmetro pelo mesmo motivo de `apresentacao.js`: este módulo e
// seus testes não dependem de outra trilha.
//
// Estados:
//   livre   nenhum ponteiro ativo;
//   um      um ponteiro do renderizador: ainda pode virar clique; passando do
//           limiar vira pan;
//   pinca   dois ponteiros: pan + zoom juntos; não há mais clique;
//   modo    um modo (Visualizar/Editar) assumiu o gesto de um ponteiro; o
//           renderizador ignora TODOS os outros até ele terminar.

const ESTADOS = Object.freeze({ LIVRE: "livre", UM: "um", PINCA: "pinca", MODO: "modo" });

// `aoPan(dx, dy)`              deslocamento desde o último evento, em tela;
// `aoPinca(a0, b0, a1, b1)`    cada dedo foi de (a0, b0) para (a1, b1): é a
//                              forma de `viewport.pincar`;
// `aoClicar(alvo, ev)`         soltou sem arrasto; `alvo` é o que veio em `pressionar`;
// `aoPressionarModo(alvo, ev)` devolve `true` se o modo assume o gesto.
export function criarGestosDoGrafo({ passouDoLimiar, aoPan, aoPinca, aoClicar, aoPressionarModo }) {
  let estado = ESTADOS.LIVRE;
  let dono = null; // id do ponteiro que o modo assumiu
  // Ponteiros do renderizador, em ordem de chegada (a ordem de um Map). Em
  // `pinca` os dois primeiros são os dedos.
  const ponteiros = new Map();
  let toque = null; // { x0, y0, alvo, arrastou } do ponteiro único em `um`

  function reiniciar() {
    estado = ESTADOS.LIVRE;
    dono = null;
    ponteiros.clear();
    toque = null;
  }

  // Um ponteiro que sai do `pinca` deixa o outro continuar como pan, mas nunca
  // como clique: o dedo que ficou já participou de um gesto de dois dedos, e
  // soltá-lo sobre um nó não deve selecioná-lo.
  function continuarComUm() {
    const [[, p]] = ponteiros;
    estado = ESTADOS.UM;
    toque = { x0: p.x, y0: p.y, alvo: null, arrastou: true };
  }

  return {
    get estado() {
      return estado;
    },

    // Retorna quem ficou com o gesto: "modo", "grafo" (o renderizador: quem
    // chama deve capturar o ponteiro) ou "ignorado".
    pressionar(id, x, y, alvo, ev) {
      // O mesmo id voltando a pressionar quer dizer que o `pointerup` do gesto
      // anterior se perdeu (o mouse tem um id só). Preso para sempre em `modo`
      // ou `um` o grafo ficaria morto, então recomeça do zero.
      if (id === dono || ponteiros.has(id)) reiniciar();

      if (estado === ESTADOS.MODO) return "ignorado";
      if (estado === ESTADOS.PINCA) return "ignorado";

      if (estado === ESTADOS.LIVRE) {
        if (aoPressionarModo(alvo, ev) === true) {
          estado = ESTADOS.MODO;
          dono = id;
          return "modo";
        }
        estado = ESTADOS.UM;
        ponteiros.set(id, { x, y });
        toque = { x0: x, y0: y, alvo, arrastou: false };
        return "grafo";
      }

      // Segundo dedo sobre um gesto do renderizador: vira pinça e cancela o
      // clique pendente.
      ponteiros.set(id, { x, y });
      estado = ESTADOS.PINCA;
      toque = null;
      return "grafo";
    },

    // Transferência explícita após a UI cancelar a ação do modo Editar.
    iniciarPinca(dois) {
      if (dois.size !== 2) throw new TypeError("Pinça exige dois ponteiros");
      reiniciar();
      for (const [id, p] of dois) ponteiros.set(id, { ...p });
      estado = ESTADOS.PINCA;
    },

    mover(id, x, y) {
      const p = ponteiros.get(id);
      if (!p) return; // inclui o ponteiro do modo, que não é nosso
      if (estado === ESTADOS.UM) {
        if (!toque.arrastou) {
          if (!passouDoLimiar(toque.x0, toque.y0, x, y)) return;
          toque.arrastou = true;
        }
        // Do último ponto, não do inicial: o arrasto não "pula" ao passar do
        // limiar, porque o pedaço já andado entra neste primeiro pan.
        aoPan(x - p.x, y - p.y);
        p.x = x;
        p.y = y;
      } else if (estado === ESTADOS.PINCA) {
        const [a, b] = [...ponteiros.values()];
        const a0 = { x: a.x, y: a.y };
        const b0 = { x: b.x, y: b.y };
        p.x = x;
        p.y = y;
        aoPinca(a0, b0, { x: a.x, y: a.y }, { x: b.x, y: b.y });
      }
    },

    soltar(id, ev) {
      encerrar(id, ev, true);
    },

    cancelar(id) {
      encerrar(id, undefined, false);
    },

    reiniciar,
  };

  function encerrar(id, ev, podeClicar) {
    if (estado === ESTADOS.MODO) {
      if (id === dono) reiniciar();
      return;
    }
    if (!ponteiros.has(id)) return;
    if (estado === ESTADOS.UM) {
      const { alvo, arrastou } = toque;
      reiniciar();
      if (podeClicar && !arrastou) aoClicar(alvo, ev);
    } else if (estado === ESTADOS.PINCA) {
      ponteiros.delete(id);
      continuarComUm();
    }
  }
}
