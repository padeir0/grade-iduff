// Layout hierárquico de camadas curriculares; ordenação ordinal e compactação.
import { isotonicaComFixos } from "./layout-isotonica.js";
import { calcularRotas, LADO_NO, STUB } from "./rota.js";
import { medirDesenho } from "./metricas-desenho.js";

// ---------- constantes ----------

// Folga horizontal entre as bordas de duas colunas vizinhas, em múltiplos de
// `stub`. A spec pede >= 4·stub para caber o trecho vertical da rota padrão
// (stub de saída + trecho + stub de chegada); 5 dá uma sobra de um `stub`.
export const FOLGA_COLUNAS_STUBS = 5;

// A origem canônica não depende da grade, do zoom ou de posições editadas.
export const ORIGEM_COLUNAS = 0;
export const FATOR_DISTRIBUICAO = 1.15;

export function passoColunas(opcoes) {
  return exigirMedida(opcoes, "lado", "passoColunas") +
    FOLGA_COLUNAS_STUBS * exigirMedida(opcoes, "stub", "passoColunas");
}

// Índice público começa em 1. Sem teto acadêmico: mover para a coluna 20
// continua sendo uma alteração de view, não de periodo.
export function encaixarColuna(x, opcoes) {
  if (!Number.isFinite(x)) throw new TypeError("Coordenada x inválida.");
  const passo = passoColunas(opcoes);
  const indice = Math.max(1, 1 + Math.round((x - ORIGEM_COLUNAS) / passo));
  const destino = ORIGEM_COLUNAS + (indice - 1) * passo;
  if (!Number.isFinite(destino)) throw new RangeError("Coluna fora da faixa numérica.");
  return { indice, x: destino };
}

// Folga vertical mínima entre dois quadrados da mesma coluna, em múltiplos de
// `stub`: cabe o stub de uma aresta que sai por baixo e o de outra que entra por
// cima. Também é a folga usada para desviar de nós fixos e nas buscas de lugar
// livre.
export const FOLGA_NOS_STUBS = 2;

// Limites fixos da heurística (não há simulação de posições).
export const PARES_VARREDURAS = 6;
const PASSES_TROCAS = 2;

// Compatibilidade quando o chamador não fornece stub: 0,25 do lado.
export const FOLGA_LIVRE_FRACAO = 0.25;

// Passo da espiral de `posicaoLivre`, como fração do lado: tanto o avanço ao
// longo da curva quanto a distância entre duas voltas. É também a precisão de
// "o ponto livre mais próximo".
export const PASSO_ESPIRAL_FRACAO = 0.25;

// Teto de pontos testados pela espiral antes de desistir e usar o plano B (um
// ponto à direita de tudo). Só importa com milhares de nós.
const TENTATIVAS_ESPIRAL_MAX = 200000;

// Folga numérica ao ver se um bloco cabe num vão (erro de ponto flutuante).
const TOLERANCIA_ESPACO = 1e-6;

// ---------- validação de parâmetros ----------

// Sem valor padrão de propósito (contrato): um `lado` esquecido viraria um
// layout silenciosamente errado, com quadrados sobrepostos na tela.
function exigirMedida(opcoes, campo, funcao) {
  const valor = opcoes?.[campo];
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
    throw new TypeError(
      `${funcao}: "${campo}" é obrigatório e deve ser um número finito maior que zero (recebido: ${String(valor)}).`,
    );
  }
  return valor;
}

function exigirGrade(grade, funcao) {
  if (grade === null || typeof grade !== "object") {
    throw new TypeError(`${funcao}: "grade" deve ser um objeto (recebido: ${String(grade)}).`);
  }
}

// ---------- leitura da grade ----------

const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const lista = (v) => (Array.isArray(v) ? v : []);

// Regra de `noGrafo` ausente da spec §3.6/D24a, aplicada na hora e sem gravar.
// `noGrafo` explícito (verdadeiro ou falso) sempre vale.
const noGrafoEfetivo = (d) =>
  typeof d.view?.noGrafo === "boolean" ? d.view.noGrafo : d.tipo === "obrigatoria";

