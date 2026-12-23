// Contexto compartilhado entre os módulos: quem são os jogadores,
// quem é você, qual é o seu time e como falar.

const LANES = { TOP: "top", JUNGLE: "jungle", MIDDLE: "mid", BOTTOM: "bot", UTILITY: "bot" };
const NOMES_LANE = { TOP: "Top", JUNGLE: "Jungler", MIDDLE: "Mid", BOTTOM: "Atirador", UTILITY: "Suporte" };

function minuscula(v) {
  return String(v || "").toLowerCase();
}

function criarContexto({ cfg, falar, fala, categorias = {}, emitir = () => {}, jogadores, nomeAtivo }) {
  const ctx = { cfg, tempo: 0, silencioso: false, jogadores: [], eu: null, meuTime: "ORDER" };
  const porNome = new Map();

  ctx.chave = (j) => (j ? j.riotId || j.summonerName || j.championName : null);

  ctx.atualizarJogadores = (lista) => {
    if (!Array.isArray(lista) || lista.length === 0) return;
    ctx.jogadores = lista;
    porNome.clear();
    // Primeiro os nomes de jogador, depois os de campeão (que só entram se não colidirem).
    for (const j of lista) {
      for (const n of [j.riotId, j.riotIdGameName, j.summonerName]) if (n) porNome.set(minuscula(n), j);
    }
    for (const j of lista) {
      const n = minuscula(j.championName);
      if (n && !porNome.has(n)) porNome.set(n, j);
    }
    if (nomeAtivo) {
      ctx.eu = porNome.get(minuscula(nomeAtivo)) || porNome.get(minuscula(String(nomeAtivo).split("#")[0])) || null;
    }
    if (ctx.eu) ctx.meuTime = ctx.eu.team;
  };

  ctx.atualizarJogadores(jogadores);

  ctx.jogador = (nome) => {
    if (!nome) return null;
    return porNome.get(minuscula(nome)) || porNome.get(minuscula(String(nome).split("#")[0])) || null;
  };

  ctx.ehAliado = (j) => !!j && j.team === ctx.meuTime;
  ctx.ehInimigo = (j) => !!j && j.team !== ctx.meuTime;
  ctx.ehEu = (j) => !!j && !!ctx.eu && ctx.chave(j) === ctx.chave(ctx.eu);
  ctx.mesmo = (a, b) => !!a && !!b && ctx.chave(a) === ctx.chave(b);
  ctx.inimigos = () => ctx.jogadores.filter(ctx.ehInimigo);
  ctx.aliados = () => ctx.jogadores.filter(ctx.ehAliado);
  ctx.lane = (j) => (j && LANES[j.position]) || null;
  ctx.nomeLane = (j) => (j && NOMES_LANE[j.position]) || "";

  ctx.temSmite = (j) => {
    const s = j && j.summonerSpells;
    if (!s) return false;
    return [s.summonerSpellOne, s.summonerSpellTwo].some((f) => f && /smite/i.test(f.rawDisplayName || ""));
  };

  ctx.dizer = (chave, dados) => {
    if (ctx.silencioso) return;
    falar(fala(cfg.modo, chave, dados), categorias[chave] || "sistema", chave);
  };
  ctx.dizerTexto = (texto, categoria = "scout") => {
    if (!ctx.silencioso) falar(texto, categoria);
  };
  ctx.emitir = emitir;

  return ctx;
}

module.exports = { criarContexto };
