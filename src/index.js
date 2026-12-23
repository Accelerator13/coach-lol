#!/usr/bin/env node
// Coach no terminal (sem interface).
//   npm start        → usa o jogo de verdade
//   npm run simular  → usa uma partida simulada (não precisa do LoL aberto)
// Para a versão com janela, use: npm run app

const { carregarConfig } = require("./config");
const { criarCoach } = require("./coach");
const { criarPonteJarvis } = require("./jarvis");

// COACH_CONFIG permite usar a configuração do app (ex.: %APPDATA%/coach-lol/config.json)
const cfg = carregarConfig(process.env.COACH_CONFIG || undefined);

// Aberto pelo Jarvis: ele fala os avisos com a voz dele, então a voz do Windows fica desligada.
const jarvis = criarPonteJarvis();
if (jarvis) cfg.voz.ativa = false;
const simulador = process.argv.includes("--simulador");

function formatar(seg) {
  if (seg == null) return "--:--";
  const m = Math.floor(seg / 60);
  const s = Math.floor(seg % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

let avisouEspera = false;

const coach = criarCoach({
  cfg,
  log: (msg) => console.log(msg),
  emitir(tipo, dados) {
    if (jarvis && ["fala", "scout", "partidaInicio", "partidaFim"].includes(tipo)) jarvis.enviar(tipo, dados);
    if (tipo === "fala") console.log(`[${formatar(dados.tempo)}] 🔊 ${dados.texto}`);
    if (tipo === "status") {
      if (dados.estado === "aguardando" && !avisouEspera) {
        console.log("Aguardando uma partida começar... (Ctrl+C para sair)");
        avisouEspera = true;
      }
      if (dados.estado === "partida") avisouEspera = false;
    }
    if (tipo === "scout" && dados.estado !== "carregando" && dados.mensagem) console.log(`[scout] ${dados.mensagem}`);
    if (tipo === "analise" && dados) {
      console.log("[análise] números:", JSON.stringify(dados.numeros));
      for (const d of dados.dicas) console.log("[análise] dica:", d);
    }
  },
});

// Aberto pelo Jarvis: se o Jarvis fechar, o coach fecha junto (não fica rodando escondido).
if (jarvis && process.env.JARVIS_PID) {
  const pidJarvis = Number(process.env.JARVIS_PID);
  setInterval(() => {
    try {
      process.kill(pidJarvis, 0); // só confere se o processo existe
    } catch {
      coach.parar();
      process.exit(0);
    }
  }, 3000);
}

process.on("SIGINT", () => {
  coach.parar();
  process.exit(0);
});

console.log(`Coach LoL — modo ${cfg.modo}${simulador ? " (simulador)" : ""}${jarvis ? " · ligado ao Jarvis" : ""}`);

(async () => {
  if (process.argv.includes("--selecao")) coach.simularSelecao();
  if (simulador) {
    const r = await coach.simular({ velocidade: Number(process.env.VELOCIDADE) || 10 });
    if (!r.ok) {
      console.error(r.erro);
      process.exit(1);
    }
  }
  coach.iniciar();
})();