// Os nós desenhados, na ordem do JSON. `posicionado` só é verdade com `x` E `y`
// finitos: meia posição (D24b) significa "precisa de layout".
function lerNos(grade) {
  const nos = [];
  const disciplinas = grade.disciplinas;
  if (disciplinas === null || typeof disciplinas !== "object") return nos;
  for (const codigo of Object.keys(disciplinas)) {
    const d = disciplinas[codigo];
    if (d === null || typeof d !== "object" || !noGrafoEfetivo(d)) continue;
    const posicionado = ehNumero(d.view?.x) && ehNumero(d.view?.y);
    nos.push({
      codigo,
      d,
      posicionado,
      x: posicionado ? d.view.x : null,
      y: posicionado ? d.view.y : null,
    });
  }
  return nos;
}

// Vizinhos de cada nó (índices em `nos`), só entre nós desenhados: pré, filhos e
// co nas duas direções, sem repetição. `Map` e não objeto: os códigos vêm de um
// JSON não confiável e "constructor" não pode achar uma propriedade herdada.
function montarVizinhos(nos, indice) {
  const conjuntos = nos.map(() => new Set());
  const ligar = (i, j) => {
    if (i === j) return;
    conjuntos[i].add(j);
    conjuntos[j].add(i);
  };
  nos.forEach((no, i) => {
    for (const campo of ["pre", "co"]) {
      for (const codigo of lista(no.d[campo])) {
        const j = indice.get(codigo);
        if (j !== undefined) ligar(i, j);
      }
    }
  });
  return conjuntos.map((c) => [...c]);
}

// ---------- colunas ----------

// Índice da coluna de cada nó (0 = período 1). Ver o item 1 do cabeçalho.
//
// Por que ponto fixo e não uma recursão simples: um nó flutuante pode depender
// de outro flutuante (optativa que exige optativa) e co-requisito pode ser
// mútuo, então há ciclos legítimos. Cada passada só SOBE colunas (máximo das
// restrições conhecidas), o que converge nesses casos. Um ciclo em `pre` não
// existe numa grade válida; se aparecer, o número de passadas é limitado e o
// resultado é finito e determinístico.
function calcularColunas(nos, indice, grade) {
  const n = nos.length;
  const coluna = new Array(n).fill(null);
  let maiorPeriodo = 0;
  nos.forEach((no, i) => {
    const p = no.d.periodo;
    if (Number.isInteger(p) && p >= 1) {
      coluna[i] = p - 1;
      maiorPeriodo = Math.max(maiorPeriodo, p);
    }
  });

  const flutuantes = [];
  for (let i = 0; i < n; i++) if (coluna[i] === null) flutuantes.push(i);
  if (flutuantes.length === 0) return coluna;

  // Coluna "logo depois da última": a que vem após a duração nominal da grade
  // (ou após o maior período usado, se ele a ultrapassar).
  const nominal = Number.isInteger(grade.periodos) && grade.periodos >= 1 ? grade.periodos : 0;
  const colunaFinal = Math.max(nominal, maiorPeriodo);

  const pres = nos.map((no) =>
    lista(no.d.pre)
      .map((c) => indice.get(c))
      .filter((j) => j !== undefined),
  );
  // Co é simétrico aqui: "cursar junto" vale para quem declara e para quem é
  // declarado.
  const cos = nos.map(() => new Set());
  nos.forEach((no, i) => {
    for (const codigo of lista(no.d.co)) {
      const j = indice.get(codigo);
      if (j !== undefined && j !== i) {
        cos[i].add(j);
        cos[j].add(i);
      }
    }
  });

  const propagar = () => {
    for (let passada = 0; passada <= flutuantes.length + 1; passada++) {
      let mudou = false;
      for (const i of flutuantes) {
        let candidata = -Infinity;
        for (const j of pres[i]) if (coluna[j] !== null) candidata = Math.max(candidata, coluna[j] + 1);
        for (const j of cos[i]) if (coluna[j] !== null) candidata = Math.max(candidata, coluna[j]);
        if (candidata === -Infinity) continue;
        if (coluna[i] === null || candidata > coluna[i]) {
          coluna[i] = candidata;
          mudou = true;
        }
      }
      if (!mudou) return;
    }
  };

  propagar();
  // Quem não tem ligação com nenhum nó de coluna conhecida (nem por cadeia) vai
  // para a coluna final; os que dependem dele sobem a partir dela.
  if (flutuantes.some((i) => coluna[i] === null)) {
    for (const i of flutuantes) if (coluna[i] === null) coluna[i] = colunaFinal;
    propagar();
  }
  return coluna;
}

