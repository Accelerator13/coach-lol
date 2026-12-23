// Módulo de objetivos: timers de Dragão, Vastilarvas, Arauto e Barão.

const NOMES_DRAGAO = {
  Fire: "Infernal",
  Water: "Oceano",
  Earth: "Montanha",
  Air: "Nuvem",
  Hextech: "Hextec",
  Chemtech: "Quimtec",
  Elder: "Ancião",
};

function formatar(seg) {
  const m = Math.floor(seg / 60);
  const s = Math.floor(seg % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function quando(antes) {
  if (antes === 60) return "um minuto";
  if (antes > 60) return `${Math.round(antes / 60)} minutos`;
  return `${antes} segundos`;
}

module.exports = function objetivos(ctx) {
  const t = ctx.cfg.tempos;
  const avisos = [...ctx.cfg.avisosAntes].sort((a, b) => b - a);

  const timers = {
    dragao: { nome: "Dragão", verbo: "nasceu", proximo: t.primeiroDragao, ate: Infinity },
    vastilarvas: { nome: "Vastilarvas", verbo: "nasceram", proximo: t.vastilarvas, ate: t.vastilarvasSomem },
    arauto: { nome: "Arauto", verbo: "nasceu", proximo: t.arauto, ate: t.arautoSome },
    barao: { nome: "Barão", verbo: "nasceu", proximo: t.primeiroBarao, ate: Infinity },
  };

  const dragoesPorTime = {};
  let almaPega = false;
  let ultimaHorda = -999;
  let tempoAnterior = null;

  function timeDe(ev) {
    const j = ctx.jogador(ev.KillerName);
    if (!j) return { lado: null, texto: "alguém", team: null };
    const aliado = ctx.ehAliado(j);
    return { lado: aliado ? "aliado" : "inimigo", texto: aliado ? "nosso time" : "o time inimigo", team: j.team };
  }

  // Avisa quando o tempo CRUZA o momento do aviso (funciona mesmo se um ciclo atrasar).
  function cruzou(anterior, atual, momento) {
    return anterior !== null && anterior < momento && atual >= momento && atual - momento < 20;
  }

  return {
    onTick(tempo) {
      // Para o overlay e o app: o próximo de cada objetivo (null = não volta mais)
      ctx.emitir("timers", {
        tempo,
        lista: Object.entries(timers).map(([id, tm]) => ({
          id,
          nome: tm.nome,
          proximo: tm.proximo != null && tempo <= tm.ate ? tm.proximo : null,
        })),
      });
      for (const tm of Object.values(timers)) {
        if (tm.proximo == null || tempo > tm.ate) continue;
        for (const antes of avisos) {
          if (cruzou(tempoAnterior, tempo, tm.proximo - antes)) {
            ctx.dizer("objetivoEm", { obj: tm.nome, quando: quando(antes) });
          }
        }
        if (cruzou(tempoAnterior, tempo, tm.proximo)) {
          ctx.dizer("objetivoNasceu", { obj: tm.nome, verbo: tm.verbo });
        }
      }
      tempoAnterior = tempo;
    },

    onEvento(ev) {
      switch (ev.EventName) {
        case "DragonKill": {
          const quem = timeDe(ev);
          if (ev.DragonType === "Elder") {
            timers.dragao.proximo = ev.EventTime + t.respawnAnciao;
            ctx.dizer("anciaoAbatido", { time: quem.texto, proximo: formatar(timers.dragao.proximo) });
            break;
          }
          const chave = quem.team || "?";
          dragoesPorTime[chave] = (dragoesPorTime[chave] || 0) + 1;

          if (dragoesPorTime[chave] >= 4 && !almaPega) {
            almaPega = true;
            timers.dragao.nome = "Dragão Ancião";
            timers.dragao.proximo = ev.EventTime + t.respawnAnciao;
            ctx.dizer("alma", { time: quem.texto, proximo: formatar(timers.dragao.proximo) });
          } else {
            timers.dragao.proximo = ev.EventTime + (almaPega ? t.respawnAnciao : t.respawnDragao);
            ctx.dizer("dragaoAbatido", {
              tipo: NOMES_DRAGAO[ev.DragonType] || ev.DragonType || "",
              time: quem.texto,
              roubado: ev.Stolen === "True" ? " Foi roubado!" : "",
              proximo: formatar(timers.dragao.proximo),
            });
          }
          break;
        }

        case "BaronKill": {
          const quem = timeDe(ev);
          timers.barao.proximo = ev.EventTime + t.respawnBarao;
          const chave = quem.lado === "aliado" ? "baraoNosso" : quem.lado === "inimigo" ? "baraoInimigo" : "baraoAbatido";
          ctx.dizer(chave, { proximo: formatar(timers.barao.proximo) });
          break;
        }

        case "HeraldKill": {
          timers.arauto.ate = -1; // não volta mais
          ctx.dizer("arautoAbatido", { time: timeDe(ev).texto });
          break;
        }

        case "HordeKill": {
          // Pode vir um evento por larva: só fala no primeiro.
          if (ev.EventTime - ultimaHorda < 60) break;
          ultimaHorda = ev.EventTime;
          timers.vastilarvas.ate = -1;
          ctx.dizer("vastilarvas", { time: timeDe(ev).texto });
          break;
        }
      }
    },
  };
};
