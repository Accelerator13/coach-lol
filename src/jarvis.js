// Ponte com o J.A.R.V.I.S.
//
// Quando a variável JARVIS_URL existe (o Jarvis define sozinho ao abrir o coach),
// cada aviso é enviado para o Jarvis, que fala com a voz dele e mostra no HUD.
// Sem JARVIS_URL, nada muda: o coach funciona sozinho, como antes.
const http = require("http");

function criarPonteJarvis(url = process.env.JARVIS_URL) {
  if (!url) return null;
  let alvo;
  try {
    alvo = new URL(url);
  } catch {
    return null;
  }
  // Só conversa com o próprio computador.
  if (!["127.0.0.1", "localhost"].includes(alvo.hostname)) return null;

  function enviar(tipo, dados = {}) {
    const corpo = Buffer.from(JSON.stringify({ tipo, ...dados }), "utf8");
    const req = http.request({
      hostname: alvo.hostname,
      port: alvo.port,
      path: alvo.pathname,
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": corpo.length },
      timeout: 1500,
    });
    req.on("error", () => {}); // Jarvis fechado: o coach segue normalmente
    req.on("timeout", () => req.destroy());
    req.end(corpo);
  }

  return { enviar };
}

module.exports = { criarPonteJarvis };