// ---------- empilhamento de uma coluna ----------

// Distribui os blocos livres entre os vãos que os obstáculos (nós fixos) deixam
// na coluna. Feito uma só vez, no começo: se fosse refeito a cada passo, um bloco
// perto de um obstáculo poderia pular de um lado para o outro e a simulação
// não assentaria.
//
// A ordem dos blocos é fixa, então a atribuição é "gulosa em ordem": cada bloco
// vai para o vão (daquele em diante) cuja faixa viável fica mais perto do seu
// alvo, desde que ainda caiba. O último vão é aberto e sempre cabe.
function atribuirVaos(blocos, alvos, obstaculos, passo) {
  const k = obstaculos.length;
  const topo = (j) => (j === 0 ? -Infinity : obstaculos[j - 1] + passo / 2);
  const base = (j) => (j === k ? Infinity : obstaculos[j] - passo / 2);
  const vaos = new Array(blocos.length);
  let atual = 0;
  let usado = 0;
  blocos.forEach((bloco, i) => {
    const tamanho = bloco.tamanho * passo;
    let melhor = k;
    let melhorDistancia = Infinity;
    for (let j = atual; j <= k; j++) {
      const ocupado = j === atual ? usado : 0;
      if (tamanho > base(j) - topo(j) - ocupado + TOLERANCIA_ESPACO) continue;
      const minimo = topo(j) + ocupado + tamanho / 2;
      const maximo = base(j) - tamanho / 2;
      const alvo = alvos[i];
      const distancia = alvo < minimo ? minimo - alvo : alvo > maximo ? alvo - maximo : 0;
      if (distancia < melhorDistancia) {
        melhorDistancia = distancia;
        melhor = j;
      }
      if (distancia === 0) break;
    }
    if (melhor !== atual) {
      atual = melhor;
      usado = 0;
    }
    usado += tamanho;
    vaos[i] = atual;
  });
  return vaos;
}

// Resolve uma coluna: cada vão é uma cadeia independente, limitada pelos fixos
// que o cercam. Devolve o centro de cada bloco.
function resolverColuna(coluna, alvos, passo) {
  const { blocos, obstaculos, vaos } = coluna;
  const k = obstaculos.length;
  const centros = new Array(blocos.length);
  let i = 0;
  while (i < blocos.length) {
    const j = vaos[i];
    let f = i;
    while (f + 1 < blocos.length && vaos[f + 1] === j) f++;
    const itens = [];
    if (j > 0) itens.push({ tamanho: 1, alvo: obstaculos[j - 1], fixo: true });
    for (let b = i; b <= f; b++) {
      itens.push({ tamanho: blocos[b].tamanho, alvo: alvos[b], peso: blocos[b].peso, fixo: false });
    }
    if (j < k) itens.push({ tamanho: 1, alvo: obstaculos[j], fixo: true });
    const resultado = isotonicaComFixos(itens, passo);
    const deslocamento = j > 0 ? 1 : 0;
    for (let b = i; b <= f; b++) centros[b] = resultado[deslocamento + b - i];
    i = f + 1;
  }
  return centros;
}

// ---------- lugar livre ----------

// O ponto livre mais próximo de `ponto` (ver `posicaoLivre`). `ocupados` é uma
// lista de `{x, y}`; dois quadrados "se sobrepõem" quando os centros estão a
// menos de `lado + folga` nos dois eixos.
//
// Por que espiral: a UI quer "o mais perto de onde o usuário soltou". Uma
// espiral de Arquimedes testa pontos em ordem crescente de distância e é
// determinística; o custo é só aproximar o mínimo exato, com precisão de um
// passo da espiral. A distância entre voltas é igual ao avanço ao longo da
// curva, para a malha de pontos testados não deixar buracos.
function procurarLivre(ocupados, ponto, lado, folga) {
  const limite = lado + folga;
  const livre = (x, y) =>
    !ocupados.some((o) => Math.abs(o.x - x) < limite && Math.abs(o.y - y) < limite);
  if (livre(ponto.x, ponto.y)) return { x: ponto.x, y: ponto.y };

  const passo = lado * PASSO_ESPIRAL_FRACAO;
  const raioDe = (angulo) => (passo * angulo) / (2 * Math.PI);
  let angulo = 0;
  for (let tentativa = 0; tentativa < TENTATIVAS_ESPIRAL_MAX; tentativa++) {
    angulo += passo / Math.max(raioDe(angulo), passo);
    const raio = raioDe(angulo);
    const x = ponto.x + raio * Math.cos(angulo);
    const y = ponto.y + raio * Math.sin(angulo);
    if (livre(x, y)) return { x, y };
  }
  // Plano B (nunca visto em grade real): à direita de tudo, na altura pedida.
  const maisADireita = ocupados.reduce((m, o) => Math.max(m, o.x), ponto.x);
  return { x: maisADireita + limite, y: ponto.y };
}

