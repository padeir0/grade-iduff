import {
  LADO_NO, STUB, inserirQuina, moverQuina, removerQuina, definirFace,
  encaixarFace, completarArestas,
} from "../core/rota.js";
import { reorganizar, encaixarColuna, distribuir, FATOR_DISTRIBUICAO } from "../core/layout.js";
import {
  marcarConcluida, moverNo, aplicarReorganizacao, aplicarDistribuicao, contatosNoAlvo,
} from "../core/edicao.js";
import { criarGestosEdicao } from "./editar-gestos.js";
import { mostrarEditor } from "./editar-popover.js";
import { criarPainelPlanejamento } from "./planejamento.js";
import { criarPainelOptativas } from "./aba-optativas.js";
import { elemento, botao, erroMensagem } from "./editar-dom.js";

const chaveContato = (r, ponta) => JSON.stringify([r.filho, r.mae, ponta]);
const centro = (d) => ({ x: d.view.x, y: d.view.y });
const desenhado = (d) => (d.view?.noGrafo ?? d.tipo === "obrigatoria")
  && Number.isFinite(d.view?.x) && Number.isFinite(d.view?.y);

function posicionar(el, x, y) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  return el;
}

function rotuloContato(c) {
  return `${c.tipo === "pre" ? "Pré" : "Co"}: ${c.mae} → ${c.filho} (${c.ponta === "saida" ? "saída" : "entrada"})`;
}

