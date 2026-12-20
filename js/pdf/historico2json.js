// PDF.js injetado; nenhuma requisição ao documento. As regras de interpretação
// ficam em core para testes independentes de PDF/CDN.
import { interpretarHistorico } from "../core/historico-escolar.js";

export async function historico2json(pdfjsLib, bytes) {
  let tarefa;
  try {
    tarefa = pdfjsLib.getDocument({ data:bytes, isEvalSupported:false });
    const pdf = await tarefa.promise;
    const paginas = [];
    for (let i=1;i<=pdf.numPages;i++) {
      const p = await pdf.getPage(i);
      const viewport = p.getViewport({scale:1});
      const {items} = await p.getTextContent();
      paginas.push(items.filter(t=>typeof t.str==="string").map(t=>{
        const [x,y] = viewport.convertToViewportPoint(t.transform[4], t.transform[5]);
        return {str:t.str,x,y,width:t.width};
      }));
    }
    return interpretarHistorico(paginas);
  } finally {
    await tarefa?.destroy();
  }
}
