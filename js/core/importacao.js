// Regras e mensagens compartilhadas pela UI e pelo pipeline, sem DOM ou rede.
export const LIMITE_BYTES=5*1024*1024;
export const TIPOS_ARQUIVO=Object.freeze([{id:"pdf",rotulo:"Matriz Curricular do IdUFF (.pdf)"},{id:"json",rotulo:"Grade exportada (.json)"},{id:"historico",rotulo:"Histórico escolar do IdUFF (.pdf)"}]);
export const CONFIRMACAO_LIMPAR_TUDO={titulo:"Limpar tudo",texto:"Apagar a grade e todos os dados salvos neste navegador? Esta ação não pode ser desfeita.",rotuloSim:"Limpar tudo",rotuloNao:"Cancelar"};
export const CONFIRMACAO_SUBSTITUIR={titulo:"Substituir a grade",texto:"A grade atual e seu histórico serão substituídos. Deseja continuar?",rotuloSim:"Substituir",rotuloNao:"Cancelar"};
export { CAMPOS as CAMPOS_EMENTA } from "./ementas.js";
import { CAMPOS as CAMPOS_EMENTA } from "./ementas.js";
export const excedeLimite=tamanho=>tamanho>LIMITE_BYTES;
export const formatarTamanho=n=>n>=1024*1024?`${Number((n/(1024*1024)).toFixed(2)).toLocaleString("pt-BR")} MB`:n>=1024?`${Math.ceil(n/1024)} KB`:`${n} B`;
export const textoDoErro=e=>String(e?.message??e??"Erro desconhecido");
// Conteúdo mágico tem precedência; extensão .pdf sozinha não basta.
export function detectarTipo({nome="",bytes}){
  const dados=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes??0);
  const cabecalho=new TextDecoder().decode(dados.subarray(0,4096));
  if(cabecalho.startsWith("%PDF-"))return "pdf";
  if(/\.pdf$/i.test(nome))return null;
  if(/^\s*[{[]/.test(cabecalho)||/\.json$/i.test(nome))return "json";
  return null;
}
export function caixaErro(titulo,linhas){return {nivel:"erro",titulo,linhas:[...linhas.map(String),"Nada foi alterado."]};}
export const caixaMuitoGrande=()=>caixaErro("Arquivo muito grande",[`O limite é ${formatarTamanho(LIMITE_BYTES)}.`]);
export const caixaFalhaCopiar=e=>({nivel:"aviso",titulo:"Não foi possível copiar o JSON",linhas:[textoDoErro(e),"Use Exportar JSON."]});
export const caixaFalhaExportar=e=>({nivel:"erro",titulo:"Não foi possível exportar o JSON",linhas:[textoDoErro(e)]});
export function resumoEmentas({preenchidas,total,sem=[]}){
  const codigos=sem.slice(0,5).map(s=>s.codigo);
  return `${preenchidas}/${total} disciplinas com ementa`+(sem.length?` (sem: ${codigos.join(", ")}${sem.length>5?`, … +${sem.length-5}`:""})`:"");
}
export function caixaAvisos({warnings=[],avisos=[],descartes=[],studentDescartado=false}){
  const linhas=[
    ...(studentDescartado?["Os dados do aluno foram todos ignorados por estarem inválidos."]:[]),
    ...warnings.map(l=>"PDF: "+l),
    ...avisos.map(l=>"Ementas: "+l),
    ...descartes.map(l=>"Importação: "+l),
  ];
  return linhas.length?{nivel:studentDescartado?"erro":"aviso",titulo:"Grade aberta, com avisos",linhas}:null;
}
// Não cria entrada vazia no histórico (idempotência).
export function alterouEmentas(antes,depois){
  return Object.entries(antes.disciplinas).some(([codigo,d])=>CAMPOS_EMENTA.some(c=>d[c]!==depois.disciplinas[codigo]?.[c]));
}
