// Grupo 11 da spec (§8): js/core/paleta.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PALETA, normalizarCor, luminancia, contraste, corDoTexto, corPadrao } from "../../js/core/paleta.js";

const hex = (n) => `#${n.toString(16).padStart(6, "0").toUpperCase()}`;
const legivel = (cor) => {
  const texto = corDoTexto(cor);
  assert.ok(["#000000", "#FFFFFF"].includes(texto));
  assert.ok(contraste(cor, texto) >= 4.5, `${cor} com ${texto}`);
  const outro = texto === "#000000" ? "#FFFFFF" : "#000000";
  assert.ok(contraste(cor, texto) >= contraste(cor, outro), `${cor}: não é o melhor`);
};

test("paleta: dez cores distintas, maiúsculas e nomeadas", () => {
  assert.equal(PALETA.length, 10);
  assert.equal(new Set(PALETA.map((c) => c.cor)).size, 10);
  assert.equal(new Set(PALETA.map((c) => c.nome)).size, 10);
  for (const { nome, cor } of PALETA) {
    assert.ok(nome.length > 0);
    assert.equal(normalizarCor(cor), cor);
  }
  assert.ok(Object.isFrozen(PALETA) && PALETA.every(Object.isFrozen));
});

test("toda cor da paleta usa texto preto com contraste ≥ 4,5", () => {
  for (const { cor } of PALETA) {
    assert.equal(corDoTexto(cor), "#000000");
    legivel(cor);
  }
});

test("texto passa de 4,5:1 em uma varredura de cores arbitrárias", () => {
  for (let v = 0; v < 256; v++) legivel(hex(v * 0x010101));
  // Passo primo: percorre o cubo RGB sem se prender a um canal.
  for (let n = 0; n <= 0xffffff; n += 1009) legivel(hex(n));
  legivel("#FFFFFF");
});

test("fundo escuro pede texto branco, claro pede preto", () => {
  assert.equal(corDoTexto("#000000"), "#FFFFFF");
  assert.equal(corDoTexto("#000080"), "#FFFFFF");
  assert.equal(corDoTexto("#ffffff"), "#000000");
});

test("luminância e contraste seguem a WCAG", () => {
  assert.equal(luminancia("#000000"), 0);
  assert.ok(Math.abs(luminancia("#FFFFFF") - 1) < 1e-12);
  assert.ok(Math.abs(luminancia("#FF0000") - 0.2126) < 1e-12);
  assert.ok(Math.abs(luminancia("#00FF00") - 0.7152) < 1e-12);
  assert.ok(Math.abs(luminancia("#0000FF") - 0.0722) < 1e-12);
  assert.ok(Math.abs(contraste("#000000", "#FFFFFF") - 21) < 1e-9);
  assert.equal(contraste("#000000", "#FFFFFF"), contraste("#FFFFFF", "#000000"));
  assert.equal(contraste("#777777", "#FFFFFF").toFixed(2), "4.48");
  // Trecho de potência, num canal escuro (64/255).
  assert.ok(Math.abs(luminancia("#404040") - 0.05126945837404324) < 1e-12);
  // Trecho linear da curva sRGB (canais muito escuros).
  assert.ok(Math.abs(luminancia("#050505") - 5 / 255 / 12.92) < 1e-12);
});

test("normalizarCor só aceita #RRGGBB", () => {
  assert.equal(normalizarCor("#a1b2c3"), "#A1B2C3");
  for (const ruim of ["#abc", "a1b2c3", "#a1b2c3d4", " #a1b2c3", "#a1b2cg", "red", "", null, undefined, 123, ["#a1b2c3"]]) {
    assert.equal(normalizarCor(ruim), null);
  }
});

test("cor inválida é erro, não um chute", () => {
  for (const f of [() => luminancia("azul"), () => contraste("#000000", undefined), () => corDoTexto(null)]) {
    assert.throws(f, { name: "TypeError", message: /cor inválida/ });
  }
});

test("cor padrão dos departamentos conhecidos é a aprovada", () => {
  const tabela = { VMA: "Céu", VFI: "Pêssego", VQI: "Menta", VMD: "Lavanda", VGT: "Mostarda",
    VPS: "Rosa", VGQ: "Água", VGF: "Cáqui", VLQ: "Creme" };
  for (const [prefixo, nome] of Object.entries(tabela)) {
    const cor = corPadrao(`${prefixo}00001`);
    assert.equal(PALETA.find((c) => c.cor === cor).nome, nome, prefixo);
    assert.equal(corPadrao(`${prefixo}99999`), cor);
  }
});

test("prefixo desconhecido recebe cor estável da paleta", () => {
  const cores = new Set();
  for (let i = 0; i < 26; i++) {
    const prefixo = `X${String.fromCharCode(65 + i)}Z`;
    const cor = corPadrao(`${prefixo}00001`);
    assert.ok(PALETA.some((c) => c.cor === cor));
    assert.equal(corPadrao(`${prefixo}00002`), cor);
    cores.add(cor);
  }
  assert.equal(cores.size, PALETA.length, "o hash espalha pela paleta inteira");
  // Valor fixado: mudar o hash mudaria a cor de grades já abertas.
  assert.equal(corPadrao("TCC00001"), "#F5EFC9"); // "TCC": hash 82868 → índice 8, Creme
});
