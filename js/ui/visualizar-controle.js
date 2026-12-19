// ui/visualizar-controle.js
// A máquina de estados do modo Visualizar: qual disciplina está selecionada,
// se o popover está aberto e o que cada evento (clique, Esc, mudança no
// estado, troca de aba) faz com isso.
//
// Por que separado de `aba-visualizar.js`: aqui está a lógica que pode errar
// (ordem dos eventos, popover que fecha sozinho, nó removido por baixo). Todas
// as dependências chegam por parâmetro (`grafo`, `estado`, `popover`, `doc`,
// `conteudo`), então o `node --test` roda isto com objetos falsos, sem DOM.
// `aba-visualizar.js` só liga as peças reais, e essa ligação é o único trecho
// que só dá para conferir no navegador.
//
// Regras (spec §5.5/§5.6 e respostas do usuário na trilha 08):
// - clicar num nó seleciona, pinta e abre o popover;
// - clicar no fundo, `Esc`, trocar de aba ou o nó sair do grafo: limpa e fecha;
// - o popover pode fechar SOZINHO (a casca o fecha em qualquer `pointerdown`
//   fora dele, o que inclui começar a arrastar para fazer pan). Nesse caso o
//   destaque FICA: assim dá para navegar pelo grafo com a cadeia pintada.
//   Tocar de novo no nó selecionado reabre o popover.

import { calcularDestaque, estaNoGrafo, montarFicha } from "../core/leitura.js";

// `conteudo` = { criar() -> HTMLElement, preencher(raiz, ficha) }: quem constrói
// o DOM do popover (`visualizar-ficha.js` na aba real, um registro nos testes).
export function criarControleVisualizar({ grafo, estado, popover, doc, conteudo }) {
  let ativo = false;
  let selecionado = null;
  // O popover aberto agora, ou null. Cada abertura cria um registro novo, e o
  // `aoFechar` só mexe em `aberto` se o registro ainda for ESSE: um aviso tardio
  // de um popover antigo (depois de outro já ter aberto) não pode apagar o do
  // novo.
  let aberto = null;
  let sairDoEstado = null;

  function fecharPopover() {
    const registro = aberto;
    if (registro === null) return;
    // Antes de chamar `fechar()`: se a casca responder com `aoFechar` de forma
    // síncrona, o registro já não é o atual e nada é refeito.
    aberto = null;
    registro.handle?.fechar();
  }

  function abrirPopover(grade) {
    fecharPopover();
    const raiz = conteudo.criar();
    conteudo.preencher(raiz, montarFicha(grade, selecionado));
    // `fechado`: a casca avisou `aoFechar` ainda dentro de `ancorar` (antes de
    // devolver o handle). Esse popover já nasceu fechado e não conta como aberto.
    const registro = { handle: null, raiz, fechado: false };
    const handle = popover.ancorar({
      codigo: selecionado,
      titulo: grade.disciplinas[selecionado].nome || selecionado,
      conteudo: raiz,
      aoFechar() {
        registro.fechado = true;
        if (aberto === registro) aberto = null; // fechou sozinho: o destaque fica
      },
    });
    registro.handle = handle;
    if (!registro.fechado) aberto = registro; // `aoFechar` síncrono: já nasceu fechado
  }

  function limpar() {
    if (selecionado === null) return;
    selecionado = null;
    fecharPopover();
    grafo.definirDestaque(null);
  }

  function selecionar(codigo) {
    const grade = estado.grade;
    // Nó que não está desenhado não deveria ser clicável. Se acontecer (corrida
    // com uma edição), o seguro é não selecionar nada em vez de pintar o vazio.
    if (!grade || !estaNoGrafo(grade, codigo)) {
      limpar();
      return;
    }
    if (codigo === selecionado) {
      // Segundo toque no mesmo nó: só reabre o popover, se ele fechou sozinho.
      if (aberto === null) abrirPopover(grade);
      return;
    }
    selecionado = codigo;
    grafo.definirDestaque(calcularDestaque(grade, codigo));
    abrirPopover(grade);
  }

  // `desfazer`/`refazer` rodam com esta aba ativa (Ctrl+Z e a mini-barra valem
  // em todas as abas), então a grade pode mudar por baixo da seleção.
  function aoMudarEstado(evento) {
    // Sem seleção não há o que refazer. Depois de `desativar` a seleção é sempre
    // null, então um aviso atrasado do estado cai aqui também.
    if (selecionado === null) return;
    const origem = evento?.origem;
    // Mudança só de persistência: a grade é a mesma, não há o que refazer.
    if (origem === "persistencia") return;
    const grade = evento?.grade ?? estado.grade;
    // Outra grade aberta ou a grade apagada: o código selecionado, se existir
    // na nova, seria outra coisa.
    if (origem === "abrir" || origem === "limpar" || !grade || !estaNoGrafo(grade, selecionado)) {
      limpar();
      return;
    }
    grafo.definirDestaque(calcularDestaque(grade, selecionado));
    if (aberto !== null) {
      conteudo.preencher(aberto.raiz, montarFicha(grade, selecionado));
      aberto.handle?.atualizar(); // o tamanho do conteúdo pode ter mudado
    }
  }

  function aoTecla(ev) {
    if (ev.key === "Escape") limpar();
  }

  return {
    get selecionado() { return selecionado; },
    get popoverAberto() { return aberto !== null; },
    selecionar,
    limpar,

    ativar() {
      if (ativo) return;
      ativo = true;
      grafo.definirModo({
        nome: "visualizar",
        aoClicarNo: (codigo) => selecionar(codigo),
        aoClicarFundo: () => limpar(),
      });
      sairDoEstado = estado.aoMudar(aoMudarEstado);
      // O `Esc` é escutado aqui e não só pelo popover da casca: com o popover
      // já fechado (depois de um pan) a seleção continua de pé, e o `Esc`
      // também precisa limpá-la.
      doc.addEventListener("keydown", aoTecla);
    },

    desativar() {
      if (!ativo) return;
      ativo = false;
      sairDoEstado?.();
      sairDoEstado = null;
      doc.removeEventListener("keydown", aoTecla);
      selecionado = null;
      fecharPopover();
      // Sempre, mesmo sem seleção: a próxima aba não pode herdar esmaecimento.
      grafo.definirDestaque(null);
    },
  };
}
