#!/usr/bin/env python3
"""Converte a "Matriz Curricular" gerada pelo IdUFF (PDF) em JSON com as
disciplinas obrigatórias (tipo OB).

Uso:
    python3 iduff2json.py grade.pdf [-o saida.json] [--extras]

Depende de pdfplumber (pip install pdfplumber).

Como funciona: a matriz é uma tabela com linhas horizontais separando as
disciplinas. Cada faixa entre duas linhas horizontais é uma disciplina; a
coluna de cada palavra sai da posição x das linhas verticais. Uma faixa sem
código na coluna "Código" é a continuação da disciplina anterior (linha
quebrada entre páginas).

O script aborta se alguma conferência falhar:
  - as linhas verticais (colunas) são as mesmas em todas as páginas;
  - a soma das obrigatórias de cada período bate com o total do PDF, e a soma
    geral bate com a "(OB) Carga horária obrigatória" do cabeçalho;
  - todo "[N - CÓDIGO]" de pré/co-requisito foi lido inteiro, e N é o período
    em que o parser encontrou CÓDIGO.
"""
import argparse
import json
import re
import sys

import pdfplumber

CODE = re.compile(r"^V[A-Z]{2}\d{5}$")
BRACKET_END = re.compile(r"^V[A-Z]{2}\d{5}\]$")  # palavra "CÓDIGO]"
BRACKET = re.compile(r"\[\s*([^\[\]]*?)\s*-\s*(V[A-Z]{2}\d{5})\]")  # "[N - CÓDIGO]"
PERIOD_HEADING = re.compile(r"^(\d+)º$")  # "1º" seguido de "período"
OB_TOTAL = re.compile(r"\(OB\) Carga horária obrigatória:\s*(\d+)")

COLUMNS = ["codigo", "nome", "tipo", "cht", "chp", "ches", "chtotal", "chex",
           "chprereq", "pre", "co"]
NOT_PERIODIZED = 0  # "Não periodizada" (optativas e atividades complementares)

# Erros de digitação do próprio IdUFF (nomes sem acento).
NAME_FIXES = {
    "FISICA MATEMATICA I": "FÍSICA MATEMÁTICA I",
    "FISICO-QUÍMICA I": "FÍSICO-QUÍMICA I",
}
LOWERCASE = {"a", "à", "ao", "aos", "às", "com", "da", "das", "de", "do", "dos",
             "e", "em", "na", "nas", "no", "nos", "o", "para"}
ROMAN = re.compile(r"^[IVX]+$")


class ParseError(Exception):
    pass


def check(cond, msg):
    if not cond:
        raise ParseError(msg)


def vertical_rules(page):
    return sorted({round(l["x0"]) for l in page.lines if abs(l["x0"] - l["x1"]) < 1})


def horizontal_rules(page):
    """Linhas horizontais que atravessam a tabela inteira."""
    return sorted({l["top"] for l in page.lines
                   if abs(l["top"] - l["bottom"]) < 1 and l["x1"] - l["x0"] > 500})


def reading_order(words, tol=3):
    """Ordena palavras por linha visual (tops a menos de `tol` pt) e depois por x."""
    lines = []
    for w in sorted(words, key=lambda w: w["top"]):
        if lines and w["top"] - lines[-1][0]["top"] < tol:
            lines[-1].append(w)
        else:
            lines.append([w])
    return [w for line in lines for w in sorted(line, key=lambda w: w["x0"])]


def footer_top(page, words):
    """Topo do rodapé "Este documento foi gerado..." (ou o fim da página)."""
    for w, nxt in zip(words, words[1:]):
        if w["text"] == "Este" and nxt["text"] == "documento":
            return w["top"]
    return page.height


def parse_label(label):
    """Rótulo do período dentro de "[N - CÓDIGO]"."""
    if label.isdigit():
        return int(label)
    check(label.lower() == "não periodizada", f"rótulo de período desconhecido: {label!r}")
    return NOT_PERIODIZED


