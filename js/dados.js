// Acesso aos arquivos do próprio site. A chave por função fetch separa testes
// e permite compartilhar o cache entre importações durante a sessão.
import { lerEmentas } from "./core/ementas.js";

const cache = new WeakMap();
const caminhoGrade = "data/matriz-json/";
const caminhoEmenta = "data/ementas/";
function nomeSeguro(arquivo,extensao) {
  if(typeof arquivo!=="string"||!new RegExp(`^[^/\\\\?#%]+\\.${extensao}$`,"i").test(arquivo)||arquivo.startsWith(".")){
    throw new Error("Nome de arquivo inválido");
  }
  return encodeURIComponent(arquivo);
}
async function resposta(fetcher,caminho) {
  const r=await fetcher(caminho);
  if(!r.ok)throw new Error(`${caminho}: HTTP ${r.status}`);
  return r;
}
async function json(fetcher,caminho){return (await resposta(fetcher,caminho)).json();}
function memorizar(fetcher,chave,carregar) {
  let mapa=cache.get(fetcher);
  if(!mapa){mapa=new Map();cache.set(fetcher,mapa);}
  if(!mapa.has(chave)){
    const p=Promise.resolve().then(carregar);
    mapa.set(chave,p);
    p.catch(()=>{if(mapa.get(chave)===p)mapa.delete(chave);});
  }
  return mapa.get(chave);
}
// Valida a lista antes de oferecer botões; evita construir caminhos arbitrários.
export async function listarGradesEmbutidas(fetcher=globalThis.fetch) {
  return memorizar(fetcher,"grades",async()=>{
    const lista=await json(fetcher,caminhoGrade+"index.json");
    if(!Array.isArray(lista))throw new Error("Índice de grades inválido");
    const arquivos=new Set();
    for(const item of lista){
      nomeSeguro(item?.arquivo,"json");
      if(typeof item.curso!=="string"||!item.curso.trim()||typeof item.grade!=="string"
        ||(Object.hasOwn(item,"campus")&&typeof item.campus!=="string")
        ||arquivos.has(item.arquivo))throw new Error("Entrada inválida no índice de grades");
      arquivos.add(item.arquivo);
    }
    return lista;
  });
}
// A grade é clonada porque os consumidores podem transformá-la.
export async function lerGradeEmbutida(arquivo,fetcher=globalThis.fetch) {
  const nome=nomeSeguro(arquivo,"json");
  const g=await memorizar(fetcher,`grade:${nome}`,()=>json(fetcher,caminhoGrade+nome));
  return structuredClone(g);
}
// Só memoriza a leitura bem sucedida (falhas podem ser temporárias).
export async function carregarEmentas(fetcher=globalThis.fetch){
  return memorizar(fetcher,"ementas",async()=>{
    const lista=await json(fetcher,caminhoEmenta+"index.json");
    if(!Array.isArray(lista)||!lista.length)throw new Error("Índice de ementas inválido");
    const arquivos=await Promise.all(lista.map(async nome=>({
      nome,texto:await (await resposta(fetcher,caminhoEmenta+nomeSeguro(nome,"xls"))).text()
    })));
    return lerEmentas(arquivos);
  });
}
