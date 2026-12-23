// Nomes e tipo de dano dos campeões, pelo Data Dragon (dados públicos da Riot, sem chave).
// Usado na seleção de campeões, que só informa o número de cada campeão.

// Reserva para quando não houver internet (e para o simulador): alguns campeões comuns.
// info = { attack, magic, defense } de 0 a 10, como no Data Dragon.
const RESERVA = {
  1: { nome: "Annie", info: { attack: 2, magic: 10, defense: 3 } },
  11: { nome: "Master Yi", info: { attack: 10, magic: 2, defense: 4 } },
  12: { nome: "Alistar", info: { attack: 6, magic: 5, defense: 9 } },
  21: { nome: "Miss Fortune", info: { attack: 8, magic: 5, defense: 2 } },
  22: { nome: "Ashe", info: { attack: 7, magic: 2, defense: 3 } },
  25: { nome: "Morgana", info: { attack: 1, magic: 8, defense: 6 } },
  51: { nome: "Caitlyn", info: { attack: 8, magic: 2, defense: 2 } },
  53: { nome: "Blitzcrank", info: { attack: 4, magic: 5, defense: 8 } },
  54: { nome: "Malphite", info: { attack: 5, magic: 7, defense: 9 } },
  64: { nome: "Lee Sin", info: { attack: 8, magic: 3, defense: 5 } },
  86: { nome: "Garen", info: { attack: 7, magic: 1, defense: 7 } },
  99: { nome: "Lux", info: { attack: 2, magic: 9, defense: 4 } },
  103: { nome: "Ahri", info: { attack: 3, magic: 8, defense: 4 } },
  122: { nome: "Darius", info: { attack: 9, magic: 1, defense: 5 } },
  157: { nome: "Yasuo", info: { attack: 8, magic: 4, defense: 4 } },
  222: { nome: "Jinx", info: { attack: 9, magic: 4, defense: 2 } },
  238: { nome: "Zed", info: { attack: 9, magic: 1, defense: 2 } },
  254: { nome: "Vi", info: { attack: 8, magic: 2, defense: 5 } },
  412: { nome: "Thresh", info: { attack: 5, magic: 6, defense: 6 } },
  517: { nome: "Sylas", info: { attack: 3, magic: 8, defense: 4 } },
};

let cache = null;

async function carregarCampeoes({ idioma = "pt_BR", buscar = fetch } = {}) {
  if (cache) return cache;
  try {
    const versoes = await (await buscar("https://ddragon.leagueoflegends.com/api/versions.json")).json();
    const dados = await (
      await buscar(`https://ddragon.leagueoflegends.com/cdn/${versoes[0]}/data/${idioma}/champion.json`)
    ).json();
    const mapa = {};
    for (const c of Object.values(dados.data)) mapa[Number(c.key)] = { nome: c.name, info: c.info, tags: c.tags };
    cache = mapa;
  } catch {
    cache = { ...RESERVA }; // sem internet: só os da reserva têm nome
  }
  return cache;
}

function _limparCache() {
  cache = null;
}

// "AP" (dano mágico), "AD" (físico) ou "misto"
function tipoDeDano(campeao) {
  if (!campeao || !campeao.info) return null;
  const { attack = 0, magic = 0 } = campeao.info;
  if (magic - attack >= 2) return "AP";
  if (attack - magic >= 2) return "AD";
  return "misto";
}

module.exports = { carregarCampeoes, tipoDeDano, RESERVA, _limparCache };
