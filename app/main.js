// Processo principal do app (Electron): roda o coach e conversa com a janela.
const { app, BrowserWindow, ipcMain, shell, screen } = require("electron");
const path = require("path");
const fs = require("fs");
const { carregarConfig, salvarConfig, mesclar, PADRAO } = require("../src/config");
const { criarCoach } = require("../src/coach");

let janela = null;
let overlay = null;
let coach = null;
let cfg = null;
let historico = [];
let ultimaAnalise = null;
let selecao = null;

const pastaDados = () => app.getPath("userData");
const arqConfig = () => path.join(pastaDados(), "config.json");
const arqHistorico = () => path.join(pastaDados(), "historico.json");

function carregarHistorico() {
  try {
    return JSON.parse(fs.readFileSync(arqHistorico(), "utf8"));
  } catch {
    return [];
  }
}

function salvarHistorico() {
  fs.mkdirSync(pastaDados(), { recursive: true });
  fs.writeFileSync(arqHistorico(), JSON.stringify(historico.slice(0, 300), null, 2), "utf8");
}

function enviar(tipo, dados) {
  if (janela && !janela.isDestroyed()) janela.webContents.send("coach", { tipo, dados });
  if (overlay && !overlay.isDestroyed() && ["timers", "status"].includes(tipo)) {
    overlay.webContents.send("coach", { tipo, dados });
  }
}

// ---------- Overlay: janelinha transparente com os timers, por cima do jogo ----------
// Funciona com o LoL em "Sem bordas" ou "Janela" (em "Tela cheia" o jogo cobre tudo).
// Não recebe cliques (passa direto para o jogo) e não lê nada da tela.
function posicaoOverlay(canto) {
  const area = screen.getPrimaryDisplay().workArea;
  const largura = 210;
  const altura = 192;
  const x = canto === "esquerda" ? area.x + 12 : area.x + area.width - largura - 12;
  const y = area.y + Math.round(area.height * 0.3);
  return { x, y, width: largura, height: altura };
}

function abrirOverlay() {
  if (overlay && !overlay.isDestroyed()) {
    overlay.setBounds(posicaoOverlay(cfg.overlay.canto));
    return;
  }
  overlay = new BrowserWindow({
    ...posicaoOverlay(cfg.overlay.canto),
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  overlay.setAlwaysOnTop(true, "screen-saver");
  overlay.setIgnoreMouseEvents(true);
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.loadFile(path.join(__dirname, "overlay", "index.html"));
  overlay.once("ready-to-show", () => overlay.showInactive());
  overlay.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  overlay.webContents.on("will-navigate", (e) => e.preventDefault());
  overlay.on("closed", () => (overlay = null));
}

function fecharOverlay() {
  if (overlay && !overlay.isDestroyed()) overlay.close();
  overlay = null;
}

function aplicarOverlay() {
  if (cfg.overlay && cfg.overlay.ativo) abrirOverlay();
  else fecharOverlay();
}

// Aceita só os campos conhecidos, com os tipos certos, vindos da janela.
function limparConfig(novo) {
  // Cópia profunda: não mexe no cfg em uso até o coach receber a versão nova.
  const c = JSON.parse(JSON.stringify(mesclar(PADRAO, cfg)));
  if (typeof novo.riotApiKey === "string") c.riotApiKey = novo.riotApiKey.trim();
  if (["tryhard", "fun"].includes(novo.modo)) c.modo = novo.modo;
  if (novo.voz) {
    c.voz.ativa = !!novo.voz.ativa;
    const v = Number(novo.voz.velocidade);
    if (Number.isFinite(v)) c.voz.velocidade = Math.max(-5, Math.min(5, Math.round(v)));
  }
  if (novo.modulos) for (const k of Object.keys(c.modulos)) if (k in novo.modulos) c.modulos[k] = !!novo.modulos[k];
  if (novo.scout) {
    const n = Number(novo.scout.partidasRecentes);
    if (Number.isFinite(n)) c.scout.partidasRecentes = Math.max(0, Math.min(20, Math.round(n)));
    if ("falarTodos" in novo.scout) c.scout.falarTodos = !!novo.scout.falarTodos;
  }
  if (novo.overlay) {
    c.overlay.ativo = !!novo.overlay.ativo;
    if (["direita", "esquerda"].includes(novo.overlay.canto)) c.overlay.canto = novo.overlay.canto;
  }
  if (Array.isArray(novo.avisosAntes)) {
    const lista = novo.avisosAntes.map(Number).filter((n) => [15, 30, 60, 90, 120].includes(n));
    c.avisosAntes = [...new Set(lista)].sort((a, b) => b - a);
  }
  return c;
}

function criarJanela() {
  janela = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 920,
    minHeight: 600,
    backgroundColor: "#0b0f17",
    title: "Coach LoL",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  janela.loadFile(path.join(__dirname, "ui", "index.html"));
  janela.on("closed", () => fecharOverlay()); // fechar o app fecha o overlay junto

  // Links externos abrem no navegador, nunca dentro do app.
  janela.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  janela.webContents.on("will-navigate", (e) => e.preventDefault());
}

app.whenReady().then(() => {
  cfg = carregarConfig(arqConfig());
  historico = carregarHistorico();

  coach = criarCoach({
    cfg,
    log: (msg) => console.log(msg),
    emitir(tipo, dados) {
      if (tipo === "analise") ultimaAnalise = dados;
      if (tipo === "selecao") selecao = dados;
      if (tipo === "partidaFim") {
        historico.unshift(dados);
        salvarHistorico();
        enviar("historico", historico);
      }
      enviar(tipo, dados);
    },
  });

  ipcMain.handle("obterEstado", () => ({ cfg, historico, ultimaAnalise, selecao, pastaDados: pastaDados() }));

  ipcMain.handle("salvarConfig", (_e, novo) => {
    const limpo = limparConfig(novo || {});
    coach.atualizarConfig(limpo);
    salvarConfig(cfg, arqConfig());
    aplicarOverlay();
    return cfg;
  });

  ipcMain.handle("testarVoz", () => coach.testarVoz());
  ipcMain.handle("simular", () => coach.simular({ velocidade: Number(process.env.COACH_SIM_VELOCIDADE) || 10 }));
  ipcMain.handle("simularSelecao", () => coach.simularSelecao());

  ipcMain.handle("limparHistorico", () => {
    historico = [];
    salvarHistorico();
    return historico;
  });

  ipcMain.handle("abrirPortalRiot", () => shell.openExternal("https://developer.riotgames.com/"));
  ipcMain.handle("abrirPastaDados", () => shell.openPath(pastaDados()));

  criarJanela();
  aplicarOverlay();
  coach.iniciar();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) criarJanela();
  });
});

app.on("window-all-closed", () => {
  if (coach) coach.parar();
  app.quit();
});