// ---------- ordenação hierárquica ----------

// Custo lexicográfico: inversões entre segmentos de camadas vizinhas,
// desnível ordinal normalizado e distância entre vizinhos da mesma camada.
function ordenacao(camadas, segmentos, adjacencias) {
  const ranks = () => {
    const r = new Map();
    camadas.forEach((cs, i) => {
      let k = 0;
      cs.forEach(b => b.membros.forEach(v => r.set(v, { i, k: k++ })));
    });
    return r;
  };
  const custo = (r, indices) => {
    let cruz = 0, distancia = 0;
    for (const i of indices) {
      const seg = segmentos[i] ?? [];
      for (let j = 0; j < seg.length; j++) {
        const [a,b] = seg[j], ra = r.get(a).k, rb = r.get(b).k;
        distancia += Math.abs(ra-rb);
        for (let k = 0; k < j; k++) {
          const [c,d] = seg[k];
          if ((ra-r.get(c).k)*(rb-r.get(d).k)<0) cruz++;
        }
      }
    }
    for (const [a,b] of adjacencias) {
      const ra = r.get(a), rb = r.get(b);
      if (ra.i === rb.i && (indices.includes(ra.i) || indices.includes(ra.i-1)))
        distancia += Math.abs(ra.k-rb.k);
    }
    return [cruz, distancia];
  };
  const melhorQue = (a,b) => a[0]<b[0] || (a[0]===b[0] && a[1]<b[1]);
  const todas = camadas.map((_,i)=>i);
  let melhor = camadas.map(c=>[...c]), valor = custo(ranks(),todas);
  for (let ciclo=0; ciclo<PARES_VARREDURAS; ciclo++) {
    let ganhou=false;
    for (const sentido of [1,-1]) {
      for (const i of sentido===1?todas:[...todas].reverse()) {
        const c=camadas[i], r=ranks(), seg=segmentos[sentido===1?i-1:i]??[];
        const viz=new Map();
        for(const [a,b] of seg) {
          const v=sentido===1?b:a, outro=sentido===1?a:b;
          if(!viz.has(v)) viz.set(v,[]);
          viz.get(v).push(r.get(outro).k);
        }
        const alvos=new Map(c.map((bloco,j)=>{
          const ks=bloco.membros.flatMap(v=>viz.get(v)??[]);
          const atual=bloco.membros.reduce((s,v)=>s+r.get(v).k,0)/bloco.membros.length;
          return [bloco, { j, k: bloco.fixo || !ks.length ? atual : ks.reduce((s,k)=>s+k,0)/ks.length }];
        }));
        c.sort((a,b)=>alvos.get(a).k-alvos.get(b).k||alvos.get(a).j-alvos.get(b).j);
        const rr=ranks();
        const incidentes=new Map();
        for(const [s,t] of [...(segmentos[i-1]??[]),...(segmentos[i]??[])]){
          const v=rr.get(s).i===i?s:t, u=v===s?t:s;
          if(!incidentes.has(v))incidentes.set(v,[]);
          incidentes.get(v).push(u);
        }
        for(let p=0;p<PASSES_TROCAS;p++) {
          for(let j=0;j<c.length-1;j++) {
            const A=c[j],B=c[j+1];
            if(A.fixo&&B.fixo)continue;
            let delta=0;
            // Apenas pares de segmentos dessas duas unidades podem inverter.
            for(const v of A.membros)for(const w of B.membros)
              for(const t of incidentes.get(v)??[])for(const u of incidentes.get(w)??[]){
                if(rr.get(t).i!==rr.get(u).i)continue;
                delta+=Math.sign(rr.get(u).k-rr.get(t).k);
              }
            if(delta>=0)continue;
            [c[j],c[j+1]]=[B,A];
            for(const v of A.membros)rr.get(v).k+=B.membros.length;
            for(const w of B.membros)rr.get(w).k-=A.membros.length;
          }
        }
      }
      const atual=custo(ranks(),todas);
      if(melhorQue(atual,valor)){valor=atual;melhor=camadas.map(c=>[...c]);ganhou=true;}
    }
    if(!ganhou)break;
  }
  return melhor;
}

