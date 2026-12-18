// core/menu-avisos.js
// Textos (pt-BR) dos avisos que a casca mostra por conta própria: o que dizer ao
// abrir a grade salva, quando a gravação falha e quando uma aba não carrega.
// Funções puras: recebem o que o `estado` informa e devolvem o que a UI exibe.
// Os textos são PROPOSTAS (T06-D8), reunidos aqui para o autor revisar num lugar só.

const plural = (n, singular, pluralTexto) => (n === 1 ? singular : pluralTexto);

const textoDoErro = (erro) => {
  if (erro && erro.message !== undefined && String(erro.message) !== "") return String(erro.message);
  if (erro === undefined || erro === null || erro === "") return "erro desconhecido";
  return String(erro);
};

// Resultado de `estado.carregarSalvo()` -> aviso, ou `null` se nada a dizer.
//   inválida: aviso DISCRETO (contrato). O texto diz o que acontece com o dado
//     guardado: ele só é sobrescrito quando o usuário abrir outra grade (T03-D11),
//     não "continua guardado para sempre".
//   erro:     idem, com o motivo da leitura.
//   aberta com descartes: caixa de aviso com as linhas, porque o que foi
//     descartado (e o `student` descartado, "em estilo de erro", spec §3.6) é
//     informação que o usuário precisa ler, e um aviso que some não serve.
export function avisoDeCarga({ situacao, mensagens = [], studentDescartado = false }) {
  const lista = Array.isArray(mensagens) ? mensagens.map(String) : [];
  if (situacao === "invalida") {
    const n = lista.length;
    const problemas = n > 0 ? ` (${n} ${plural(n, "problema", "problemas")})` : "";
    return {
      tipo: "discreto",
      texto: `A grade salva neste navegador não passou na validação${problemas} e não foi aberta. Ela só será substituída quando você abrir outra grade.`,
    };
  }
  if (situacao === "erro") {
    return { tipo: "discreto", texto: `Não foi possível ler a grade salva: ${(lista[0] ?? "erro desconhecido").replace(/\.$/, "")}.` };
  }
  if (situacao === "aberta" && (lista.length > 0 || studentDescartado)) {
    return {
      tipo: "mostrar",
      nivel: studentDescartado ? "erro" : "aviso",
      titulo: "Grade restaurada com ajustes",
      linhas: lista.length > 0 ? lista : ["Os dados do aluno salvos eram inválidos e foram descartados."],
    };
  }
  return null;
}

// `estado.persistencia` (só falhas) -> caixa de aviso, ou `null` se está tudo bem.
export function avisoDePersistencia(persistencia) {
  if (!persistencia || persistencia.ok) return null;
  if (persistencia.semArmazenamento) {
    return {
      nivel: "aviso",
      titulo: "Sem armazenamento no navegador",
      linhas: [
        "Este navegador não permite guardar dados deste site (modo privado ou armazenamento bloqueado). O app funciona, mas as alterações serão perdidas ao fechar a página.",
        "Para guardá-las, use Exportar JSON na aba Importar/Exportar.",
      ],
    };
  }
  return {
    nivel: "aviso",
    titulo: "Não foi possível salvar",
    linhas: [
      `O navegador recusou a gravação: ${textoDoErro(persistencia.erro).replace(/\.$/, "")}.`,
      "Use Exportar JSON na aba Importar/Exportar para não perder as alterações.",
    ],
  };
}

// Painel de uma aba que não carregou (contrato: "Esta aba não pôde ser carregada: <erro>").
export function textoAbaIndisponivel(erro) {
  return `Esta aba não pôde ser carregada: ${textoDoErro(erro)}`;
}
