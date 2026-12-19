import { criarNavegador, calcularPosicaoBalao, recortarAlvo } from "../core/tutorial.js";
import { criarPassos } from "./tutorial-passos.js";

function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function botao(texto, acao) {
  const el = elemento("button", "g-botao tutorial-botao", texto);
  el.type = "button";
  el.addEventListener("click", acao);
  return el;
}

/**
 * Monta uma única camada modal de ensino, somente no modo tutorial. Ela
 * bloqueia a UI real sem substituí-la: os passos chamam o app existente e o
 * balão segue seus elementos reais. A página normal nunca executa os passos.
 */
export function iniciarTutorial(app) {
  if (app.modo !== "tutorial" || document.querySelector(".tutorial-camada")) return;
  const sessao = criarPassos();
  const { passos } = sessao;
  const navegador = criarNavegador(passos);
  let info = {};
  let ocupado = false;
  let quadro = null;
  let alvoObservado = null;

  const raiz = elemento("div", "tutorial-camada");
  const recorte = elemento("div", "tutorial-recorte");
  recorte.hidden = true;
  recorte.setAttribute("aria-hidden", "true");
  const area = elemento("div", "tutorial-area");
  const balao = elemento("section", "tutorial-balao");
  balao.setAttribute("role", "dialog");
  balao.setAttribute("aria-modal", "true");
  balao.setAttribute("aria-labelledby", "tutorial-titulo");
  balao.setAttribute("aria-describedby", "tutorial-texto");

  const cabecalho = elemento("div", "tutorial-cabecalho");
  const titulo = elemento("h2", "", "Tutorial");
  titulo.id = "tutorial-titulo";
  const contador = elemento("span", "tutorial-contador");
  contador.setAttribute("aria-live", "polite");
  cabecalho.append(titulo, contador);
  const texto = elemento("p", "tutorial-texto");
  texto.id = "tutorial-texto";
  const links = elemento("div", "tutorial-links");
  const aviso = elemento("p", "tutorial-aviso");
  aviso.setAttribute("role", "status");
  aviso.hidden = true;
  const detalhes = elemento("details", "tutorial-detalhes");
  detalhes.hidden = true;
  const resumo = elemento("summary", "", "Avisos da carga");
  const lista = elemento("ul");
  detalhes.append(resumo, lista);

  const controles = elemento("div", "tutorial-controles");
  const voltar = botao("← Voltar", () => mover(-1));
  const avancar = botao("Avançar →", () => mover(1));
  const pular = botao("Pular", sair);
  const tentar = botao("Tentar novamente", () => {
    if (ocupado) return;
    sessao.tentarNovamente();
    void mostrarPasso();
  });
  tentar.hidden = true;
  controles.append(voltar, avancar, tentar, pular);
  // Ativo opcional, local e fornecido pelo autor. A ausência do arquivo
  // (inclusive em uma publicação antiga) não deixa ícone quebrado nem lacuna.
  const corpo = elemento("div", "tutorial-corpo");
  const assistente = elemento("img", "tutorial-assistente");
  assistente.alt = "";
  assistente.hidden = true;
  assistente.addEventListener("load", () => { assistente.hidden = false; });
  assistente.addEventListener("error", () => { assistente.hidden = true; });
  corpo.append(assistente, texto);
  assistente.src = "assets/tutorial/clippy.png";
  balao.append(cabecalho, corpo, links, aviso, detalhes, controles);
  area.append(balao);
  raiz.append(recorte, area);
  document.body.append(raiz);

  // Inert também exclui os controles de fundo da navegação por teclado e
  // tecnologias assistivas; a máscara, mesmo no recorte, captura o ponteiro.
  function bloquearFundo() {
    for (const el of document.body.children) {
      if (el !== raiz) el.inert = true;
    }
  }
  bloquearFundo();
  for (const evento of ["pointerdown", "pointerup", "pointermove", "click", "dblclick", "contextmenu", "wheel"]) {
    raiz.addEventListener(evento, (ev) => ev.stopPropagation());
  }
  raiz.addEventListener("contextmenu", (ev) => ev.preventDefault());
  raiz.addEventListener("wheel", (ev) => {
    if (!balao.contains(ev.target)) ev.preventDefault();
  }, { passive: false });

  function sair() {
    location.href = "index.html";
  }

  function mover(delta) {
    if (ocupado) return;
    if (delta > 0 && navegador.ehUltimo) { sair(); return; }
    if (delta < 0 && navegador.ehPrimeiro) return;
    if (delta > 0) navegador.avancar(); else navegador.voltar();
    void mostrarPasso();
  }

  function focaveis() {
    return [...balao.querySelectorAll("button:not([disabled]), a[href], details:not([hidden]) > summary")]
      .filter((el) => !el.hidden);
  }

  // Na captura da janela, antes dos atalhos normais do documento. Tab e
  // Enter/Espaço preservam a ativação nativa dos controles do modal.
  window.addEventListener("keydown", (ev) => {
    ev.stopImmediatePropagation();
    if (ev.key === "Escape") { ev.preventDefault(); sair(); return; }
    if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
      ev.preventDefault();
      mover(ev.key === "ArrowLeft" ? -1 : 1);
      return;
    }
    if (ev.key === "Tab") {
      ev.preventDefault();
      const itens = focaveis();
      const atual = itens.indexOf(document.activeElement);
      const proximo = atual < 0 ? (ev.shiftKey ? itens.length - 1 : 0)
        : (atual + (ev.shiftKey ? -1 : 1) + itens.length) % itens.length;
      itens[proximo]?.focus({ preventScroll: true });
      return;
    }
    if ((ev.key === "Enter" || ev.key === " ") && focaveis().includes(document.activeElement)) {
      if (ev.key === " " && document.activeElement.matches("a[href]")) {
        ev.preventDefault();
        document.activeElement.click();
      }
      return;
    }
    ev.preventDefault();
  }, true);
  window.addEventListener("keyup", (ev) => ev.stopImmediatePropagation(), true);

  function candidatosDoPasso() {
    const seletor = passos[navegador.indice].alvo;
    let candidatos = [...document.querySelectorAll(seletor)];
    if (info.codigo && (seletor === '[data-ui="no"]' || seletor === '[data-ui="ed-concluida"]')) {
      candidatos = candidatos.filter((el) => el.dataset.codigo === info.codigo);
    }
    if (info.arquivo && seletor === '[data-ui="grade-embutida"]') {
      candidatos = candidatos.filter((el) => el.dataset.arquivo === info.arquivo);
    }
    return candidatos;
  }

  function revelarAlvo() {
    // Somente painéis/abas roláveis: nunca desloca o viewport do grafo.
    const el = candidatosDoPasso().find((e) => e.closest(".g-menu__painel, .g-menu__abas") && e.getClientRects().length);
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  function localizarAlvo(janela, origem) {
    const visiveis = candidatosDoPasso().flatMap((el) => {
      if (getComputedStyle(el).visibility !== "visible") return [];
      const r = el.getBoundingClientRect();
      // getBoundingClientRect não desconta ancestrais com overflow.
      let left = r.left, right = r.right, top = r.top, bottom = r.bottom;
      for (let pai = el.parentElement; pai; pai = pai.parentElement) {
        const css = getComputedStyle(pai);
        const caixa = pai.getBoundingClientRect();
        if (/(auto|scroll|hidden|clip)/.test(css.overflowX)) {
          left = Math.max(left, caixa.left); right = Math.min(right, caixa.right);
        }
        if (/(auto|scroll|hidden|clip)/.test(css.overflowY)) {
          top = Math.max(top, caixa.top); bottom = Math.min(bottom, caixa.bottom);
        }
      }
      // O menu sobrepõe o grafo, portanto um nó atrás dele não é visível.
      const limite = app.grafo.elemento.contains(el) || el === app.grafo.elemento
        ? Math.min(bottom, window.innerHeight - app.menu.altura)
        : bottom;
      const retangulo = recortarAlvo({
        left: left - origem.left, right: right - origem.left,
        top: top - origem.top, bottom: limite - origem.top,
      }, janela);
      return retangulo ? [{ el, retangulo }] : [];
    });
    if (info.ponto && visiveis.length > 1) {
      const p = app.grafo.mundoParaTela(info.ponto);
      const distancia = ({ retangulo: r }) =>
        Math.hypot((r.left + r.right) / 2 + origem.left - p.x, (r.top + r.bottom) / 2 + origem.top - p.y);
      visiveis.sort((a, b) => distancia(a) - distancia(b));
    }
    return visiveis[0] ?? null;
  }

  function posicionar() {
    const origem = area.getBoundingClientRect();
    const janela = { width: origem.width, height: origem.height };
    const alvo = localizarAlvo(janela, origem);
    if ((alvo?.el ?? null) !== alvoObservado) {
      if (alvoObservado) observadorTamanho.unobserve(alvoObservado);
      alvoObservado = alvo?.el ?? null;
      if (alvoObservado) observadorTamanho.observe(alvoObservado);
    }
    const r = alvo?.retangulo ?? null;
    recorte.hidden = !r;
    raiz.classList.toggle("tutorial-sem-recorte", !r);
    if (r) {
      const origemRaiz = raiz.getBoundingClientRect();
      Object.assign(recorte.style, {
        left: `${r.left + origem.left - origemRaiz.left}px`,
        top: `${r.top + origem.top - origemRaiz.top}px`,
        width: `${r.right - r.left}px`,
        height: `${r.bottom - r.top}px`,
      });
    }
    const { width, height } = balao.getBoundingClientRect();
    const { x, y } = calcularPosicaoBalao(r, { width, height }, janela);
    balao.style.left = `${x}px`;
    balao.style.top = `${y}px`;
  }

  function agendarPosicao() {
    if (quadro !== null) return;
    quadro = requestAnimationFrame(() => {
      quadro = null;
      posicionar();
    });
  }

  const observadorTamanho = new ResizeObserver(agendarPosicao);
  observadorTamanho.observe(balao);
  observadorTamanho.observe(area);
  // Algumas âncoras aparecem após a carga dinâmica das abas, ou mudam com
  // a rolagem. Ignorar as mutações do próprio balão evita ciclos de layout.
  const observadorDOM = new MutationObserver((mudancas) => {
    if (mudancas.some((m) => !raiz.contains(m.target))) {
      bloquearFundo();
      agendarPosicao();
    }
  });
  observadorDOM.observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "style", "hidden", "data-ui"] });
  window.addEventListener("resize", agendarPosicao);
  window.addEventListener("scroll", agendarPosicao, true);
  app.menu.aoMudarAltura(agendarPosicao);
  app.menu.aoMudarAba(agendarPosicao);
  app.grafo.aoMudarViewport(agendarPosicao);
  app.grafo.aoRenderizar(agendarPosicao);

  async function mostrarPasso() {
    ocupado = true;
    info = {};
    const passo = passos[navegador.indice];
    contador.textContent = navegador.rotulo;
    texto.textContent = passo.texto;
    links.replaceChildren(...(passo.links ?? []).map(({ texto, url }) => {
      const link = elemento("a", "", texto);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      return link;
    }));
    voltar.disabled = avancar.disabled = true;
    avancar.textContent = navegador.ehUltimo ? "Concluir" : "Avançar →";
    tentar.hidden = true;
    detalhes.hidden = true;
    detalhes.open = false;
    lista.replaceChildren();
    aviso.hidden = false;
    aviso.textContent = "Preparando demonstração…";
    if (document.activeElement !== pular) pular.focus({ preventScroll: true });
    agendarPosicao();
    try {
      info = (await passo.antes?.(app)) ?? {};
    } catch {
      info = { aviso: "Não foi possível preparar esta demonstração. Você pode continuar." };
    } finally {
      aviso.textContent = info.aviso ?? "";
      aviso.hidden = !info.aviso;
      tentar.hidden = !info.podeTentar;
      for (const linha of info.detalhes ?? []) lista.append(elemento("li", "", linha));
      detalhes.hidden = !lista.childElementCount;
      ocupado = false;
      voltar.disabled = navegador.ehPrimeiro;
      avancar.disabled = false;
      avancar.focus({ preventScroll: true });
      requestAnimationFrame(() => { revelarAlvo(); agendarPosicao(); });
    }
  }

  void mostrarPasso();
}