function calcular(grade, opcoes, reorganizando, funcao) {
  exigirGrade(grade, funcao);
  const lado=exigirMedida(opcoes,"lado",funcao), stub=exigirMedida(opcoes,"stub",funcao);
  const passo=lado+FOLGA_NOS_STUBS*stub, horizontal=passoColunas(opcoes);
  const nos=lerNos(grade), indice=new Map(nos.map((n,i)=>[n.codigo,i]));
  const fixo=nos.map(n=>n.posicionado&&(!reorganizando||opcoes.fixos?.has(n.codigo)));
  const resultado=new Map();
  if(fixo.every(Boolean))return resultado;
  const colunas=calcularColunas(nos,indice,grade);
  const xsFixos=new Map();
  if(!opcoes.colunasPorCodigo) nos.forEach((n,i)=>{
    if(fixo[i]) {
      if(!xsFixos.has(colunas[i]))xsFixos.set(colunas[i],[]);
      xsFixos.get(colunas[i]).push(n.x);
    }
  });
  const xs=nos.map((n,i)=>{
    if(fixo[i])return n.x;
    if(opcoes.colunasPorCodigo){
      const c=opcoes.colunasPorCodigo.get(n.codigo);
      if(!Number.isSafeInteger(c)||c<0)throw new RangeError("Coluna planejada inválida.");
      return (opcoes.origemX??ORIGEM_COLUNAS)+c*horizontal;
    }
    const a=xsFixos.get(colunas[i]);
    return a?a.sort((a,b)=>a-b)[(a.length-1)>>1]:ORIGEM_COLUNAS+colunas[i]*horizontal;
  });
  const ativos=[...new Set(xs)].sort((a,b)=>a-b);
  const camadaDe=xs.map(x=>ativos.indexOf(x));
  const camadas=ativos.map(()=>[]);
  const raiz=nos.map((_,i)=>i);
  const achar=i=>{while(raiz[i]!==i)i=raiz[i];return i;};
  nos.forEach((n,i)=>{
    if(fixo[i])return;
    for(const c of lista(n.d.co)){
      const j=indice.get(c);
      if(j!==undefined&&!fixo[j]&&camadaDe[i]===camadaDe[j]){
        const a=achar(i),b=achar(j); if(a!==b)raiz[Math.max(a,b)]=Math.min(a,b);
      }
    }
  });
  const blocos=new Map();
  nos.forEach((n,i)=>{
    const r=achar(i);
    if(!blocos.has(r)){
      const b={membros:[],fixo:fixo[i],ordem:i};
      blocos.set(r,b);camadas[camadaDe[i]].push(b);
    }
    blocos.get(r).membros.push(i);
  });
  // Âncoras na ordem espacial, móveis na ordem estável do JSON.
  for(const c of camadas){
    const fixas=c.filter(b=>b.fixo).sort((a,b)=>nos[a.membros[0]].y-nos[b.membros[0]].y||a.ordem-b.ordem);
    let q=0;for(let i=0;i<c.length;i++)if(c[i].fixo)c[i]=fixas[q++];
  }
  const segmentos=ativos.map(()=>[]), adjacencias=[], conhecidos=new Set();
  let virtual=nos.length;
  nos.forEach((n,i)=>{
    for(const tipo of ["pre","co"])for(const c of lista(n.d[tipo])){
      const j=indice.get(c);if(j===undefined||i===j)continue;
      const chave=tipo==="co"?[tipo,Math.min(i,j),Math.max(i,j)].join(":"):[tipo,i,j].join(":");
      if(conhecidos.has(chave))continue;conhecidos.add(chave);
      adjacencias.push([i,j]);
      let a=i,b=j;
      if(camadaDe[a]>camadaDe[b])[a,b]=[b,a];
      let anterior=a;
      for(let k=camadaDe[a];k<camadaDe[b];k++){
        const v=k+1===camadaDe[b]?b:virtual++;
        if(v!==b)camadas[k+1].push({membros:[v],fixo:false,ordem:v});
        segmentos[k].push([anterior,v]);anterior=v;
      }
    }
  });
  const ordem=ordenacao(camadas,segmentos,adjacencias);
  const ys=nos.map(n=>n.y);
  const vizinhos=montarVizinhos(nos,indice);
  const reais=ordem.map(c=>c.filter(b=>!b.fixo&&b.membros[0]<nos.length));
  // Compactação inicial centrada, seguida de três passagens geométricas
  // limitadas. Virtuais só orientam a ordem, não reservam caixas.
  for(const c of reais){
    const total=c.reduce((s,b)=>s+b.membros.length,0);
    let cursor=-(total-1)*passo/2;
    for(const b of c)for(const i of b.membros){ys[i]=cursor;cursor+=passo;}
  }
  const candidatas = [];
  const compararGeometria = !fixo.some(Boolean) && lado===LADO_NO && stub===STUB && nos.length>=15 && nos.length<=60;
  if(compararGeometria)candidatas.push([...ys]);
  for(let p=0;p<3;p++){
    const ocupados=nos.flatMap((n,i)=>fixo[i]?[{x:n.x,y:n.y}]:[]);
    for(const k of (p===1?[...ativos.keys()].reverse():[...ativos.keys()])){
      const bs=reais[k].map(b=>({...b,tamanho:b.membros.length,peso:b.membros.length}));
      if(!bs.length)continue;
      const x=ativos[k];
      const obstaculos=ocupados.filter(o=>Math.abs(o.x-x)<passo).map(o=>o.y).sort((a,b)=>a-b);
      const alvos=bs.map(b=>{
        const valores=b.membros.flatMap((i,j)=>vizinhos[i].filter(v=>!b.membros.includes(v)).map(v=>ys[v]-(j-(b.tamanho-1)/2)*passo));
        return valores.length?valores.reduce((s,v)=>s+v,0)/valores.length:
          b.membros.reduce((s,i)=>s+ys[i],0)/b.tamanho;
      });
      const vaos=atribuirVaos(bs,alvos,obstaculos,passo);
      const centros=resolverColuna({blocos:bs,obstaculos,vaos},alvos,passo);
      bs.forEach((b,j)=>b.membros.forEach((i,k)=>{
        ys[i]=centros[j]+(k-(b.tamanho-1)/2)*passo;
        ocupados.push({x,y:ys[i]});
      }));
    }
    if(compararGeometria && p===0)candidatas.push([...ys]);
  }
  if(compararGeometria){
    candidatas.push([...ys]);
    let melhor=Infinity, melhorY=ys;
    for(const y of candidatas){
      const g={disciplinas:Object.fromEntries(nos.map((n,i)=>[n.codigo,{...n.d,view:{noGrafo:true,x:xs[i],y:y[i]}}]))};
      const m=medirDesenho(g,calcularRotas(g));
      const custo=m.semCaminho*1e9+m.noAresta*1e8+m.nosSobrepostos*1e8+m.cruzamentos*1e5+m.coincidencia*2+m.quinas*24+m.comprimento;
      if(custo<melhor){melhor=custo;melhorY=y;}
    }
    ys.splice(0,ys.length,...melhorY);
  }
  nos.forEach((n,i)=>{if(!fixo[i])resultado.set(n.codigo,{x:xs[i]+0,y:ys[i]+0});});
  return resultado;
}

