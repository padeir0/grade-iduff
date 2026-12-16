// core/estado-adaptadores.js
// Adaptadores de persistência do `estado.js` (spec §3.8): `localStorage` (com o
// `storage` INJETADO) e memória (tutorial e testes). Reexportados por `estado.js`.
//
// ES module, sem DOM e sem APIs de Node: nada aqui toca `window`/`localStorage`
// por conta própria. Quem monta o app passa o `storage`.
//
// Contrato do adaptador (síncrono; qualquer método pode lançar):
//   ler()          -> string | null   texto salvo, ou `null` se não há nada
//   escrever(texto)                   grava (substitui)
//   limpar()                          apaga a chave
//
// Por que síncrono: `localStorage` é síncrono, e um adaptador assíncrono tornaria
// `estado.aplicar`/`desfazer` assíncronos só para tratar um caso que não existe.

// Prefixo obrigatório das chaves (spec §3.8): `padeir0.github.io` é UMA origem
// compartilhada por todos os projetos do autor.
export const PREFIXO_CHAVE = "grade:";
export const CHAVE_PADRAO = "grade:v1";

// Erro que diz "não há onde guardar" (sem `localStorage`, ou bloqueado), em vez
// de "falhou desta vez" (cota cheia). O `estado.js` reconhece pela propriedade
// `semArmazenamento` (e não por `instanceof`), para que qualquer adaptador
// próprio possa sinalizar o mesmo sem importar esta classe.
export class ErroSemArmazenamento extends Error {
  constructor(mensagem, opcoes) {
    super(mensagem, opcoes);
    this.name = "ErroSemArmazenamento";
    this.semArmazenamento = true;
  }
}

// `SecurityError` é o que navegadores lançam ao ACESSAR um storage bloqueado
// (cookies/dados de sites desligados, iframe sem permissão). Aqui é "sem
// armazenamento", não "cota": o aviso para o usuário é outro (exportar o `.json`).
function traduzir(erro) {
  if (erro && erro.name === "SecurityError") {
    return new ErroSemArmazenamento("o navegador bloqueou o armazenamento local", { cause: erro });
  }
  return erro;
}

// Adaptador sobre um `Storage` (ou qualquer objeto com `getItem`/`setItem`/
// `removeItem`) injetado. `storage` nulo ou ausente (o chamador não conseguiu nem
// acessar `window.localStorage`) dá um adaptador "sem armazenamento": `ler`
// devolve `null` (nada salvo, a carga fica "vazia") e `escrever`/`limpar` lançam
// `ErroSemArmazenamento`, que o estado converte em `persistencia.semArmazenamento`.
//
// A `chave` tem de começar com "grade:" (spec §3.8); recusar aqui impede que um
// erro de digitação passe a gravar numa chave de outro projeto da mesma origem.
export function adaptadorLocalStorage(storage, chave = CHAVE_PADRAO) {
  if (typeof chave !== "string" || !chave.startsWith(PREFIXO_CHAVE)) {
    throw new RangeError(`a chave do localStorage deve começar com "${PREFIXO_CHAVE}"`);
  }
  const semStorage = () => new ErroSemArmazenamento("este navegador não oferece armazenamento local");
  return {
    ler() {
      if (!storage) return null;
      try {
        const texto = storage.getItem(chave);
        return texto === undefined ? null : texto;
      } catch (erro) {
        throw traduzir(erro);
      }
    },
    escrever(texto) {
      if (!storage) throw semStorage();
      try {
        storage.setItem(chave, texto);
      } catch (erro) {
        throw traduzir(erro);
      }
    },
    limpar() {
      if (!storage) throw semStorage();
      try {
        storage.removeItem(chave);
      } catch (erro) {
        throw traduzir(erro);
      }
    },
  };
}

// Adaptador em memória: o tutorial (que nunca toca `grade:v1`, spec §7) e os
// testes. `textoInicial` permite começar "com algo salvo". Escrever algo que não
// é texto lança, como o `localStorage` real (que converteria em silêncio e
// esconderia o bug).
export function adaptadorMemoria(textoInicial = null) {
  let guardado = textoInicial;
  return {
    ler: () => guardado,
    escrever(texto) {
      if (typeof texto !== "string") throw new TypeError("só é possível guardar texto");
      guardado = texto;
    },
    limpar() {
      guardado = null;
    },
  };
}
