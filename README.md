# Coach LoL

Coach por voz em tempo real para League of Legends. Ele roda ao lado do jogo, lê os dados que a própria Riot libera e fala avisos no seu ouvido. No fim de cada partida, diz o que você fez bem e o que melhorar.

![App do Coach LoL durante uma partida](docs/ao-vivo.png)

> "Coach LoL" é um nome provisório. Troque à vontade no `package.json`, no `README` e na mensagem de abertura em `src/index.js`.

## O que ele faz

| Módulo | Avisos |
|---|---|
| **Objetivos** | Dragão, Vastilarvas, Arauto e Barão: 1 minuto antes, 30 segundos antes e quando nascem. Quem pegou, se foi roubado, horário do próximo, alma do dragão e Ancião. |
| **Abates** | Inimigo feedado (3, 5 e 8 abates), quem está te matando repetidamente, first blood, ace e vitória ou derrota. |
| **Jungle** | Quem é o jungler inimigo, aviso de fim do primeiro clear (~3:15), gank detectado (em qual lane), jungler pegando objetivo (lado do mapa) e jungler morto (janela para pressionar). |
| **Scout** | No começo da partida, para cada inimigo: elo, PDL, vitórias e derrotas na temporada, sequência de vitórias, quantas das últimas ranqueadas ganhou e como foi com o campeão que está jogando. |
| **Seleção de campeões** | Pela API do cliente do LoL: avisa a sua posição, mostra os campeões dos dois times e dá dicas de composição ("seu time está só com dano físico", "inimigos quase todos AD: armadura vale muito"), usando os dados públicos do Data Dragon. |
| **Análise pós-partida** | No fim: KDA, CS por minuto, CS aos 10 contra o seu oponente de lane, placar de visão, participação em abates, mortes cedo e mortes com o jungler inimigo. Fala um ponto forte e a dica principal, e guarda até 3 dicas no histórico. |
| **Overlay** | Janelinha transparente por cima do jogo com o tempo de Dragão, Vastilarvas, Arauto e Barão. Não recebe cliques e não lê a tela. |

São dois modos de voz: `tryhard` (sério) e `fun` (zoeira, para live).

## Requisitos

