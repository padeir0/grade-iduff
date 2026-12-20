import { proporHistorico } from "../core/historico-escolar.js";
import { ancestrais, descendentes, coDe, coPor } from "../core/graph.js";
import {
  calcularRotas, chaveAresta, definirFace, inserirQuina, moverQuina, LADO_NO, STUB,
} from "../core/rota.js";
import {
  carregarExemplo, escolherExemplo, posicaoDeslocada, planejarQuina, removerNoExemplo,
} from "../core/tutorial-cenario.js";

const ancora = (id) => `[data-ui="${id}"]`;

// Reconstitui as ações EXATAMENTE na mesma ordem ao voltar a qualquer passo.
// Cada ação usa o store real: o renderizador e o histórico veem a mudança.
function reproduzirEdicao(app, exemplo, fase) {
  const { estado } = app;
  const { codigo, mae } = exemplo;
  if (!codigo) return {};
  const rota = () => calcularRotas(estado.grade).get(chaveAresta(codigo, mae));
  let ponto;
  if (fase >= 1) {
    estado.aplicar("Mover disciplina", (grade) => {
      Object.assign(grade.disciplinas[codigo].view, posicaoDeslocada(grade, codigo, LADO_NO));
    });
  }
  if (fase >= 2) {
    estado.aplicar("Marcar concluída", (grade) => {
      grade.disciplinas[codigo].student.concluida = true;
    });
  }
  if (fase >= 3 && mae && rota()) {
    const { origem, destino } = planejarQuina(rota().pontos, 2 * STUB);
    ponto = destino;
    estado.aplicar("Criar e mover quina", (grade) => {
      const indice = inserirQuina(grade, codigo, mae, origem);
      moverQuina(grade, codigo, mae, indice, ponto);
    });
  }
  if (fase >= 4 && mae && rota()) {
    const atual = rota().contatoFilho.face;
    const nova = { N: "E", E: "S", S: "W", W: "N" }[atual];
    estado.aplicar("Mudar ponto de contato", (grade) => {
      definirFace(grade, codigo, mae, "entrada", nova);
    });
    ponto = rota()?.contatoFilho;
  }
  if (fase >= 5) {
    ponto = estado.grade.disciplinas[codigo].view;
    estado.aplicar("Remover do grafo", (grade) => removerNoExemplo(grade, codigo));
  }
  if (fase >= 6) estado.desfazer();
  return { codigo, ponto };
}

/**
 * A lista de passos é a fonte de verdade do tutorial. A sessão guarda só uma
 * cópia da grade preparada em memória: restaurá-la antes de cada demonstração
 * evita confirmar substituições, repetir downloads e acumular edições ao voltar.
 */
