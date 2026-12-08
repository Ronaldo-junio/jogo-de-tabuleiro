// Relay do Jogo de Tabuleiro — servidor WebSocket simples (só repassa mensagens).
//
// Como funciona:
//  - Um jogador cria uma sala e recebe um código de 4 letras.
//  - O outro entra com esse código. A sala tem no máximo 2 jogadores.
//  - O servidor NÃO conhece as regras do jogo: ele só entrega a mensagem
//    de um celular para o outro. Cada celular valida a jogada recebida com
//    as mesmas regras do jogo e aplica a mesma transição determinística,
//    por isso os dois tabuleiros ficam iguais.
//  - Se uma jogada chegar inválida, o celular pede o estado completo.
//  - Se um jogador cair e voltar, ele entra de novo com o mesmo código
//    (mensagem "rejoin") e pede o estado atual.
//
// Para rodar:
//    npm install
//    node server.js            (usa a porta da variável PORT, ou 3001)
//
// Para deixar na internet (grátis, Render — mesmo serviço do site da loja):
//    1. Suba esta pasta para um repositório no GitHub.
//    2. No Render, crie um "Web Service" (Free) apontando para o repositório,
//       Build Command: npm install | Start Command: node server.js.
//    3. Copie a URL do serviço (https://....onrender.com) e use-a no jogo
//       como wss://....onrender.com (troque https por wss).
//    4. No app, no campo "Endereço do servidor", cole essa URL wss://.

const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3001;
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ"; // sem I, L, O, 0, 1 para não confundir
const MAX_ROOMS = 500;

const rooms = new Map(); // code -> { players: [ws, ws] }

function newCode() {
  for (let i = 0; i < 20; i++) {
    let c = "";
    for (let j = 0; j < 4; j++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
}

function otherPlayer(room, ws) {
  return room.players.find((p) => p !== ws && p.readyState === 1);
}

function send(ws, obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function cleanup(code) {
  const room = rooms.get(code);
  if (!room) return;
  room.players = room.players.filter((p) => p.readyState === 1);
  if (room.players.length === 0) rooms.delete(code);
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("Jogo de Tabuleiro — relay online. Conecte-se por WebSocket.\n");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (ws) => {
  ws.roomCode = null;

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === "create") {
      if (rooms.size >= MAX_ROOMS) return send(ws, { type: "error", message: "Servidor cheio. Tente de novo." });
      const code = newCode();
      if (!code) return send(ws, { type: "error", message: "Não consegui criar a sala. Tente de novo." });
      rooms.set(code, { players: [ws] });
      ws.roomCode = code;
      send(ws, { type: "created", code });
      return;
    }

    if (msg.type === "join" || msg.type === "rejoin") {
      const code = String(msg.code || "").toUpperCase();
      const room = rooms.get(code);
      if (!room) return send(ws, { type: "error", message: "Sala " + code + " não encontrada. Confira o código." });
      if (room.players.length >= 2 && !room.players.includes(ws)) {
        return send(ws, { type: "error", message: "A sala " + code + " já está cheia." });
      }
      if (!room.players.includes(ws)) room.players.push(ws);
      ws.roomCode = code;
      if (msg.type === "join") {
        send(ws, { type: "joined", code });
        send(otherPlayer(room, ws), { type: "opponent-joined" });
      } else {
        send(ws, { type: "joined", code });
        send(otherPlayer(room, ws), { type: "opponent-joined" });
      }
      return;
    }

    // Mensagens de jogo: repassar para o outro jogador da sala.
    if (["action", "state", "state-request"].includes(msg.type)) {
      const room = rooms.get(ws.roomCode);
      if (!room) return;
      send(otherPlayer(room, ws), msg);
      return;
    }
  });

  ws.on("close", () => {
    const code = ws.roomCode;
    if (!code) return;
    const room = rooms.get(code);
    if (room) {
      send(otherPlayer(room, ws), { type: "opponent-left" });
      cleanup(code);
    }
  });
});

server.listen(PORT, () => {
  console.log("Relay do Jogo de Tabuleiro ouvindo na porta " + PORT);
});
