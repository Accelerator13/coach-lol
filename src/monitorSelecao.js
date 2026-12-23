// Acompanha a seleção de campeões pelo cliente do LoL e avisa por voz:
// a sua posição ao entrar, e dicas de composição (uma vez cada).

const { analisarSelecao } = require("./selecao");
const { carregarCampeoes: carregarPadrao } = require("./campeoes");

function criarMonitorSelecao({ lcu, cfg, falar, emitir, carregarCampeoes = carregarPadrao, log = () => {} }) {
  let ativa = false;
  let ditas = new Set();
  let ultima = null;

  async function tick() {
    if (cfg.modulos.selecao === false) return;
    let fase;
    try {
      fase = await lcu.fase();
    } catch {
      fase = null; // cliente fechado
    }
    if (fase !== "ChampSelect") {
      if (ativa) {
        ativa = false;
        emitir("selecao", null);
      }
      return;
    }
    let sessao;
    try {
      sessao = await lcu.sessaoSelecao();
    } catch (e) {
      log(`[selecao] ${e.message}`);
      return;
    }
    const mapa = await carregarCampeoes();
    const analise = analisarSelecao(sessao, mapa);

    if (!ativa) {
      ativa = true;
      ditas = new Set();
      ultima = null;
      falar(
        analise.minhaPosicao
          ? `Seleção de campeões. Você vai de ${analise.minhaPosicao}.`
          : "Seleção de campeões começou.",
        "sistema",
        "selecaoInicio"
      );
    }
    for (const d of analise.dicas) {
      if (ditas.has(d.chave)) continue;
      ditas.add(d.chave);
      falar(d.texto, "selecao", d.chave);
    }
    const chave = JSON.stringify(analise);
    if (chave !== ultima) {
      ultima = chave;
      emitir("selecao", analise);
    }
  }

  return { tick, get ativa() { return ativa; } };
}

module.exports = { criarMonitorSelecao };
