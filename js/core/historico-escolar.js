// Interpretação do histórico (não da matriz e não do histórico de undo).
// Só os campos da tabela e o currículo saem do parser. Não guardar cabeçalhos
// pessoais, rodapés, nome de arquivo ou texto bruto em erros/avisos.
import { PADRAO_CODIGO, validarGrade } from "./schema.js";
import { completarAluno, validarAluno, MEDIA_APROVACAO } from "./aluno.js";

const normalizar = s => String(s).normalize("NFD").replace(/\p{M}/gu, "").trim().toUpperCase();
const centro = t => t.x + t.width / 2;
const texto = ts => ts.map(t => t.str.trim()).filter(Boolean).join(" ");
const numero = s => /^\d{1,2}(?:[.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : null;
const curriculoRe = /\b\d+\.\d+\.\d+\b/;

function linhasVisuais(itens) {
  const linhas = [];
  for (const t of itens.filter(t => t.str.trim()).sort((a,b) => a.y-b.y || a.x-b.x)) {
    const ultima = linhas.at(-1);
    if (ultima && Math.abs(t.y - ultima.y) <= 2.5) ultima.itens.push(t);
    else linhas.push({ y:t.y, itens:[t] });
  }
  for (const l of linhas) l.itens.sort((a,b) => a.x-b.x);
  return linhas;
}

function interpretarPagina(itens, pagina) {
  const linhas = linhasVisuais(itens);
  if (!linhas.some(l => normalizar(texto(l.itens)).includes("HISTORICO ESCOLAR")))
    throw new Error(`Página ${pagina}: cabeçalho de histórico escolar não reconhecido.`);
  const curriculos = linhas.filter(l => normalizar(texto(l.itens)).includes("CURRICULO:"))
    .map(l => normalizar(texto(l.itens)).split("CURRICULO:")[1].match(curriculoRe)?.[0]);
  if (curriculos.length !== 1 || !curriculos[0]) throw new Error(`Página ${pagina}: currículo ilegível.`);

  const cab = linhas.find(l => {
    const s = normalizar(texto(l.itens));
    return s.includes("CODIGO") && s.includes("NOME DA DISCIPLINA") && s.includes("NOTA") && s.includes("VS") && s.includes("PERIODO");
  });
  if (!cab) throw new Error(`Página ${pagina}: tabela do histórico não reconhecida.`);
  const achar = s => cab.itens.find(t => normalizar(t.str) === s);
  const codigo = achar("CODIGO"), nome = achar("NOME DA DISCIPLINA"), periodo = achar("PERIODO");
  let nota = achar("NOTA"), vs = achar("VS");
  const combinado = achar("NOTA VS");
  if (combinado && (!nota || !vs)) {
    nota = { x:combinado.x, width:combinado.width*0.57 };
    vs = { x:combinado.x+combinado.width*0.73, width:combinado.width*0.27 };
  }
  const horas = linhas.filter(l => Math.abs(l.y-cab.y)<12).flatMap(l=>l.itens)
    .find(t => normalizar(t.str)==="HORAS");
  if (![codigo,nome,nota,vs,horas,periodo].every(Boolean))
    throw new Error(`Página ${pagina}: colunas ilegíveis.`);
  const [cc, cn, cnota, cvs, ch, cp] = [codigo,nome,nota,vs,horas,periodo].map(centro);
  if (!(cc < cn && cn < cnota && cnota < cvs && cvs < ch && ch < cp))
    throw new Error(`Página ${pagina}: ordem de colunas desconhecida.`);
  // CÓDIGO e NOME têm alinhamentos diferentes (centralizado e esquerda).
  // Os campos numéricos são centralizados sob seus respectivos cabeçalhos.
  const limites = [cc+(cn-cc)*0.17, cnota-(cvs-cnota)*0.65, (cnota+cvs)/2, (cvs+ch)/2-4, (ch+cp)/2+8];
  const coluna = t => {
    const x = centro(t);
    const i = limites.findIndex(b => x < b);
    return i < 0 ? 5 : i;
  };
  const fim = linhas.find(l => l.y > cab.y && /CARGA HORARIA CURSADA|OBSERVACOES:/.test(normalizar(texto(l.itens))));
  if (!fim) throw new Error(`Página ${pagina}: final da tabela não reconhecido.`);
  const dados = [], avisos = [];
  for (const l of linhas.filter(l => l.y > cab.y + 6 && l.y < fim.y)) {
    const col = Array.from({length:6}, () => []);
    for (const t of l.itens) col[coluna(t)].push(t);
    const valores = col.map(texto);
    const c = valores[0].replace(/\s+/g,"");
    if (!c && valores[1] && valores.slice(2).every(v=>!v) && dados.length) {
      dados.at(-1).nome += " " + valores[1]; // continuação de nome
      continue;
    }
    if (!PADRAO_CODIGO.test(c)) {
      avisos.push(`Página ${pagina}: uma linha sem código legível foi ignorada.`);
      continue;
    }
    const [_, n, media, notaVs, hs, per] = valores;
    const par = per.match(/^([12])\s*[º°o]?\s*\/\s*(\d{4})$/i);
    const listaHoras = hs.split(/\s+/);
    const cargaHoraria = listaHoras.length === 3 && listaHoras.every(x=>/^\d+$/.test(x))
      ? listaHoras.reduce((s,x)=>s+Number(x),0) : null;
    dados.push({ codigo:c, nome:n, nota:media, vs:notaVs, cargaHoraria,
      periodo:par ? Number(par[2])*2+Number(par[1]) : null });
  }
  if (!dados.length) throw new Error(`Página ${pagina}: nenhuma disciplina reconhecida.`);
  return { curriculo:curriculos[0], linhas:dados, avisos };
}

export function interpretarHistorico(paginas) {
  if (!paginas.length) throw new Error("Histórico sem páginas.");
  const r = paginas.map((itens,i)=>interpretarPagina(itens,i+1));
  if (r.some(p=>p.curriculo!==r[0].curriculo)) throw new Error("Currículos inconsistentes entre páginas.");
  return { curriculo:r[0].curriculo, linhas:r.flatMap(p=>p.linhas), avisos:r.flatMap(p=>p.avisos) };
}

export function interpretarSituacao(linha) {
  const nota = normalizar(linha.nota), vs = normalizar(linha.vs);
  const base = { concluida:false, media:null, notaVs:null, cursando:false };
  const m = numero(nota), v = numero(vs);
  if (vs === "" && nota === "DISP") return { student:{...base, concluida:true}, tipo:"dispensa" };
  if (vs === "" && nota === "CURS") return { student:{...base, cursando:true}, tipo:"cursando" };
  if (m === null || m < 0 || m > 10) return null;
  if (vs === "") return { student:{...base, concluida:m>=MEDIA_APROVACAO, media:m}, tipo:m>=MEDIA_APROVACAO?"aprovada":"reprovada" };
  if (vs === "*" && m>=MEDIA_APROVACAO) return { student:{...base, concluida:true, media:m}, tipo:"aprovada", vsIncompleta:true };
  if (v !== null) {
    const student = {...base, media:m, notaVs:v, concluida:v>=MEDIA_APROVACAO || m>=MEDIA_APROVACAO};
    if (!validarAluno(student).length) return { student, tipo:student.concluida?"aprovada":"reprovada" };
  }
  return null;
}

// Proposta pura. Nenhuma disciplina ausente do documento é alterada. Conflitos
// são excluídos da proposta e explicados antes da confirmação.
export function proporHistorico(grade, historico) {
  if (!grade || grade.grade !== historico.curriculo) throw new Error("O currículo do histórico não corresponde à grade aberta.");
  const avisos = [...historico.avisos];
  const grupos = new Map();
  const desconhecidas = new Set();
  const contagem = { aprovadas:0, reprovadas:0, dispensas:0, cursando:0, conflitos:0, desconhecidas:0 };
  const mudancas = new Map();
  for (const l of historico.linhas) {
    if (!Object.hasOwn(grade.disciplinas,l.codigo)) { desconhecidas.add(l.codigo); continue; }
    if (!grupos.has(l.codigo)) grupos.set(l.codigo,[]);
    grupos.get(l.codigo).push(l);
  }
  for (const c of desconhecidas) avisos.push(`${c}: não consta da matriz; ignorada.`);
  contagem.desconhecidas = desconhecidas.size;
  for (const [c, ls] of grupos) {
    const d = grade.disciplinas[c];
    if (ls.some(l=>l.cargaHoraria!==d.cargaHoraria)) avisos.push(`${c}: CH diferente ou ilegível; mantida a CH da matriz.`);
    const tentativas = new Map();
    let conflito = false;
    for (const l of ls) {
      const sit = interpretarSituacao(l);
      if (!sit || l.periodo===null) { conflito = true; break; }
      const anterior = tentativas.get(l.periodo);
      if (anterior && JSON.stringify(anterior)!==JSON.stringify(sit)) { conflito=true; break; }
      tentativas.set(l.periodo, sit);
    }
    const atual = completarAluno(d.student);
    const ordenadas = [...tentativas].sort((a,b)=>b[0]-a[0]).map(([,s])=>s);
    const escolhida = ordenadas.find(s=>s.student.concluida) ?? ordenadas[0];
    if (conflito || !escolhida || (atual.concluida&&!escolhida.student.concluida)) {
      contagem.conflitos++; avisos.push(`${c}: registro ambíguo ou conflitante; dados atuais preservados.`); continue;
    }
    const campo = { aprovada:"aprovadas", reprovada:"reprovadas", dispensa:"dispensas", cursando:"cursando" }[escolhida.tipo];
    contagem[campo]++;
    if (escolhida.vsIncompleta) {
      avisos.push(`${c}: VS marcada (*), sem duas notas separadas; registrada apenas a nota exibida, se não houver VS manual válida.`);
      if (atual.concluida && atual.notaVs!==null && !validarAluno(atual).length) continue;
    }
    const student = {...atual,...escolhida.student};
    if (validarAluno(student).length) { contagem.conflitos++; avisos.push(`${c}: notas incompatíveis com o schema; preservada.`); continue; }
    if (JSON.stringify(student)!==JSON.stringify(atual)) mudancas.set(c, student);
  }
  if (!grupos.size) throw new Error("Nenhuma disciplina do histórico consta da grade aberta.");
  const disciplinas = Object.fromEntries(Object.entries(grade.disciplinas).map(([c,d])=>[c,mudancas.has(c)?{...d,student:mudancas.get(c)}:d]));
  const v = validarGrade({...grade,disciplinas});
  if (!v.grade || v.studentDescartado) throw new Error("O histórico produziria uma grade inválida.");
  return { mudancas, contagem, avisos, reconhecidas:grupos.size };
}
