// Overlay: só desenha os timers que o coach manda. Sem cliques, sem leitura de tela.
const lista = document.getElementById("lista");
const caixa = document.getElementById("overlay");
const relogio = document.getElementById("tempo");

const formatar = (seg) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, "0")}`;
const DURACAO_TIPICA = 300; // para a barrinha de progresso

let emPartida = false;

function desenhar({ tempo, lista: timers }) {
  relogio.textContent = formatar(tempo);
  lista.replaceChildren(
    ...timers.map((t) => {
      const li = document.createElement("li");
      const nome = document.createElement("span");
      nome.className = "nome";
      nome.textContent = t.nome;
      const falta = document.createElement("span");
      falta.className = "falta";
      const barra = document.createElement("div");
      barra.className = "barra";
      const preenchido = document.createElement("span");
      barra.append(preenchido);

      if (t.proximo == null) {
        li.className = "acabou";
        falta.textContent = "–";
      } else {
        const resta = t.proximo - tempo;
        if (resta <= 0) {
          li.className = "vivo";
          falta.textContent = "VIVO";
          preenchido.style.width = "100%";
        } else {
          if (resta <= 60) li.className = "perto";
          falta.textContent = formatar(resta);
          preenchido.style.width = `${Math.max(0, Math.min(100, (1 - resta / DURACAO_TIPICA) * 100))}%`;
        }
      }
      li.append(nome, falta, barra);
      return li;
    })
  );
}

window.coach.aoReceber(({ tipo, dados }) => {
  if (tipo === "status") {
    emPartida = dados.estado === "partida";
    caixa.hidden = !emPartida;
  }
  if (tipo === "timers" && emPartida) desenhar(dados);
});
