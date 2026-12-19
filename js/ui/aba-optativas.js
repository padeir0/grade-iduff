// Aba Optativas: orquestra ações do estado e usa o grafo somente pelo contrato.
import { adicionarAoGrafo, listarForaDoGrafo, filtrarForaDoGrafo } from "../core/nografo.js";
import { posicaoLivre } from "../core/layout.js";
import { corPadrao } from "../core/paleta.js";
import { completarArestas, LADO_NO, STUB } from "../core/rota.js";
import { criarArrastoOptativas } from "./optativas-arrasto.js";

const SECOES = [
  ["optativas", "Optativas", "Nenhuma optativa fora do grafo."],
  ["eletivas", "Eletivas", "Nenhuma eletiva fora do grafo."],
  ["removidas", "Removidas do grafo", "Nenhuma obrigatória removida."],
];

function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// O painel é independente do renderizador: existe e se atualiza mesmo sem
// grade. Apenas uma ação confirmada (botão ou soltura válida) altera o estado.
export function criarAba(app) {
  const { estado, grafo, mensagens } = app;
  const painel = elemento("div", "optativas");
  const lista = elemento("div", "optativas-lista");
  lista.dataset.ui = "lista-optativas";
  const rotuloBusca = elemento("label", "optativas-busca", "Pesquisar disciplinas");
  const busca = elemento("input", "g-campo");
  busca.type = "search";
  busca.placeholder = "Nome ou código";
  busca.dataset.ui = "buscar-optativas";
  rotuloBusca.append(busca);
  painel.append(rotuloBusca, lista);
  let ativa = false;
  let fora = new Set();

  function preFora(codigo) {
    return (estado.grade?.disciplinas[codigo]?.pre ?? [])
      .filter((pre) => fora.has(pre));
  }

  function adicionar(codigo, ponto) {
    if (!ativa || !estado.grade || !fora.has(codigo)) return;
    const faltantes = preFora(codigo);
    try {
      estado.aplicar("Adicionar ao grafo", (rascunho) => {
        adicionarAoGrafo(rascunho, codigo, ponto, {
          posicaoLivre, corPadrao, completarArestas, lado: LADO_NO, stub: STUB,
        });
      });
    } catch (erro) {
      mensagens.mostrar({
        nivel: "erro", titulo: "Não foi possível adicionar ao grafo",
        linhas: [String(erro.message ?? erro)],
      });
      return;
    }
    if (faltantes.length) {
      mensagens.discreto(`${codigo}: pré-requisitos fora do grafo: ${faltantes.join(", ")}. As arestas aparecerão quando forem adicionados.`);
    }
  }

  function adicionarAoCentro(codigo) {
    const { x0, x1, y0, y1 } = grafo.areaVisivel();
    adicionar(codigo, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
  }

  const arrasto = criarArrastoOptativas(grafo, adicionar);

  function criarItem(disciplina) {
    const { codigo, nome, cargaHoraria } = disciplina;
    const item = elemento("li", "optativas-item");
    const alca = elemento("span", "g-botao optativas-alca", "↕");
    alca.title = "Arraste para o grafo";
    // A ação equivalente, acessível também pelo teclado, é o botão ao lado.
    alca.setAttribute("aria-hidden", "true");
    const dados = elemento("div", "optativas-dados");
    dados.append(
      elemento("strong", "optativas-nome", nome),
      elemento("span", "optativas-meta", `${codigo} · ${cargaHoraria} h`),
    );
    const faltantes = preFora(codigo);
    if (faltantes.length) {
      dados.append(elemento("span", "optativas-aviso",
        `! Pré-requisitos fora do grafo: ${faltantes.join(", ")}`));
    }
    const botao = elemento("button", "g-botao optativas-adicionar", "Adicionar ao grafo");
    botao.type = "button";
    botao.dataset.ui = "btn-adicionar-ao-grafo";
    botao.dataset.codigo = codigo;
    botao.setAttribute("aria-label", `Adicionar ao grafo: ${nome} (${codigo})`);
    botao.addEventListener("click", () => adicionarAoCentro(codigo));
    item.append(alca, dados, botao);
    item.addEventListener("pointerdown", (ev) => {
      if (ativa) arrasto.iniciar(ev, item, alca, disciplina);
    });
    return item;
  }

  function renderizar() {
    arrasto.cancelar();
    const scroll = painel.scrollTop;
    const listas = listarForaDoGrafo(estado.grade);
    fora = new Set(Object.values(listas).flat().map(({ codigo }) => codigo));
    const filtradas = filtrarForaDoGrafo(listas, busca.value);
    busca.disabled = !estado.grade;
    lista.replaceChildren();
    if (!estado.grade) {
      lista.append(elemento("p", "optativas-vazio", "Abra uma grade para listar as disciplinas."));
    } else {
      for (const [chave, titulo, vazio] of SECOES) {
        const secao = elemento("section", "optativas-secao");
        secao.append(elemento("h2", "optativas-titulo", titulo));
        if (listas[chave].length === 0) {
          secao.append(elemento("p", "optativas-vazio", vazio));
        } else if (filtradas[chave].length === 0) {
          secao.append(elemento("p", "optativas-vazio", "Nenhum resultado."));
        } else {
          const itens = elemento("ul", "g-lista optativas-itens");
          for (const d of filtradas[chave]) itens.append(criarItem(d));
          secao.append(itens);
        }
        lista.append(secao);
      }
    }
    painel.scrollTop = scroll;
  }

  busca.addEventListener("input", () => {
    painel.scrollTop = 0;
    renderizar();
  });
  estado.aoMudar(({ origem }) => {
    // Notificação de persistência não altera o conteúdo nem deve abortar um drag.
    // Movimentos no modo Editar chegam a cada pointermove. O painel oculto
    // é atualizado ao ativar, sem reconstruir a lista a cada movimento.
    if (origem !== "persistencia" && (ativa || origem !== "gesto")) renderizar();
  });
  renderizar();

  return {
    id: "optativas",
    titulo: "Optativas",
    painel,
    aoAtivar() {
      ativa = true;
      grafo.definirModo({ nome: "fixo" });
      renderizar();
    },
    aoDesativar() {
      ativa = false;
      arrasto.cancelar();
      grafo.definirDestaque(null);
      // Esta aba nunca cria ferramentas, nem ocupa camadas alheias.
    },
  };
}
