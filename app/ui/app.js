// Interface do app. Fala com o processo principal pela ponte window.coach.
const api = window.coach;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// Cria elementos sem innerHTML (nomes de jogadores vêm de fora).
function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") e.style.cssText = v;
    else if (k === "dataset") Object.assign(e.dataset, v);
    else e.setAttribute(k, v);
  }
  for (const f of filhos.flat()) if (f != null && f !== false) e.append(f instanceof Node ? f : String(f));
  return e;
}

const formatarTempo = (seg) => {
  if (seg == null) return "--:--";
  const m = Math.floor(seg / 60);
  return `${m}:${String(Math.floor(seg % 60)).padStart(2, "0")}`;
};

const CATEGORIAS = { objetivo: "Objetivo", abate: "Abate", jungle: "Jungle", scout: "Scout", sistema: "Sistema" };

const MODULOS = [
  { id: "objetivos", nome: "Objetivos", desc: "Dragão, Vastilarvas, Arauto e Barão" },
  { id: "abates", nome: "Abates", desc: "Inimigo feedado, mortes repetidas, ace" },
  { id: "jungle", nome: "Jungle", desc: "Ganks e onde o jungler inimigo apareceu" },
  { id: "scout", nome: "Scout", desc: "Elo e vitórias dos inimigos no início" },
  { id: "analise", nome: "Análise pós-partida", desc: "Pontos fortes e dicas no fim de cada partida" },
  { id: "selecao", nome: "Seleção de campeões", desc: "Sua posição e dicas de composição do time" },
];

const CORES_TIER = {
  IRON: "#9a8f8a", BRONZE: "#c08a5e", SILVER: "#b4bfcc", GOLD: "#e0b85a", PLATINUM: "#4fc1b5",
  EMERALD: "#46c97f", DIAMOND: "#8aa6f5", MASTER: "#bd8cf0", GRANDMASTER: "#ec6a7c", CHALLENGER: "#f3cf73",
};

let cfg = null;
let historico = [];
let simulando = false;

// ---------- Toast ----------
let toastTimer;
function avisar(texto, erro = false) {
  const t = $("#toast");
  t.textContent = texto;
  t.classList.toggle("erro", erro);
  t.classList.add("mostrar");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("mostrar"), 3200);
}

// ---------- Abas ----------
for (const aba of $$(".aba")) {
  aba.addEventListener("click", () => {
    $$(".aba").forEach((a) => a.classList.toggle("ativa", a === aba));
    $$(".tela").forEach((t) => t.classList.toggle("ativa", t.id === aba.dataset.aba));
  });
}

// ---------- Salvar configuração ----------
async function salvar(parcial, mensagem) {
  try {
    cfg = await api.salvarConfig({ ...cfg, ...parcial });
    renderModo();
    renderModulos();
    if (mensagem) avisar(mensagem);
  } catch (e) {
    avisar("Não consegui salvar: " + e.message, true);
  }
}

// ---------- Modo ----------
function renderModo() {
  for (const b of $$("#modo button")) b.setAttribute("aria-checked", String(b.dataset.modo === cfg.modo));
}
for (const b of $$("#modo button")) {
  b.addEventListener("click", () => {
    if (b.dataset.modo !== cfg.modo) salvar({ modo: b.dataset.modo }, `Modo ${b.textContent} ativado.`);
  });
}

// ---------- Módulos ----------
function renderModulos() {
  const lista = $("#modulos");
  lista.replaceChildren(
    ...MODULOS.map((m) => {
      const input = el("input", { type: "checkbox", "aria-label": m.nome });
      input.checked = cfg.modulos[m.id] !== false;
      input.addEventListener("change", () => salvar({ modulos: { ...cfg.modulos, [m.id]: input.checked } }));
      return el(
        "li",
        {},
        el("div", { class: "info" }, el("strong", {}, m.nome), el("span", {}, m.desc)),
        el("label", { class: "interruptor" }, input, el("span", { class: "trilho" }))
      );
    })
  );
}

// ---------- Status ----------
function renderStatus(s) {
  const caixa = $("#status");
  const texto = caixa.querySelector(".status-texto");
  caixa.classList.toggle("partida", s.estado === "partida");
  const partes = [];
  if (s.estado === "partida") {
    partes.push("Em partida");
    if (s.campeao) partes.push(" · " + s.campeao);
    texto.replaceChildren(partes.join(""), " ", el("span", { class: "tempo" }, formatarTempo(s.tempo)));
  } else {
    texto.replaceChildren("Aguardando partida");
  }
  if (s.fonte === "simulador") texto.append(" ", el("span", { class: "etiqueta-sim" }, "Simulação"));

  simulando = s.fonte === "simulador";
  $("#btnSimular").disabled = simulando;
}

