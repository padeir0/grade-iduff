// ui/grafo.js
// O renderizador do grafo (trilha 05, spec §5.1–§5.5, §5.11): nós HTML e uma
// camada SVG de arestas dentro de um contêiner com `transform` (pan/zoom), mais
// o tratamento de ponteiros. Assina `estado.aoMudar` e redesenha sozinho.
//
// O que decide o QUÊ desenhar e o que fazer com cada ponteiro está em
// `core/apresentacao.js` e `core/apresentacao-gestos.js` (puros e testados em
// Node). Este arquivo só liga essas decisões ao DOM, e por isso não tem teste
// de navegador: o que se verifica aqui é `node --check`, o teste com DOM falso
// (`tests/core/apresentacao-grafo-dom.test.js`) e a checklist manual.
//
// Camadas, de baixo para cima (a ordem é parte da API, o tutorial e as abas
// dependem dela):
//   elemento (.grafo, position: fixed; inset: 0)
//     ├─ superficie (touch-action:none; ocupa o grafo)
//     │    └─ mundo (transform = translate + scale; --k e --k-inv)
//     │    ├─ arestas      <svg>, espaço de mundo
//     │    ├─ nos          <div>, um .no por disciplina no grafo
//     │    ├─ portas       <svg>, terminações visuais sem interação
//     │    └─ ferramentas  <div>, espaço de mundo, VAZIA: é do modo Editar
//     └─ tela              <div>, espaço de tela (popovers); pointer-events: none

import { LADO_NO, calcularRotas, assinaturaGeometria } from "../core/rota.js";
import {
  areaVisivel as areaVisivelDoViewport, ajustarATela, limitesDosCentros, mundoParaTela,
  panear, pincar, telaParaMundo, viewportInicial, zoomarNoPonto,
} from "../core/viewport.js";
import { corDoTexto, corPadrao, normalizarCor } from "../core/paleta.js";
import { passouDoLimiar } from "../core/gestos.js";
import {
  assinaturaDaPosicao, assinaturaDaRota, assinaturaDoConteudo, classesDaAresta, classesDoNo,
  diferencas, fatorDaRoda, modeloDoNo, normalizarDestaque, dependentesDeOcultos,
} from "../core/apresentacao.js";
import { criarGestosDoGrafo } from "../core/apresentacao-gestos.js";
import {
  atualizarAresta, atualizarConteudoNo, criarElementoAresta, criarElementoNo, posicionarNo,
} from "./grafo-desenho.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const SEPARADOR = "\u0002";
const paleta = { normalizarCor, corPadrao, corDoTexto };