def parse(path):
    """Devolve (disciplinas, totais por período, carga OB do cabeçalho)."""
    rows, totals, period, cols = [], {}, None, None
    with pdfplumber.open(path) as pdf:
        m = OB_TOTAL.search(pdf.pages[0].extract_text() or "")
        check(m, "cabeçalho sem '(OB) Carga horária obrigatória'; é uma matriz do IdUFF?")
        ob_total = int(m.group(1))

        for page in pdf.pages:
            vx = vertical_rules(page)
            if cols is None:
                check(len(vx) == len(COLUMNS) + 1,
                      f"esperava {len(COLUMNS) + 1} linhas verticais, achei {vx}")
                cols = vx
            check(vx == cols, f"p. {page.page_number}: colunas mudaram: {vx} != {cols}")

            def column(x):
                for name, a, b in zip(COLUMNS, cols, cols[1:]):
                    if a - 1 <= x < b - 1:
                        return name
                raise ParseError(f"p. {page.page_number}: palavra fora da tabela em x={x:.0f}")

            # '[' separado para não colar "QUÍMICA[5" quando o texto de uma
            # coluna encosta na seguinte.
            words = page.extract_words(split_at_punctuation="[")

            # Títulos de período e totais ficam fora das faixas: processa tudo
            # em ordem vertical.
            events = []
            for w, nxt in zip(words, words[1:] + [None]):
                m = PERIOD_HEADING.match(w["text"])
                if m and nxt and nxt["text"] == "período":
                    events.append((w["top"], "period", int(m.group(1))))
                elif w["text"] == "periodizada":
                    events.append((w["top"], "period", NOT_PERIODIZED))
                elif w["text"] == "Semestre:" and nxt:
                    events.append((w["top"], "total", nxt["text"]))
            hs = horizontal_rules(page)
            foot = footer_top(page, words)
            check(hs and foot > hs[-1], f"p. {page.page_number}: rodapé acima da tabela")
            hs.append(foot - 0.5)  # faixa entre a última linha e o rodapé
            events += [(a, "band", (a, b)) for a, b in zip(hs, hs[1:])]
            events.sort(key=lambda e: e[0])

            for _, kind, val in events:
                if kind == "period":
                    period = val
                    continue
                if kind == "total":
                    totals[period] = val
                    continue
                a, b = val
                band = [w for w in words if w["top"] >= a and w["bottom"] <= b]
                texts = {w["text"] for w in band}
                # Antes do 1º período (cabeçalho), caixa "GRAU - Graduação" do
                # topo de cada página, linha de títulos, faixa vazia.
                if (period is None or not band or "Código" in texts
                        or {"GRAU", "Graduação"} <= texts):
                    continue
                # Vão entre tabelas (total do semestre / título do próximo período).
                if texts & {"período", "periodizada", "Semestre:"}:
                    check(not any(CODE.match(t) or BRACKET_END.match(t) for t in texts),
                          f"p. {page.page_number}: dados misturados com título: {texts}")
                    continue

                cells = {c: [] for c in COLUMNS}
                for w in reading_order(band):
                    cells[column(w["x0"])].append(w["text"])

                if cells["codigo"]:
                    check(len(cells["codigo"]) == 1 and CODE.match(cells["codigo"][0]),
                          f"p. {page.page_number}: coluna Código inesperada: {cells['codigo']}")
                    rows.append({"codigo": cells["codigo"][0], "periodo": period,
                                 **{c: cells[c] for c in COLUMNS if c != "codigo"}})
                else:
                    check(rows, f"p. {page.page_number}: continuação sem disciplina anterior")
                    check(not (cells["tipo"] or cells["chtotal"]),
                          f"p. {page.page_number}: continuação com dados de disciplina nova: {cells}")
                    for c in ("nome", "chprereq", "pre", "co"):
                        rows[-1][c] += cells[c]

    for r in rows:
        r["nome"] = " ".join(r["nome"])
        r["tipo"] = " ".join(r["tipo"])
        check(len(r["chtotal"]) == 1, f"{r['codigo']}: CHTotal ilegível: {r['chtotal']}")
        r["chtotal"] = int(r["chtotal"][0])
        ch = [int(t) for t in r["chprereq"] if t.isdigit()]
        check(len(ch) == len(r["chprereq"]) <= 1, f"{r['codigo']}: CHPre-Req ilegível: {r['chprereq']}")
        r["chprereq"] = ch[0] if ch else 0
        for c in ("pre", "co"):
            tokens = r[c]
            found = BRACKET.findall(" ".join(tokens))
            check(len(found) == sum(1 for t in tokens if BRACKET_END.match(t)),
                  f"{r['codigo']}: requisito mal lido: {' '.join(tokens)!r}")
            r[c] = [(code, parse_label(label)) for label, code in found]
    return rows, totals, ob_total


