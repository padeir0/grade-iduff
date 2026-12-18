// main.js
// Ponto de entrada de `index.html` e `tutorial.html`. Os dois HTMLs são iguais,
// salvo a flag `window.GRADE_MODO = "tutorial"` que o segundo define ANTES deste
// módulo (spec §7).

const modo = window.GRADE_MODO === "tutorial" ? "tutorial" : "normal";

// Falha ao montar: em vez de uma página em branco, diz o que houve. `textContent`
// porque a mensagem de erro pode trazer texto vindo de dados.
function mostrarFalha(erro) {
  console.error(erro);
  const raiz = document.getElementById("raiz") ?? document.body;
  const caixa = document.createElement("div");
  caixa.className = "g-janela";
  caixa.style.cssText = "margin:16px;max-width:520px;";
  const titulo = document.createElement("div");
  titulo.className = "g-barra-titulo";
  titulo.textContent = "Não foi possível iniciar";
  const texto = document.createElement("p");
  texto.style.cssText = "margin:12px 8px;overflow-wrap:anywhere;";
  texto.textContent = erro && erro.message ? erro.message : String(erro);
  caixa.append(titulo, texto);
  raiz.replaceChildren(caixa);
}

let app = null;
try {
  const { montarApp } = await import("./ui/app.js");
  app = await montarApp({ modo });
} catch (erro) {
  mostrarFalha(erro);
}

// O tutorial (trilha 11) é carregado só no modo tutorial; se faltar, a UI segue
// utilizável e o usuário é avisado.
if (app && modo === "tutorial") {
  try {
    const { iniciarTutorial } = await import("./ui/tutorial.js");
    await iniciarTutorial(app);
  } catch (erro) {
    console.error(erro);
    app.mensagens.mostrar({
      nivel: "erro",
      titulo: "Tutorial indisponível",
      linhas: [`Não foi possível iniciar o tutorial: ${erro && erro.message ? erro.message : erro}`],
    });
  }
}