// `documento`, `janela` e o agendador de quadros são parâmetros opcionais (o
// contrato é só `{ estado }`): existem para o teste com DOM falso e não mudam
// nada no navegador, onde os padrões valem.
export function criarGrafo({
  estado,
  documento = globalThis.document,
  janela = globalThis,
  agendarQuadro = (f) => janela.requestAnimationFrame(f),
  cancelarQuadro = (id) => janela.cancelAnimationFrame(id),
}) {
  // ---------- estrutura ----------
  // O que faz o grafo FUNCIONAR (posição, transform, touch-action) vai inline,
  // porque é parte do contrato e não pode depender de um .css que pode dar
  // 404. O que é só APARÊNCIA (cores, tracejado, esmaecimento) fica em
  // `css/grafo.css`.
  const elemento = documento.createElement("div");
  elemento.className = "grafo";
  elemento.setAttribute("data-ui", "grafo");
  elemento.setAttribute("data-modo", "fixo");
  Object.assign(elemento.style, {
    position: "fixed", inset: "0", overflow: "hidden", touchAction: "auto",
    userSelect: "none", webkitUserSelect: "none",
  });

  const absoluta = (e) => Object.assign(e.style, { position: "absolute", left: "0", top: "0" });

  const mundo = documento.createElement("div");
  mundo.className = "grafo__mundo";
  absoluta(mundo);
  Object.assign(mundo.style, { width: "0", height: "0", transformOrigin: "0 0" });

  const camadaArestas = documento.createElementNS(SVG_NS, "svg");
  camadaArestas.setAttribute("class", "grafo__arestas");
  absoluta(camadaArestas);
  // 1×1 com `overflow: visible`: as arestas ficam em coordenadas de mundo,
  // inclusive negativas, e nada é cortado pelo tamanho do <svg>.
  camadaArestas.setAttribute("width", "1");
  camadaArestas.setAttribute("height", "1");
  camadaArestas.style.overflow = "visible";
  // O SVG e suas terminações nunca capturam ponteiros.
  camadaArestas.style.pointerEvents = "none";

  const camadaNos = documento.createElement("div");
  camadaNos.className = "grafo__nos";
  absoluta(camadaNos);

  const camadaPortas = documento.createElementNS(SVG_NS, "svg");
  camadaPortas.setAttribute("class", "grafo__portas");
  camadaPortas.setAttribute("aria-hidden", "true");
  camadaPortas.setAttribute("width", "1");
  camadaPortas.setAttribute("height", "1");
  absoluta(camadaPortas);
  Object.assign(camadaPortas.style, { overflow: "visible", pointerEvents: "none" });

  const ferramentas = documento.createElement("div");
  ferramentas.className = "grafo__ferramentas";
  absoluta(ferramentas);

  mundo.appendChild(camadaArestas);
  mundo.appendChild(camadaNos);
  mundo.appendChild(camadaPortas);
  mundo.appendChild(ferramentas);

  const tela = documento.createElement("div");
  tela.className = "grafo__tela";
  Object.assign(tela.style, { position: "absolute", inset: "0", pointerEvents: "none" });

  const avisoRotas = documento.createElement("div");
  avisoRotas.className = "grafo__aviso-rotas";
  avisoRotas.setAttribute("role","status");
  avisoRotas.style.display = "none";
  tela.appendChild(avisoRotas);
  // touch-action é interseção dos ancestrais. Isolamos o canvas interativo
  // para que o popover irmão possa rolar nativamente com um dedo.
  const superficie = documento.createElement("div");
  superficie.className = "grafo__superficie";
  Object.assign(superficie.style, { position: "absolute", inset: "0", touchAction: "none" });
  superficie.appendChild(mundo);
  elemento.appendChild(superficie);
  elemento.appendChild(tela);

  // ---------- estado interno ----------
  let vp = viewportInicial();
  let margemInferior = 0;
  let modo = null;
  let destaque = null;
  let recomendadas = new Set();
  const planosAplicados = new Map();
  let rotulos = [];
  let chaveRotulos = null;
  const chaveLayout = grade => grade && JSON.stringify([grade.grade, ...Object.entries(grade.disciplinas)
    .filter(([,d]) => d.view?.noGrafo && Number.isFinite(d.view.x) && Number.isFinite(d.view.y))
    .sort(([a],[b]) => a<b?-1:a>b?1:0).map(([c,d])=>[c,d.view.x,d.view.y])]);
  let rotas = new Map(), assinaturaRotas = null, anteriorRapido = false;
  let pendente = null; // id do quadro agendado
  let desenhando = false;
  const ouvintesViewport = [];
  const ouvintesRender = [];

  const nos = new Map(); // codigo -> { partes, conteudo, posicao, classes }
  const arestas = new Map(); // chave -> { partes, tipo, classes }
  let assinaturasNos = new Map();
  let assinaturasArestas = new Map();

  function avisar(lista, argumento) {
    for (const cb of [...lista]) {
      try {
        cb(argumento);
      } catch (erro) {
        // Um ouvinte com defeito não pode derrubar o desenho nem os outros.
        janela.console?.error?.(erro);
      }
    }
  }

  function inscrever(lista, cb) {
    lista.push(cb);
    return () => {
      const i = lista.indexOf(cb);
      if (i >= 0) lista.splice(i, 1);
    };
  }

  // ---------- viewport ----------
  function tamanho() {
    return {
      largura: elemento.clientWidth || janela.innerWidth || 0,
      altura: elemento.clientHeight || janela.innerHeight || 0,
    };
  }

  function aplicarViewport() {
    mundo.style.transform = `translate(${vp.tx}px, ${vp.ty}px) scale(${vp.k})`;
    mundo.style.setProperty("--k", String(vp.k));
    mundo.style.setProperty("--k-inv", String(1 / vp.k));
  }

  function definirViewport(novo) {
    vp = novo;
    aplicarViewport();
    avisar(ouvintesViewport, { ...vp });
  }

  // ---------- desenho ----------
  function trocarClasses(entrada, novas) {
    const antigas = entrada.classes;
    for (const el of [entrada.partes.raiz, entrada.partes.portas].filter(Boolean)) {
      for (const c of antigas) if (!novas.includes(c)) el.classList.remove(c);
      for (const c of novas) if (!antigas.includes(c)) el.classList.add(c);
    }
    entrada.classes = novas;
  }

  function aplicarDestaque() {
    for (const [codigo, entrada] of nos) trocarClasses(entrada, classesDoNo(codigo, destaque));
    for (const [chave, entrada] of arestas) {
      const rota = rotas.get(chave);
      trocarClasses(entrada, rota ? classesDaAresta(rota, destaque) : []);
    }
  }

  function desenharNos(grade) {
    const modelos = new Map();
    if (grade) {
      const incompletos = dependentesDeOcultos(grade);
      for (const [codigo, disciplina] of Object.entries(grade.disciplinas ?? {})) {
        const m = modeloDoNo(codigo, disciplina, paleta);
        if (m) modelos.set(codigo, { ...m, preOculto: incompletos.has(codigo) });
      }
    }
    const assinaturas = new Map();
    for (const [codigo, m] of modelos) {
      assinaturas.set(codigo, assinaturaDoConteudo(m) + SEPARADOR + assinaturaDaPosicao(m));
    }
    const { novos, mudados, removidos } = diferencas(assinaturasNos, assinaturas);
    for (const codigo of removidos) {
      camadaNos.removeChild(nos.get(codigo).partes.raiz);
      nos.delete(codigo);
    }
    for (const codigo of novos) {
      const m = modelos.get(codigo);
      const partes = criarElementoNo(documento, codigo);
      atualizarConteudoNo(documento, partes, m);
      posicionarNo(partes, m.x, m.y);
      camadaNos.appendChild(partes.raiz);
      nos.set(codigo, {
        partes, conteudo: assinaturaDoConteudo(m), posicao: assinaturaDaPosicao(m), classes: [],
      });
    }
    for (const codigo of mudados) {
      const m = modelos.get(codigo);
      const entrada = nos.get(codigo);
      const conteudo = assinaturaDoConteudo(m);
      if (conteudo !== entrada.conteudo) {
        atualizarConteudoNo(documento, entrada.partes, m);
        entrada.conteudo = conteudo;
      }
      const posicao = assinaturaDaPosicao(m);
      if (posicao !== entrada.posicao) {
        posicionarNo(entrada.partes, m.x, m.y);
        entrada.posicao = posicao;
      }
    }
    for (const [codigo, entrada] of nos) {
      const el = entrada.partes.raiz;
      if (recomendadas.has(codigo)) { el.classList.add("no--recomendada"); el.setAttribute("aria-label", modelos.get(codigo)?.nome + ": Recomendada para o próximo período"); }
      else { el.classList.remove("no--recomendada"); el.removeAttribute?.("aria-label"); }
    }
    assinaturasNos = assinaturas;
    return modelos;
  }

  function desenharArestas(grade, modelos) {
    const chave = assinaturaGeometria(grade), rapido = Boolean(estado.emGesto);
    if (chave !== assinaturaRotas || (anteriorRapido && !rapido)) {
      rotas = grade ? calcularRotas(grade,{rapido,anterioresValidas:rapido?rotas:null}) : new Map();
      assinaturaRotas = chave; anteriorRapido = rapido;
      const falhas = [...(rotas.indisponiveis ?? [])];
      avisoRotas.style.display = falhas.length ? "block" : "none";
      avisoRotas.textContent = falhas.length ? "Ligações sem caminho: " +
        falhas.map(([c,m])=>c+" ("+m+")").join("; ") + ". Afaste as disciplinas se estiverem sobrepostas." : "";
    }
    const corDoFilho = (rota) => modelos.get(rota.filho)?.cor ?? corPadrao(rota.filho);
    const assinaturas = new Map();
    for (const rota of rotas.values()) assinaturas.set(rota.chave, assinaturaDaRota(rota, corDoFilho(rota)));
    const { novos, mudados, removidos } = diferencas(assinaturasArestas, assinaturas);
    const remover = (chave) => {
      camadaArestas.removeChild(arestas.get(chave).partes.raiz);
      camadaPortas.removeChild(arestas.get(chave).partes.portas);
      arestas.delete(chave);
    };
    const criar = (chave) => {
      const rota = rotas.get(chave);
      const partes = criarElementoAresta(documento, rota);
      atualizarAresta(partes, rota, corDoFilho(rota));
      camadaArestas.appendChild(partes.raiz);
      camadaPortas.appendChild(partes.portas);
      arestas.set(chave, { partes, tipo: rota.tipo, classes: [] });
    };
    for (const chave of removidos) remover(chave);
    for (const chave of novos) criar(chave);
    for (const chave of mudados) {
      const rota = rotas.get(chave);
      const entrada = arestas.get(chave);
      if (entrada.tipo !== rota.tipo) {
        // pré <-> co muda a estrutura do elemento (a seta): recria.
        remover(chave);
        criar(chave);
      } else {
        atualizarAresta(entrada.partes, rota, corDoFilho(rota));
      }
    }
    assinaturasArestas = assinaturas;
  }

  function atualizarRotulos(grade) {
    const chave = planosAplicados.size ? chaveLayout(grade) : null;
    const plano = planosAplicados.get(chave);
    const novaChave = plano ? chave : null;
    if (novaChave === chaveRotulos) return;
    chaveRotulos = novaChave;
    for (const el of rotulos) camadaNos.removeChild(el);
    rotulos = [];
    if (!plano) return;
    for (const { x, y, texto } of plano) {
      const el = documento.createElement("div");
      el.className = "grafo__rotulo-coluna";
      el.textContent = texto;
      el.style.left = `${x}px`;
      el.style.top = `${y-LADO_NO/2-6}px`;
      camadaNos.appendChild(el);
      rotulos.push(el);
    }
  }

  function desenharAgora() {
    const grade = estado.grade ?? null;
    const modelos = desenharNos(grade);
    desenharArestas(grade, modelos);
    atualizarRotulos(grade);
    // Nós e arestas novos nascem sem classes de destaque; reaplicar é barato
    // (só troca o que de fato mudou) e só roda com destaque ativo.
    if (destaque) aplicarDestaque();
    return grade;
  }

  function renderizar() {
    if (pendente !== null) {
      cancelarQuadro(pendente);
      pendente = null;
    }
    let grade;
    desenhando = true;
    try {
      grade = desenharAgora();
    } finally {
      desenhando = false;
    }
    avisar(ouvintesRender, { grade, rotas });
  }

  // Quem lê o resultado do desenho (rotas, elementos, retângulos) logo depois de
  // uma mudança de estado quer o desenho já feito, não o do quadro anterior:
  // por isso a leitura força o quadro agendado. O redesenho em lote continua
  // valendo para quem só muda o estado (arrasto em andamento).
  function sincronizar() {
    if (pendente !== null && !desenhando) renderizar();
  }

  function agendarRedesenho() {
    if (pendente !== null) return;
    pendente = agendarQuadro(() => {
      pendente = null;
      renderizar();
    });
  }

  const cancelarAssinatura = estado.aoMudar((evento) => {
    // Falha de gravação não muda nada do que se vê.
    if (evento.origem === "persistencia") return;
    if (evento.origem === "abrir" || evento.origem === "limpar") planosAplicados.clear();
    agendarRedesenho();
  });

  // ---------- ponteiros ----------
  const dentro = (pai, alvo) => pai === alvo || pai.contains(alvo);

  // O que está sob o ponteiro: `null` = não é do renderizador (ferramentas e
  // tela têm dono: Editar e popovers).
  function alvoDoEvento(ev) {
    const alvo = ev.target;
    if (!alvo) return { tipo: "fundo" };
    if (dentro(ferramentas, alvo) || dentro(tela, alvo)) return null;
    const no = alvo.closest?.('[data-ui="no"]');
    if (no && dentro(camadaNos, no)) return { tipo: "no", codigo: no.getAttribute("data-codigo") };
    return { tipo: "fundo" };
  }

  // Um gancho do modo que lança não pode deixar o gesto num estado estranho:
  // vale como "não assumiu" (ou "não fez nada") e o erro vai para o console.
  function chamarModo(nome, ...args) {
    const gancho = modo?.[nome];
    if (typeof gancho !== "function") return undefined;
    try {
      return gancho.apply(modo, args);
    } catch (erro) {
      janela.console?.error?.(erro);
      return undefined;
    }
  }

  const gestos = criarGestosDoGrafo({
    passouDoLimiar,
    aoPan: (dx, dy) => definirViewport(panear(vp, dx, dy)),
    aoPinca: (a0, b0, a1, b1) => definirViewport(pincar(vp, a0, b0, a1, b1)),
    aoClicar: (alvo, ev) => {
      if (alvo?.tipo === "no") chamarModo("aoClicarNo", alvo.codigo, ev);
      // Arestas são indistinguíveis do fundo para interação.
      else chamarModo("aoClicarFundo", ev);
    },
    aoPressionarModo: (alvo, ev) => {
      if (alvo.tipo === "no") return chamarModo("aoPressionarNo", ev, alvo.codigo) === true;
      return false;
    },
  });

  function aoPressionar(ev) {
    // Só o botão principal (esquerdo, toque, caneta). O secundário é do Editar
    // e da casca (alça do menu): aqui seria pan sem querer.
    if (ev.button !== 0) return;
    const alvo = alvoDoEvento(ev);
    if (alvo === null) return;
    const dono = gestos.pressionar(ev.pointerId, ev.clientX, ev.clientY, alvo, ev);
    if (dono === "grafo") {
      // Capturar mantém o arrasto vivo quando o ponteiro sai do elemento. Com o
      // modo no comando, a captura é dele (contrato).
      try {
        elemento.setPointerCapture?.(ev.pointerId);
      } catch {
        // ponteiro sintético ou já liberado: o pan funciona sem captura
      }
    }
  }

  // A captura observa também as alças (que não passam por aoPressionar).
  // Na segunda pressão transfere os dois dedos ao grafo e descarta a edição
  // pendente, sem histórico. Não sintetiza eventos nem altera o viewport direto.
  const toques = new Map();
  elemento.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType !== "touch" || dentro(tela, ev.target)) return;
    toques.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (toques.size < 2) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (toques.size !== 2) return;
    chamarModo("aoCancelarGesto");
    gestos.iniciarPinca(toques);
    for (const id of toques.keys()) {
      try { elemento.setPointerCapture(id); } catch { /* ponteiro já acabou */ }
    }
  }, true);
  elemento.addEventListener("pointermove", (ev) => {
    if (toques.has(ev.pointerId)) toques.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  }, true);
  const fimToque = (ev) => toques.delete(ev.pointerId);
  const perderFoco = () => { toques.clear(); gestos.reiniciar(); };
  for (const tipo of ["pointerup", "pointercancel"]) janela.addEventListener?.(tipo, fimToque, true);
  janela.addEventListener?.("blur", perderFoco);
  elemento.addEventListener("pointerdown", aoPressionar);
  elemento.addEventListener("pointermove", (ev) => gestos.mover(ev.pointerId, ev.clientX, ev.clientY));
  // O modo Editar pode consumir o pointerup de seu alvo. Libera o
  // reconhecimento na captura, antes de qualquer stopPropagation do modo.
  elemento.addEventListener("pointerup", (ev) => {
    if (gestos.estado === "modo") gestos.soltar(ev.pointerId, ev);
  }, true);
  elemento.addEventListener("pointerup", (ev) => {
    gestos.mover(ev.pointerId, ev.clientX, ev.clientY);
    gestos.soltar(ev.pointerId, ev);
  });
  elemento.addEventListener("pointercancel", (ev) => gestos.cancelar(ev.pointerId), true);
  elemento.addEventListener("lostpointercapture", (ev) => {
    // Transferir captura implícita de filho -> raiz não encerra a pinça.
    if (ev.target === elemento && !elemento.hasPointerCapture?.(ev.pointerId)) {
      toques.delete(ev.pointerId);
      gestos.cancelar(ev.pointerId);
    }
  });
  elemento.addEventListener("wheel", (ev) => {
    // Dentro do popover a roda rola o texto dele.
    if (dentro(tela, ev.target)) return;
    ev.preventDefault();
    definirViewport(zoomarNoPonto(
      vp, { x: ev.clientX, y: ev.clientY }, fatorDaRoda(ev.deltaY, ev.deltaMode, ev.ctrlKey),
    ));
  }, { passive: false });
  elemento.addEventListener("contextmenu", (ev) => {
    // Suprimido no grafo (o botão direito é do Editar e da alça do menu), exceto
    // em campos de texto dos popovers: sem o menu nativo não se cola com o mouse.
    const tag = ev.target?.tagName;
    if (ev.target && dentro(tela, ev.target) && (tag === "INPUT" || tag === "TEXTAREA")) return;
    ev.preventDefault();
  });

  // ---------- API ----------
  const grafo = {
    elemento,
    camadas: { mundo, arestas: camadaArestas, nos: camadaNos, portas: camadaPortas, ferramentas, tela },

    get viewport() {
      return { ...vp };
    },
    aoMudarViewport: (cb) => inscrever(ouvintesViewport, cb),
    aoRenderizar: (cb) => inscrever(ouvintesRender, cb),

    get rotas() {
      sincronizar();
      return rotas;
    },

    ajustarATela() {
      const grade = estado.grade;
      const centros = [];
      for (const d of Object.values(grade?.disciplinas ?? {})) {
        if (d?.view?.noGrafo === true) centros.push(d.view);
      }
      // Sem nó posicionado, `limitesDosCentros` dá `null` e o ajuste volta ao
      // viewport inicial (grade vazia nunca vira NaN).
      sincronizar();
      const limites = limitesDosCentros(centros, LADO_NO);
      if (limites) for (const r of rotas.values()) for (const [x,y] of r.pontos) {
        limites.x0=Math.min(limites.x0,x);limites.x1=Math.max(limites.x1,x);
        limites.y0=Math.min(limites.y0,y);limites.y1=Math.max(limites.y1,y);
      }
      definirViewport(ajustarATela(limites, { ...tamanho(), margemInferior }));
    },

    centralizarEm(p) {
      const { largura, altura } = tamanho();
      definirViewport({
        tx: largura / 2 - p.x * vp.k,
        ty: Math.max(0, altura - margemInferior) / 2 - p.y * vp.k,
        k: vp.k,
      });
    },

    definirMargemInferior(px) {
      margemInferior = Number.isFinite(px) && px > 0 ? px : 0;
    },

    areaVisivel() {
      return areaVisivelDoViewport(vp, { ...tamanho(), margemInferior });
    },

    telaParaMundo: (p) => telaParaMundo(vp, p),
    mundoParaTela: (p) => mundoParaTela(vp, p),

    elementoDoNo(codigo) {
      sincronizar();
      return nos.get(codigo)?.partes.raiz ?? null;
    },

    retanguloDoNo(codigo) {
      return grafo.elementoDoNo(codigo)?.getBoundingClientRect() ?? null;
    },

    // Rótulos de apresentação só para o layout EXATAMENTE aplicado. Nada vai
    // ao JSON. O cache também permite desfazer/refazer sem rótulos obsoletos.
    registrarLayoutPlanejado(plano) {
      const grade = estado.grade, chave = chaveLayout(grade);
      if (!chave) return;
      if (plano) {
        const grupos = new Map(), pendentes = new Set(plano.naoPlanejadas);
        for (const [codigo,d] of Object.entries(grade.disciplinas)) {
          if (!d.view?.noGrafo || d.student?.concluida || d.tipo !== "obrigatoria" || !plano.colunas.has(codigo)) continue;
          const c = plano.colunas.get(codigo);
          const texto = pendentes.has(codigo)?"Sem previsão":`Período futuro ${c}`;
          const anterior = grupos.get(c);
          grupos.set(c,{x:d.view.x,y:Math.min(anterior?.y??Infinity,d.view.y),texto});
        }
        planosAplicados.set(chave,[...grupos.values()]);
      } else planosAplicados.delete(chave);
      while (planosAplicados.size>100) planosAplicados.delete(planosAplicados.keys().next().value);
      // Mesmo se o layout mudou apenas o significado dos rótulos.
      if (chaveRotulos===chave) {
        for(const el of rotulos) camadaNos.removeChild(el);
        rotulos=[]; chaveRotulos=null;
      }
      sincronizar(); atualizarRotulos(grade);
    },

    definirRecomendadas(codigos) {
      recomendadas = new Set(codigos ?? []);
      sincronizar();
      for (const [codigo, entrada] of nos) {
        const el = entrada.partes.raiz;
        if (recomendadas.has(codigo)) { el.classList.add("no--recomendada"); el.setAttribute("aria-label", (estado.grade?.disciplinas[codigo]?.nome??codigo) + ": Recomendada para o próximo período"); }
        else { el.classList.remove("no--recomendada"); el.removeAttribute?.("aria-label"); }
      }
    },

    definirDestaque(d) {
      destaque = normalizarDestaque(d);
      sincronizar();
      aplicarDestaque();
    },

    definirModo(m) {
      modo = m ?? null;
      elemento.setAttribute("data-modo", modo?.nome ?? "fixo");
    },

    renderizar,

    // Extra (fora do contrato): solta a assinatura do estado e abandona gestos.
    destruir() {
      cancelarAssinatura();
      if (pendente !== null) cancelarQuadro(pendente);
      pendente = null;
      perderFoco();
      for (const tipo of ["pointerup", "pointercancel"]) janela.removeEventListener?.(tipo, fimToque, true);
      janela.removeEventListener?.("blur", perderFoco);
    },
  };

  aplicarViewport();
  if (estado.grade) renderizar();
  return grafo;
}
