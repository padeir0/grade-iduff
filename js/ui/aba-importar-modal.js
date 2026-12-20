// ui/aba-importar-modal.js (trilha 07)
// Modal "Que tipo de arquivo é este?", mostrado quando um arquivo é solto FORA do
// painel da aba (spec §5.8 pede arrastar-e-soltar; o usuário decidiu que, soltando
// na página, ele escolhe o tipo). Soltar DENTRO do painel importa direto, pela
// detecção por conteúdo.
//
// É um modal próprio, e não `app.mensagens.confirmar`, porque o contrato da casca
// só tem sim/não, e aqui a resposta é uma entre N opções (hoje 2; a lista vem de
// `TIPOS_ARQUIVO` para crescer sem mexer neste arquivo).
//
// Devolve uma Promise do `id` escolhido, ou `null` se cancelou (Esc, clique fora,
// "Cancelar"). `promessa.cancelar()` fecha por fora (a aba pode ser desativada
// com o modal aberto).

import { el } from "./aba-importar-dom.js";
import { formatarTamanho } from "../core/importacao.js";

let contador = 0;

export function escolherTipoArquivo({ nome, tamanho, sugerido = null, tipos }) {
  const id = `aba-importar-modal-${++contador}`;
  const anterior = document.activeElement;
  let fechar;

  const promessa = new Promise((resolver) => {
    const escolhido = tipos.some((t) => t.id === sugerido) ? sugerido : tipos[0].id;

    const radios = tipos.map((t) => el("input", {
      type: "radio", name: `${id}-tipo`, value: t.id, id: `${id}-${t.id}`, checked: t.id === escolhido,
      "data-ui": "modal-tipo-opcao",
    }));
    const opcoes = tipos.map((t, i) => el("label", { class: "aba-importar-modal__opcao", for: `${id}-${t.id}` },
      radios[i], el("span", {}, t.rotulo)));

    const botaoOk = el("button", { type: "button", class: "g-botao", "data-ui": "modal-tipo-ok" }, "Importar");
    const botaoCancelar = el("button", { type: "button", class: "g-botao", "data-ui": "modal-tipo-cancelar" }, "Cancelar");

    const janela = el("div", {
      class: "g-janela aba-importar-modal", role: "dialog", "aria-modal": "true",
      "aria-labelledby": `${id}-titulo`, "data-ui": "modal-tipo",
    },
    el("div", { class: "g-barra-titulo", id: `${id}-titulo` }, "Que tipo de arquivo é este?"),
    el("div", { class: "aba-importar-modal__corpo" },
      el("p", { class: "aba-importar-modal__arquivo" }, `${nome || "Arquivo"}${tamanho != null ? ` (${formatarTamanho(tamanho)})` : ""}`),
      el("div", { class: "aba-importar-modal__opcoes", role: "radiogroup" }, opcoes),
      el("p", { class: "aba-importar__nota" }, "Escolha Histórico escolar para atualizar as notas e conclusões sem substituir a grade."),
      el("div", { class: "aba-importar-modal__botoes" }, botaoCancelar, botaoOk)));

    const fundo = el("div", { class: "aba-importar-modal__fundo" }, janela);

    let fechado = false;
    fechar = (valor) => {
      if (fechado) return;
      fechado = true;
      document.removeEventListener("keydown", aoTeclar, true);
      fundo.remove();
      if (anterior && typeof anterior.focus === "function") anterior.focus();
      resolver(valor);
    };

    const marcado = () => radios.find((r) => r.checked)?.value ?? null;

    // Esc cancela, Enter confirma e Tab fica preso no modal (um modal que deixa
    // o foco escapar para a página atrás permite ativar um botão coberto).
    function aoTeclar(ev) {
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fechar(null); return; }
      if (ev.key === "Enter" && ev.target !== botaoCancelar) { ev.preventDefault(); fechar(marcado()); return; }
      if (ev.key !== "Tab") return;
      const foco = [...radios.filter((r) => r.checked), botaoCancelar, botaoOk];
      const i=foco.indexOf(document.activeElement);
      if(i<0||(ev.shiftKey&&i===0)||(!ev.shiftKey&&i===foco.length-1)){
        ev.preventDefault();foco[ev.shiftKey?foco.length-1:0]?.focus();
      }
    }
    botaoOk.addEventListener("click",()=>fechar(marcado()));
    botaoCancelar.addEventListener("click",()=>fechar(null));
    fundo.addEventListener("click",ev=>{if(ev.target===fundo)fechar(null);});
    document.addEventListener("keydown",aoTeclar,true);
    document.body.append(fundo);
    radios.find(r=>r.checked)?.focus();
  });
  promessa.cancelar=()=>fechar?.(null);
  return promessa;
}
