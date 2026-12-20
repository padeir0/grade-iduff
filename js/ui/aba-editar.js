import { LADO_NO, STUB, completarArestas } from "../core/rota.js";
import { reorganizar, encaixarColuna, distribuir, FATOR_DISTRIBUICAO, passoColunas, ORIGEM_COLUNAS } from "../core/layout.js";
import {
  marcarConcluida, moverNo, aplicarReorganizacao, aplicarDistribuicao,
} from "../core/edicao.js";
import { criarGestosEdicao } from "./editar-gestos.js";
import { mostrarEditor } from "./editar-popover.js";
import { criarPainelPlanejamento } from "./planejamento.js";
import { criarPainelOptativas } from "./aba-optativas.js";
import { elemento, botao, erroMensagem } from "./editar-dom.js";

const centro = (d) => ({ x: d.view.x, y: d.view.y });
const desenhado = (d) => (d.view?.noGrafo ?? d.tipo === "obrigatoria")
  && Number.isFinite(d.view?.x) && Number.isFinite(d.view?.y);

function posicionar(el, x, y) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  return el;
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
  painel.append(elemento("p", "", "Arraste disciplinas para organizar a grade. As arestas contornam os nós automaticamente."),
    elemento("p", "", "Clique na disciplina para editar; use o checkbox para marcar como concluída."),
    linhaDistribuicao, campoAlgoritmo, btnReorganizar);

  const gestos = criarGestosEdicao(app);
  let ativo = false;
  let geracao = 0;
  let offRenderizar, offEstado;
  let popover = null;
  let reorganizando = false;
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

  // Checkboxes estáveis: mover um nó não reconstrói controles dos outros.
  const checkboxes = new Map();
  function reconstruir({ grade }) {
    if (!ativo) return;
    atualizarBotoes();
    const visiveis = new Set();
    for(const [codigo,d] of Object.entries(grade?.disciplinas??{})){
      if(!desenhado(d))continue;
      visiveis.add(codigo);
      let registro=checkboxes.get(codigo);
      if(!registro){
        const el=checkbox(codigo,d);
        registro={el,assinatura:null};checkboxes.set(codigo,registro);camada.append(el);
      }
      const assinatura=JSON.stringify([d.view.x,d.view.y,d.student?.concluida,d.nome]);
      if(assinatura!==registro.assinatura){
        posicionar(registro.el,d.view.x+LADO_NO/2-2,d.view.y-LADO_NO/2+2);
        const input=registro.el.querySelector("input");
        input.checked=Boolean(d.student?.concluida);
        const texto=`Concluída: ${d.nome??codigo} (${codigo})`;
        input.setAttribute("aria-label",texto);registro.el.title=texto;
        registro.assinatura=assinatura;
      }
    }
    for(const [codigo,r] of checkboxes)if(!visiveis.has(codigo)){r.el.remove();checkboxes.delete(codigo);}
    if (alvoSnap) {
      let guia=camada.querySelector('[data-ui="ed-alvo-snap"]');
      if(!guia){guia=elemento("span","ed-guia-snap");guia.dataset.ui="ed-alvo-snap";guia.setAttribute("aria-hidden","true");camada.append(guia);}
      guia.textContent=`Coluna ${alvoSnap.indice}`;
      posicionar(guia,alvoSnap.x,alvoSnap.y-LADO_NO/2);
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
        texto: plano ? "Somente as posições das obrigatórias pendentes visíveis serão substituídas. Concluídas e opcionais permanecem onde estão." : "As posições de todas as disciplinas visíveis poderão mudar.",
        rotuloSim: "Reorganizar", rotuloNao: "Cancelar",
      });
      if (!sim || !ativo || geracao !== token || estado.grade !== original || gestos.ocupado) return;
      const fixos = new Set(), concluidas = [];
      if (plano) for (const [c,d] of Object.entries(original.disciplinas)) {
        if (!desenhado(d)) continue;
        if (d.student?.concluida || d.tipo !== "obrigatoria") fixos.add(c);
        if (d.student?.concluida) concluidas.push(d.view.x);
      }
      const inicio = concluidas.length ? Math.max(...concluidas) + passoColunas(medidas) : ORIGEM_COLUNAS;
      const posicoes = reorganizar(original, { ...medidas, fixos, ...(modoLayout === "preferencias" ?
        { colunasPorCodigo: new Map([...plano.colunas].map(([c,p])=>[c,p-1])), origemX: inicio } : {}) });
      if (!posicoes.size) { mensagens.discreto("Não há disciplinas obrigatórias pendentes visíveis para reorganizar."); return; }
      if ([...posicoes].some(([c,p])=>p.x!==original.disciplinas[c].view.x || p.y!==original.disciplinas[c].view.y))
        estado.aplicar("Reorganizar grade", g => aplicarReorganizacao(g, posicoes, { completarArestas }));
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
          gestos.cancelar();
        }
      });
      grafo.definirModo({
        nome: "editar",
        aoCancelarGesto: () => gestos.cancelar(),
        aoPressionarNo: operacaoNo,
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
      checkboxes.clear();
      camada.replaceChildren();
      grafo.definirDestaque(null);
      grafo.definirModo(null);
    },
  };
}