def validate(rows, totals, ob_total):
    period_of = {}
    for r in rows:
        check(r["codigo"] not in period_of, f"código repetido: {r['codigo']}")
        period_of[r["codigo"]] = r["periodo"]

    ob = [r for r in rows if r["tipo"] == "OB"]
    check(all(r["periodo"] != NOT_PERIODIZED for r in ob), "obrigatória não periodizada")
    for p in sorted(set(totals) - {NOT_PERIODIZED}):
        s = sum(r["chtotal"] for r in ob if r["periodo"] == p)
        check(str(s) == totals[p], f"{p}º período: soma {s}h, PDF diz {totals[p]}h")
    s = sum(r["chtotal"] for r in ob)
    check(s == ob_total, f"carga obrigatória: soma {s}h, cabeçalho diz {ob_total}h")

    for r in rows:
        for code, p in r["pre"] + r["co"]:
            check(code in period_of, f"{r['codigo']}: requisito {code} não está na matriz")
            check(period_of[code] == p,
                  f"{r['codigo']}: requisito {code} rotulado {p}º, mas lido no {period_of[code]}º")
    # Propriedades do currículo, não do parser: só avisa.
    for r in ob:
        for code, p in r["pre"]:
            if p >= r["periodo"]:
                print(f"aviso: {r['codigo']} ({r['periodo']}º) tem pré-requisito {code} "
                      f"do {p}º período", file=sys.stderr)
        for code, p in r["co"]:
            if p != r["periodo"]:
                print(f"aviso: {r['codigo']} ({r['periodo']}º) tem co-requisito {code} "
                      f"do {p}º período", file=sys.stderr)


def title_case(name):
    name = NAME_FIXES.get(name, name)
    out = []
    for i, w in enumerate(name.split()):
        lw = w.lower()
        if ROMAN.match(w):
            out.append(w)
        elif i > 0 and lw in LOWERCASE:
            out.append(lw)
        else:
            out.append("-".join(p[:1].upper() + p[1:] for p in lw.split("-")))
    return " ".join(out)


def to_json(rows, extras=False):
    out = {}
    for r in sorted((r for r in rows if r["tipo"] == "OB"), key=lambda r: r["periodo"]):
        d = {
            "nome": title_case(r["nome"]),
            "periodo": r["periodo"],
            "cargaHoraria": r["chtotal"],
            "descricao": "",
            "bibliografia": [],
            "prerequisitos": [code for code, _ in r["pre"]],
        }
        if extras:
            d["corequisitos"] = [code for code, _ in r["co"]]
            d["cargaHorariaMinima"] = r["chprereq"]
        out[r["codigo"]] = d
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("pdf")
    ap.add_argument("-o", "--output", help="arquivo de saída (padrão: stdout)")
    ap.add_argument("--extras", action="store_true",
                    help="inclui corequisitos e cargaHorariaMinima (CHPre-Req)")
    args = ap.parse_args()
    try:
        rows, totals, ob_total = parse(args.pdf)
        validate(rows, totals, ob_total)
    except ParseError as e:
        sys.exit(f"erro: {e}")
    text = json.dumps(to_json(rows, args.extras), ensure_ascii=False, indent=2) + "\n"
    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            f.write(text)
    else:
        sys.stdout.write(text)


if __name__ == "__main__":
    main()