// ---------- Feed ----------
const LIMITE_FEED = 250;

function atualizarFeedVazio() {
  const vazio = $("#feed").children.length === 0;
  $("#feedVazio").classList.toggle("mostrar", vazio);
  $("#feed").hidden = vazio;
}

function adicionarFala(f) {
  const item = el(
    "li",
    { class: "fala", dataset: { cat: f.categoria || "sistema" } },
    el("span", { class: "quando" }, formatarTempo(f.tempo)),
    el("span", { class: "categoria" }, CATEGORIAS[f.categoria] || "Sistema"),
    el("span", { class: "texto" }, f.texto)
  );
  const feed = $("#feed");
  feed.prepend(item);
  while (feed.children.length > LIMITE_FEED) feed.lastElementChild.remove();
  atualizarFeedVazio();
}

function adicionarSeparador(texto) {
  $("#feed").prepend(el("li", { class: "separador" }, texto));
  atualizarFeedVazio();
}

// ---------- Scout ----------
function renderScout({ estado, mensagem, itens = [] }) {
  $("#scoutMsg").textContent = mensagem || "";
  const cartas = [...itens]
    .sort((a, b) => Number(b.seuOponente) - Number(a.seuOponente) || Number(b.lane === "Jungler") - Number(a.lane === "Jungler"))
    .map((r) => {
      const recentes = r.recentes.total ? `${r.recentes.vitorias}/${r.recentes.total}` : "–";
      const comCamp = r.recentes.total ? (r.comCampeao.jogos ? `${r.comCampeao.vitorias}/${r.comCampeao.jogos}` : "nunca") : "–";
      return el(
        "div",
        { class: "carta" + (r.seuOponente ? " oponente" : "") },
        el(
          "div",
          { class: "carta-nome" },
          r.campeao,
          el("span", { class: "carta-lane" }, r.lane),
          r.seuOponente && el("span", { class: "selo" }, "Seu oponente"),
          r.sequencia && el("span", { class: "selo quente" }, "Em sequência")
        ),
        el(
          "div",
          { class: "carta-elo", style: r.tier ? `--tier:${CORES_TIER[r.tier] || "inherit"}` : null },
          r.elo,
          el("small", {}, r.pdl != null ? `${r.pdl} PDL` : "solo/duo")
        ),
        el(
          "div",
          { class: "carta-stats" },
          el("span", {}, "Temporada ", el("b", {}, r.vitorias != null ? `${r.vitorias}V ${r.derrotas}D` : "–"), r.pct != null ? ` · ${r.pct}%` : ""),
          el("span", {}, "Últimas ", el("b", {}, recentes)),
          el("span", {}, `Com ${r.campeao} `, el("b", {}, comCamp))
        ),
        r.pct != null && el("div", { class: "barra", title: `${r.pct}% de vitórias` }, el("span", { style: `width:${r.pct}%` }))
      );
    });
  $("#scout").replaceChildren(...cartas);
  if (estado === "carregando" && !itens.length) $("#scoutMsg").textContent = mensagem || "Analisando inimigos…";
}

// ---------- Seleção de campeões ----------
function renderSelecao(s) {
  const painel = $("#painelSelecao");
  painel.hidden = !s;
  if (!s) return;
  $("#selecaoPosicao").textContent = s.minhaPosicao ? `Você: ${s.minhaPosicao}` : "";
  $("#selecaoAliados").replaceChildren(
    ...s.aliados.map((a) =>
      el(
        "li",
        { class: [a.ehEu && "eu", !a.confirmado && "intencao"].filter(Boolean).join(" ") },
        el("span", {}, a.campeao || "escolhendo…"),
        a.posicao && el("small", {}, a.posicao)
      )
    )
  );
  $("#selecaoInimigos").replaceChildren(
    ...(s.inimigos.length ? s.inimigos.map((n) => el("li", {}, el("span", {}, n))) : [el("li", { class: "intencao" }, "ainda escolhendo…")])
  );
  const d = s.dano;
  $("#selecaoDano").textContent = `Dano do seu time: ${d.aliado.AD} físico, ${d.aliado.AP} mágico, ${d.aliado.tanques} tanque(s). Inimigos: ${d.inimigo.AD} físico, ${d.inimigo.AP} mágico.`;
  $("#selecaoDicas").replaceChildren(...s.dicas.map((x) => el("li", {}, x.texto)));
}