export function criarPassos() {
  let base = null;
  let arquivo = null;
  let tentou = false;
  let exemplo = null;
  let avisosCarga = [];

  async function obterExemplo(app) {
    if (base) return;
    if (tentou) return;
    tentou = true;
    avisosCarga = [];
    try {
      const { carregarEmbutida } = await import("../carregar.js");
      // A camada modal impede interação com o resto da UI. As mensagens
      // obrigatórias da carga são recolhidas para não abrir um diálogo que
      // ficaria inacessível atrás dela. Não há confirmação: a grade está vazia.
      let avisos = [];
      const tentativas = [];
      const mensagens = {
        mostrar({ titulo, linhas = [] }) {
          avisos.push([titulo, ...linhas].join(" — "));
          return { fechar() {} };
        },
        discreto(texto) { avisos.push(texto); },
        async confirmar() { return false; },
      };
      const resultado = await carregarExemplo(async (nome) => {
        avisos = [];
        if (app.estado.grade) app.estado.limpar();
        try {
          const r = await carregarEmbutida({ ...app, mensagens }, nome);
          return { ok: r?.ok === true && !!app.estado.grade };
        } finally {
          tentativas.push(...avisos.map((texto) => `${nome}: ${texto}`));
        }
      });
      arquivo = resultado.arquivo;
      if (arquivo) {
        base = app.estado.grade; // abrir copia a grade; aplicar opera em outro rascunho.
        exemplo = escolherExemplo(base, calcularRotas(base));
        avisosCarga = avisos;
      } else {
        avisosCarga = tentativas;
        if (app.estado.grade) app.estado.limpar();
      }
    } catch {
      base = arquivo = exemplo = null;
      if (app.estado.grade) app.estado.limpar();
    }
  }

  async function preparar(app, { vazia = false, aba = "importar", aberto = false,
    foco = false, destaque = false, fase = 0, mostrarCarga = false, popover = false } = {}) {
    if (app.modo !== "tutorial") return {};
    let aviso = "";
    app.grafo.definirDestaque(null);
    if (vazia) {
      if (app.estado.grade) app.estado.limpar();
    } else {
      await obterExemplo(app);
      if (base) app.estado.abrir(base);
      else aviso = "Não foi possível importar as grades de exemplo. Você pode tentar novamente ou continuar.";
    }

    await app.menu.selecionarAba(aba);
    await app.revelarGradeEmbutida(null);
    if (aberto) app.menu.abrir();
    else app.menu.recolher();

    let info = {};
    if (!vazia && base) {
      info = reproduzirEdicao(app, exemplo, fase);
      const d = app.estado.grade.disciplinas[exemplo.codigo];
      if (destaque && d?.view?.noGrafo) {
        app.grafo.definirDestaque({
          selecionado: exemplo.codigo,
          pre: ancestrais(exemplo.codigo, app.estado.grade),
          dependentes: descendentes(exemplo.codigo, app.estado.grade),
          co: new Set([...coDe(exemplo.codigo, app.estado.grade), ...coPor(exemplo.codigo, app.estado.grade)]),
        });
      }
      app.grafo.ajustarATela();
      if (foco && d) {
        const ponto = info.ponto ?? d.view;
        if (Number.isFinite(ponto.x) && Number.isFinite(ponto.y)) app.grafo.centralizarEm(ponto);
      }
      if (popover && d?.view?.noGrafo) app.abrirPopover(exemplo.codigo);
      if (mostrarCarga) {
        aviso = arquivo === "matematica.json"
          ? "Grade de Matemática carregada em memória."
          : `Matemática indisponível. Exemplo alternativo: ${base.curso}.`;
        if (avisosCarga.length) {
          aviso += " Consulte os avisos da carga, se necessário.";
        }
      }
    }
    return { ...info, aviso, arquivo, podeTentar: !vazia && !base,
      detalhes: mostrarCarga || (!vazia && !base) ? avisosCarga : [] };
  }

  const vazio = async (app) => {
    const info = await preparar(app, { vazia: true, aba: "importar", aberto: true });
    await app.revelarGradeEmbutida(null);
    return info;
  };
  const importar = (app) => preparar(app, { aba: "importar", aberto: true });
  const visualizar = (app) => preparar(app);
  const editar = (fase, foco = true) => (app) => preparar(app, { aba: "editar", fase, foco });

  const passos = [
    { alvo: ancora("menu-alca"), texto: "A alça abre ou recolhe o menu. Redimensione-o com o botão direito ou segurando e arrastando.", antes: vazio },
    { alvo: ancora("grades-embutidas"), texto: "Abra o menu do campus e escolha uma grade embutida para começar. Vamos carregar Matemática como exemplo.", antes: vazio },
    { alvo: ancora("grade-embutida"), texto: "A grade de exemplo só vive nesta sessão. Seus dados pessoais não são alterados.", antes: async (app) => {
      const info = await preparar(app, { aba: "importar", aberto: true, mostrarCarga: true });
      await app.revelarGradeEmbutida(info.arquivo ?? "matematica.json");
      return info;
    } },
    { alvo: ancora("importar-arquivo"), texto: "Importe o PDF da matriz curricular do IdUFF (não o histórico escolar) ou um JSON exportado. As ementas vêm dos relatórios em .xls (CSV UTF-8), incorporados ao site pelo mantenedor; não são importadas individualmente.", links: [
      { texto: "Consultar matrizes curriculares (PDF)", url: "https://app.uff.br/iduff/consultaMatrizCurricular.uff" },
      { texto: "Obter relatório de ementas (XLS)", url: "https://app.uff.br/graduacao/quadrodehorarios/relatorios" },
    ], antes: importar },
    { alvo: ancora("importar-historico"), texto: "Após abrir a matriz correta, importe seu histórico escolar PDF para preencher notas e conclusões. Nesta demonstração foi aplicada uma nota fictícia; nenhuma informação pessoal é usada.", antes: async app => {
      const info=await importar(app);
      if(app.estado.grade&&exemplo?.codigo){
        const codigo=exemplo.codigo, d=app.estado.grade.disciplinas[codigo];
        const proposta=proporHistorico(app.estado.grade,{curriculo:app.estado.grade.grade,avisos:[],linhas:[{codigo,nota:"8.0",vs:"",periodo:1,cargaHoraria:d.cargaHoraria}]});
        if(proposta.mudancas.size)app.estado.aplicar("Histórico fictício",g=>{for(const [c,student] of proposta.mudancas)g.disciplinas[c].student=student;});
      }
      return info;
    } },
    { alvo: ancora("exportar-json"), texto: "Exporte o JSON para guardar uma cópia da grade, posições e notas.", antes: importar },
    { alvo: ancora("grafo"), texto: "Cada coluna é um período. Linhas contínuas são pré-requisitos; tracejadas são co-requisitos.", antes: visualizar },
    { alvo: ancora("grafo"), texto: "Arraste o fundo para mover a vista. Use a roda do mouse ou uma pinça para ampliar e reduzir.", antes: (app) => preparar(app, { foco: true }) },
    { alvo: ancora("btn-ajustar"), texto: "Ajustar à tela enquadra toda a grade novamente.", antes: visualizar },
    { alvo: ancora("aba-importar"), texto: "Fora de Editar, inclusive em Importar/Exportar, explore as disciplinas sem modificar a grade.", antes: (app) => preparar(app, { aberto: true }) },
    { alvo: ancora("no"), texto: "Ao selecionar um nó, azul indica pré-requisitos, vermelho dependentes e âmbar co-requisitos.", antes: (app) => preparar(app, { destaque: true, foco: true }) },
    { alvo: ancora("popover-leitura"), texto: "Clique ou toque em uma disciplina para ler ementa, conteúdo, guia de estudos quando disponível, bibliografia e requisitos.", antes: (app) => preparar(app, { destaque: true, foco: true, popover: true }) },
    { alvo: ancora("aba-editar"), texto: "Na aba Editar, você pode modificar a organização do grafo e acompanhar seu progresso.", antes: (app) => preparar(app, { aba: "editar", aberto: true }) },
    { alvo: ancora("no"), texto: "Arraste um nó para mudar sua posição. Com Encaixe ligado, a coluna muda, mas o período oficial não. As arestas acompanham o nó.", antes: editar(1) },
    { alvo: ancora("btn-snap"), texto: "Desligue Encaixe para mover disciplinas livremente. Expandir e Contrair mudam as distâncias no grafo, sem alterar o tamanho dos nós.", antes: (app) => preparar(app, { aba: "editar", aberto: true }) },
    { alvo: ancora("planejamento-limite"), texto: "Informe o máximo de horas por período. A recomendação prioriza disciplinas que desbloqueiam mais pré-requisitos transitivamente e respeita o limite e a disponibilidade.", antes: (app) => preparar(app, { aba: "editar", aberto: true }) },
    { alvo: ancora("ed-algoritmo-layout"), texto: "Reorganizar oferece Oficial (períodos da matriz) ou De acordo com as preferências do usuário (previsão com os limites de Planejamento).", antes: (app) => preparar(app, { aba: "editar", aberto: true }) },
    { alvo: ancora("ed-concluida"), texto: "A caixa de seleção marca a disciplina como concluída, sem mudar a nota.", antes: editar(2) },
    { alvo: ancora("popover-edicao"), texto: "Toque no nó sem arrastar para editar notas, dificuldade e cor. Salve para aplicar as mudanças.", antes: (app) => preparar(app, { aba: "editar", fase: 2, foco: true, popover: true }) },
    { alvo: ancora("ed-quina"), texto: "Clique na aresta para criar uma quina e arraste-a para ajustar o caminho. Botão direito ou toque longo remove a quina.", antes: editar(3) },
    { alvo: ancora("ed-contato"), texto: "Arraste o ponto de contato para outra face do quadrado. Veja a mudança na entrada da aresta.", antes: editar(4) },
    { alvo: ancora("grafo"), texto: "Remover do grafo oculta o nó e suas arestas, mas preserva a disciplina e os requisitos.", antes: editar(5) },
    { alvo: ancora("btn-desfazer"), texto: "Desfazer recupera a disciplina removida. Refazer repete a última ação desfeita.", antes: editar(6) },
    { alvo: ancora("lista-optativas"), texto: "No topo de Editar estão as Optativas e as outras disciplinas fora do grafo. Pesquise por nome ou código. Arraste uma delas ou use Adicionar ao grafo.", antes: (app) => preparar(app, { aba: "editar", aberto: true, fase: 6 }) },
  ];

  return {
    passos,
    tentarNovamente() { tentou = false; },
  };
}
