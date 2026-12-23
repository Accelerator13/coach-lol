// Seleção de campeões: lê a sessão do cliente do LoL e transforma em informação útil.
// Função pura (recebe a sessão e o mapa de campeões): fácil de testar.

const { tipoDeDano } = require("./campeoes");

const POSICOES = { top: "Top", jungle: "Selva", middle: "Mid", bottom: "Atirador", utility: "Suporte" };

function nomeDe(mapa, id) {
  if (!id) return null;
  return (mapa[id] && mapa[id].nome) || `Campeão ${id}`;
}

function contarDano(mapa, ids) {
  const conta = { AD: 0, AP: 0, misto: 0, tanques: 0 };
  for (const id of ids) {
    const c = mapa[id];
    const tipo = tipoDeDano(c);
    if (tipo) conta[tipo]++;
    if (c && c.info && c.info.defense >= 7) conta.tanques++;
  }
  return conta;
}

function analisarSelecao(sessao, mapa) {
  const eu = (sessao.myTeam || []).find((j) => j.cellId === sessao.localPlayerCellId) || null;
  const aliados = (sessao.myTeam || []).map((j) => ({
    campeao: nomeDe(mapa, j.championId || j.championPickIntent),
    confirmado: !!j.championId,
    posicao: POSICOES[j.assignedPosition] || null,
    ehEu: j.cellId === sessao.localPlayerCellId,
  }));
  const idsAliados = (sessao.myTeam || []).map((j) => j.championId).filter(Boolean);
  const idsInimigos = (sessao.theirTeam || []).map((j) => j.championId).filter(Boolean);
  const inimigos = idsInimigos.map((id) => nomeDe(mapa, id));

  const danoAliado = contarDano(mapa, idsAliados);
  const danoInimigo = contarDano(mapa, idsInimigos);
  const euEscolhi = !!(eu && eu.championId);

  const dicas = [];
  if (idsAliados.length >= 3 && !euEscolhi) {
    if (danoAliado.AD >= 3 && danoAliado.AP === 0) dicas.push({ chave: "faltaAP", texto: "Seu time está só com dano físico. Um campeão de dano mágico deixa o time mais difícil de counterar." });
    if (danoAliado.AP >= 3 && danoAliado.AD === 0) dicas.push({ chave: "faltaAD", texto: "Seu time está só com dano mágico. Um campeão de dano físico equilibra." });
    if (danoAliado.tanques === 0 && idsAliados.length >= 4) dicas.push({ chave: "faltaTanque", texto: "Ninguém do seu time é linha de frente. Um tanque ajuda nas lutas." });
  }
  if (idsInimigos.length >= 4) {
    if (danoInimigo.AD >= 4) dicas.push({ chave: "inimigoAD", texto: "O time inimigo é quase todo de dano físico: armadura vale muito nessa partida." });
    else if (danoInimigo.AP >= 4) dicas.push({ chave: "inimigoAP", texto: "O time inimigo é quase todo de dano mágico: resistência mágica vale muito nessa partida." });
  }

  return {
    fase: (sessao.timer && sessao.timer.phase) || null,
    minhaPosicao: eu ? POSICOES[eu.assignedPosition] || null : null,
    meuCampeao: eu ? nomeDe(mapa, eu.championId || eu.championPickIntent) : null,
    aliados,
    inimigos,
    dano: { aliado: danoAliado, inimigo: danoInimigo },
    dicas,
  };
}

module.exports = { analisarSelecao, POSICOES };
