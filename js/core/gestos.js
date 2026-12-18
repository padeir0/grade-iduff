// core/gestos.js
// Reconhecedores de gesto compartilhados pelo menu e pelo modo Editar (spec
// §5.11). Só o reconhecimento: ouvir PointerEvent, capturar o ponteiro e tratar
// o botão direito são da UI. ES module puro, sem DOM e sem imports.

export const TOQUE_LONGO_MS = 500;
export const TOQUE_LONGO_TOLERANCIA = 8;
export const ARRASTO_LIMIAR = 4;

// Toque longo: dispara `aoDisparar()` se, depois de `iniciar`, passarem
// `atrasoMs` sem `terminar`, `cancelar` ou um movimento além da tolerância
// (distância em linha reta até o ponto inicial).
//
// `agendar`/`cancelar` são injetáveis para testar sem relógio de verdade.
//
// `terminar` e `cancelar` zeram `disparou` (T04-D4): se ficasse ligado, um
// próximo clique de mouse, que não passa por `iniciar`, herdaria o "já disparou"
// do gesto anterior e seria engolido.
export function criarToqueLongo({
  aoDisparar,
  atrasoMs = TOQUE_LONGO_MS,
  tolerancia = TOQUE_LONGO_TOLERANCIA,
  agendar = setTimeout,
  cancelar: desagendar = clearTimeout,
}) {
  // `pendente` separado do identificador do temporizador: um `agendar` injetado
  // pode devolver 0 ou nada, e o identificador não serviria de "há um armado".
  let pendente = false;
  let id;
  let inicio;
  let disparou = false;

  function parar() {
    if (pendente) desagendar(id);
    pendente = false;
  }

  function cancelar() {
    parar();
    disparou = false;
  }

  return {
    iniciar(x, y) {
      cancelar();
      inicio = { x, y };
      pendente = true;
      id = agendar(() => {
        pendente = false;
        disparou = true;
        aoDisparar();
      }, atrasoMs);
    },
    mover(x, y) {
      if (pendente && Math.hypot(x - inicio.x, y - inicio.y) > tolerancia) parar();
    },
    terminar() {
      const jaDisparou = disparou;
      cancelar();
      return jaDisparou;
    },
    cancelar,
    get disparou() {
      return disparou;
    },
  };
}

// Separa clique de arrasto: só é arrasto quando a distância PASSA do limiar.
export function passouDoLimiar(x0, y0, x1, y1, limiar = ARRASTO_LIMIAR) {
  return Math.hypot(x1 - x0, y1 - y0) > limiar;
}
