// ui/abas.js
// Carrega os módulos das duas abas e liga cada uma ao menu. A casca só fornece
// a moldura (`ui/menu.js`); o conteúdo vem de `aba-<id>.js`, de cada trilha, por
// `import()` DINÂMICO: se o módulo não existe (patch da trilha ainda não
// aplicado) ou falha, só aquele painel mostra "Esta aba não pôde ser carregada:
// <erro>" e o resto do app segue funcionando. É o que permite aplicar cada patch
// sozinho.
//
// Contrato de cada módulo: `export function criarAba(app)` ->
//   { id, titulo, painel: HTMLElement, aoAtivar(), aoDesativar() }
// A casca chama `aoDesativar()` da aba anterior ANTES de `aoAtivar()` da nova.

import { criarModoLeitura } from "./aba-visualizar.js";
import { textoAbaIndisponivel } from "../core/menu-avisos.js";

// Ordem e títulos do contrato. Os `import()` têm caminho literal (e não montado
// em tempo de execução) para o navegador resolvê-los em relação a ESTE arquivo.
export const ABAS = Object.freeze([
  { id: "importar", titulo: "Importar/Exportar", carregar: () => import("./aba-importar.js") },
  { id: "editar", titulo: "Editar", carregar: () => import("./aba-editar.js") },
]);

export function criarGerenciadorDeAbas({ app, menu, abas = ABAS, documento = document }) {
  const instancias = new Map(); // id -> aba (ou aba de contingência)
  let carregado = false;
  const leitura = criarModoLeitura(app, documento);
  let ativa = null; // id da aba cujo `aoAtivar` já rodou

  // Pan/zoom têm de funcionar em TODAS as abas (spec §5.2), inclusive numa que
  // falhou: o modo de leitura permanece disponível fora de Editar.
  const contingencia = () => ({
    aoAtivar: () => {},
    aoDesativar: () => {},
  });

  function mostrarIndisponivel(id, erro) {
    console.error(`aba "${id}":`, erro);
    const p = documento.createElement("p");
    p.className = "g-menu__indisponivel";
    p.textContent = textoAbaIndisponivel(erro);
    menu.painel(id).replaceChildren(p);
    instancias.set(id, contingencia());
  }

  // Uma aba que lança em `aoAtivar`/`aoDesativar` não pode derrubar a troca de
  // abas nem deixar o grafo sem modo.
  function chamar(id, metodo) {
    const aba = instancias.get(id);
    if (!aba || typeof aba[metodo] !== "function") return;
    try {
      aba[metodo]();
    } catch (erro) {
      console.error(`aba "${id}" (${metodo}):`, erro);
      app.mensagens.discreto(`A aba "${id}" falhou: ${erro && erro.message ? erro.message : erro}`);
      if (metodo === "aoAtivar") app.grafo.definirModo({ nome: "fixo" });
    }
  }

  function sincronizar() {
    if (!carregado) return;
    const alvo = menu.abaAtiva;
    if (alvo === ativa) return;
    if (ativa !== null) chamar(ativa, "aoDesativar");
    if (alvo === "editar") leitura.aoDesativar();
    ativa = alvo;
    if (alvo !== null) chamar(alvo, "aoAtivar");
    if (alvo !== "editar") leitura.aoAtivar();
  }

  // Enquanto o módulo não chega, o painel diz que está carregando.
  for (const { id } of abas) {
    const p = documento.createElement("p");
    p.className = "g-menu__indisponivel";
    p.textContent = "Carregando…";
    menu.painel(id).replaceChildren(p);
  }

  menu.aoMudarAba(sincronizar);

  return {
    revelarGradeEmbutida(arquivo) { return instancias.get("importar")?.revelarGrade?.(arquivo); },
    abrirPopover(codigo) {
      (ativa === "editar" ? instancias.get(ativa) : leitura)?.abrirPopover?.(codigo);
    },
    async carregar() {
      await Promise.all(abas.map(async ({id,carregar})=>{
        try {
          const modulo=await carregar();
          const aba=modulo.criarAba(app);
          menu.painel(id).replaceChildren(aba.painel);
          instancias.set(id,aba);
        } catch(erro){mostrarIndisponivel(id,erro);}
      }));
      carregado=true;
      sincronizar();
    },
  };
}
