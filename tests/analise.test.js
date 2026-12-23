const test = require("node:test");
const assert = require("node:assert/strict");
const { analisarPartida, resumoFalado } = require("../src/analise");

const base = {
  duracao: 1800,
  posicao: "MIDDLE",
  final: { kills: 5, deaths: 6, assists: 4, creepScore: 150, wardScore: 9 },
  csAos10: 52,
  csOponenteAos10: 78,
  killsDoTime: 25,
  mortes: [
    { tempo: 200, matador: "Zed", gank: true },
    { tempo: 455, matador: "Zed", gank: true },
    { tempo: 700, matador: "Zed", gank: false },
    { tempo: 1300, matador: "Lee Sin", gank: true },
  ],
};

test("calcula os números da partida", () => {
  const { numeros } = analisarPartida(base);
  assert.equal(numeros.csMin, 5);
  assert.equal(numeros.kda, 1.5);
  assert.equal(numeros.participacao, 36);
  assert.equal(numeros.mortesCedo, 3);
  assert.equal(numeros.mortesGank, 3);
  assert.equal(numeros.difCs10, -26);
  assert.equal(numeros.visaoMin, 0.3);
});

test("dá no máximo 3 dicas, as mais importantes primeiro", () => {
  const { dicas } = analisarPartida(base);
  assert.equal(dicas.length, 3);
  assert.match(dicas[0], /^Ganks: o jungler inimigo participou de 3/);
  assert.match(dicas[1], /^Início: 3 mortes/);
  assert.ok(dicas.some((d) => /^Farm:|Zed te matou 3 vezes/.test(d)));
});

test("reconhece uma partida boa", () => {
  const boa = analisarPartida({
    ...base,
    final: { kills: 10, deaths: 1, assists: 12, creepScore: 260, wardScore: 30 },
    csAos10: 90,
    csOponenteAos10: 70,
    mortes: [{ tempo: 1500, matador: "Zed", gank: false }],
  });
  assert.deepEqual(boa.dicas, []);
  assert.equal(boa.pontosFortes.length, 2);
  assert.match(resumoFalado(boa), /Ponto forte: ótimo farm/);
  assert.match(resumoFalado(boa), /Sem nenhum ponto fraco/);
});

test("suporte não leva bronca de farm", () => {
  const suporte = analisarPartida({ ...base, posicao: "UTILITY", final: { ...base.final, creepScore: 30, wardScore: 70 } });
  assert.ok(!suporte.dicas.some((d) => d.startsWith("Farm")));
  assert.ok(suporte.pontosFortes.includes("boa visão de mapa"));
});

test("aguenta dados faltando (partida curta, sem oponente)", () => {
  const r = analisarPartida({ duracao: 0, final: {}, mortes: [], killsDoTime: 0, csAos10: null, csOponenteAos10: null });
  assert.equal(r.numeros.participacao, null);
  assert.equal(r.numeros.difCs10, null);
  assert.ok(Array.isArray(r.dicas));
});

test("resumo falado leva a dica principal", () => {
  assert.match(resumoFalado(analisarPartida(base)), /^Análise da partida\. .*Para a próxima: Ganks:/);
});
