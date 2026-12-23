// Módulo de scout: no começo da partida, busca na API da Riot o elo,
// vitórias e derrotas de cada inimigo e como ele foi nas últimas
// ranqueadas com o campeão que está jogando.

const { RiotApi } = require("../riotApi");

const TIERS = {
  IRON: "Ferro",
  BRONZE: "Bronze",
  SILVER: "Prata",
  GOLD: "Ouro",
  PLATINUM: "Platina",
  EMERALD: "Esmeralda",
  DIAMOND: "Diamante",
  MASTER: "Mestre",
  GRANDMASTER: "Grão-Mestre",
  CHALLENGER: "Desafiante",
};
const DIVISOES = { I: 1, II: 2, III: 3, IV: 4 };

const normalizar = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");

// O nome interno do campeão (ex.: "MonkeyKing" para Wukong) vem no rawChampionName.
function chaveCampeao(j) {
  const raw = j.rawChampionName || "";
  const interno = raw.includes("_") ? raw.split("_").pop() : "";
  return normalizar(interno || j.championName);
}

async function analisar(api, j, quantidade) {
  const conta = await api.conta(j.riotIdGameName, j.riotIdTagLine);
  if (!conta) throw new Error("conta não encontrada");

  const entradas = (await api.elo(conta.puuid)) || [];
  const solo = entradas.find((e) => e.queueType === "RANKED_SOLO_5x5") || null;

  const alvo = chaveCampeao(j);
  let total = 0, vitorias = 0, jogosCampeao = 0, vitoriasCampeao = 0;

  if (quantidade > 0) {
    const ids = (await api.partidas(conta.puuid, quantidade)) || [];
    for (const id of ids) {
      const p = await api.partida(id);
      const eu = p && p.info && p.info.participants.find((x) => x.puuid === conta.puuid);
      if (!eu) continue;
      total++;
      if (eu.win) vitorias++;
      if (normalizar(eu.championName) === alvo) {
        jogosCampeao++;
        if (eu.win) vitoriasCampeao++;
      }
    }
  }

  return { jogador: j, solo, total, vitorias, jogosCampeao, vitoriasCampeao };
}

function montarFrase(r, ctx) {
  const j = r.jogador;
  const lane = ctx.temSmite(j) ? "Jungler" : ctx.nomeLane(j);
  const campeao = j.championName;
  const partes = [`${lane ? lane + " inimigo, " : ""}${campeao}:`];

  if (r.solo) {
    const tier = TIERS[r.solo.tier] || r.solo.tier;
    const div = ["MASTER", "GRANDMASTER", "CHALLENGER"].includes(r.solo.tier) ? "" : ` ${DIVISOES[r.solo.rank] || r.solo.rank}`;
    const jogos = r.solo.wins + r.solo.losses;
    const pct = jogos ? Math.round((r.solo.wins / jogos) * 100) : 0;
    partes.push(`${tier}${div}, ${r.solo.leaguePoints} PDL.`);
    partes.push(`${r.solo.wins} vitórias e ${r.solo.losses} derrotas na temporada, ${pct} por cento.`);
    if (r.solo.hotStreak) partes.push("Está numa sequência de vitórias.");
  } else {
    partes.push("sem elo na solo duo.");
  }

  if (r.total > 0) {
    partes.push(`Ganhou ${r.vitorias} das últimas ${r.total} ranqueadas.`);
    partes.push(
      r.jogosCampeao > 0
        ? `Com ${campeao}, venceu ${r.vitoriasCampeao} de ${r.jogosCampeao}.`
        : `Não jogou de ${campeao} nessas partidas, pode estar fora do main.`
    );
  }
  return partes.join(" ");
}

function avisar(ctx, estado, mensagem) {
  console.log(`[scout] ${mensagem}`);
  ctx.emitir("scout", { estado, mensagem, itens: [] });
}

// Dados prontos para os cards do app.
function paraTela(r, ctx) {
  const j = r.jogador;
  const s = r.solo;
  const jogos = s ? s.wins + s.losses : 0;
  return {
    campeao: j.championName,
    jogador: j.riotId,
    lane: ctx.temSmite(j) ? "Jungler" : ctx.nomeLane(j),
    seuOponente: !!(ctx.eu && ctx.eu.position && j.position === ctx.eu.position),
    elo: s
      ? `${TIERS[s.tier] || s.tier}${["MASTER", "GRANDMASTER", "CHALLENGER"].includes(s.tier) ? "" : " " + (DIVISOES[s.rank] || s.rank)}`
      : "Sem elo",
    tier: s ? s.tier : null,
    pdl: s ? s.leaguePoints : null,
    vitorias: s ? s.wins : null,
    derrotas: s ? s.losses : null,
    pct: jogos ? Math.round((s.wins / jogos) * 100) : null,
    sequencia: !!(s && s.hotStreak),
    recentes: { total: r.total, vitorias: r.vitorias },
    comCampeao: { jogos: r.jogosCampeao, vitorias: r.vitoriasCampeao },
  };
}

