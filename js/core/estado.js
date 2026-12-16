// core/estado.js
// O store da grade: a grade atual, o histórico (desfazer/refazer), a persistência
// com debounce e as notificações (spec §3.8, §5.10). Todas as UIs (renderizador,
// casca, abas, tutorial) só falam com o resto do app por esta API.
//
// ES module, sem DOM e sem APIs de Node. Nada de global além de `setTimeout`/
// `clearTimeout` como PADRÃO de `agendar`/`cancelar` (ambos injetáveis, para o
// debounce ser testável sem relógio). O `storage` é sempre injetado.
//
// Visão geral
//   - `atual` é a grade CONFIRMADA. Durante um gesto, `estado.grade` mostra o
//     rascunho vivo do gesto, mas `atual` (e o que se grava) continua sendo a
//     grade de antes do gesto, até `concluir`.
//   - Toda grade que vira `atual` é uma cópia que ninguém mais referencia e, por
//     padrão, é congelada (`congelar`). O histórico guarda esses mesmos objetos:
//     desfazer/refazer não copiam nada.
//   - Ação confirmada ⇒ notifica `aoMudar` ⇒ (re)agenda a gravação.
//
// Decisões desta trilha estão no relatório (T03-D1…); aqui os comentários dizem
// o PORQUÊ de cada escolha que não é óbvia (D23).

import { serializar, validarGrade } from "./schema.js";
import { clonar, congelarProfundo } from "./estado-copia.js";
import { criarHistorico } from "./historico.js";
import { adaptadorLocalStorage, adaptadorMemoria, ErroSemArmazenamento } from "./estado-adaptadores.js";

export { adaptadorLocalStorage, adaptadorMemoria, ErroSemArmazenamento };

// ---------- helpers ----------

const ehFuncao = (v) => typeof v === "function";
const ehObjeto = (v) => typeof v === "object" && v !== null && !Array.isArray(v);

// Texto curto de uma exceção qualquer (pode lançar-se até `undefined` ou string).
const motivo = (erro) => (erro && erro.message !== undefined ? String(erro.message) : String(erro));

// Identidade de um erro de gravação para decidir se "mudou" (T03-D8): nome e
// mensagem. Dois `QuotaExceededError` seguidos são o MESMO problema.
const assinatura = (erro) => (erro == null ? "" : `${erro.name ?? ""}|${motivo(erro)}`);

// Rótulo do histórico: texto livre da UI (ex.: "Mover disciplina"). A UI monta
// "Desfazer: …" por conta própria; aqui só se exige que exista, porque um rótulo
// vazio apareceria como botão sem dica.
function exigirRotulo(rotulo) {
  if (typeof rotulo !== "string" || rotulo.trim() === "") {
    throw new TypeError("o rótulo da ação deve ser um texto não vazio");
  }
}

// `mutador` assíncrono não funciona: o rascunho seria confirmado ANTES de o
// mutador terminar, e as mudanças tardias cairiam num objeto já congelado e
// no histórico. Melhor recusar na hora, com explicação.
function executarMutador(mutador, rascunho) {
  if (!ehFuncao(mutador)) throw new TypeError("o mutador deve ser uma função");
  const retorno = mutador(rascunho);
  if (retorno && ehFuncao(retorno.then)) {
    throw new TypeError("o mutador deve ser síncrono (devolveu uma Promise)");
  }
}

// `abrir` só confere o mínimo que `serializar` e o resto do app pressupõem. A
// validação de verdade é `validarGrade`, que o chamador já rodou.
function exigirGrade(grade) {
  if (!ehObjeto(grade) || !ehObjeto(grade.disciplinas)) {
    throw new TypeError("a grade deve ser um objeto com `disciplinas`");
  }
}

// ---------- criarEstado ----------

