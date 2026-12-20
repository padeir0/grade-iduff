// Modo de leitura do grafo, independente de uma aba (etapa 15).
// A casca ativa este controlador fora de Editar.
import { criarControleVisualizar } from "./visualizar-controle.js";
import { criarRaizLeitura, preencherLeitura } from "./visualizar-ficha.js";

export function criarModoLeitura(app, documento = document) {

  const controle = criarControleVisualizar({
    grafo: app.grafo,
    estado: app.estado,
    popover: app.popover,
    doc: documento,
    conteudo: {
      criar: () => criarRaizLeitura(documento),
      preencher: (raiz, ficha) => preencherLeitura(documento, raiz, ficha),
    },
  });

  return {
    abrirPopover: (codigo) => controle.selecionar(codigo),
    aoAtivar() { controle.ativar(); },
    aoDesativar() { controle.desativar(); },
  };
}