// ---------- API ----------

// Posiciona só os nós desenhados que ainda não têm posição. Os que já têm ficam
// fixos: atraem os vizinhos novos e são obstáculos, mas não aparecem no resultado
// (quem chama só grava o que veio no `Map`). Serve para importar uma grade em
// que parte dos nós já tem `view` e para o que faltar depois de uma edição.
//
// `lado` e `stub` são obrigatórios: a UI passa `LADO_NO` e `STUB`.
// Devolve `Map<codigo, {x, y}>`, na ordem do JSON. Nunca muta a grade.
export function posicionar(grade, opcoes) {
  return calcular(grade, opcoes, false, "posicionar");
}

// Refaz o layout de todos os nós desenhados, ignorando as posições atuais
// (botão Reorganizar). Optativas e eletivas desenhadas entram pela regra de
// coluna do cabeçalho (T02-D5). Devolve `Map<codigo, {x, y}>` de todos eles.
export function reorganizar(grade, opcoes) {
  return calcular(grade, opcoes, true, "reorganizar");
}

// O ponto livre mais próximo de `ponto` onde cabe um nó de lado `lado`: o próprio
// `ponto`, se ele não sobrepõe nenhum nó desenhado, ou o primeiro ponto livre de
// uma espiral que parte dele (aproximação do mais próximo, com precisão de
// `lado / 4`). Serve ao "Adicionar ao grafo" (soltar uma optativa onde o usuário
// apontou ou no centro da área visível).
//
// "Nó desenhado" é o que está no grafo e tem posição. Como o contrato não passa
// o código do nó que entra, ele não é excluído da busca; não precisa ser, pois ao
// ser adicionado ele ainda está fora do grafo. Folga de 2·stub quando
// fornecido, senão lado / 4. Nunca muta a grade.
export function posicaoLivre(grade, ponto, opcoes) {
  exigirGrade(grade, "posicaoLivre");
  const lado = exigirMedida(opcoes, "lado", "posicaoLivre");
  if (ponto === null || typeof ponto !== "object" || !ehNumero(ponto.x) || !ehNumero(ponto.y)) {
    throw new TypeError("posicaoLivre: \"ponto\" deve ter x e y numéricos finitos.");
  }
  const ocupados = lerNos(grade)
    .filter((no) => no.posicionado)
    .map((no) => ({ x: no.x, y: no.y }));
  const folga = opcoes.stub === undefined ? lado * FOLGA_LIVRE_FRACAO
    : 2 * exigirMedida(opcoes, "stub", "posicaoLivre");
  return procurarLivre(ocupados, ponto, lado, folga);
}

