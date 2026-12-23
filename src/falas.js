// Todas as frases do coach, nos dois modos. {chaves} são trocadas pelos dados.
// Se uma frase não existir no modo "fun", usa a do "tryhard".

const FALAS = {
  tryhard: {
    partidaDetectada: ["Partida detectada. Coach ativo, bom jogo.", "Tô na escuta. Foco e bom jogo."],

    objetivoEm: ["{obj} em {quando}.", "{obj} em {quando}. Organize a rota e a visão."],
    objetivoNasceu: ["{obj} {verbo}."],
    dragaoAbatido: ["Dragão {tipo} para {time}.{roubado} Próximo aos {proximo}."],
    alma: ["{time} pegou a alma do dragão. Dragão Ancião aos {proximo}."],
    anciaoAbatido: ["Ancião para {time}. Próximo aos {proximo}."],
    baraoNosso: ["Barão nosso. Agrupem e empurrem com o buff. Próximo aos {proximo}."],
    baraoInimigo: ["Barão do time inimigo. Defendam juntos perto das torres. Próximo aos {proximo}."],
    baraoAbatido: ["Barão abatido. Próximo aos {proximo}."],
    arautoAbatido: ["Arauto para {time}."],
    vastilarvas: ["Vastilarvas para {time}."],

    inimigoFeedado: [
      "{campeao} está com {k} abates e {d} mortes. Evite o um contra um.",
      "Cuidado com {campeao}, {k} e {d}. Só lute com vantagem numérica.",
    ],
    morreuDeNovo: ["Segunda morte para {campeao}. Jogue mais recuado contra ele."],
    morreuMuito: ["{n} mortes para {campeao}. Fique perto da torre e espere ajuda."],
    firstBloodNosso: ["Primeiro abate nosso, com {campeao}."],
    firstBloodInimigo: ["Primeiro abate do time inimigo, com {campeao}."],
    aceNosso: ["Ace! O time inimigo todo morreu. Peguem um objetivo."],
    aceInimigo: ["Ace do inimigo. Defendam o que der e esperem renascer."],
    vitoria: ["Vitória. Bom jogo."],
    derrota: ["Derrota. Respira, a próxima é nossa."],

    junglerInimigo: ["Jungler inimigo é {campeao}. Fique de olho no rio."],
    fimDoClear: ["{campeao} deve estar terminando o primeiro clear. Cuidado com gank."],
    gank: ["Gank do {campeao} {lugar}.", "{campeao} apareceu {lugar}."],
    junglerMorreu: ["{campeao} morreu. Janela segura para pressionar."],
    junglerNoObjetivo: ["{campeao} está {objArt}, lado {lado}. Jogue mais agressivo no lado {oposto}."],
  },

  fun: {
    partidaDetectada: [
      "Chegou a hora. Bora ver você culpar o time de novo.",
      "Coach na área. Tenta não morrer antes dos dez minutos, combinado?",
    ],

    objetivoEm: ["{obj} em {quando}. Vai lá ou vai ficar farmando?", "{obj} em {quando}. Finge que sabe macro."],
    objetivoNasceu: ["{obj} {verbo}. Alguém lembra que isso existe?"],
    dragaoAbatido: ["Dragão {tipo} para {time}.{roubado} O próximo é aos {proximo}, anota aí."],
    alma: ["{time} pegou a alma. Agora é Ancião aos {proximo}. Sem pressão nenhuma."],
    baraoNosso: ["Barão nosso! Agora não joga fora, pelo amor."],
    baraoInimigo: ["Barão deles. Hora de defender igual gente grande."],

    inimigoFeedado: [
      "{campeao} tá {k} e {d}. Nem pensa em ir no um contra um.",
      "{campeao} tá mais forte que o seu ego. {k} abates. Respeita.",
    ],
    morreuDeNovo: ["De novo pro {campeao}? Ele já tá te chamando de cliente."],
    morreuMuito: ["{n} mortes pro {campeao}. Isso já é parceria."],
    aceInimigo: ["Ace deles. Hora de olhar pro teto e refletir."],
    vitoria: ["Ganhou! Pode printar e mandar no grupo."],
    derrota: ["Perdeu. A culpa foi do suporte, claro."],

    fimDoClear: ["{campeao} tá saindo do clear. Se morrer agora, não diga que eu não avisei."],
    gank: ["Olha o {campeao} chegando {lugar}. Corre!"],
    junglerMorreu: ["{campeao} morreu. Vai, agora você é corajoso."],
  },
};

function fala(modo, chave, dados = {}) {
  const lista = (FALAS[modo] && FALAS[modo][chave]) || FALAS.tryhard[chave];
  if (!lista) return null;
  const modelo = lista[Math.floor(Math.random() * lista.length)];
  return modelo.replace(/\{(\w+)\}/g, (_, k) => (dados[k] ?? "").toString());
}

// Categoria de cada fala (usada para colorir o feed no app).
const CATEGORIA = {
  partidaDetectada: "sistema",
  vitoria: "sistema",
  derrota: "sistema",
  objetivoEm: "objetivo",
  objetivoNasceu: "objetivo",
  dragaoAbatido: "objetivo",
  alma: "objetivo",
  anciaoAbatido: "objetivo",
  baraoNosso: "objetivo",
  baraoInimigo: "objetivo",
  baraoAbatido: "objetivo",
  arautoAbatido: "objetivo",
  vastilarvas: "objetivo",
  inimigoFeedado: "abate",
  morreuDeNovo: "abate",
  morreuMuito: "abate",
  firstBloodNosso: "abate",
  firstBloodInimigo: "abate",
  aceNosso: "abate",
  aceInimigo: "abate",
  junglerInimigo: "jungle",
  fimDoClear: "jungle",
  gank: "jungle",
  junglerMorreu: "jungle",
  junglerNoObjetivo: "jungle",
  analise: "sistema",
};

module.exports = { fala, FALAS, CATEGORIA };
