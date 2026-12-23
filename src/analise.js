// Análise pós-partida: transforma o que foi coletado durante o jogo em números e dicas.
// Função pura (sem rede, sem tempo real): fácil de testar.
//
// dados = {
//   duracao,               segundos de jogo
//   posicao,               "TOP" | "JUNGLE" | "MIDDLE" | "BOTTOM" | "UTILITY" | null
//   final: { kills, deaths, assists, creepScore, wardScore },
//   csAos10, csOponenteAos10,      (null se a partida acabou antes)
//   killsDoTime,           abates do seu time
//   mortes: [{ tempo, matador, gank }]   gank = o jungler inimigo participou
//   oponente: { campeao, final: {...} } | null
// }

const META_CS_MIN = { TOP: 7, JUNGLE: 5.5, MIDDLE: 7.5, BOTTOM: 8, UTILITY: 1.2 };

function arred(n, casas = 1) {
  const f = 10 ** casas;
  return Math.round(n * f) / f;
}

function analisarPartida(dados) {
  const minutos = Math.max(1, (dados.duracao || 0) / 60);
  const f = dados.final || {};
  const k = f.kills || 0;
  const d = f.deaths || 0;
  const a = f.assists || 0;
  const posicao = dados.posicao || null;
  const suporte = posicao === "UTILITY";
  const meta = META_CS_MIN[posicao] ?? 7;

  const csMin = arred((f.creepScore || 0) / minutos);
  const visaoMin = arred((f.wardScore || 0) / minutos, 2);
  const kda = arred((k + a) / Math.max(1, d), 2);
  const participacao = dados.killsDoTime > 0 ? Math.round(((k + a) / dados.killsDoTime) * 100) : null;
  const mortes = dados.mortes || [];
  const mortesCedo = mortes.filter((m) => m.tempo < 900).length;
  const mortesGank = mortes.filter((m) => m.gank).length;

  // Quem mais te matou
  const porMatador = {};
  for (const m of mortes) if (m.matador) porMatador[m.matador] = (porMatador[m.matador] || 0) + 1;
  const [algoz, vezesAlgoz] = Object.entries(porMatador).sort((x, y) => y[1] - x[1])[0] || [null, 0];

  const difCs10 =
    dados.csAos10 != null && dados.csOponenteAos10 != null ? dados.csAos10 - dados.csOponenteAos10 : null;

  // Dicas: as mais importantes primeiro (prioridade menor = mais importante)
  const dicas = [];
  const pontosFortes = [];

  if (!suporte && posicao !== "JUNGLE" && csMin < meta - 1) {
    const alvo10 = Math.round(meta * 10 * 0.85);
    dicas.push({
      p: 2,
      texto: `Farm: ${csMin} de CS por minuto. Tente chegar a ${alvo10} aos 10 minutos${
        dados.csAos10 != null ? ` (você fez ${dados.csAos10})` : ""
      }.`,
    });
  } else if (!suporte && csMin >= meta) {
    pontosFortes.push(`ótimo farm, ${csMin} por minuto`);
  }

  if (difCs10 != null && difCs10 <= -15 && !suporte) {
    dicas.push({ p: 3, texto: `Lane: aos 10 minutos você estava ${-difCs10} de CS atrás do oponente.` });
  } else if (difCs10 != null && difCs10 >= 15) {
    pontosFortes.push(`ganhou a lane no farm, ${difCs10} de CS na frente aos 10`);
  }

  if (mortesGank >= 2) {
    dicas.push({
      p: 1,
      texto: `Ganks: o jungler inimigo participou de ${mortesGank} das suas mortes. Coloque sentinela no rio perto dos 3 minutos e recue quando ele sumir do mapa.`,
    });
  }
  if (mortesCedo >= 3) {
    dicas.push({ p: 1, texto: `Início: ${mortesCedo} mortes antes dos 15 minutos. Jogue mais seguro até ter o primeiro item.` });
  }
  if (algoz && vezesAlgoz >= 3) {
    dicas.push({ p: 2, texto: `${algoz} te matou ${vezesAlgoz} vezes. Contra ele, só lute com ajuda ou com vantagem de nível.` });
  }
  if (participacao != null && participacao < 40 && dados.killsDoTime >= 10) {
    dicas.push({ p: 3, texto: `Participação em abates de ${participacao}%. Junte-se ao time nos objetivos depois dos 15 minutos.` });
  } else if (participacao != null && participacao >= 60) {
    pontosFortes.push(`participou de ${participacao}% dos abates do time`);
  }

  const metaVisao = suporte ? 1.8 : 0.7;
  if (visaoMin < metaVisao * 0.6 && minutos >= 15) {
    dicas.push({
      p: 4,
      texto: `Visão: placar de visão de ${visaoMin} por minuto. Compre sentinelas de controle sempre que voltar à base.`,
    });
  } else if (visaoMin >= metaVisao) {
    pontosFortes.push("boa visão de mapa");
  }

  if (d <= 2 && minutos >= 15) pontosFortes.push(`só ${d} ${d === 1 ? "morte" : "mortes"}`);
  if (kda >= 4) pontosFortes.push(`KDA de ${kda}`);

  dicas.sort((x, y) => x.p - y.p);

  return {
    numeros: {
      kda,
      csMin,
      visaoMin,
      participacao,
      mortesCedo,
      mortesGank,
      csAos10: dados.csAos10 ?? null,
      difCs10,
    },
    pontosFortes: pontosFortes.slice(0, 2),
    dicas: dicas.slice(0, 3).map((x) => x.texto),
  };
}

// Versão curta para falar: um ponto forte e a dica principal.
function resumoFalado(analise) {
  const partes = [];
  if (analise.pontosFortes.length) partes.push(`Ponto forte: ${analise.pontosFortes[0]}.`);
  if (analise.dicas.length) partes.push(`Para a próxima: ${analise.dicas[0]}`);
  else partes.push("Sem nenhum ponto fraco claro nessa partida. Mantém o ritmo.");
  return `Análise da partida. ${partes.join(" ")}`;
}

module.exports = { analisarPartida, resumoFalado, META_CS_MIN };
