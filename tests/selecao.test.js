const test = require("node:test");
const assert = require("node:assert/strict");
const { analisarSelecao } = require("../src/selecao");
const { RESERVA, tipoDeDano, carregarCampeoes, _limparCache } = require("../src/campeoes");
const { lerLockfile, acharLockfile } = require("../src/lcu");
const { criarMonitorSelecao } = require("../src/monitorSelecao");
const { criarSelecaoSimulada } = require("../tools/simulador-selecao");

function sessao({ aliados = [], inimigos = [], eu = 2 } = {}) {
  const pos = ["top", "jungle", "middle", "bottom", "utility"];
  return {
    localPlayerCellId: eu,
    myTeam: pos.map((p, i) => ({ cellId: i, assignedPosition: p, championId: aliados[i] || 0 })),
    theirTeam: pos.map((_, i) => ({ cellId: 5 + i, championId: inimigos[i] || 0 })),
    timer: { phase: "BAN_PICK" },
  };
}

test("tipo de dano pelo Data Dragon", () => {
  assert.equal(tipoDeDano(RESERVA[103]), "AP"); // Ahri
  assert.equal(tipoDeDano(RESERVA[238]), "AD"); // Zed
  assert.equal(tipoDeDano(RESERVA[412]), "misto"); // Thresh
  assert.equal(tipoDeDano(null), null);
});

test("mostra a sua posição e os campeões", () => {
  const r = analisarSelecao(sessao({ aliados: [86, 254], inimigos: [122] }), RESERVA);
  assert.equal(r.minhaPosicao, "Mid");
  assert.equal(r.aliados[0].campeao, "Garen");
  assert.ok(r.aliados[2].ehEu);
  assert.deepEqual(r.inimigos, ["Darius"]);
});

test("avisa quando o time está só com dano físico (antes de você escolher)", () => {
  const r = analisarSelecao(sessao({ aliados: [86, 254, 0, 51] }), RESERVA);
  assert.ok(r.dicas.some((d) => d.chave === "faltaAP"));
  const depois = analisarSelecao(sessao({ aliados: [86, 254, 103, 51] }), RESERVA);
  assert.ok(!depois.dicas.some((d) => d.chave === "faltaAP"));
});

test("avisa sobre o dano do time inimigo", () => {
  const r = analisarSelecao(sessao({ inimigos: [122, 64, 238, 222] }), RESERVA);
  assert.ok(r.dicas.some((d) => d.chave === "inimigoAD"));
});

test("campeão desconhecido não quebra", () => {
  const r = analisarSelecao(sessao({ aliados: [9999] }), RESERVA);
  assert.equal(r.aliados[0].campeao, "Campeão 9999");
});

test("lê o lockfile do cliente", () => {
  assert.deepEqual(lerLockfile("LeagueClient:1234:54321:abc:https"), { porta: 54321, senha: "abc", protocolo: "https" });
  assert.equal(lerLockfile("lixo"), null);
  const achado = acharLockfile(["C:\\LoL"], (a) => a.endsWith("lockfile"), () => "LeagueClient:1:2:s:https");
  assert.equal(achado.porta, 2);
  assert.equal(acharLockfile(["C:\\LoL"], () => false), null);
});

test("Data Dragon: usa a reserva sem internet e o mapa real com internet", async () => {
  _limparCache();
  const semRede = await carregarCampeoes({ buscar: async () => { throw new Error("offline"); } });
  assert.equal(semRede[103].nome, "Ahri");
  _limparCache();
  const respostas = [["15.1.1"], { data: { Teemo: { key: "17", name: "Teemo", info: { attack: 5, magic: 7, defense: 3 } } } }];
  const comRede = await carregarCampeoes({ buscar: async () => ({ json: async () => respostas.shift() }) });
  assert.equal(comRede[17].nome, "Teemo");
  _limparCache();
});

test("monitor fala a posição e cada dica uma vez só", async () => {
  let agora = 0;
  const lcu = criarSelecaoSimulada({ agora: () => agora });
  const falas = [];
  const eventos = [];
  const monitor = criarMonitorSelecao({
    lcu,
    cfg: { modulos: {} },
    falar: (t) => falas.push(t),
    emitir: (tipo, d) => eventos.push([tipo, d]),
    carregarCampeoes: async () => RESERVA,
  });
  for (agora = 0; agora <= 32000; agora += 1000) await monitor.tick();
  assert.equal(falas[0], "Seleção de campeões. Você vai de Mid.");
  assert.equal(falas.filter((f) => f.includes("só com dano físico")).length, 1);
  assert.ok(falas.some((f) => f.includes("armadura")));
  assert.deepEqual(eventos.at(-1), ["selecao", null]); // acabou a seleção
});

test("monitor respeita o módulo desligado e o cliente fechado", async () => {
  const falas = [];
  const desligado = criarMonitorSelecao({ lcu: criarSelecaoSimulada(), cfg: { modulos: { selecao: false } }, falar: (t) => falas.push(t), emitir: () => {} });
  await desligado.tick();
  const fechado = criarMonitorSelecao({ lcu: { fase: async () => { throw new Error("fechado"); } }, cfg: { modulos: {} }, falar: (t) => falas.push(t), emitir: () => {} });
  await fechado.tick();
  assert.deepEqual(falas, []);
});