// ---------- Timers dos objetivos ----------
function renderTimers({ tempo, lista }) {
  $("#painelTimers").hidden = false;
  $("#timersTempo").textContent = formatarTempo(tempo);
  $("#timers").replaceChildren(
    ...lista.map((t) => {
      let texto = "–";
      let classe = "acabou";
      if (t.proximo != null) {
        const resta = t.proximo - tempo;
        texto = resta <= 0 ? "Vivo" : formatarTempo(resta);
        classe = resta <= 0 ? "vivo" : resta <= 60 ? "perto" : "";
      }
      return el("li", { class: classe }, el("span", {}, t.nome), el("strong", {}, texto));
    })
  );
}

// ---------- Análise pós-partida ----------
function blocoAnalise(a) {
  const n = a.numeros;
  const numeros = [
    ["KDA", n.kda],
    ["CS/min", n.csMin],
    ["Visão/min", n.visaoMin],
    ["Participação", n.participacao != null ? n.participacao + "%" : "–"],
  ];
  if (n.difCs10 != null) numeros.push([`CS aos 10${a.oponente ? " vs " + a.oponente : ""}`, (n.difCs10 > 0 ? "+" : "") + n.difCs10]);
  return el(
    "div",
    { class: "analise-conteudo" },
    el("div", { class: "analise-numeros" }, ...numeros.map(([r, v]) => el("div", {}, el("span", {}, r), el("strong", {}, v)))),
    a.pontosFortes.length > 0 && el("p", { class: "fortes" }, "Pontos fortes: " + a.pontosFortes.join("; ") + "."),
    a.dicas.length > 0
      ? el("ol", { class: "dicas" }, ...a.dicas.map((d) => el("li", {}, d)))
      : el("p", { class: "fortes" }, "Nenhum ponto fraco claro. Mantém o ritmo!")
  );
}

function renderAnalise(a) {
  $("#painelAnalise").hidden = !a;
  if (a) $("#analise").replaceChildren(blocoAnalise(a));
}

// ---------- Histórico ----------
function renderHistorico() {
  const reais = historico.filter((p) => !p.simulada);
  const comResultado = reais.filter((p) => p.resultado);
  const vitorias = comResultado.filter((p) => p.resultado === "vitoria").length;
  const taxa = comResultado.length ? Math.round((vitorias / comResultado.length) * 100) + "%" : "–";
  const comKda = reais.filter((p) => p.kills != null);
  const kda = comKda.length
    ? (comKda.reduce((s, p) => s + p.kills + p.assists, 0) / Math.max(1, comKda.reduce((s, p) => s + p.deaths, 0))).toFixed(2)
    : "–";

  $("#resumo").replaceChildren(
    ...[
      ["Partidas", reais.length],
      ["Vitórias", vitorias],
      ["Taxa de vitória", taxa],
      ["KDA geral", kda],
    ].map(([rotulo, valor]) => el("div", { class: "metrica" }, el("span", {}, rotulo), el("strong", {}, valor)))
  );

  const linhas = historico.flatMap((p) => {
    const data = new Date(p.data);
    const res =
      p.resultado === "vitoria"
        ? el("span", { class: "res-vitoria" }, "Vitória")
        : p.resultado === "derrota"
          ? el("span", { class: "res-derrota" }, "Derrota")
          : "–";
    const detalhe = p.analise
      ? el("tr", { class: "detalhe", hidden: true }, el("td", { colspan: "8" }, blocoAnalise(p.analise)))
      : null;
    const botao = p.analise
      ? el("button", { class: "botao secundario pequeno", type: "button", "aria-expanded": "false" }, "Análise")
      : null;
    if (botao) {
      botao.addEventListener("click", () => {
        detalhe.hidden = !detalhe.hidden;
        botao.setAttribute("aria-expanded", String(!detalhe.hidden));
      });
    }
    const linha = el(
      "tr",
      {},
      el("td", {}, data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })),
      el("td", {}, p.campeao || "–"),
      el("td", {}, res),
      el("td", { class: "num" }, p.kills != null ? `${p.kills} / ${p.deaths} / ${p.assists}` : "–"),
      el("td", { class: "num" }, p.cs ?? "–"),
      el("td", { class: "num" }, formatarTempo(p.duracao)),
      el("td", {}, p.simulada && el("span", { class: "etiqueta-sim" }, "Simulada")),
      el("td", {}, botao)
    );
    return detalhe ? [linha, detalhe] : [linha];
  });
  $("#tabelaHistorico").replaceChildren(...linhas);
  $("#historicoVazio").classList.toggle("mostrar", historico.length === 0);
}

