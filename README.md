# Jogo de Tabuleiro

Jogo de tabuleiro 8x8 com terra e água, barcos, pontes, barreiras, fábricas,
dinheiro e um rei com coroa dourada — para jogar no Android, no navegador ou
online com outra pessoa.

## Modos de jogo

1. **Contra a Nina** — a Nina joga sozinha, com IA. Na tela inicial você
   escolhe a dificuldade: **Fácil** (ela joga no aleatório e erra bastante),
   **Médio** (a IA de sempre) ou **Difícil** (ela caça o seu rei, captura
   peças e compra fábricas).
2. **Local, 2 jogadores no mesmo celular** — azul (Jogador 1) x vermelho
   (Jogador 2), revezando os turnos no mesmo aparelho.
3. **Online, cada um no seu celular** — direto, sem digitar endereço de
   servidor: um jogador toca em "Criar sala" e recebe um código de 4 letras;
   o outro digita o código e toca em "Entrar". As jogadas vão direto de um
   celular para o outro (WebRTC, pela nuvem pública gratuita do PeerJS).
   Precisa de internet nos dois celulares.

## Record

Na tela inicial tem o painel **🏆 Record**, salvo no aparelho: vitórias e
derrotas contra a Nina separadas por dificuldade (Fácil / Médio / Difícil),
melhor sequência de vitórias contra a Nina, vitórias no modo local
(Jogador 1 x Jogador 2), vitórias e derrotas no online e total de partidas.
O recorde é atualizado sozinho quando a partida termina, e aparece também na
tela de vitória. O botão "Zerar recorde" apaga tudo (pede confirmação).

## Regras

- Tabuleiro 8x8. As linhas do meio (3 e 4) são o rio; o resto é terra.
- Cada turno vale **uma** ação: mover, embarcar, navegar, desembarcar,
  comprar ou passar a vez.
- A peça anda 1 casa, só para cima, baixo, esquerda ou direita, nunca na
  diagonal. Capturar é ocupar a casa da peça inimiga.
- **Barco ($40):** anda 1 casa por turno na água. Embarcar conta como o turno.
- **Ponte ($25):** sobre a água, vira caminho a pé e porto. O barco passa
  **por baixo** da ponte, pulando para a casa seguinte.
- **Barreira ($15):** bloqueia a passagem numa casa de terra vazia.
- **Fábrica ($50):** +$15 de renda por turno. Renda base: $10 por turno.
- **Peça nova ($30):** nasce no seu território (suas três fileiras).
- Cada lado tem um **rei** (peça com a coroa dourada): ele anda, embarca e
  captura como peça comum, mas **não pode ser comprado**. Quem capturar o rei
  adversário vence na hora. A partida também acaba quando todas as peças de
  um lado são destruídas, não importa o dinheiro em caixa.
- A partida é salva automaticamente no aparelho: pode fechar e voltar depois
  que o jogo continua de onde parou.

## Como instalar o APK

O APK não fica neste repositório (o arquivo binário não é versionado aqui):
ele é gerado com o script `build-apk.sh` (veja abaixo). Com o APK em mãos:

1. Passe o arquivo `JogoDeTabuleiro.apk` para o celular (WhatsApp, cabo USB,
   Google Drive etc.).
2. No celular, toque no arquivo para instalar.
3. O Android vai avisar que é um app de "origem desconhecida" — é normal:
   este APK é de depuração (debug), não veio da Play Store. Toque em
   "Permitir desta fonte" / "Instalar mesmo assim".
4. Abra o app "Jogo de Tabuleiro" e escolha o modo de jogo.

Também dá para jogar sem instalar nada: abra `www/index.html` no navegador
do computador ou do celular.

## Como reconstruir o APK

```bash
bash build-apk.sh
```

O script faz build manual, sem Gradle (o Gradle não funciona na VM onde o
APK foi criado pela primeira vez, porque a comunicação do daemon via TCP
loopback é bloqueada pelo sandbox). Requer:

- JDK 17 em `~/workspace/jdk17`
- Android SDK em `~/workspace/android-sdk` (platforms android-35,
  build-tools 35.0.0, platform-tools)

O script sincroniza `www/index.html` para dentro do app, restaura os ícones
do lançador a partir de `native/icons-b64/` (os PNGs estão guardados em
base64 porque o push pelo conector do GitHub só aceita arquivos de texto),
compila com `javac` + `d8` + `aapt2`, alinha com `zipalign`, assina com a
chave de depuração (`native/debug.keystore`, gerada na primeira build) e
verifica com `apksigner verify`. O APK gerado vai para
`native/build/JogoDeTabuleiro.apk`.

Detalhes técnicos: pacote `com.ronaldo.jogodetabuleiro`, app nativo mínimo
(WebView) com o jogo embutido, sem Capacitor/AndroidX — por isso o APK é bem
leve (~25 KB). Alvo: Android 5.0+ (minSdk 23), compilado com SDK 35, JDK
Temurin 17. Versão debug, assinada com chave de depuração (não é assinatura
de publicação da Play Store).

## Modo online — direto, sem servidor próprio (a partir da v1.1)

O online usa a nuvem pública gratuita do PeerJS (0.peerjs.com) só para os
dois celulares se encontrarem, e depois as jogadas vão direto de um celular
para o outro (WebRTC). Não precisa digitar endereço de servidor e não
precisa colocar o relay no ar. A biblioteca PeerJS 1.5.4 vai embutida no
próprio aplicativo, então o jogo continua funcionando offline nos outros
modos. Na primeira conexão pode demorar alguns segundos.

Como jogar online: um jogador toca em "Criar sala" e passa o código de 4
letras para o outro, que digita o código e toca em "Entrar". Pronto.

O servidor "relay" antigo (`relay/server.js`, Node + `ws`) continua guardado
neste repositório para uso futuro, mas **não é mais necessário** para jogar
online. O `render.yaml` também continua aqui, caso um dia queiram voltar a
usar o relay próprio. Para testar o relay localmente:
`cd relay && npm install && npm test` (dois jogadores simulados jogando 40
turnos pelo relay).

## Arquivos

- `www/index.html` — o jogo completo num único arquivo (o app Android
  embute este mesmo arquivo).
- `native/` — projeto Android mínimo (WebView): `AndroidManifest.xml`,
  `src/.../MainActivity.java`, `assets/index.html`, `res/` e os ícones em
  `icons-b64/`.
- `relay/server.js`, `relay/package.json` — servidor do modo online.
- `relay/test-protocol.js` — teste automático do modo online.
- `build-apk.sh` — script de reconstrução do APK.
- `render.yaml` — Blueprint do Render para o relay.
- `LEIA-ME.txt` — instruções de instalação e do modo online em português.
