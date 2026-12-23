// Partida simulada inteira, acelerada: o coach detecta, avisa e faz a análise no fim.
const test = require("node:test");
const assert = require("node:assert/strict");
const { carregarConfig } = require("../src/config");
const { criarCoach } = require("../src/coach");

test("partida simulada de ponta a ponta", { timeout: 30000 }, async () => {
  const cfg = carregarConfig("/nao/existe.json");
  cfg.voz.ativa = false;
  const eventos = [];
  const coach = criarCoach({ cfg, log: () => {}, emitir: (t, d) => eventos.push([t, d]), lcu: { fase: async () => null } });
  const r = await coach.simular({ velocidade: 150 });
  assert.equal(r.ok, true);
  coach.iniciar();
  await new Promise((resolve) => {
    const espera = setInterval(() => {
      if (eventos.some(([t]) => t === "partidaFim")) {
        clearInterval(espera);
        resolve();
      }
    }, 100);
  });
  coach.parar();

  const tipos = new Set(eventos.map(([t]) => t));
  for (const t of ["partidaInicio", "fala", "timers", "analise", "partidaFim"]) assert.ok(tipos.has(t), `faltou ${t}`);
  const fim = eventos.find(([t]) => t === "partidaFim")[1];
  assert.equal(fim.resultado, "vitoria");
  assert.equal(fim.campeao, "Ahri");
  assert.ok(fim.analise && fim.analise.numeros.csMin > 0);
  const falas = eventos.filter(([t]) => t === "fala").map(([, d]) => d.texto);
  assert.ok(falas.some((f) => f.startsWith("Análise da partida.")));
});
