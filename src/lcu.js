// Acesso à API do cliente do LoL (a janela de fila e seleção de campeões), que roda no próprio PC.
// O cliente escreve a porta e a senha num arquivo "lockfile" na pasta do jogo.
const fs = require("fs");
const https = require("https");
const path = require("path");

const PASTAS = [
  process.env.LOL_PASTA,
  "C:\\Riot Games\\League of Legends",
  "D:\\Riot Games\\League of Legends",
  "C:\\Program Files\\Riot Games\\League of Legends",
].filter(Boolean);

// "LeagueClient:1234:54321:senha:https" -> { porta, senha }
function lerLockfile(texto) {
  const partes = String(texto || "").trim().split(":");
  if (partes.length < 5) return null;
  const porta = Number(partes[2]);
  if (!porta) return null;
  return { porta, senha: partes[3], protocolo: partes[4] };
}

function acharLockfile(pastas = PASTAS, existe = fs.existsSync, ler = (a) => fs.readFileSync(a, "utf8")) {
  for (const pasta of pastas) {
    const arquivo = path.join(pasta, "lockfile");
    try {
      if (existe(arquivo)) return lerLockfile(ler(arquivo));
    } catch {
      /* cliente fechando: tenta de novo depois */
    }
  }
  return null;
}

function criarLcu({ pastas = PASTAS } = {}) {
  // Certificado autoassinado do cliente: verificação desligada só para o 127.0.0.1.
  const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });

  function get(caminho) {
    const acesso = acharLockfile(pastas);
    if (!acesso) return Promise.reject(new Error("cliente do LoL fechado"));
    return new Promise((resolve, reject) => {
      const req = https.get(
        {
          hostname: "127.0.0.1",
          port: acesso.porta,
          path: caminho,
          agent,
          timeout: 1500,
          headers: { Authorization: "Basic " + Buffer.from(`riot:${acesso.senha}`).toString("base64") },
        },
        (res) => {
          let dados = "";
          res.setEncoding("utf8");
          res.on("data", (c) => (dados += c));
          res.on("end", () => {
            if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
            try {
              resolve(JSON.parse(dados));
            } catch (e) {
              reject(e);
            }
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error("timeout")));
      req.on("error", reject);
    });
  }

  return {
    fase: () => get("/lol-gameflow/v1/gameflow-phase"),
    sessaoSelecao: () => get("/lol-champ-select/v1/session"),
  };
}

module.exports = { criarLcu, lerLockfile, acharLockfile };
