// Módulo de análise: durante a partida, guarda o que importa para a análise do fim
// (CS aos 10 minutos, suas mortes e quem participou delas). Não fala nada durante o jogo.

const { analisarPartida } = require("../analise");

module.exports = function analise(ctx) {
  const mortes = [];
  let csAos10 = null;
  let csOponenteAos10 = null;
  let ultimoTempo = 0;

  function oponente() {
    if (!ctx.eu || !ctx.eu.position) return null;
    return ctx.inimigos().find((j) => j.position === ctx.eu.position) || null;
  }

  function junglerInimigo() {
    const inimigos = ctx.inimigos();
    return inimigos.find(ctx.temSmite) || inimigos.find((j) => j.position === "JUNGLE") || null;
  }

  return {
    onTick(tempo) {
      ultimoTempo = tempo;
      if (csAos10 === null && tempo >= 600 && ctx.eu) {
        csAos10 = (ctx.eu.scores && ctx.eu.scores.creepScore) || 0;
        const op = oponente();
        csOponenteAos10 = op ? (op.scores && op.scores.creepScore) || 0 : null;
      }
    },

    onEvento(ev) {
      if (ev.EventName !== "ChampionKill") return;
      const vitima = ctx.jogador(ev.VictimName);
      if (!ctx.ehEu(vitima)) return;
      const jungler = junglerInimigo();
      const envolvidos = [ev.KillerName, ...(ev.Assisters || [])].map((n) => ctx.jogador(n));
      const matador = ctx.jogador(ev.KillerName);
      mortes.push({
        tempo: ev.EventTime,
        matador: matador ? matador.championName : ev.KillerName || null,
        gank: !!jungler && envolvidos.some((j) => ctx.mesmo(j, jungler)),
      });
    },

    // Chamado pelo coach quando a partida acaba
    resultado() {
      if (!ctx.eu) return null;
      const op = oponente();
      const killsDoTime = ctx.aliados().reduce((t, j) => t + ((j.scores && j.scores.kills) || 0), 0);
      const dados = {
        duracao: ultimoTempo,
        posicao: ctx.eu.position || null,
        final: { ...(ctx.eu.scores || {}) },
        csAos10,
        csOponenteAos10,
        killsDoTime,
        mortes,
        oponente: op ? { campeao: op.championName, final: { ...(op.scores || {}) } } : null,
      };
      return { ...analisarPartida(dados), oponente: dados.oponente && dados.oponente.campeao };
    },
  };
};
