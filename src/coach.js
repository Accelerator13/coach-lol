// O coach como biblioteca: usado pelo terminal (src/index.js) e pelo app (app/main.js).
//
// const coach = criarCoach({ cfg, emitir(tipo, dados), log(msg) });
// coach.iniciar(); coach.simular(); coach.atualizarConfig(novoCfg); coach.testarVoz(); coach.parar();
//
// Eventos emitidos: "status", "fala", "partidaInicio", "partidaFim", "scout", "timers", "analise".

const { criarLiveClient } = require("./liveClient");
const { Voz } = require("./voz");
const { fala, CATEGORIA } = require("./falas");
const { criarContexto } = require("./contexto");
const { resumoFalado } = require("./analise");
const { criarLcu } = require("./lcu");
const { criarMonitorSelecao } = require("./monitorSelecao");
const { criarSelecaoSimulada } = require("../tools/simulador-selecao");
const simulador = require("../tools/simulador");

const MODULOS = {
  objetivos: require("./modulos/objetivos"),
  abates: require("./modulos/abates"),
  jungle: require("./modulos/jungle"),
  scout: require("./modulos/scout"),
  analise: require("./modulos/analise"),
};

const URL_JOGO = "https://127.0.0.1:2999";
const URL_SIMULADOR = "http://127.0.0.1:2999";