// Cada ativação assume apenas os gestos de Editar. A camada de ferramentas
// é nossa; nós, arestas, viewport, popover e histórico continuam nos donos.
export function criarAba(app) {
  const { grafo, estado, mensagens } = app;
  const camada = grafo.camadas.ferramentas;
  const painel = elemento("div", "ed-painel");
  const optativas = criarPainelOptativas(app);
  const planejamento = criarPainelPlanejamento(app, optativas.adicionarAoCentro);
  painel.append(optativas.painel, planejamento.painel);
  const btnReorganizar = botao("Reorganizar");
  btnReorganizar.dataset.ui = "btn-reorganizar";
  const btnSnap = botao("Encaixe: ligado");
  btnSnap.dataset.ui = "btn-snap";
  btnSnap.setAttribute("aria-pressed", "true");
  const btnExpandir = botao("Expandir");
  btnExpandir.dataset.ui = "btn-expandir";
  const btnContrair = botao("Contrair");
  btnContrair.dataset.ui = "btn-contrair";
  const linhaDistribuicao = elemento("div", "ed-acoes");
  linhaDistribuicao.append(btnSnap, btnExpandir, btnContrair);
  const algoritmo = elemento("select", "g-campo");
  algoritmo.dataset.ui = "ed-algoritmo-layout";
  for (const [valor, nome] of [["oficial", "Oficial"], ["preferencias", "De acordo com as preferências do usuário"]]) {
    const option = elemento("option", "", nome);
    option.value = valor;
    algoritmo.append(option);
  }
  const campoAlgoritmo = elemento("label", "ed-campo");
  campoAlgoritmo.append(elemento("span", "", "Layout ao reorganizar"), algoritmo);
  painel.append(elemento("p", "", "Arraste disciplinas, quinas e contatos. Toque numa aresta para criar uma quina; botão direito ou toque longo para removê-la."),
    elemento("p", "", "Clique na disciplina para editar; use o checkbox para marcar como concluída."),
    linhaDistribuicao, campoAlgoritmo, btnReorganizar);

  const gestos = criarGestosEdicao(app);
  let ativo = false;
  let geracao = 0;
  let offRenderizar, offEstado;
  let popover = null;
  let selecionado = null;
  let reorganizando = false;
  let contatos = [];
  let snap = true;
  let alvoSnap = null;
  const medidas = { lado: LADO_NO, stub: STUB };
  function atualizarBotoes() {
    const grade = estado.grade;
    const bloqueado = !grade || reorganizando || estado.emGesto;
    const varios = Object.values(grade?.disciplinas ?? {}).filter(desenhado).length > 1;
    btnSnap.disabled = algoritmo.disabled = btnReorganizar.disabled = bloqueado;
    btnExpandir.disabled = btnContrair.disabled = bloqueado || !varios;
  }

  btnSnap.addEventListener("click", () => {
    if (!ativo || gestos.ocupado || estado.emGesto) return;
    snap = !snap;
    btnSnap.textContent = `Encaixe: ${snap ? "ligado" : "desligado"}`;
    btnSnap.setAttribute("aria-pressed", String(snap));
  });

  function alterarDistribuicao(fator, rotulo) {
    if (!ativo || !estado.grade || gestos.ocupado || estado.emGesto || reorganizando) return;
    try {
      const resultado = distribuir(estado.grade, fator, medidas);
      if (resultado.fator === 1) {
        mensagens.discreto("Não há espaço para contrair mais a distribuição.");
        return;
      }
      acao(rotulo, (g) => aplicarDistribuicao(g, resultado));
    } catch (erro) { mensagens.discreto(erroMensagem(erro)); }
  }
  btnExpandir.addEventListener("click", () => alterarDistribuicao(FATOR_DISTRIBUICAO, "Expandir distribuição"));
  btnContrair.addEventListener("click", () => alterarDistribuicao(1 / FATOR_DISTRIBUICAO, "Contrair distribuição"));

  function ocultarAlvoSnap() {
    alvoSnap = null;
    camada.querySelector('[data-ui="ed-alvo-snap"]')?.remove();
  }

  function fecharPopover() {
    const atual = popover;
    popover = null;
    atual?.fechar();
  }

  function mostrar(codigo, conteudo, titulo) {
    fecharPopover();
    const registro = {};
    const janela = app.popover.ancorar({
      codigo, conteudo, titulo, aoFechar() {
        if (popover === registro) popover = null;
      },
    });
    registro.fechar = () => janela.fechar();
    popover = registro;
    return {
      fechar() { if (popover === registro) fecharPopover(); },
      atualizar() { if (popover === registro) janela.atualizar(); },
    };
  }

  function abrirEditor(codigo) {
    if (!ativo) return;
    const token = geracao;
    mostrarEditor(app, codigo, mostrar, () => ativo && geracao === token);
  }

  function acao(rotulo, mutador) {
    try { estado.aplicar(rotulo, mutador); }
    catch (erro) { mensagens.discreto(erroMensagem(erro)); }
  }

  function ponto(ev) {
    return grafo.telaParaMundo({ x: ev.clientX, y: ev.clientY });
  }

  function operacaoNo(ev, codigo) {
    const d = estado.grade?.disciplinas[codigo];
    if (!d || !desenhado(d)) return false;
    const inicio = ponto(ev);
    const original = centro(d);
    return gestos.iniciar(ev, {
      rotulo: "Mover disciplina",
      arrastar(p) {
        const destino = { x: original.x + p.x - inicio.x, y: original.y + p.y - inicio.y };
        if (snap) {
          const coluna = encaixarColuna(destino.x, medidas);
          destino.x = coluna.x;
          alvoSnap = { ...destino, indice: coluna.indice };
        }
        return (g) => moverNo(g, codigo, destino);
      },
      clicar() { abrirEditor(codigo); },
      aoEncerrar: ocultarAlvoSnap,
    });
  }

  function operacaoAresta(ev, filho, mae) {
    const inicio = ponto(ev);
    let indice, original;
    return gestos.iniciar(ev, {
      rotulo: "Criar quina",
      preparar(g) {
        indice = inserirQuina(g, filho, mae, inicio);
        const [x, y] = g.disciplinas[filho].view.arestas[mae].quinas[indice];
        original = { x, y };
      },
      arrastar(p) {
        return (g) => moverQuina(g, filho, mae, indice, {
          x: original.x + p.x - inicio.x, y: original.y + p.y - inicio.y,
        });
      },
    });
  }

  function alcaQuina(r, [x, y], indice) {
    const el = posicionar(botao("", "ed-alvo ed-quina"), x, y);
    el.dataset.ui = "ed-quina";
    el.dataset.filho = r.filho;
    el.dataset.mae = r.mae;
    el.dataset.indice = String(indice);
    const rotulo = `Quina ${indice + 1} de ${r.mae} para ${r.filho}`;
    el.setAttribute("aria-label", rotulo);
    el.title = rotulo;
    const remover = () => acao("Remover quina", (g) => removerQuina(g, r.filho, r.mae, indice));
    el.addEventListener("pointerdown", (ev) => {
      if (gestos.secundario(ev, remover)) return;
      const inicio = ponto(ev);
      gestos.iniciar(ev, {
        rotulo: "Mover quina",
        arrastar(p) {
          return (g) => moverQuina(g, r.filho, r.mae, indice, {
            x: x + p.x - inicio.x, y: y + p.y - inicio.y,
          });
        },
        secundario: remover,
      });
    });
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Delete" || ev.key === "Backspace") {
        ev.preventDefault();
        remover();
      }
    });
    return el;
  }

  function faceAtual(c, grade) {
    return grade?.disciplinas[c.filho]?.view?.arestas?.[c.mae]?.[c.ponta] ?? c.face;
  }

  // Quando os contatos se sobrepõem, não confiamos no z-index para decidir.
  // O usuário escolhe a aresta e pode arrastar sua alça destacada ou usar
  // os quatro botões (alternativa de teclado/toque à edição por arrasto).
  function escolherContato(candidatos, c) {
    if (!ativo || !estado.grade) return;
    const caixa = elemento("div", "ed-popover g-janela");
    caixa.dataset.ui = "ed-seletor-contato";
    const lista = elemento("select", "g-campo");
    for (const candidato of candidatos) {
      const item = elemento("option", "", rotuloContato(candidato));
      item.value = candidato.id;
      lista.append(item);
    }
    lista.value = c.id;
    const campo = elemento("label", "ed-campo");
    campo.append(elemento("span", "", "Aresta"), lista);
    caixa.append(campo);
    const faces = elemento("div", "ed-acoes");
    const atual = () => candidatos.find((a) => a.id === lista.value);
    const original = estado.grade;
    const janela = mostrar(c.codigo, caixa, "Ponto de contato");
    for (const [face, nome] of [["N", "Cima"], ["E", "Direita"], ["S", "Baixo"], ["W", "Esquerda"]]) {
      const btn = botao(nome);
      btn.addEventListener("click", () => {
        if (estado.grade !== original) return;
        const a = atual();
        if (a && faceAtual(a, original) !== face) {
          acao("Mover ponto de contato", (g) => definirFace(g, a.filho, a.mae, a.ponta, face));
        }
        janela.fechar();
      });
      faces.append(btn);
    }
    const selecionar = botao("Selecionar para arrastar");
    selecionar.addEventListener("click", () => {
      if (estado.grade !== original) return;
      selecionado = atual()?.id ?? null;
      janela.fechar();
      reconstruir({ grade: estado.grade, rotas: grafo.rotas });
    });
    caixa.append(faces, selecionar);
    janela.atualizar();
  }

  function alcaContato(c) {
    const el = posicionar(botao("", "ed-alvo ed-contato"), c.x, c.y);
    el.dataset.ui = "ed-contato";
    el.dataset.filho = c.filho;
    el.dataset.mae = c.mae;
    el.dataset.ponta = c.ponta;
    const rotulo = rotuloContato(c);
    el.setAttribute("aria-label", rotulo);
    el.title = rotulo;
    if (selecionado === c.id) el.classList.add("ed-alvo--selecionado");
    function candidatos(p) {
      const achados = contatosNoAlvo(contatos, p, grafo.viewport.k, el.getBoundingClientRect().width);
      if (!achados.some((a) => a.id === c.id)) achados.push(c);
      return achados;
    }
    el.addEventListener("pointerdown", (ev) => {
      const opcoes = candidatos(ponto(ev));
      if (opcoes.length > 1 && selecionado !== c.id) {
        gestos.iniciar(ev, {
          rotulo: "Selecionar contato",
          aoSoltar: () => escolherContato(opcoes, c),
        });
        return;
      }
      gestos.iniciar(ev, {
        rotulo: "Mover ponto de contato",
        arrastar(p, grade) {
          const no = grade.disciplinas[c.codigo];
          const face = encaixarFace(centro(no), p);
          if (face === faceAtual(c, grade)) return null;
          return (g) => definirFace(g, c.filho, c.mae, c.ponta, face);
        },
        clicar: () => escolherContato(opcoes, c),
      });
    });
    el.addEventListener("click", (ev) => {
      // Enter/Espaço não têm pointerdown; clique de ponteiro já foi tratado.
      if (ev.detail === 0) escolherContato(candidatos(c), c);
    });
    return el;
  }

  function checkbox(codigo, d) {
    const label = posicionar(elemento("label", "ed-alvo ed-checkbox"),
      d.view.x + LADO_NO / 2 - 2, d.view.y - LADO_NO / 2 + 2);
    const input = elemento("input");
    input.type = "checkbox";
    input.checked = d.student?.concluida ?? false;
    input.dataset.ui = "ed-concluida";
    input.dataset.codigo = codigo;
    const rotulo = `Concluída: ${d.nome ?? codigo} (${codigo})`;
    input.setAttribute("aria-label", rotulo);
    label.title = rotulo;
    const marca = elemento("span", "ed-marca");
    marca.setAttribute("aria-hidden", "true");
    label.append(input, marca);
    input.addEventListener("change", () => {
      const desejado = input.checked;
      try {
        estado.aplicar(desejado ? "Marcar concluída" : "Desmarcar concluída", (g) => {
          const resultado = marcarConcluida(g, codigo, desejado);
          if (!resultado.ok) throw new Error(resultado.erros.join("; "));
        });
      } catch (erro) {
        // Sem mudança no store não haverá redesenho que restaure o controle.
        input.checked = estado.grade?.disciplinas[codigo]?.student?.concluida ?? false;
        mensagens.mostrar({ nivel: "aviso", titulo: "Não foi possível alterar a conclusão", linhas: [erroMensagem(erro)] });
      }
    });
    return label;
  }

  function reconstruir({ grade, rotas }) {
    if (!ativo) return;
    atualizarBotoes();
    const foco = camada.contains(document.activeElement) ? document.activeElement.dataset : null;
    const fragmento = document.createDocumentFragment();
    contatos = [];
    for (const r of rotas.values()) {
      for (const [i, p] of (r.quinas ?? []).entries()) fragmento.append(alcaQuina(r, p, i));
      for (const [ponta, codigo, p] of [
        ["saida", r.mae, r.contatoMae], ["entrada", r.filho, r.contatoFilho],
      ]) {
        contatos.push({ ...p, id: chaveContato(r, ponta), ponta, codigo,
          filho: r.filho, mae: r.mae, tipo: r.tipo });
      }
    }
    if (!contatos.some((c) => c.id === selecionado)) selecionado = null;
    for (const c of contatos) fragmento.append(alcaContato(c));
    for (const [codigo, d] of Object.entries(grade?.disciplinas ?? {})) {
      if (desenhado(d)) fragmento.append(checkbox(codigo, d));
    }
    if (alvoSnap) {
      const guia = posicionar(elemento("span", "ed-guia-snap", `Coluna ${alvoSnap.indice}`),
        alvoSnap.x, alvoSnap.y - LADO_NO / 2);
      guia.dataset.ui = "ed-alvo-snap";
      guia.setAttribute("aria-hidden", "true");
      fragmento.append(guia);
    }
    camada.replaceChildren(fragmento);
    if (foco?.ui) {
      // Não interpolar códigos importados em seletor CSS. Restitui foco de
      // teclado apenas ao controle semanticamente idêntico após redesenho.
      const novo = [...camada.querySelectorAll("[data-ui]")].find((el) =>
        ["ui", "codigo", "filho", "mae", "ponta", "indice"].every((k) => el.dataset[k] === foco[k]));
      novo?.focus({ preventScroll: true });
    }
  }

  btnReorganizar.addEventListener("click", async () => {
    const original = estado.grade;
    if (!ativo || !original || estado.emGesto || gestos.ocupado || reorganizando) return;
    const token = geracao;
    const plano = algoritmo.value === "preferencias" ? planejamento.obterPlano() : null;
    if (algoritmo.value === "preferencias" && !plano) {
      mensagens.discreto("Informe uma carga horária máxima válida em Planejamento.");
      return;
    }
    const modoLayout = algoritmo.value;
    reorganizando = true;
    atualizarBotoes();
    try {
      const sim = await mensagens.confirmar({
        titulo: "Reorganizar a grade?",
        texto: "As posições, faces e quinas manuais serão substituídas pelo layout automático.",
        rotuloSim: "Reorganizar", rotuloNao: "Cancelar",
      });
      if (!sim || !ativo || geracao !== token || estado.grade !== original || gestos.ocupado) return;
      estado.aplicar("Reorganizar grade", (g) => {
        const posicoes = reorganizar(g, { ...medidas, algoritmo: "incremental", ...(modoLayout === "preferencias" ? { colunasPorCodigo: plano.colunas } : {}) });
        aplicarReorganizacao(g, posicoes, { completarArestas });
      });
      grafo.registrarLayoutPlanejado(plano);
    } catch (erro) { mensagens.discreto(erroMensagem(erro)); }
    finally { reorganizando = false; atualizarBotoes(); }
  });

  return {
    id: "editar", titulo: "Editar", painel, abrirPopover: abrirEditor,
    aoAtivar() {
      if (ativo) return;
      ativo = true;
      geracao++;
      grafo.definirDestaque(null);
      gestos.ativar();
      optativas.aoAtivar();
      planejamento.ativar();
      offRenderizar = grafo.aoRenderizar(reconstruir);
      offEstado = estado.aoMudar(({ origem }) => {
        if (origem !== "persistencia") fecharPopover();
        atualizarBotoes();
        if (origem === "abrir" || origem === "limpar") {
          selecionado = null;
          gestos.cancelar();
        }
      });
      grafo.definirModo({
        nome: "editar",
        aoCancelarGesto: () => gestos.cancelar(),
        aoPressionarNo: operacaoNo,
        aoPressionarAresta: operacaoAresta,
        aoClicarNo(codigo, ev) {
          if (!ev || ev.button === 0) abrirEditor(codigo);
        },
        aoClicarFundo() { fecharPopover(); },
      });
      reconstruir({ grade: estado.grade, rotas: grafo.rotas });
    },
    aoDesativar() {
      if (!ativo) return;
      ativo = false;
      geracao++;
      offEstado?.();
      offRenderizar?.();
      gestos.desativar();
      optativas.aoDesativar();
      planejamento.desativar();
      fecharPopover();
      selecionado = null;
      contatos = [];
      camada.replaceChildren();
      grafo.definirDestaque(null);
      grafo.definirModo(null);
    },
  };
}
