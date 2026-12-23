const test = require("node:test");
const assert = require("node:assert/strict");
const { criarContexto } = require("../src/contexto");
const { carregarConfig } = require("../src/config");
const objetivos = require("../src/modulos/objetivos");
const analise = require("../src/modulos/analise");

function jogador(nome, campeao, team, position, scores = {}, smite = false) {
  return {
    riotId: `${nome}#T`, summonerName: nome, championName: campeao, team, position,
    scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, wardScore: 0, ...scores },
    summonerSpells: { summonerSpellOne: { rawDisplayName: smite ? "SummonerSmite" : "SummonerFlash" }, summonerSpellTwo: { rawDisplayName: "x" } },
  };
}

function ctxDeTeste(emitidos = []) {
  const cfg = carregarConfig("/nao/existe.json");
  const jogadores = [
    jogador("Voce", "Ahri", "ORDER", "MIDDLE"),
    jogador("Raio", "Vi", "ORDER", "JUNGLE", {}, true),
    jogador("Sombra", "Zed", "CHAOS", "MIDDLE"),
    jogador("Lobo", "Lee Sin", "CHAOS", "JUNGLE", {}, true),
  ];
  return criarContexto({ cfg, falar: () => {}, fala: () => "x", emitir: (t, d) => emitidos.push([t, d]), jogadores, nomeAtivo: "Voce#T" });
}

test("objetivos manda os timers para o overlay", () => {
  const emitidos = [];
  const ctx = ctxDeTeste(emitidos);
  const m = objetivos(ctx);
  m.onTick(100);
  const [tipo, dados] = emitidos.at(-1);
  assert.equal(tipo, "timers");
  assert.equal(dados.tempo, 100);
  assert.deepEqual(dados.lista.find((t) => t.id === "dragao"), { id: "dragao", nome: "Dragão", proximo: 300 });
  m.onEvento({ EventName: "DragonKill", EventTime: 330, KillerName: "Lobo", DragonType: "Fire" });
  m.onTick(331);
  assert.equal(emitidos.at(-1)[1].lista.find((t) => t.id === "dragao").proximo, 630);
  m.onEvento({ EventName: "HeraldKill", EventTime: 960, KillerName: "Lobo" });
  m.onTick(961);
  assert.equal(emitidos.at(-1)[1].lista.find((t) => t.id === "arauto").proximo, null);
});

test("análise guarda o CS aos 10 e quem participou das suas mortes", () => {
  const ctx = ctxDeTeste();
  const m = analise(ctx);
  ctx.jogadores[0].scores.creepScore = 60;
  ctx.jogadores[2].scores.creepScore = 80;
  m.onTick(600);
  ctx.jogadores[0].scores.creepScore = 999; // depois dos 10 não muda o que foi guardado
  m.onTick(601);
  m.onEvento({ EventName: "ChampionKill", EventTime: 400, KillerName: "Sombra", VictimName: "Voce", Assisters: ["Lobo"] });
  m.onEvento({ EventName: "ChampionKill", EventTime: 500, KillerName: "Voce", VictimName: "Sombra", Assisters: [] });
  m.onTick(1500);
  const r = m.resultado();
  assert.equal(r.numeros.csAos10, 60);
  assert.equal(r.numeros.difCs10, -20);
  assert.equal(r.numeros.mortesGank, 1);
  assert.equal(r.oponente, "Zed");
});
