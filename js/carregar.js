// Pipeline de carga: não altera a grade antes que toda validação e preparação
// tenham tido sucesso. O PDF é lido localmente, nunca enviado pela rede.
import { lerGradeEmbutida, carregarEmentas } from "./dados.js";
import { validarGrade } from "./core/schema.js";
import { aplicarEmentas } from "./core/ementas.js";
import { prepararGrade } from "./core/preparar.js";
import { posicionar } from "./core/layout.js";
import { corPadrao } from "./core/paleta.js";
import { completarArestas, LADO_NO, STUB } from "./core/rota.js";
import { iduff2json } from "./pdf/iduff2json.js";
import { historico2json } from "./pdf/historico2json.js";
import { proporHistorico } from "./core/historico-escolar.js";
import { caixaErro, caixaMuitoGrande, caixaAvisos, resumoEmentas, textoDoErro, detectarTipo, excedeLimite, alterouEmentas, CAMPOS_EMENTA, CONFIRMACAO_SUBSTITUIR } from "./core/importacao.js";

const URL_PDF="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const URL_WORKER="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
let promessaPdf=null;
// Reutiliza o carregamento bem sucedido; após falha permite tentar novamente.
function buscarPdfJs(){
  if(promessaPdf)return promessaPdf;
  promessaPdf=new Promise((resolver,rejeitar)=>{
    if(globalThis.pdfjsLib){resolver(globalThis.pdfjsLib);return;}
    const script=document.createElement("script");
    script.src=URL_PDF;
    script.onload=()=>{if(globalThis.pdfjsLib)resolver(globalThis.pdfjsLib);else{script.remove();rejeitar(new Error("pdf.js indisponível"));}};
    script.onerror=()=>{script.remove();rejeitar(new Error("Falha ao carregar pdf.js. Tente importar o arquivo JSON."));};
    document.head.append(script);
  }).then(lib=>{lib.GlobalWorkerOptions.workerSrc=URL_WORKER;return lib;});
  promessaPdf.catch(()=>{promessaPdf=null;});
  return promessaPdf;
}
const preparar=g=>prepararGrade(g,{posicionar,corPadrao,completarArestas,lado:LADO_NO,stub:STUB});
const falha= (app,titulo,erro)=>{app.mensagens.mostrar(caixaErro(titulo,textoDoErro(erro).split(/\r?\n/).filter(Boolean)));return {ok:false};};
const emCurso=new WeakSet();
async function confirmar(app) {
  if(app.estado.emGesto)return false;
  return !app.estado.grade||await app.mensagens.confirmar(CONFIRMACAO_SUBSTITUIR);
}
// Bloqueia operações concorrentes do próprio pipeline (também no tutorial).
async function operacao(app,fn){
  if(emCurso.has(app))return {ok:false};
  emCurso.add(app);
  try{return await fn();}finally{emCurso.delete(app);}
}
async function abrir(app,raw,{comEmentas=false,warnings=[],original,fetcher}={}){
  const v=validarGrade(raw);
  if(!v.grade){app.mensagens.mostrar(caixaErro("Não foi possível importar a grade",v.fatais));return {ok:false};}
  let grade=v.grade, resumo=null, avisos=[];
  if(comEmentas){
    try{
      resumo=aplicarEmentas(grade,await carregarEmentas(fetcher));
      grade=resumo.grade; avisos=resumo.avisos;
    }catch(e){avisos=[textoDoErro(e)];}
  }
  grade=preparar(grade);
  // Se o usuário mudou a grade enquanto o fetch estava em curso, não substitui
  // alterações que ainda não foram confirmadas.
  if(app.estado.grade!==original||app.estado.emGesto){
    return falha(app,"Importação interrompida","A grade mudou durante a importação. Tente novamente.");
  }
  app.estado.abrir(grade);
  app.menu.selecionarAba("importar");
  app.grafo.ajustarATela();
  const caixa=caixaAvisos({...v,warnings,avisos});
  if(caixa)app.mensagens.mostrar(caixa);
  if(resumo)app.mensagens.discreto(resumoEmentas(resumo));
  return {ok:true};
}
// Terceiro argumento opcional para injetar rede nos testes sem alterar o contrato.
export async function carregarEmbutida(app,arquivo,{fetcher=globalThis.fetch}={}){
  return operacao(app,async()=>{
    const original=app.estado.grade;
    try{
      if(!await confirmar(app))return {ok:false};
      return await abrir(app,await lerGradeEmbutida(arquivo,fetcher),{comEmentas:true,original,fetcher});
    }catch(e){return falha(app,"Não foi possível importar a grade",e);}
  });
}
export async function carregarArquivo(app,file,{tipo=null,fetcher=globalThis.fetch,pdfjs=buscarPdfJs,converter=iduff2json}={}){
  return operacao(app,async()=>{
    const original=app.estado.grade;
    if(!file)return {ok:false};
    if(excedeLimite(file.size)){app.mensagens.mostrar(caixaMuitoGrande());return {ok:false};}
    let bytes,detectado;
    try{
      bytes=new Uint8Array(await file.arrayBuffer());
      if(excedeLimite(bytes.byteLength)){app.mensagens.mostrar(caixaMuitoGrande());return {ok:false};}
      detectado=detectarTipo({nome:file.name,bytes});
      if(!detectado||(tipo&&tipo!==detectado))return falha(app,"Arquivo não reconhecido","Envie uma matriz curricular PDF ou uma grade JSON compatível com o tipo escolhido.");
      if(!await confirmar(app))return {ok:false};
      if(detectado==="json"){
        return await abrir(app,new TextDecoder().decode(bytes),{original,fetcher});
      }
      let convertido;
      try{convertido=await converter(await pdfjs(),bytes);}
      catch(e){return falha(app,"Não foi possível converter o PDF",e);}
      return await abrir(app,convertido.json,{comEmentas:true,warnings:convertido.warnings,original,fetcher});
    }catch(e){return falha(app,"Não foi possível importar a grade",e);}
  });
}
export async function atualizarEmentas(app,{fetcher=globalThis.fetch}={}){
  return operacao(app,async()=>{
    const original=app.estado.grade;
    if(!original||app.estado.emGesto)return {ok:false};
    try{
      const r=aplicarEmentas(original,await carregarEmentas(fetcher));
      if(app.estado.grade!==original||app.estado.emGesto)return falha(app,"Atualização interrompida","A grade mudou durante a atualização. Tente novamente.");
      const mudou=alterouEmentas(original,r.grade);
      if(mudou)app.estado.aplicar("Atualizar ementas",rascunho=>{
        for(const [codigo,d] of Object.entries(rascunho.disciplinas))
          for(const c of CAMPOS_EMENTA)d[c]=r.grade.disciplinas[codigo][c];
      });
      app.mensagens.mostrar({nivel:r.avisos.length?"aviso":"info",titulo:mudou?"Ementas atualizadas":"Ementas já estão atualizadas",linhas:[`${r.preenchidas}/${r.total} disciplinas com ementa`,...r.avisos]});
      if(r.sem.length)app.mensagens.discreto(resumoEmentas(r));
      return {ok:true};
    }catch(e){return falha(app,"Não foi possível atualizar ementas",e);}
  });
}