- Windows 10 ou 11 (a voz usa o sintetizador do Windows)
- [Node.js](https://nodejs.org) 18 ou mais novo
- Para a voz em português: Configurações → Hora e idioma → Fala → Adicionar vozes → Português (Brasil)

## Como usar

### App com janela (recomendado)

```bash
npm install        # só na primeira vez (baixa o Electron, ~100 MB)
npm run app        # abre o app
```

No app:
- **Ao vivo**: feed com cada aviso falado (colorido por tipo), seleção de campeões, timers dos objetivos, a análise da última partida, cards de scout dos inimigos e liga/desliga dos módulos. **Simular partida** roda uma partida falsa de ~2,5 minutos e **Simular seleção** uma seleção de campeões de ~30 segundos, para ver tudo sem abrir o LoL.
- **Histórico**: cada partida acompanhada (campeão, resultado, K/D/A, CS, duração), com taxa de vitória e KDA geral; o botão **Análise** abre as dicas daquela partida. As simuladas ficam marcadas e não entram nas contas.
- **Configurações**: chave da Riot, voz, avisos de objetivos, overlay e scout.

![Histórico com a análise de uma partida](docs/historico.png)

O overlay (ligue em Configurações). Use o LoL em **Sem bordas** ou **Janela**; em Tela cheia o jogo cobre qualquer janela:

![Overlay com os timers](docs/overlay.png)
- Os botões **Tryhard / Fun** no topo trocam o modo na hora.

Para gerar um instalador `.exe` para Windows: `npm run instalador`. Ele fica na pasta `dist/`.

### Só no terminal (sem janela)

```bash
npm run simular          # partida simulada
npm run simular-selecao  # seleção de campeões simulada
npm start                # jogo de verdade
npm test                 # testes automatizados
```

Nos dois jeitos, o coach espera, detecta a partida sozinho e volta a esperar quando ela acaba.

## Configuração

No app, a configuração e o histórico ficam na pasta de dados do app, que abre pelo botão **Abrir pasta de dados** (no Windows: `%APPDATA%/coach-lol`). No modo terminal, copie `config.example.json` para `config.json` na pasta do projeto. Os campos são:

- `riotApiKey`: chave da API da Riot, necessária só para o **scout**. Para pegar a sua, entre em <https://developer.riotgames.com> com sua conta da Riot. A chave de desenvolvedor **vence a cada 24 horas**.
- `modo`: `"tryhard"` ou `"fun"`.
- `modulos`: liga e desliga cada módulo.
- `scout.partidasRecentes`: quantas ranqueadas recentes analisar (cada uma gasta 1 chamada na API).
- `scout.falarTodos`: `false` fala só do seu oponente de lane e do jungler. Todos aparecem na tabela do terminal.
- `avisosAntes`: quantos segundos antes de cada objetivo ele avisa.
- `tempos`: tempos de spawn em segundos (temporada 2026). Se a Riot mudar num patch, ajuste aqui.

O `config.json` está no `.gitignore` para a sua chave nunca ir parar no GitHub.

## Como funciona

- **Durante a partida**: o LoL abre uma API local em `https://127.0.0.1:2999/liveclientdata/`. É ela que fornece tempo de jogo, eventos (abates, dragões, Barão...) e o placar de todos. O programa consulta essa API a cada segundo.
- **Scout**: a API web da Riot (Account-V1, League-V4 e Match-V5) devolve elo e histórico a partir do Riot ID de cada jogador.
- **Seleção de campeões**: o cliente do LoL abre uma API local; a porta e a senha ficam no arquivo `lockfile` da pasta do jogo (`C:\Riot Games\League of Legends`, ou defina `LOL_PASTA`). O coach lê `/lol-gameflow/v1/gameflow-phase` e `/lol-champ-select/v1/session`. Os nomes e o tipo de dano dos campeões vêm do [Data Dragon](https://developer.riotgames.com/docs/lol#data-dragon) (público, sem chave).
- **Análise**: durante a partida o módulo `analise` guarda o CS aos 10 minutos (seu e do oponente da mesma posição) e cada morte sua (quem matou, se o jungler inimigo participou). No fim, `src/analise.js` (função pura) transforma isso em números e dicas.
- **Voz**: um processo do PowerShell fica aberto e fala as frases em fila.

## Testes

```bash
npm test
```

Usam só o test runner do próprio Node (`node:test`), sem dependências: a análise, a seleção de campeões, o lockfile, o monitor da seleção, os módulos e uma partida simulada de ponta a ponta. O GitHub Actions roda tudo no Linux e no Windows a cada push.

## Limitações (importante)

- **Gank não é visão do mapa.** A API oficial não informa onde os inimigos estão. Os avisos de gank são deduzidos dos eventos: o jungler matou ou ajudou a matar alguém, pegou um objetivo ou morreu. Ler a tela ou o minimapa daria mais informação, mas pode violar as políticas da Riot e chamar a atenção do Vanguard. Por isso o projeto não faz isso.
- O nome do evento das Vastilarvas (`HordeKill`) não está bem documentado. Se os avisos delas não aparecerem num jogo real, veja os eventos em `https://127.0.0.1:2999/liveclientdata/eventdata` durante a partida.
- A posição (`position`) nem sempre vem preenchida em partidas normais. Nesse caso, o jungler é identificado pelo Smite.

## Antes de vender ou distribuir

- Leia as políticas em <https://developer.riotgames.com/policies/general> e registre o app na Riot para ter uma chave de produção.
- **Não coloque sua chave dentro do app** que vai para os usuários. Quem distribui precisa de um servidor próprio que faz as chamadas à Riot.
- Use nome, logo e textos próprios.

## Estrutura

```
app/
  main.js         processo principal do app (janela, configuração, histórico)
  preload.js      ponte segura entre a janela e o coach
  ui/             tela do app (HTML, CSS e JS puros)
src/
  coach.js        o coach em si: detecta partida e distribui eventos
  analise.js      análise pós-partida (números e dicas)
  selecao.js      análise da seleção de campeões
  monitorSelecao.js  acompanha a seleção pelo cliente e fala as dicas
  lcu.js          acesso à API do cliente do LoL (lockfile)
  campeoes.js     nomes e tipo de dano dos campeões (Data Dragon)
  index.js        versão de terminal
  contexto.js     jogadores, seu time, helpers e fala
  liveClient.js   acesso à API local do jogo
  riotApi.js      acesso à API web da Riot (scout)
  voz.js          voz do Windows
  falas.js        todas as frases (tryhard e fun)
  config.js       configuração
  modulos/        objetivos, abates, jungle, scout, analise
app/overlay/      janela transparente com os timers
tools/
  simulador.js    partida falsa para testes
  simulador-selecao.js  seleção de campeões falsa
tests/            testes (node:test)
```

Para criar um módulo novo, exporte uma função que recebe `ctx` e devolve `{ onEvento(ev), onTick(tempo), onJogadores() }`, registre o módulo em `src/coach.js` e acrescente o módulo na lista `MODULOS` de `app/ui/app.js`.

## Próximos passos

- Análise mais funda com a Match-V5 Timeline (ouro e experiência minuto a minuto)
- Sugestão de runas na seleção de campeões
- Voz mais natural (TTS em nuvem ou frases gravadas)