// ---------- Configurações ----------
function preencherConfig() {
  $("#cfgChave").value = cfg.riotApiKey || "";
  $("#cfgVozAtiva").checked = cfg.voz.ativa;
  $("#cfgVelocidade").value = cfg.voz.velocidade;
  $("#velValor").textContent = cfg.voz.velocidade;
  for (const c of $$("#cfgAvisos input")) c.checked = cfg.avisosAntes.includes(Number(c.value));
  $("#cfgPartidas").value = cfg.scout.partidasRecentes;
  $("#cfgFalarTodos").checked = cfg.scout.falarTodos;
  $("#cfgOverlay").checked = !!(cfg.overlay && cfg.overlay.ativo);
  $("#cfgOverlayCanto").value = (cfg.overlay && cfg.overlay.canto) || "direita";
}

$("#cfgVelocidade").addEventListener("input", (e) => ($("#velValor").textContent = e.target.value));

$("#btnMostrarChave").addEventListener("click", (e) => {
  const campo = $("#cfgChave");
  const mostrar = campo.type === "password";
  campo.type = mostrar ? "text" : "password";
  e.target.textContent = mostrar ? "Ocultar" : "Mostrar";
});

$("#formConfig").addEventListener("submit", async (e) => {
  e.preventDefault();
  const avisos = $$("#cfgAvisos input:checked").map((c) => Number(c.value));
  await salvar(
    {
      riotApiKey: $("#cfgChave").value,
      voz: { ativa: $("#cfgVozAtiva").checked, velocidade: Number($("#cfgVelocidade").value) },
      avisosAntes: avisos,
      scout: { partidasRecentes: Number($("#cfgPartidas").value), falarTodos: $("#cfgFalarTodos").checked },
      overlay: { ativo: $("#cfgOverlay").checked, canto: $("#cfgOverlayCanto").value },
    },
    "Configurações salvas."
  );
  preencherConfig();
});

$("#btnPortalRiot").addEventListener("click", () => api.abrirPortalRiot());
$("#btnPastaDados").addEventListener("click", () => api.abrirPastaDados());

// ---------- Botões do feed ----------
$("#btnTestarVoz").addEventListener("click", () => api.testarVoz());

$("#btnSimular").addEventListener("click", async () => {
  $("#btnSimular").disabled = true;
  const r = await api.simular();
  if (!r.ok) {
    avisar(r.erro, true);
    $("#btnSimular").disabled = false;
  } else {
    avisar("Partida simulada começando (dura uns 2 minutos e meio).");
  }
});

$("#btnSimularSelecao").addEventListener("click", async () => {
  const r = await api.simularSelecao();
  if (!r.ok) avisar(r.erro, true);
  else avisar("Seleção de campeões simulada começando (uns 30 segundos).");
});

$("#btnLimparHistorico").addEventListener("click", async () => {
  if (!historico.length) return;
  if (!confirm("Apagar todo o histórico de partidas?")) return;
  historico = await api.limparHistorico();
  renderHistorico();
});

// ---------- Eventos do coach ----------
api.aoReceber(({ tipo, dados }) => {
  switch (tipo) {
    case "status":
      renderStatus(dados);
      if (dados.estado !== "partida") $("#painelTimers").hidden = true;
      break;
    case "fala":
      adicionarFala(dados);
      break;
    case "partidaInicio":
      adicionarSeparador(dados.fonte === "simulador" ? "Partida simulada" : `Nova partida${dados.campeao ? " · " + dados.campeao : ""}`);
      renderScout({ estado: "carregando", mensagem: "Buscando dados dos inimigos…", itens: [] });
      break;
    case "scout":
      renderScout(dados);
      break;
    case "selecao":
      renderSelecao(dados);
      break;
    case "timers":
      renderTimers(dados);
      break;
    case "analise":
      renderAnalise(dados);
      break;
    case "historico":
      historico = dados;
      renderHistorico();
      break;
  }
});

// ---------- Início ----------
(async () => {
  const estado = await api.obterEstado();
  cfg = estado.cfg;
  historico = estado.historico;
  renderAnalise(estado.ultimaAnalise || (historico.find((p) => p.analise) || {}).analise || null);
  renderSelecao(estado.selecao);
  renderModo();
  renderModulos();
  renderHistorico();
  preencherConfig();
  atualizarFeedVazio();
  renderStatus({ estado: "aguardando", fonte: "jogo" });
})();