// Cria um store.
//   adaptador          { ler, escrever, limpar } (ver estado-adaptadores.js)
//   preparar           (grade) -> grade; completa o que `validarGrade` deixa
//                      faltar (cor, x/y, arestas; D33). Só roda em `carregarSalvo`:
//                      `abrir` recebe a grade JÁ preparada, como no contrato.
//                      Injetado porque depende de módulos de outras trilhas
//                      (layout, paleta, rota).
//   profundidade       quantas ações o histórico guarda (spec: >= 100)
//   atrasoGravacaoMs   debounce da gravação; <= 0 grava na hora (T03-D6)
//   agendar, cancelar  `setTimeout`/`clearTimeout` ou falsos de teste
//   congelar           `true` (padrão): toda grade atual fica deep-frozen, e
//                      mutação fora de `aplicar`/gesto lança `TypeError` em vez
//                      de corromper o histórico em silêncio (T03-D2). Opcional e
//                      aditivo ao contrato; `false` desliga.
export function criarEstado({
  adaptador,
  preparar = (g) => g,
  profundidade = 100,
  atrasoGravacaoMs = 300,
  agendar = setTimeout,
  cancelar = clearTimeout,
  congelar = true,
} = {}) {
  if (!adaptador || !ehFuncao(adaptador.ler) || !ehFuncao(adaptador.escrever) || !ehFuncao(adaptador.limpar)) {
    throw new TypeError("o adaptador deve ter os métodos ler, escrever e limpar");
  }
  if (!ehFuncao(preparar)) throw new TypeError("`preparar` deve ser uma função");
  if (!ehFuncao(agendar) || !ehFuncao(cancelar)) throw new TypeError("`agendar` e `cancelar` devem ser funções");
  if (typeof atrasoGravacaoMs !== "number" || Number.isNaN(atrasoGravacaoMs)) {
    throw new RangeError("`atrasoGravacaoMs` deve ser um número");
  }

  const historico = criarHistorico(profundidade); // valida `profundidade`
  let atual = null;       // grade confirmada, ou null
  let gestoAtivo = null;  // registro do gesto aberto, ou null
  let pendente = false;   // há gravação agendada?
  let idTemporizador = null;
  let persistencia = Object.freeze({ ok: true, erro: null, semArmazenamento: false });
  const ouvintes = [];

  // O que a UI enxerga: o rascunho vivo durante um gesto, senão a grade confirmada.
  const gradeVisivel = () => (gestoAtivo ? gestoAtivo.rascunho : atual);

  // Uma grade confirmada: congelada (se pedido). É AQUI que uma grade ruim (ciclo,
  // função) é recusada, antes de qualquer estado mudar.
  const confirmar = (grade) => (congelar ? congelarProfundo(grade) : grade);

  // ---------- notificações ----------

  // Entrega um evento a todos os ouvintes, sincronamente, com o estado já
  // consistente. Evento congelado: um ouvinte não pode adulterar o que o próximo
  // recebe. Um ouvinte que lança NÃO impede os outros nem desfaz a ação (a grade
  // já mudou): o erro é relançado depois, por `agendar`, onde aparece no console
  // sem passar por `aplicar` (T03-D9).
  // `fase` só existe nos eventos de gesto: "andamento" | "concluido" | "cancelado" (T03-D3).
  function notificar(origem, fase) {
    const evento = { origem, grade: gradeVisivel() };
    if (fase !== undefined) evento.fase = fase;
    Object.freeze(evento);
    const falhas = [];
    for (const ouvinte of [...ouvintes]) {
      if (!ouvinte.ativo) continue; // saiu durante esta entrega
      try {
        ouvinte.cb(evento);
      } catch (erro) {
        falhas.push(erro);
      }
    }
    for (const erro of falhas) {
      agendar(() => { throw erro; }, 0);
    }
  }

  // ---------- persistência ----------

  // Registra o resultado de uma operação no adaptador. Devolve `true` se
  // `persistencia` MUDOU (e portanto vale notificar). Só transições notificam
  // (T03-D8): uma cota cheia falharia a cada gravação e a UI quer avisar uma vez.
  function registrarPersistencia(ok, erro = null) {
    const semArmazenamento = !ok && erro != null && erro.semArmazenamento === true;
    const novo = Object.freeze({ ok, erro: ok ? null : (erro ?? null), semArmazenamento });
    if (persistencia.ok === novo.ok
      && persistencia.semArmazenamento === novo.semArmazenamento
      && assinatura(persistencia.erro) === assinatura(novo.erro)) {
      return false;
    }
    persistencia = novo;
    return true;
  }

  function cancelarGravacaoPendente() {
    if (pendente) {
      cancelar(idTemporizador);
      pendente = false;
      idTemporizador = null;
    }
  }

  // Grava a grade CONFIRMADA (nunca o rascunho de um gesto: no meio do arrasto
  // ele pode estar pela metade). Nunca lança: falha vira `persistencia`.
  function gravar() {
    if (atual === null) return;
    let mudou;
    try {
      adaptador.escrever(serializar(atual));
      mudou = registrarPersistencia(true);
    } catch (erro) {
      mudou = registrarPersistencia(false, erro);
    }
    if (mudou) notificar("persistencia");
  }

  // Debounce "trailing": cada ação concluída reinicia a espera, e só a última
  // grava. Sem teto máximo: quem precisa garantir a gravação (fechar a aba)
  // chama `gravarAgora()`.
  function agendarGravacao() {
    cancelarGravacaoPendente();
    if (atrasoGravacaoMs <= 0) {
      gravar();
      return;
    }
    pendente = true;
    idTemporizador = agendar(() => {
      pendente = false;
      idTemporizador = null;
      gravar();
    }, atrasoGravacaoMs);
  }

  // ---------- gesto ----------

  // Encerra o gesto aberto, se houver, SEM notificar: `abrir`/`limpar`/
  // `carregarSalvo` substituem a grade inteira e já notificam isso (T03-D1).
  function abortarGesto() {
    if (gestoAtivo) {
      gestoAtivo.aberto = false;
      gestoAtivo = null;
    }
  }

  function exigirSemGesto(operacao) {
    if (gestoAtivo) {
      throw new Error(`não é possível ${operacao} com um gesto aberto (conclua ou cancele o gesto antes)`);
    }
  }

  // ---------- carregarSalvo ----------

  // Lê, valida e prepara o que está salvo, sem tocar no estado. Devolve o
  // resultado e, se for o caso, a grade já pronta.
  function lerSalvo() {
    let texto;
    try {
      texto = adaptador.ler();
    } catch (erro) {
      return {
        situacao: "erro",
        mensagens: [`não foi possível ler o armazenamento local: ${motivo(erro)}`],
        studentDescartado: false,
        erroLeitura: erro,
      };
    }
    if (texto === null || texto === undefined || texto === "") {
      return { situacao: "vazio", mensagens: [], studentDescartado: false };
    }
    if (typeof texto !== "string") {
      return {
        situacao: "erro",
        mensagens: ["o armazenamento local devolveu algo que não é texto"],
        studentDescartado: false,
      };
    }
    let validada;
    try {
      validada = validarGrade(texto);
    } catch (erro) { // `validarGrade` promete não lançar; defesa barata
      return { situacao: "erro", mensagens: [`falha ao validar a grade salva: ${motivo(erro)}`], studentDescartado: false };
    }
    if (validada.grade === null) {
      return { situacao: "invalida", mensagens: validada.fatais, studentDescartado: false };
    }
    let pronta;
    try {
      pronta = preparar(validada.grade);
      exigirGrade(pronta);
      pronta = confirmar(clonar(pronta));
    } catch (erro) {
      return { situacao: "erro", mensagens: [`falha ao preparar a grade salva: ${motivo(erro)}`], studentDescartado: false };
    }
    return {
      situacao: "aberta",
      mensagens: validada.descartes,
      studentDescartado: validada.studentDescartado,
      grade: pronta,
    };
  }

  // ---------- API ----------

  const estado = {
    // A grade a mostrar: durante um gesto, o rascunho vivo. NÃO mutar fora de
    // `aplicar`/gesto: com `congelar` isso lança `TypeError`.
    get grade() { return gradeVisivel(); },

    // `true` com um gesto aberto. Nesse período `desfazer`/`refazer`/`aplicar`
    // lançam; a UI consulta isto antes (por exemplo, no atalho Ctrl+Z).
    get emGesto() { return gestoAtivo !== null; },

    // Só dizem respeito ao HISTÓRICO, não ao gesto: assim não mudam sem aviso
    // quando um gesto começa (o início do gesto não notifica).
    get podeDesfazer() { return historico.podeDesfazer; },
    get podeRefazer() { return historico.podeRefazer; },
    get rotuloDesfazer() { return historico.rotuloDesfazer; },
    get rotuloRefazer() { return historico.rotuloRefazer; },

    // `{ ok, erro, semArmazenamento }`, objeto novo (congelado) a cada mudança.
    get persistencia() { return persistencia; },

    // Lê o que está salvo → `validarGrade` → `preparar`. Devolve
    //   { situacao: "vazio" | "aberta" | "invalida" | "erro", mensagens, studentDescartado }
    // `mensagens`: os descartes (em "aberta") ou os fatais (em "invalida");
    // `studentDescartado` é o aviso "em estilo de erro" da spec §3.6.
    //
    // Por que NÃO apaga a chave quando é inválida: o texto pode ser um `.json`
    // quase certo que o usuário ainda quer consertar à mão. (Mas a próxima ação
    // que grave o sobrescreve: limitação registrada no relatório, T03-D11.)
    // Por que NÃO agenda gravação em "aberta": só abrir o app não deve reescrever
    // a chave. Se um `student` foi descartado, o original continua lá até o
    // usuário agir.
    //
    // É feito para a partida do app: substitui o estado inteiro, zera o histórico,
    // cancela gravação pendente (que sobrescreveria o que acabou de ser lido) e,
    // se o resultado não for "aberta", deixa o estado vazio (T03-D10).
    carregarSalvo() {
      cancelarGravacaoPendente();
      abortarGesto();
      const resultado = lerSalvo();
      const tinhaGrade = atual !== null;
      historico.zerar();
      atual = resultado.grade ?? null;
      // Storage bloqueado já na leitura também é "sem armazenamento" (um aviso só).
      const mudouPersistencia = resultado.erroLeitura && resultado.erroLeitura.semArmazenamento === true
        ? registrarPersistencia(false, resultado.erroLeitura)
        : false;
      if (atual !== null) notificar("abrir");
      else if (tinhaGrade) notificar("limpar");
      if (mudouPersistencia) notificar("persistencia");
      return {
        situacao: resultado.situacao,
        mensagens: resultado.mensagens,
        studentDescartado: resultado.studentDescartado,
      };
    },

    // Abre uma grade JÁ validada e preparada. Zera o histórico (spec §5.10: os
    // instantâneos pertencem à grade anterior) e agenda gravação.
    // A grade recebida é COPIADA: `estado.grade` nunca é `===` ao argumento.
    // Se o chamador guardasse o próprio objeto e o mexesse depois, mudaria a base
    // do histórico por baixo do store (T03-D2). A cópia é feita antes de qualquer
    // mudança: se falhar (não é JSON), nada muda.
    abrir(grade) {
      exigirGrade(grade);
      const nova = confirmar(clonar(grade));
      abortarGesto();
      historico.zerar();
      atual = nova;
      notificar("abrir");
      agendarGravacao();
    },

    // Esvazia: grade `null`, histórico zerado, chave apagada na hora (o usuário
    // pediu "limpar tudo": adiar a apagada deixaria dados no disco).
    limpar() {
      cancelarGravacaoPendente();
      abortarGesto();
      historico.zerar();
      atual = null;
      let mudou;
      try {
        adaptador.limpar();
        mudou = registrarPersistencia(true);
      } catch (erro) {
        mudou = registrarPersistencia(false, erro);
      }
      notificar("limpar");
      if (mudou) notificar("persistencia");
    },

    // Uma ação do usuário = uma entrada. `mutador(rascunho)` muta uma CÓPIA
    // profunda da grade atual; só se ele terminar sem lançar a cópia vira a grade
    // e o histórico ganha uma entrada. Se lançar (ou devolver uma Promise), nada
    // muda: a exceção sobe e o rascunho é descartado, e é por isso que o mutador
    // trabalha numa cópia e não na grade viva.
    // Um mutador que não altera nada também gera entrada (T03-D7): a regra é "uma
    // ação confirmada = uma entrada", sem comparar grades.
    aplicar(rotulo, mutador) {
      exigirRotulo(rotulo);
      if (!ehFuncao(mutador)) throw new TypeError("o mutador deve ser uma função");
      exigirSemGesto("aplicar");
      if (atual === null) throw new Error("não há grade aberta");
      const rascunho = clonar(atual);
      executarMutador(mutador, rascunho);
      const nova = confirmar(rascunho);
      historico.registrar(rotulo, atual);
      atual = nova;
      notificar("aplicar");
      agendarGravacao();
    },

    // Para ações contínuas (arrastar): o rascunho nasce uma vez, `atualizar`
    // o muta a cada `pointermove` (notifica, NÃO grava) e `concluir` confirma
    // tudo como UMA entrada. `estado.grade` aponta para o rascunho durante o gesto.
    //
    // Por que o início do gesto não notifica: nada visível mudou ainda (o rascunho
    // é igual à grade). Por que um mutador que lança em `atualizar` cancela o gesto
    // inteiro (T03-D4): o rascunho vivo ficaria pela metade, e "exceção ⇒ nada
    // muda" é a mesma garantia de `aplicar`.
    iniciarGesto(rotulo) {
      exigirRotulo(rotulo);
      if (gestoAtivo) throw new Error("já existe um gesto aberto: gestos não se aninham");
      if (atual === null) throw new Error("não há grade aberta");
      const g = { rotulo, rascunho: clonar(atual), mudou: false, aberto: true };
      gestoAtivo = g;

      const encerrar = () => {
        g.aberto = false;
        if (gestoAtivo === g) gestoAtivo = null;
      };
      const exigirAberto = () => {
        if (!g.aberto) throw new Error("o gesto já foi encerrado");
      };

      return {
        // Rascunho vivo durante o gesto; depois, a grade do estado.
        get grade() { return g.aberto ? g.rascunho : estado.grade; },

        atualizar(mutador) {
          exigirAberto();
          if (!ehFuncao(mutador)) throw new TypeError("o mutador deve ser uma função");
          try {
            executarMutador(mutador, g.rascunho);
          } catch (erro) {
            encerrar();
            notificar("gesto", "cancelado");
            throw erro;
          }
          g.mudou = true;
          notificar("gesto", "andamento");
        },

        // Uma entrada, se `atualizar` rodou ao menos uma vez; nenhuma, senão.
        // Notifica sempre, porque `estado.grade` deixa de ser o rascunho.
        concluir() {
          exigirAberto();
          let nova = null;
          if (g.mudou) {
            try {
              nova = confirmar(g.rascunho);
            } catch (erro) { // rascunho que não é JSON (ciclo): descarta o gesto
              encerrar();
              notificar("gesto", "cancelado");
              throw erro;
            }
          }
          encerrar();
          if (g.mudou) {
            historico.registrar(g.rotulo, atual);
            atual = nova;
          }
          notificar("gesto", "concluido");
          if (g.mudou) agendarGravacao();
        },

        // Descarta o rascunho; a grade confirmada nunca foi tocada. Idempotente
        // (um Esc depois de o gesto já ter sido encerrado não é erro).
        cancelar() {
          if (!g.aberto) return;
          encerrar();
          notificar("gesto", "cancelado");
        },
      };
    },

    // Devolvem o rótulo da ação desfeita/refeita, ou `null` sem nada a fazer.
    // Lançam `Error` com um gesto aberto (T03-D1): o gesto é uma ação em curso e
    // desfazer "por baixo" dele deixaria o rascunho apontando para outra grade.
    desfazer() {
      exigirSemGesto("desfazer");
      if (atual === null) return null;
      const entrada = historico.desfazer(atual);
      if (entrada === null) return null;
      atual = entrada.grade;
      notificar("desfazer");
      agendarGravacao();
      return entrada.rotulo;
    },

    refazer() {
      exigirSemGesto("refazer");
      if (atual === null) return null;
      const entrada = historico.refazer(atual);
      if (entrada === null) return null;
      atual = entrada.grade;
      notificar("refazer");
      agendarGravacao();
      return entrada.rotulo;
    },

    // Assina as mudanças; devolve a função que cancela. Não chama `cb` ao assinar
    // (quem assina lê `estado.grade` na hora) nem entrega eventos antigos.
    aoMudar(cb) {
      if (!ehFuncao(cb)) throw new TypeError("o ouvinte deve ser uma função");
      const registro = { cb, ativo: true };
      ouvintes.push(registro);
      return () => {
        registro.ativo = false;
        const i = ouvintes.indexOf(registro);
        if (i >= 0) ouvintes.splice(i, 1);
      };
    },

    // Grava já, sem esperar o debounce (a casca chama em `pagehide`/
    // `visibilitychange`, quando o timer pode nem disparar). Grava a grade
    // CONFIRMADA, mesmo com gesto aberto. Não lança; devolve `persistencia`.
    gravarAgora() {
      cancelarGravacaoPendente();
      gravar();
      return persistencia;
    },
  };

  return estado;
}
