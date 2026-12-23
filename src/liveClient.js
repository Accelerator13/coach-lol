// Acesso à Live Client Data API, que o próprio jogo abre em 127.0.0.1:2999
// enquanto uma partida está rodando.
const http = require("http");
const https = require("https");

function criarLiveClient(baseUrl = "https://127.0.0.1:2999") {
  const url = new URL(baseUrl);
  const seguro = url.protocol === "https:";
  const modulo = seguro ? https : http;
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);

  // O jogo usa um certificado autoassinado. Só desligamos a verificação
  // para o próprio computador (localhost), nunca para a internet.
  const agent = seguro
    ? new https.Agent({ rejectUnauthorized: !local, keepAlive: true })
    : new http.Agent({ keepAlive: true });

  function get(caminho) {
    return new Promise((resolve, reject) => {
      const req = modulo.get(
        {
          hostname: url.hostname,
          port: url.port,
          path: "/liveclientdata/" + caminho,
          agent,
          timeout: 1500,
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

  return { get };
}

module.exports = { criarLiveClient };