// Atualização de aluno, não abertura/substituição de grade. Um commit após
// processar e confirmar a prévia; operação idempotente e desfazível.
export async function carregarHistorico(app,file,{pdfjs=buscarPdfJs,converter=historico2json,aindaAtiva=()=>true}={}){
  return operacao(app,async()=>{
    const original=app.estado.grade;
    if(!original||app.estado.emGesto||!file)return {ok:false};
    if(excedeLimite(file.size)){app.mensagens.mostrar(caixaMuitoGrande());return {ok:false};}
    let convertido;
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(excedeLimite(bytes.byteLength)){app.mensagens.mostrar(caixaMuitoGrande());return {ok:false};}
      if(detectarTipo({bytes})!=="pdf")return falha(app,"Histórico inválido","Envie um histórico escolar PDF do IdUFF.");
      // O erro do PDF.js pode conter texto não confiável; não propagar dados brutos.
      try{convertido=await converter(await pdfjs(),bytes);}catch(e){
        const mensagem=String(e?.message??"");
        const seguro=/^(Página \d+: (cabeçalho de histórico escolar não reconhecido|currículo ilegível|tabela do histórico não reconhecida|colunas ilegíveis|ordem de colunas desconhecida|final da tabela não reconhecido|nenhuma disciplina reconhecida)\.|Histórico sem páginas\.|Currículos inconsistentes entre páginas\.)$/.test(mensagem);
        return falha(app,"Não foi possível ler o histórico",seguro?mensagem:"PDF inválido, protegido, sem texto ou formato de histórico não reconhecido.");
      }
      if(!aindaAtiva()||app.estado.grade!==original||app.estado.emGesto)
        return falha(app,"Importação interrompida","A grade ou a aba mudou durante a leitura.");
      const r=proporHistorico(original,convertido);
      const c=r.contagem;
      const linhas=[
        `${r.reconhecidas} disciplinas reconhecidas; ${r.mudancas.size} atualizações propostas.`,
        `${c.aprovadas} aprovadas, ${c.dispensas} dispensas, ${c.reprovadas} reprovadas, ${c.cursando} em curso, ${c.conflitos} conflitos, ${c.desconhecidas} fora da matriz.`,
        ...r.avisos,
      ];
      if(!r.mudancas.size){app.mensagens.mostrar({nivel:r.avisos.length?"aviso":"info",titulo:"Nenhuma alteração no histórico",linhas});return {ok:true,...r};}
      const sim=await app.mensagens.confirmar({titulo:"Importar histórico escolar?",texto:linhas.join("\n"),rotuloSim:"Importar",rotuloNao:"Cancelar"});
      if(!sim)return {ok:false};
      if(!aindaAtiva()||app.estado.grade!==original||app.estado.emGesto)
        return falha(app,"Importação interrompida","A grade ou a aba mudou durante a confirmação.");
      app.estado.aplicar("Importar histórico escolar",g=>{
        for(const [codigo,student] of r.mudancas)g.disciplinas[codigo].student=student;
      });
      app.mensagens.discreto(`Histórico importado: ${r.mudancas.size} disciplinas atualizadas.`);
      return {ok:true,...r};
    }catch(e){return falha(app,"Não foi possível importar o histórico",e);}
  });
}
