// Seleção de campeões inventada, para testar sem o cliente do LoL.
// Imita /lol-gameflow/v1/gameflow-phase e /lol-champ-select/v1/session.

// [segundos desde o início, quem escolhe, id do campeão]
const PASSOS = [
  [3, "aliado", 0, 86], // Garen
  [5, "inimigo", 0, 122], // Darius
  [7, "aliado", 1, 254], // Vi
  [9, "inimigo", 1, 64], // Lee Sin
  [11, "aliado", 3, 51], // Caitlyn
  [13, "inimigo", 2, 238], // Zed
  [15, "aliado", 4, 412], // Thresh
  [17, "inimigo", 3, 222], // Jinx
  [19, "inimigo", 4, 21], // Miss Fortune
  [23, "aliado", 2, 103], // você: Ahri
];
const FIM = 28;
const POSICOES = ["top", "jungle", "middle", "bottom", "utility"];

function criarSelecaoSimulada({ agora = () => Date.now(), velocidade = 1 } = {}) {
  const inicio = agora();
  const t = () => ((agora() - inicio) / 1000) * velocidade;

  function sessao() {
    const tempo = t();
    const myTeam = POSICOES.map((p, i) => ({ cellId: i, assignedPosition: p, championId: 0, championPickIntent: 0 }));
    const theirTeam = POSICOES.map((_, i) => ({ cellId: 5 + i, assignedPosition: "", championId: 0 }));
    for (const [quando, lado, i, id] of PASSOS) {
      if (tempo < quando) continue;
      (lado === "aliado" ? myTeam : theirTeam)[i].championId = id;
    }
    if (tempo > 20 && !myTeam[2].championId) myTeam[2].championPickIntent = 103; // você "passando o mouse" na Ahri
    return { localPlayerCellId: 2, myTeam, theirTeam, timer: { phase: tempo < FIM - 3 ? "BAN_PICK" : "FINALIZATION" } };
  }

  return {
    fase: async () => (t() < FIM ? "ChampSelect" : "InProgress"),
    sessaoSelecao: async () => sessao(),
    get acabou() {
      return t() >= FIM;
    },
  };
}

module.exports = { criarSelecaoSimulada, PASSOS, FIM };
