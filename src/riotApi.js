// Cliente mínimo da API web da Riot (precisa de chave em developer.riotgames.com).
// Faz as chamadas em fila, com um pequeno intervalo, para respeitar o limite
// da chave de desenvolvedor (20 por segundo, 100 a cada 2 minutos).

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

class RiotApi {
  constructor({ chave, plataforma = "br1", regiao = "americas" }) {
    this.chave = chave;
    this.plataforma = plataforma;
    this.regiao = regiao;
    this.fila = Promise.resolve();
    this.intervaloMs = 80;
  }

  agendar(fn) {
    const p = this.fila.then(fn);
    this.fila = p.catch(() => {}).then(() => esperar(this.intervaloMs));
    return p;
  }

  pedir(host, caminho) {
    return this.agendar(async () => {
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        const res = await fetch(`https://${host}.api.riotgames.com${caminho}`, {
          headers: { "X-Riot-Token": this.chave },
        });
        if (res.status === 429) {
          const segundos = Number(res.headers.get("retry-after")) || 2;
          if (segundos > 10) throw Object.assign(new Error("limite de chamadas da Riot atingido"), { status: 429 });
          await esperar(segundos * 1000);
          continue;
        }
        if (res.status === 404) return null;
        if (!res.ok) throw Object.assign(new Error(`Riot API respondeu ${res.status}`), { status: res.status });
        return res.json();
      }
      throw Object.assign(new Error("limite de chamadas da Riot atingido"), { status: 429 });
    });
  }

  conta(nome, tag) {
    const e = encodeURIComponent;
    return this.pedir(this.regiao, `/riot/account/v1/accounts/by-riot-id/${e(nome)}/${e(tag)}`);
  }

  elo(puuid) {
    return this.pedir(this.plataforma, `/lol/league/v4/entries/by-puuid/${puuid}`);
  }

  partidas(puuid, quantidade, fila = 420) {
    return this.pedir(
      this.regiao,
      `/lol/match/v5/matches/by-puuid/${puuid}/ids?queue=${fila}&start=0&count=${quantidade}`
    );
  }

  partida(id) {
    return this.pedir(this.regiao, `/lol/match/v5/matches/${id}`);
  }
}

module.exports = { RiotApi };
