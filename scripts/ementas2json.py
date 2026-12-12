#!/usr/bin/env python3
"""Preenche ementa, conteúdo programático e bibliografia das disciplinas dos
.json de grade, a partir dos .xls de ementas exportados pelo IdUFF.

Uso:
    python3 ementas2json.py [pasta] [-x PASTA_XLS] [-n]

Atualiza todos os *.json de `pasta` com os dados de todos os *.xls de
PASTA_XLS. Os dois padrões são a pasta deste script. Só usa a biblioteca
padrão. Com -n/--dry-run só relata o que faria, sem gravar.

Os "xls" do IdUFF são, na verdade, CSV em UTF-8 (cabeçalho na primeira linha),
e é assim que o script os lê. Cada .xls cobre as disciplinas de um departamento,
não de um curso (matematica.json usa códigos VFI e VMA, por exemplo), então
todos os .xls são lidos juntos e o vínculo com o .json é feito só pelo código.

Colunas do .xls -> campos da disciplina no .json:
    Código                     chave da disciplina (vínculo)
    Ementa                     ementa
    Conteúdo Programático      conteudo
    Bibliografia Básica        bibBasica
    Bibliografia Complementar  bibComp
As demais colunas são ignoradas, exceto CH Total, usada só numa conferência.

Regras:
  - Os quatro campos são strings. A bibliografia NÃO é dividida em itens: a
    numeração do IdUFF é inconsistente ("1.", "1 ", ausente).
  - Texto: normalização Unicode NFC e espaços em branco repetidos viram um só.
    O resto não é alterado (caixa alta e pontuação perdida na exportação ficam).
  - "EMENTA NÃO INFORMADA", "CONTEÚDO PROGRAMÁTICO NÃO INFORMADO" e
    "BIBLIOGRAFIA NÃO INFORMADA" (campo inteiro) viram "".
  - Código com linha no .xls: os quatro campos são sobrescritos pelo .xls.
    Sem linha no .xls: o que já estiver no .json é mantido (ou "", se não houver).
  - Os campos antigos `descricao` e `bibliografia` são removidos.
  - Aceita o .json no schema atual (raiz com `disciplinas`) e o formato antigo
    (raiz = código -> disciplina). Arquivos que não são grade (ex.: index.json)
    são ignorados. Os campos ficam na ordem canônica, no lugar dos antigos.
  - Idempotente: rodar de novo não altera nada.

Aborta (código 1, nada é gravado) se: não há .xls; um .xls não é CSV UTF-8 ou
não tem as colunas esperadas; uma linha tem número de colunas errado; o mesmo
código aparece com conteúdos diferentes; um .json é inválido.
Só avisa (stderr) se a carga horária do .json difere de CH Total.
"""
import argparse
import csv
import json
import re
import sys
import unicodedata
from pathlib import Path

COLUNA_CODIGO = "Código"
COLUNA_CH = "CH Total"
COLUNAS = {  # coluna do .xls -> campo do .json (ordem canônica)
    "Ementa": "ementa",
    "Conteúdo Programático": "conteudo",
    "Bibliografia Básica": "bibBasica",
    "Bibliografia Complementar": "bibComp",
}
CAMPOS = tuple(COLUNAS.values())
ANTIGOS = ("descricao", "bibliografia")
NAO_INFORMADO = re.compile(r"(ementa|conteúdo programático|bibliografia) não informad[ao]\.?", re.I)


class ParseError(Exception):
    pass


def check(cond, msg):
    if not cond:
        raise ParseError(msg)


def nfc(texto):
    return unicodedata.normalize("NFC", texto)


def limpar(texto):
    texto = " ".join(nfc(texto).split())
    return "" if NAO_INFORMADO.fullmatch(texto) else texto


def ler_xls(pasta):
    """Lê todos os .xls da pasta. Devolve {código: {"campos", "ch", "arquivo"}}."""
    arquivos = sorted(p for p in pasta.iterdir() if p.suffix.lower() == ".xls")
    check(arquivos, f"nenhum .xls em {pasta}")
    obrigatorias = (COLUNA_CODIGO, *COLUNAS)
    ementas = {}
    for arq in arquivos:
        try:
            with open(arq, encoding="utf-8-sig", newline="") as f:
                leitor = csv.reader(f)
                cab = [nfc(c).strip() for c in next(leitor, [])]
                faltam = [c for c in obrigatorias if c not in cab]
                check(not faltam, f"{arq.name}: faltam as colunas {faltam}; achei {cab}")
                pos = {c: i for i, c in enumerate(cab)}
                for n, lin in enumerate(leitor, start=2):
                    if not any(c.strip() for c in lin):
                        continue
                    check(len(lin) == len(cab),
                          f"{arq.name}, linha {n}: {len(lin)} colunas, esperava {len(cab)}")
                    codigo = lin[pos[COLUNA_CODIGO]].strip()
                    check(codigo, f"{arq.name}, linha {n}: sem código")
                    campos = {campo: limpar(lin[pos[col]]) for col, campo in COLUNAS.items()}
                    ch = lin[pos[COLUNA_CH]].strip() if COLUNA_CH in pos else ""
                    if codigo in ementas:
                        antigo = ementas[codigo]
                        check(antigo["campos"] == campos,
                              f"{codigo}: conteúdo diferente em {antigo['arquivo']} e {arq.name}")
                        continue
                    ementas[codigo] = {"campos": campos, "arquivo": arq.name,
                                       "ch": int(ch) if ch.isdigit() else None}
        except UnicodeDecodeError:
            raise ParseError(f"{arq.name}: não é CSV em UTF-8 (é um .xls binário? "
                             "exporte como CSV)") from None
    return ementas


