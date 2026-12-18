// Captura num elemento estável: ao redesenhar a grade, as alças antigas
// são destruídas, mas a sessão de arrasto e seu ponteiro sobrevivem.
import { criarToqueLongo, passouDoLimiar } from "../core/gestos.js";
import { erroMensagem } from "./editar-dom.js";

// Uma sessão por vez, com abertura tardia de histórico (exceto criação de
// quina, que precisa aparecer no pointerdown). Cancelamento restaura a grade.
export function criarGestosEdicao(app) {
  const { grafo, estado } = app;
  const raiz = grafo.elemento;
  let sessao = null;
  const toques = new Set();
  let eventos = null;

  const ponto = (ev) => grafo.telaParaMundo({ x: ev.clientX, y: ev.clientY });
  const disponivel = () => !sessao && toques.size < 2 && estado.grade !== null;

  function liberar(s) {
    s.longo?.cancelar();
    sessao = null;
    if (raiz.hasPointerCapture(s.id)) raiz.releasePointerCapture(s.id);
    s.op.aoEncerrar?.();
  }

  function cancelarRascunho(s) {
    // O store também pode ter encerrado o gesto (por exemplo, ao abrir outra
    // grade). Não deixe uma segunda falha esconder o erro original da ação.
    try { s.gesto?.cancelar(); } catch (erro) { app.mensagens.discreto(erroMensagem(erro)); }
  }

  function cancelar() {
    if (!sessao) return;
    const s = sessao;
    liberar(s);
    cancelarRascunho(s);
  }

  function falhou(erro) {
    cancelar();
    app.mensagens.discreto(erroMensagem(erro));
  }

  function atualizar(s, mutador) {
    if (!mutador) return;
    s.gesto ??= estado.iniciarGesto(s.op.rotulo);
    s.gesto.atualizar(mutador);
  }

  function mover(ev) {
    const s = sessao;
    if (!s || ev.pointerId !== s.id) return;
    if (!s.arrastou) {
      s.longo?.mover(ev.clientX, ev.clientY);
      s.arrastou = passouDoLimiar(s.x, s.y, ev.clientX, ev.clientY);
      if (!s.arrastou) return;
      s.longo?.cancelar();
    }
    if (s.ultimoX === ev.clientX && s.ultimoY === ev.clientY) return;
    s.ultimoX = ev.clientX;
    s.ultimoY = ev.clientY;
    atualizar(s, s.op.arrastar?.(ponto(ev), estado.grade));
  }

  function aoMover(ev) {
    if (sessao?.id !== ev.pointerId) return;
    try { mover(ev); } catch (erro) { falhou(erro); }
  }

  function aoSoltar(ev) {
    const s = sessao;
    if (!s || s.id !== ev.pointerId) return;
    try {
      mover(ev); // também considera a posição final se o navegador coalesceu movimentos
      liberar(s);
      s.gesto?.concluir();
      if (!s.arrastou) s.op.clicar?.();
      s.op.aoSoltar?.();
    } catch (erro) {
      // Se a captura já foi liberada, a sessão não é mais visível a falhou().
      if (sessao !== s) cancelarRascunho(s);
      falhou(erro);
    }
  }

  function aoCancelar(ev) {
    if (sessao?.id === ev.pointerId) cancelar();
  }

  // O segundo dedo invalida uma edição em andamento, evitando que uma
  // tentativa de pinça deixe uma mudança acidental no histórico.
  function aoPressionar(ev) {
    if (ev.pointerType !== "touch") return;
    toques.add(ev.pointerId);
    if (toques.size > 1) cancelar();
  }

  function fimToque(ev) {
    toques.delete(ev.pointerId);
  }

  return {
    get ocupado() { return Boolean(sessao); },
    iniciar(ev, op) {
      if (!disponivel() || ev.button !== 0) return false;
      ev.preventDefault();
      const s = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, op, arrastou: false };
      sessao = s;
      try {
        raiz.setPointerCapture(s.id);
        if (op.preparar) atualizar(s, op.preparar);
        if (ev.pointerType === "touch" && op.secundario) {
          s.longo = criarToqueLongo({ aoDisparar() {
            if (sessao !== s) return;
            // Nunca se remove durante um gesto de movimento.
            cancelar();
            try { op.secundario(); } catch (erro) { falhou(erro); }
          } });
          s.longo.iniciar(s.x, s.y);
        }
      } catch (erro) { falhou(erro); }
      return true;
    },
    secundario(ev, acao) {
      if (!disponivel() || ev.button !== 2) return false;
      ev.preventDefault();
      try { acao(); } catch (erro) { falhou(erro); }
      return true;
    },
    ativar() {
      eventos = new AbortController();
      const signal = eventos.signal;
      raiz.addEventListener("pointerdown", aoPressionar, { capture: true, signal });
      raiz.addEventListener("pointermove", aoMover, { signal });
      raiz.addEventListener("pointerup", aoSoltar, { signal });
      raiz.addEventListener("pointercancel", aoCancelar, { signal });
      raiz.addEventListener("lostpointercapture", (ev) => {
        // A perda da captura implícita de um filho não é perda da captura da raiz.
        if (ev.target === raiz) aoCancelar(ev);
      }, { signal });
      const janela = raiz.ownerDocument.defaultView;
      janela.addEventListener("pointerup", fimToque, { capture: true, signal });
      janela.addEventListener("pointercancel", fimToque, { capture: true, signal });
      janela.addEventListener("blur", () => { cancelar(); toques.clear(); }, { signal });
    },
    cancelar,
    desativar() {
      cancelar();
      toques.clear();
      eventos?.abort();
    },
  };
}
