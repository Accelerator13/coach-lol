// Módulo de abates: inimigo feedado, mortes repetidas, first blood, ace e fim de jogo.

const LIMIARES = [8, 5, 3]; // avisa quando o inimigo passa de 3, 5 e 8 abates

module.exports = function abates(ctx) {
  const mortesPara = new Map();
  const feedAvisado = new Map();

  return {
    onEvento(ev) {
      switch (ev.EventName) {
        case "FirstBlood": {
          const j = ctx.jogador(ev.Recipient);
          if (j) ctx.dizer(ctx.ehAliado(j) ? "firstBloodNosso" : "firstBloodInimigo", { campeao: j.championName });
          break;
        }

        case "ChampionKill": {
          const matador = ctx.jogador(ev.KillerName);
          const vitima = ctx.jogador(ev.VictimName);
          if (ctx.ehEu(vitima) && ctx.ehInimigo(matador)) {
            const k = ctx.chave(matador);
            const n = (mortesPara.get(k) || 0) + 1;
            mortesPara.set(k, n);
            if (n === 2) ctx.dizer("morreuDeNovo", { campeao: matador.championName });
            else if (n >= 3) ctx.dizer("morreuMuito", { campeao: matador.championName, n });
          }
          break;
        }

        case "Ace": {
          if (!ev.AcingTeam) break;
          ctx.dizer(ev.AcingTeam === ctx.meuTime ? "aceNosso" : "aceInimigo");
          break;
        }

        case "GameEnd": {
          ctx.dizer(ev.Result === "Win" ? "vitoria" : "derrota");
          break;
        }
      }
    },

    // Chamado a cada atualização da lista de jogadores (placar).
    onJogadores() {
      for (const j of ctx.inimigos()) {
        const { kills = 0, deaths = 0 } = j.scores || {};
        const nivel = LIMIARES.find((l) => kills >= l && kills - deaths >= 3);
        if (!nivel) continue;
        const k = ctx.chave(j);
        if (nivel > (feedAvisado.get(k) || 0)) {
          feedAvisado.set(k, nivel);
          ctx.dizer("inimigoFeedado", { campeao: j.championName, k: kills, d: deaths });
        }
      }
    },
  };
};