def disciplinas_de(raiz):
    """Mapa código -> disciplina, ou None se o JSON não for uma grade."""
    if not isinstance(raiz, dict):
        return None
    if isinstance(raiz.get("disciplinas"), dict):
        return raiz["disciplinas"]
    if raiz and all(isinstance(v, dict) and "nome" in v for v in raiz.values()):
        return raiz  # formato antigo
    return None


def preencher(disc, campos):
    """Cópia de `disc` com `campos` no lugar de descricao/bibliografia (ou
    antes de pre/prerequisitos, se não houver nenhum desses)."""
    saida, posto = {}, False
    for chave, valor in disc.items():
        if chave in CAMPOS or chave in ANTIGOS or chave in ("pre", "prerequisitos"):
            if not posto:
                saida.update(campos)
                posto = True
            if chave in CAMPOS or chave in ANTIGOS:
                continue
        saida[chave] = valor
    if not posto:
        saida.update(campos)
    return saida


def processar(caminho, ementas):
    """Calcula o .json atualizado (sem gravar). Devolve (resumo, novo texto,
    alterado) ou None se o arquivo não for uma grade."""
    with open(caminho, encoding="utf-8", newline="") as f:
        texto = f.read()
    try:
        raiz = json.loads(texto)
    except json.JSONDecodeError as e:
        raise ParseError(f"{caminho.name}: JSON inválido: {e}") from None
    mapa = disciplinas_de(raiz)
    if mapa is None:
        return None

    sem = []
    for codigo, disc in mapa.items():
        if not isinstance(disc, dict):
            continue
        achada = ementas.get(codigo)
        if achada:
            campos = achada["campos"]
            ch = achada["ch"]
            if ch is not None and ch != disc.get("cargaHoraria"):
                print(f"aviso: {caminho.name}: {codigo} tem cargaHoraria "
                      f"{disc.get('cargaHoraria')} no .json e CH Total {ch} em "
                      f"{achada['arquivo']}", file=sys.stderr)
        else:
            campos = {c: disc[c] if isinstance(disc.get(c), str) else "" for c in CAMPOS}
            sem.append(f"{codigo} ({disc.get('nome', '?')})")
            if disc.get("descricao") or disc.get("bibliografia"):
                print(f"aviso: {caminho.name}: {codigo} tinha descricao/bibliografia "
                      "antigas preenchidas, descartadas (sem linha no .xls)", file=sys.stderr)
        mapa[codigo] = preencher(disc, campos)

    novo = json.dumps(raiz, ensure_ascii=False, indent=2) + "\n"
    alterado = novo != texto
    total = sum(isinstance(d, dict) for d in mapa.values())
    resumo = f"{caminho.name}: {total - len(sem)}/{total} disciplinas com ementa"
    if sem:
        resumo += "; sem linha no .xls: " + ", ".join(sem)
    resumo += " [" + ("alterado" if alterado else "sem alterações") + "]"
    return resumo, novo, alterado


def main():
    aqui = Path(__file__).resolve().parent
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("pasta", nargs="?", type=Path, default=aqui,
                    help="pasta dos .json (padrão: a deste script)")
    ap.add_argument("-x", "--xls", type=Path, default=None, metavar="PASTA_XLS",
                    help="pasta dos .xls (padrão: a mesma de `pasta`)")
    ap.add_argument("-n", "--dry-run", action="store_true", help="não grava, só relata")
    args = ap.parse_args()
    pasta = args.pasta
    try:
        check(pasta.is_dir(), f"{pasta} não é uma pasta")
        pasta_xls = args.xls or pasta
        check(pasta_xls.is_dir(), f"{pasta_xls} não é uma pasta")
        ementas = ler_xls(pasta_xls)
        resultados = []  # só grava depois de processar todos, para erro não deixar meio-termo
        for caminho in sorted(pasta.glob("*.json")):
            r = processar(caminho, ementas)
            if r is None:
                print(f"ignorado: {caminho.name} (não é uma grade)", file=sys.stderr)
            else:
                resultados.append((caminho, *r))
        check(resultados, f"nenhum .json de grade em {pasta}")
    except ParseError as e:
        sys.exit(f"erro: {e}")
    for caminho, resumo, novo, alterado in resultados:
        if alterado and not args.dry_run:
            with open(caminho, "w", encoding="utf-8", newline="\n") as f:
                f.write(novo)
        print(resumo)
    if args.dry_run:
        print("(simulação: nada foi gravado)")


if __name__ == "__main__":
    main()
