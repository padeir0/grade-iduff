// ui/aba-visualizar.js
// Aba "Visualizar" (spec §5.5, §5.6, §5.8): clicar num nó destaca seus
// requisitos e abre o popover de leitura. Somente leitura: nada aqui altera a
// grade.
//
// Esta é a fiação com o `app` real (contrato da casca, trilha 06) e com o
// `document`. A lógica está em `visualizar-controle.js` (testada em Node com
// objetos falsos) e o DOM em `visualizar-ficha.js` (testado com um `document`
// falso); aqui só se ligam as peças, e só o navegador confere esta ligação.
//
// A casca importa este módulo por `import()` dinâmico e chama, na ordem:
// `criarAba(app)`, `aoDesativar()` da aba anterior e `aoAtivar()` desta.

import { criarControleVisualizar } from "./visualizar-controle.js";
import { criarRaizLeitura, montarPainelVisualizar, preencherLeitura } from "./visualizar-ficha.js";

export function criarAba(app) {
  const painel = montarPainelVisualizar(document);

  const controle = criarControleVisualizar({
    grafo: app.grafo,
    estado: app.estado,
    popover: app.popover,
    doc: document,
    conteudo: {
      criar: () => criarRaizLeitura(document),
      preencher: (raiz, ficha) => preencherLeitura(document, raiz, ficha),
    },
  });

  return {
    id: "visualizar",
    titulo: "Visualizar",
    painel,
    abrirPopover: (codigo) => controle.selecionar(codigo),
    aoAtivar() { controle.ativar(); },
    aoDesativar() { controle.desativar(); },
  };
}