// Calcula uma dilatação/contração em torno da origem do mundo. Não altera a
// grade, nem as medidas do quadrado. A contração é limitada pela distância de
// Chebyshev de cada par antes separado; sobreposições prévias não são sanadas
// por uma operação de densidade e nunca impõem uma expansão inesperada.
export function distribuir(grade, fator, opcoes) {
  exigirGrade(grade, "distribuir");
  const lado = exigirMedida(opcoes, "lado", "distribuir");
  if (!Number.isFinite(fator) || fator <= 0) throw new TypeError("Fator inválido.");
  const nos = lerNos(grade).filter((no) => no.posicionado);
  if (nos.length < 2) fator = 1;
  if (fator < 1) {
    for (let i = 0; i < nos.length; i++) for (let j = 0; j < i; j++) {
      const distancia = Math.max(Math.abs(nos[i].x - nos[j].x), Math.abs(nos[i].y - nos[j].y));
      if (distancia >= lado) fator = Math.max(fator, lado / distancia);
    }
  }
  const escala = (f) => new Map(nos.map((no) => [no.codigo, { x: no.x * f, y: no.y * f }]));
  let posicoes = escala(fator);
  // Uma igualdade geométrica no limite pode virar sobreposição pela
  // aritmética de ponto flutuante. A verificação usa as coordenadas reais.
  const colisaoNova = (pontos) => {
    for (let i = 0; i < nos.length; i++) for (let j = 0; j < i; j++) {
      const a = nos[i], b = nos[j], p = pontos.get(a.codigo), q = pontos.get(b.codigo);
      if ((Math.abs(a.x - b.x) >= lado || Math.abs(a.y - b.y) >= lado) &&
          Math.abs(p.x - q.x) < lado && Math.abs(p.y - q.y) < lado) return true;
    }
    return false;
  };
  if (colisaoNova(posicoes)) {
    fator = fator < 1 ? Math.min(1, fator + 1e-12) : 1;
    posicoes = escala(fator);
    if (colisaoNova(posicoes)) { fator = 1; posicoes = escala(1); }
  }
  if ([...posicoes.values()].some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
    throw new RangeError("Distribuição fora da faixa numérica.");
  }
  return { fator, posicoes };
}
