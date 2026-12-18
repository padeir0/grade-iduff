import { completarAluno, DIFICULDADES } from "../core/aluno.js";
import { PALETA, normalizarCor, corPadrao } from "../core/paleta.js";
import { removerDoGrafo } from "../core/nografo.js";
import { definirCor, salvarAluno, dependentesDesenhados } from "../core/edicao.js";
import { elemento, botao, campo, erroMensagem } from "./editar-dom.js";

function entradaNota(valor) {
  const input = elemento("input", "g-campo");
  input.type = "text";
  input.inputMode = "decimal";
  input.value = valor === null ? "" : String(valor).replace(".", ",");
  return input;
}

function opcao(select, valor, texto) {
  const item = elemento("option", "", texto);
  item.value = valor;
  select.append(item);
}

// O conteúdo é um formulário local: fechar/cancelar nunca escreve na grade.
// Salvar aluno e cor é uma transação só; falha mantém o popover e suas entradas.
export function mostrarEditor(app, codigo, mostrar, vigente) {
  const { estado, mensagens } = app;
  const original = estado.grade;
  const d = original?.disciplinas[codigo];
  if (!d || !(d.view?.noGrafo ?? d.tipo === "obrigatoria")) return;
  const aluno = completarAluno(d.student);
  const form = elemento("form", "ed-popover g-janela");
  form.dataset.ui = "popover-edicao";
  form.dataset.codigo = codigo;
  const titulo = elemento("h2", "ed-titulo", d.nome ?? codigo);
  const codigoEl = elemento("p", "ed-codigo", codigo);
  const concluida = elemento("input");
  concluida.type = "checkbox";
  concluida.name = "concluida";
  concluida.checked = aluno.concluida;
  const media = entradaNota(aluno.media);
  const vs = entradaNota(aluno.notaVs);
  media.name = "media";
  vs.name = "notaVs";
  const dificuldade = elemento("select", "g-campo");
  dificuldade.name = "dificuldade";
  opcao(dificuldade, "", "Não definida");
  const nomes = ["Fácil", "Média", "Difícil"];
  for (const n of DIFICULDADES) opcao(dificuldade, String(n), nomes[n - 1]);
  dificuldade.value = aluno.dificuldade === null ? "" : String(aluno.dificuldade);

  const cor = elemento("select", "g-campo");
  cor.name = "cor";
  const atual = normalizarCor(d.view?.color) ?? corPadrao(codigo);
  if (!PALETA.some((p) => p.cor === atual)) opcao(cor, atual, `Importada (${atual})`);
  for (const p of PALETA) opcao(cor, p.cor, p.nome);
  cor.value = atual;
  const amostra = elemento("span", "ed-amostra");
  amostra.setAttribute("aria-hidden", "true");
  function atualizarAmostra() { amostra.style.backgroundColor = cor.value; }
  cor.addEventListener("change", atualizarAmostra);
  atualizarAmostra();
  const grupoCor = elemento("span", "ed-grupo-cor");
  grupoCor.append(cor, amostra);

  const errosEl = elemento("ul", "ed-erros");
  errosEl.setAttribute("role", "alert");
  errosEl.hidden = true;
  function exibirErros(erros) {
    errosEl.replaceChildren(...erros.map((e) => elemento("li", "", e)));
    errosEl.hidden = erros.length === 0;
  }

  const salvar = botao("Salvar");
  salvar.type = "submit";
  const cancelar = botao("Cancelar");
  const remover = botao("Remover do grafo");
  remover.classList.add("ed-remover");
  const acoes = elemento("div", "ed-acoes");
  acoes.append(salvar, cancelar);
  form.append(titulo, codigoEl, campo("Concluída", concluida),
    campo("Média", media), campo("Nota VS", vs), campo("Dificuldade", dificuldade),
    campo("Cor", grupoCor), errosEl, acoes, remover);
  const janela = mostrar(codigo, form);
  cancelar.addEventListener("click", () => janela.fechar());

  function atualAindaValido() {
    return vigente() && estado.grade === original;
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!atualAindaValido()) return;
    let resultado;
    try {
      estado.aplicar("Editar disciplina", (rascunho) => {
        resultado = salvarAluno(rascunho, codigo, {
          concluida: concluida.checked, media: media.value,
          notaVs: vs.value, dificuldade: dificuldade.value,
        });
        // O store só descarta a transação se o mutador lançar.
        if (!resultado.ok) throw new Error("Dados do aluno inválidos.");
        definirCor(rascunho, codigo, cor.value, { normalizarCor });
      });
      janela.fechar();
    } catch (erro) {
      exibirErros(resultado?.ok === false ? resultado.erros : [erroMensagem(erro)]);
      janela.atualizar();
    }
  });

  remover.addEventListener("click", async () => {
    if (!atualAindaValido()) return;
    remover.disabled = true;
    try {
      const dependentes = dependentesDesenhados(original, codigo);
      if (d.tipo === "obrigatoria" && dependentes.length) {
        const sim = await mensagens.confirmar({
          titulo: "Remover disciplina do grafo?",
          texto: `${codigo} tem ${dependentes.length} disciplina(s) dependente(s) no grafo. Os requisitos e os dados do aluno serão preservados, mas as arestas ligadas a ela deixarão de aparecer.`,
          rotuloSim: "Remover", rotuloNao: "Cancelar",
        });
        if (!sim || !atualAindaValido()) return;
      }
      estado.aplicar("Remover disciplina do grafo", (rascunho) => removerDoGrafo(rascunho, codigo));
      janela.fechar();
    } catch (erro) {
      exibirErros([erroMensagem(erro)]);
      mensagens.discreto(erroMensagem(erro));
    } finally { remover.disabled = false; }
  });
}