function exemplo(ctx, inimigos) {
  const solos = [
    { tier: "GOLD", rank: "II", leaguePoints: 47, wins: 63, losses: 52, hotStreak: false },
    { tier: "PLATINUM", rank: "IV", leaguePoints: 12, wins: 88, losses: 71, hotStreak: true },
    { tier: "EMERALD", rank: "III", leaguePoints: 75, wins: 141, losses: 120, hotStreak: true },
    { tier: "SILVER", rank: "I", leaguePoints: 90, wins: 30, losses: 36, hotStreak: false },
    null,
  ];
  return inimigos.map((j, i) =>
    paraTela(
      { jogador: j, solo: solos[i % solos.length], total: 10, vitorias: [6, 7, 8, 4, 5][i % 5], jogosCampeao: [4, 6, 9, 0, 2][i % 5], vitoriasCampeao: [3, 4, 7, 0, 1][i % 5] },
      ctx
    )
  );
}

async function rodar(ctx) {
  const cfg = ctx.cfg;
  const api = new RiotApi({ chave: cfg.riotApiKey, plataforma: cfg.plataforma, regiao: cfg.regiao });
  const alvos = ctx.inimigos().filter((j) => !j.isBot && j.riotIdGameName && j.riotIdTagLine);
  if (!alvos.length) {
    avisar(ctx, "vazio", "Nenhum inimigo humano para analisar (partida com bots ou simulada).");
    return;
  }

  ctx.emitir("scout", { estado: "carregando", mensagem: `Analisando ${alvos.length} inimigos...`, itens: [] });
  const resultados = [];
  for (const j of alvos) {
    try {
      resultados.push(await analisar(api, j, cfg.scout.partidasRecentes));
      ctx.emitir("scout", { estado: "carregando", mensagem: `Analisando inimigos...`, itens: resultados.map((r) => paraTela(r, ctx)) });
    } catch (e) {
      if (e.status === 401 || e.status === 403) {
        avisar(ctx, "erro", "Chave da Riot inválida ou vencida. A chave de desenvolvedor vence a cada 24 horas.");
        return;
      }
      console.log(`[scout] ${j.championName}: ${e.message}`);
    }
  }
  ctx.emitir("scout", { estado: "ok", mensagem: "", itens: resultados.map((r) => paraTela(r, ctx)) });

  console.table(
    resultados.map((r) => ({
      Campeão: r.jogador.championName,
      Jogador: r.jogador.riotId,
      Elo: r.solo ? `${r.solo.tier} ${r.solo.rank} ${r.solo.leaguePoints}PDL` : "-",
      "V/D temporada": r.solo ? `${r.solo.wins}/${r.solo.losses}` : "-",
      Recentes: r.total ? `${r.vitorias}/${r.total}` : "-",
      "Com o campeão": r.total ? `${r.vitoriasCampeao}/${r.jogosCampeao}` : "-",
    }))
  );

  // Por padrão fala só do seu oponente de lane e do jungler, para não te encher de áudio.
  let falar = resultados;
  if (!cfg.scout.falarTodos && ctx.eu && ctx.eu.position) {
    falar = resultados.filter((r) => r.jogador.position === ctx.eu.position || ctx.temSmite(r.jogador));
    if (!falar.length) falar = resultados;
  }
  for (const r of falar) ctx.dizerTexto(montarFrase(r, ctx));
}

module.exports = function scout(ctx) {
  let iniciado = false;
  return {
    onJogadores() {
      if (iniciado) return;
      iniciado = true;
      // Na partida simulada, mostra dados de exemplo para você ver como fica.
      const inimigos = ctx.inimigos();
      if (inimigos.length && inimigos.every((j) => j.riotIdTagLine === "SIM")) {
        ctx.emitir("scout", { estado: "exemplo", mensagem: "Dados de exemplo (partida simulada).", itens: exemplo(ctx, inimigos) });
        return;
      }
      if (!ctx.cfg.riotApiKey) {
        avisar(ctx, "sem-chave", "Sem chave da Riot: o scout fica desligado. Coloque a chave nas configurações.");
        return;
      }
      rodar(ctx).catch((e) => avisar(ctx, "erro", `O scout falhou: ${e.message}`));
    },
  };
};

module.exports.montarFrase = montarFrase;
module.exports.paraTela = paraTela;
