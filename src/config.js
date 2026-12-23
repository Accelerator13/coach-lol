// Carrega config.json (se existir) por cima dos valores padrão.
const fs = require("fs");
const path = require("path");

const PADRAO = {
  riotApiKey: "",
  plataforma: "br1",
  regiao: "americas",
  modo: "tryhard", // "tryhard" ou "fun"
  voz: { ativa: true, velocidade: 1 },
  modulos: { objetivos: true, abates: true, jungle: true, scout: true, analise: true, selecao: true },
  overlay: { ativo: false, canto: "direita" }, // janela com os timers por cima do jogo
  scout: { partidasRecentes: 10, falarTodos: false },
  avisosAntes: [60, 30],
  // Tempos em segundos de jogo (temporada 2026). Ajuste se a Riot mudar.
  tempos: {
    primeiroDragao: 300,
    respawnDragao: 300,
    respawnAnciao: 360,
    vastilarvas: 480,
    vastilarvasSomem: 885,
    arauto: 900,
    arautoSome: 1185,
    primeiroBarao: 1200,
    respawnBarao: 360,
  },
};

function ehObjeto(v) {
  return v && typeof v === "object" && !Array.isArray(v);
}

function mesclar(base, extra) {
  const saida = { ...base };
  for (const [k, v] of Object.entries(extra || {})) {
    saida[k] = ehObjeto(v) && ehObjeto(base[k]) ? mesclar(base[k], v) : v;
  }
  return saida;
}

const ARQUIVO_PADRAO = path.join(__dirname, "..", "config.json");

function salvarConfig(cfg, arquivo = ARQUIVO_PADRAO) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo, JSON.stringify(cfg, null, 2), "utf8");
}

function carregarConfig(arquivo = ARQUIVO_PADRAO) {
  let doUsuario = {};
  if (fs.existsSync(arquivo)) {
    try {
      // O Bloco de Notas às vezes salva com BOM; removemos antes de ler.
      doUsuario = JSON.parse(fs.readFileSync(arquivo, "utf8").replace(/^﻿/, ""));
    } catch (e) {
      console.error("Seu config.json tem um erro de formatação:", e.message);
      process.exit(1);
    }
  }
  const cfg = mesclar(PADRAO, doUsuario);
  if (process.env.RIOT_API_KEY) cfg.riotApiKey = process.env.RIOT_API_KEY;
  return cfg;
}

module.exports = { carregarConfig, salvarConfig, mesclar, PADRAO };
