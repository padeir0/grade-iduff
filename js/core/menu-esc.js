// core/menu-esc.js
// Pilha de camadas que reagem ao `Esc` (caixa de mensagem, popover, legenda).
// Um único listener global de teclado pergunta a esta pilha quem trata a tecla.
//
// ES module puro, sem DOM. Vive em `core/` para ser testado em Node.
//
// Por que PRIORIDADE e não só "o último que abriu": a caixa de mensagem pode ser
// aberta DE DENTRO do popover (um erro ao salvar, uma confirmação), mas também a
// pedido de outro código enquanto o popover já existe; nos dois casos o `Esc`
// deve fechar primeiro a mensagem, que está por cima. Com a mesma prioridade
// vence quem registrou por último (duas mensagens empilhadas fecham de cima para
// baixo).

export const PRIORIDADE_LEGENDA = 5;
export const PRIORIDADE_POPOVER = 10;
export const PRIORIDADE_MENSAGEM = 20;

export function criarPilhaEsc() {
  const itens = [];
  let sequencia = 0;

  return {
    // Registra uma camada. Devolve a função que a remove (idempotente).
    registrar(prioridade, aoEsc) {
      if (typeof prioridade !== "number" || Number.isNaN(prioridade)) {
        throw new TypeError("a prioridade deve ser um número");
      }
      if (typeof aoEsc !== "function") throw new TypeError("aoEsc deve ser uma função");
      const item = { prioridade, aoEsc, ordem: sequencia++ };
      itens.push(item);
      return () => {
        const i = itens.indexOf(item);
        if (i >= 0) itens.splice(i, 1);
      };
    },

    // Entrega o `Esc` à camada do topo. `true` = alguém tratou (o chamador faz
    // `preventDefault`); `false` = pilha vazia, a tecla segue seu caminho.
    // A camada é retirada da lista ANTES de ser chamada: ela costuma se fechar
    // (e se remover) sozinha, e uma que lança não pode ficar presa no topo
    // engolindo todos os `Esc` seguintes.
    tratar() {
      if (itens.length === 0) return false;
      let topo = itens[0];
      for (const item of itens) {
        if (item.prioridade > topo.prioridade || (item.prioridade === topo.prioridade && item.ordem > topo.ordem)) {
          topo = item;
        }
      }
      itens.splice(itens.indexOf(topo), 1);
      topo.aoEsc();
      return true;
    },

    get tamanho() {
      return itens.length;
    },
  };
}