function criarCoach({ cfg, emitir = () => {}, log = console.log, lcu = criarLcu() }) {
  let voz = new Voz(cfg.voz, log);
  let fonte = "jogo";
  let live = criarLiveClient(URL_JOGO);
  let servidorSim = null;
  let partida = null;
  let rodando = false;
  let timer = null;
  let tick = 0;
  let ultimoEstado = null;
  let timerSelecao = null;
  let selecaoSimulada = null;
  const monitorReal = criarMonitorSelecao({ lcu, cfg, falar: (...a) => falar(...a), emitir: (...a) => emitir(...a), log });
  let monitor = monitorReal;

  function falar(texto, categoria = "sistema", chave = null) {
    if (!texto) return;
    if (!voz.falar(texto)) return; // repetida há pouco
    emitir("fala", {
      texto,
      categoria,
      chave,
      tempo: partida ? partida.ctx.tempo : null,
      hora: Date.now(),
    });
  }

  async function iniciarPartida() {
    const [jogadores, nomeAtivo] = await Promise.all([
      live.get("playerlist"),
      live.get("activeplayername").catch(() => null),
    ]);
    if (!Array.isArray(jogadores) || jogadores.length === 0) throw new Error("jogadores ainda não carregados");

    const ctx = criarContexto({ cfg, falar, fala, categorias: CATEGORIA, emitir, jogadores, nomeAtivo });
    // Todos os módulos são criados; o liga/desliga vale na hora (ver chamar()).
    const modulos = Object.entries(MODULOS).map(([nome, criar]) => ({ nome, ...criar(ctx) }));
    return {
      ctx,
      modulos,
      eventosVistos: new Set(),
      ultimoTempo: 0,
      primeiraVez: true,
      inicio: Date.now(),
      resultado: null,
      fonte,
    };
  }

  function chamar(metodo, ...args) {
    for (const m of partida.modulos) {
      if (cfg.modulos[m.nome] === false || typeof m[metodo] !== "function") continue;
      try {
        m[metodo](...args);
      } catch (e) {
        log(`[${m.nome}] erro: ${e.message}`);
      }
    }
  }

  function processarEventos(eventos) {
    for (const ev of eventos) {
      if (partida.eventosVistos.has(ev.EventID)) continue;
      partida.eventosVistos.add(ev.EventID);
      if (ev.EventName === "GameEnd") partida.resultado = ev.Result === "Win" ? "vitoria" : "derrota";
      chamar("onEvento", ev);
    }
  }

  function analisar() {
    const modulo = partida.modulos.find((m) => m.nome === "analise");
    if (!modulo || cfg.modulos.analise === false || partida.ultimoTempo < 300) return null; // < 5 min: remake
    try {
      return modulo.resultado();
    } catch (e) {
      log(`[analise] erro: ${e.message}`);
      return null;
    }
  }

  function encerrarPartida() {
    if (!partida) return;
    const eu = partida.ctx.eu;
    const s = (eu && eu.scores) || {};
    const analise = analisar();
    if (analise) {
      emitir("analise", analise);
      falar(resumoFalado(analise), "sistema", "analise");
    }
    emitir("partidaFim", {
      analise,
      data: partida.inicio,
      duracao: Math.round(partida.ultimoTempo),
      campeao: eu ? eu.championName : null,
      posicao: eu ? eu.position || null : null,
      kills: s.kills ?? null,
      deaths: s.deaths ?? null,
      assists: s.assists ?? null,
      cs: s.creepScore ?? null,
      resultado: partida.resultado,
      simulada: partida.fonte === "simulador",
    });
    partida = null;
  }

  function status(dados) {
    const chave = JSON.stringify(dados);
    if (chave === ultimoEstado) return;
    ultimoEstado = chave;
    emitir("status", dados);
  }

  async function ciclo() {
    try {
      const [stats, eventos] = await Promise.all([live.get("gamestats"), live.get("eventdata")]);
      const tempo = stats.gameTime;

      if (partida && tempo + 5 < partida.ultimoTempo) encerrarPartida();

      if (!partida) {
        partida = await iniciarPartida();
        log("=== Partida detectada ===");
        emitir("partidaInicio", { fonte, campeao: partida.ctx.eu ? partida.ctx.eu.championName : null });
      }

      const { ctx } = partida;
      ctx.tempo = tempo;
      partida.ultimoTempo = tempo;
      const lista = (eventos && eventos.Events) || [];

      if (partida.primeiraVez) {
        partida.primeiraVez = false;
        ctx.dizer("partidaDetectada");
        ctx.silencioso = true; // eventos que já tinham acontecido: só acertam os timers
        processarEventos(lista);
        ctx.silencioso = false;
        chamar("onJogadores");
      } else {
        if (tick % 3 === 0) {
          try {
            ctx.atualizarJogadores(await live.get("playerlist"));
          } catch {
            /* tenta no próximo ciclo */
          }
          chamar("onJogadores");
        }
        processarEventos(lista);
      }

      chamar("onTick", tempo);
      status({
        estado: "partida",
        fonte,
        tempo: Math.floor(tempo),
        campeao: ctx.eu ? ctx.eu.championName : null,
      });
    } catch {
      if (partida) log("=== Partida encerrada ===");
      encerrarPartida();
      status({ estado: "aguardando", fonte });
    } finally {
      tick++;
      if (rodando) timer = setTimeout(ciclo, fonte === "simulador" ? 300 : 1000);
    }
  }

  function trocarFonte(nova) {
    if (nova === fonte) return;
    encerrarPartida();
    fonte = nova;
    live = criarLiveClient(nova === "simulador" ? URL_SIMULADOR : URL_JOGO);
  }

  return {
    iniciar() {
      if (rodando) return;
      rodando = true;
      ciclo();
      // Seleção de campeões: só fora da partida (o cliente fica parado durante o jogo)
      const vigiarSelecao = async () => {
        if (!rodando) return;
        if (!partida) {
          try {
            await monitor.tick();
          } catch (e) {
            log(`[selecao] erro: ${e.message}`);
          }
          if (selecaoSimulada && selecaoSimulada.acabou) {
            selecaoSimulada = null;
            monitor = monitorReal;
          }
        }
        timerSelecao = setTimeout(vigiarSelecao, selecaoSimulada ? 1000 : 2000);
      };
      vigiarSelecao();
    },

    // Seleção de campeões inventada (~30 s), para ver o recurso sem abrir o LoL.
    simularSelecao() {
      if (selecaoSimulada) return { ok: false, erro: "Já tem uma seleção simulada rodando." };
      selecaoSimulada = criarSelecaoSimulada();
      monitor = criarMonitorSelecao({ lcu: selecaoSimulada, cfg, falar: (...a) => falar(...a), emitir: (...a) => emitir(...a), log });
      return { ok: true };
    },

    parar() {
      rodando = false;
      clearTimeout(timer);
      clearTimeout(timerSelecao);
      if (servidorSim) servidorSim.close();
      voz.fechar();
    },

    // Abre uma partida simulada (não precisa do LoL). Retorna { ok, erro }.
    async simular({ velocidade = 10 } = {}) {
      if (servidorSim) return { ok: false, erro: "Já tem uma simulação rodando." };
      try {
        servidorSim = await simulador.iniciar({
          velocidade,
          log,
          aoTerminar: () => {
            servidorSim = null;
            trocarFonte("jogo");
          },
        });
        trocarFonte("simulador");
        return { ok: true };
      } catch (e) {
        servidorSim = null;
        return { ok: false, erro: e.message };
      }
    },

    atualizarConfig(novo) {
      const vozMudou = JSON.stringify(novo.voz) !== JSON.stringify(cfg.voz);
      // Muda o mesmo objeto, assim os módulos já em uso veem a configuração nova.
      for (const k of Object.keys(cfg)) delete cfg[k];
      Object.assign(cfg, novo);
      if (vozMudou) {
        voz.fechar();
        voz = new Voz(cfg.voz, log);
      }
    },

    testarVoz() {
      falar(fala(cfg.modo, "partidaDetectada"), "sistema", "teste");
    },
  };
}

module.exports = { criarCoach };
