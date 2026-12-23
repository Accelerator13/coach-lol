// Simulador da Live Client Data API: uma partida inventada, acelerada,
// para testar o coach sem abrir o LoL. Usado por "npm run simular".
const http = require("http");

function feitico(nome, raw) {
  return { displayName: nome, rawDisplayName: `GeneratedTip_SummonerSpell_${raw}_DisplayName` };
}

function jogador(nome, campeao, interno, team, position, smite = false) {
  return {
    riotId: `${nome}#SIM`,
    riotIdGameName: nome,
    riotIdTagLine: "SIM",
    summonerName: nome,
    championName: campeao,
    rawChampionName: `game_character_displayname_${interno}`,
    team,
    position,
    isBot: true, // assim o scout não tenta buscar contas inventadas
    isDead: false,
    level: 1,
    items: [],
    scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0, wardScore: 0 },
    summonerSpells: {
      summonerSpellOne: feitico("Flash", "SummonerFlash"),
      summonerSpellTwo: smite ? feitico("Golpear", "SummonerSmite") : feitico("Incendiar", "SummonerDot"),
    },
  };
}

const JOGADORES = [
  jogador("Muralha", "Garen", "Garen", "ORDER", "TOP"),
  jogador("Raio", "Vi", "Vi", "ORDER", "JUNGLE", true),
  jogador("Voce", "Ahri", "Ahri", "ORDER", "MIDDLE"),
  jogador("Mira", "Caitlyn", "Caitlyn", "ORDER", "BOTTOM"),
  jogador("Luz", "Lux", "Lux", "ORDER", "UTILITY"),
  jogador("Machado", "Darius", "Darius", "CHAOS", "TOP"),
  jogador("Lobo", "Lee Sin", "LeeSin", "CHAOS", "JUNGLE", true),
  jogador("Sombra", "Zed", "Zed", "CHAOS", "MIDDLE"),
  jogador("Gatilho", "Jinx", "Jinx", "CHAOS", "BOTTOM"),
  jogador("Gancho", "Thresh", "Thresh", "CHAOS", "UTILITY"),
];

// [tempo de jogo em segundos, evento, dados]
const ROTEIRO = [
  [0, "GameStart"],
  [65, "MinionsSpawning"],
  [200, "ChampionKill", { KillerName: "Lobo", VictimName: "Mira", Assisters: ["Gancho"] }],
  [200, "FirstBlood", { Recipient: "Lobo" }],
  [330, "DragonKill", { KillerName: "Lobo", DragonType: "Fire", Stolen: "False", Assisters: [] }],
  [400, "ChampionKill", { KillerName: "Sombra", VictimName: "Voce", Assisters: [] }],
  [455, "ChampionKill", { KillerName: "Sombra", VictimName: "Voce", Assisters: ["Lobo"] }],
  [500, "HordeKill", { KillerName: "Lobo", Assisters: [] }],
  [501, "HordeKill", { KillerName: "Lobo", Assisters: [] }],
  [520, "ChampionKill", { KillerName: "Sombra", VictimName: "Luz", Assisters: [] }],
  [560, "ChampionKill", { KillerName: "Sombra", VictimName: "Muralha", Assisters: [] }],
  [600, "ChampionKill", { KillerName: "Raio", VictimName: "Lobo", Assisters: ["Voce"] }],
  [640, "DragonKill", { KillerName: "Raio", DragonType: "Water", Stolen: "False", Assisters: [] }],
  [700, "ChampionKill", { KillerName: "Sombra", VictimName: "Raio", Assisters: [] }],
  [960, "HeraldKill", { KillerName: "Lobo", Stolen: "False", Assisters: [] }],
  [1300, "BaronKill", { KillerName: "Raio", Stolen: "False", Assisters: ["Voce"] }],
  [1500, "GameEnd", { Result: "Win" }],
];
const FIM = 1560; // alguns segundos depois do fim, para o coach ver o GameEnd mesmo acelerado

function iniciar({ velocidade = 10, porta = 2999, log = console.log, aoTerminar = () => {} } = {}) {
  const inicio = Date.now();
  const tempo = () => ((Date.now() - inicio) / 1000) * velocidade;

  function eventosAte(t) {
    return ROTEIRO.filter(([quando]) => quando <= t).map(([quando, nome, dados], i) => ({
      EventID: i,
      EventName: nome,
      EventTime: quando,
      ...(dados || {}),
    }));
  }

  // CS por minuto de cada posição (o seu Mid fica um pouco atrás do Zed, para a análise ter o que dizer)
  const CS_MIN = { TOP: 6.8, JUNGLE: 5.2, MIDDLE: 6.2, BOTTOM: 7.8, UTILITY: 1.1 };
  const CS_INIMIGO = { MIDDLE: 7.9 };

  function placar(t) {
    const lista = JSON.parse(JSON.stringify(JOGADORES));
    const min = Math.max(0, t - 90) / 60; // a farmar começa quando os minions chegam
    for (const j of lista) {
      const ritmo = (j.team === "CHAOS" && CS_INIMIGO[j.position]) || CS_MIN[j.position] || 6;
      j.scores.creepScore = Math.floor(min * ritmo);
      j.scores.wardScore = Math.round((t / 60) * (j.position === "UTILITY" ? 1.9 : 0.45) * 10) / 10;
      j.level = Math.min(18, 1 + Math.floor(t / 90));
    }
    const por = Object.fromEntries(lista.map((j) => [j.riotIdGameName, j]));
    for (const ev of eventosAte(t)) {
      if (ev.EventName !== "ChampionKill") continue;
      if (por[ev.KillerName]) por[ev.KillerName].scores.kills++;
      if (por[ev.VictimName]) por[ev.VictimName].scores.deaths++;
      for (const a of ev.Assisters || []) if (por[a]) por[a].scores.assists++;
    }
    return lista;
  }

  const servidor = http.createServer((req, res) => {
    const t = tempo();
    const enviar = (obj) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    if (t > FIM) {
      res.writeHead(404);
      return res.end();
    }
    switch (req.url) {
      case "/liveclientdata/gamestats":
        return enviar({ gameMode: "CLASSIC", gameTime: t, mapName: "Map11", mapNumber: 11 });
      case "/liveclientdata/eventdata":
        return enviar({ Events: eventosAte(t) });
      case "/liveclientdata/playerlist":
        return enviar(placar(t));
      case "/liveclientdata/activeplayername":
        return enviar("Voce#SIM");
      default:
        res.writeHead(404);
        return res.end();
    }
  });

  return new Promise((resolve, reject) => {
    servidor.once("error", (e) => {
      reject(new Error(e.code === "EADDRINUSE" ? "A porta 2999 está em uso. Feche o LoL antes de simular." : e.message));
    });
    servidor.listen(porta, "127.0.0.1", () => {
      const duracao = Math.round(FIM / velocidade);
      log(`[simulador] Partida simulada em ${velocidade}x (dura ~${duracao}s).`);
      // Desliga sozinho alguns segundos depois do fim da partida.
      const fim = setTimeout(() => servidor.close(), (duracao + 4) * 1000);
      servidor.on("close", () => {
        clearTimeout(fim);
        aoTerminar();
      });
      resolve(servidor);
    });
  });
}

module.exports = { iniciar };
