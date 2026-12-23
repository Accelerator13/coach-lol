// Módulo de jungle: identifica o jungler inimigo e avisa onde ele apareceu.
//
// IMPORTANTE: a API oficial NÃO informa a posição dos inimigos no mapa.
// Os avisos aqui são deduzidos dos eventos (ele matou ou ajudou a matar
// alguém, pegou um objetivo, morreu) e do tempo de jogo. Isso não usa
// leitura de tela, então fica dentro do que a Riot libera.

const OBJETIVOS = {
  DragonKill: { objArt: "no Dragão", lado: "de baixo", oposto: "de cima" },
  HordeKill: { objArt: "nas Vastilarvas", lado: "de cima", oposto: "de baixo" },
  HeraldKill: { objArt: "no Arauto", lado: "de cima", oposto: "de baixo" },
  BaronKill: { objArt: "no Barão", lado: "de cima", oposto: "de baixo" },
};

const FIM_DO_CLEAR = 195; // ~3:15, quando a maioria termina o primeiro clear

module.exports = function jungle(ctx) {
  let jungler = null;
  let anunciado = false;
  let tempoAnterior = null;
  let ultimaHorda = -999;

  function acharJungler() {
    const inimigos = ctx.inimigos();
    return inimigos.find(ctx.temSmite) || inimigos.find((j) => j.position === "JUNGLE") || null;
  }

  const ehJungler = (nome) => ctx.mesmo(ctx.jogador(nome), jungler);

  return {
    onJogadores() {
      if (!jungler) jungler = acharJungler();
      if (jungler && !anunciado) {
        anunciado = true;
        ctx.dizer("junglerInimigo", { campeao: jungler.championName });
      }
    },

    onTick(tempo) {
      if (jungler && tempoAnterior !== null && tempoAnterior < FIM_DO_CLEAR && tempo >= FIM_DO_CLEAR && tempo < FIM_DO_CLEAR + 20) {
        ctx.dizer("fimDoClear", { campeao: jungler.championName });
      }
      tempoAnterior = tempo;
    },

    onEvento(ev) {
      if (!jungler) return;

      if (ev.EventName === "ChampionKill") {
        if (ehJungler(ev.VictimName)) {
          ctx.dizer("junglerMorreu", { campeao: jungler.championName });
          return;
        }
        const vitima = ctx.jogador(ev.VictimName);
        const participou = ehJungler(ev.KillerName) || (ev.Assisters || []).some(ehJungler);
        if (participou && ctx.ehAliado(vitima)) {
          const lane = ctx.lane(vitima);
          const lugar = ctx.ehEu(vitima)
            ? "em você"
            : lane && lane !== "jungle"
              ? `no ${lane}`
              : `no ${vitima.championName}`;
          ctx.dizer("gank", { campeao: jungler.championName, lugar });
        }
        return;
      }

      const obj = OBJETIVOS[ev.EventName];
      if (obj && ehJungler(ev.KillerName)) {
        if (ev.EventName === "HordeKill") {
          if (ev.EventTime - ultimaHorda < 60) return;
          ultimaHorda = ev.EventTime;
        }
        ctx.dizer("junglerNoObjetivo", { campeao: jungler.championName, ...obj });
      }
    },
  };
};
