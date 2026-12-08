// Teste do modo online: dois "celulares" simulados jogam uma partida inteira
// pelo relay (criar sala + entrar com código + trocar jogadas) e conferem
// que os dois tabuleiros ficam idênticos a cada turno.
// Uso: npm test   (com o servidor rodando: node server.js em outro terminal,
//      ou defina RELAY_URL=ws://localhost:3001)
const fs = require("fs");
const vm = require("vm");
const WebSocket = require("ws");

const RELAY = process.env.RELAY_URL || "ws://localhost:3001";

// Motor do jogo extraído do www/index.html (script 1) — mesmas regras do app.
const html = fs.readFileSync("../www/index.html", "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(scripts[0], ctx);
// Transição determinística humano x humano — igual à applyTurn() do app.
vm.runInContext(
  `function applyTurn(S, cur, action){
     applyAction(S, cur, action); checkWinner(S);
     if(!S.winner){ const next=other(cur); const gain=incomeOf(S,next); S.money[next]+=gain;
       S.log.push((next==="player"?"Azul":"Vermelho")+" recebeu $"+gain+" de renda.");
       cur=next; if(next==="player") S.turnCount+=1; checkWinner(S); }
     trimLog(S); return cur;
   }`,
  ctx
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const A = { S: ctx.initialState(), cur: "player", side: "player" };
  const B = { S: ctx.initialState(), cur: "player", side: "nina" };
  let code = null;
  let turns = 0;
  const MAX_TURNS = 40;

  const wsA = new WebSocket(RELAY);
  const wsB = new WebSocket(RELAY);
  await Promise.all([
    new Promise((r) => wsA.on("open", r)),
    new Promise((r) => wsB.on("open", r)),
  ]);
  console.log("dois clientes conectados ao relay");

  wsA.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.type === "created") { code = m.code; console.log("sala criada:", code); wsB.send(JSON.stringify({ type: "join", code })); }
    if (m.type === "opponent-joined") console.log("adversário entrou na sala");
    if (m.type === "action") { A.cur = ctx.applyTurn(A.S, A.cur, m.action); checkSync(); }
    if (m.type === "state-request") wsA.send(JSON.stringify({ type: "state", state: A.S, currentSide: A.cur }));
  });
  wsB.on("message", (raw) => {
    const m = JSON.parse(raw);
    if (m.type === "joined") { console.log("cliente B entrou como vermelho"); wsB.send(JSON.stringify({ type: "state-request" })); }
    if (m.type === "action") { B.cur = ctx.applyTurn(B.S, B.cur, m.action); checkSync(); }
    if (m.type === "state") { B.S = m.state; B.cur = m.currentSide; checkSync(); }
    if (m.type === "state-request") wsB.send(JSON.stringify({ type: "state", state: B.S, currentSide: B.cur }));
  });

  function statesEqual() {
    return JSON.stringify(A.S) === JSON.stringify(B.S) && A.cur === B.cur;
  }
  function checkSync() {
    if (!statesEqual()) {
      console.error("DESSINCRONIZOU no turno", turns);
      console.error("A:", JSON.stringify(A.S).slice(0, 400));
      console.error("B:", JSON.stringify(B.S).slice(0, 400));
      process.exit(1);
    }
  }

  wsA.send(JSON.stringify({ type: "create" }));
  await sleep(500);
  if (!code) { console.error("não recebeu o código da sala"); process.exit(1); }

  // Partida: quem tem a vez joga uma ação legal aleatória e envia.
  while (!A.S.winner && turns < MAX_TURNS) {
    const me = A.cur === "player" ? A : B;
    const ws = A.cur === "player" ? wsA : wsB;
    const legal = ctx.legalActions(me.S, A.cur).filter((a) => a.kind !== "pass");
    const action = legal[Math.floor(Math.random() * legal.length)];
    me.cur = ctx.applyTurn(me.S, me.cur, action);
    ws.send(JSON.stringify({ type: "action", action }));
    turns++;
    await sleep(120);
    checkSync();
  }
  console.log(`partida simulada: ${turns} turnos, vencedor: ${A.S.winner || "nenhum (limite)"}, estados iguais: ${statesEqual()}`);
  console.log("ONLINE_OK");
  wsA.close(); wsB.close();
  process.exit(0);
}

main().catch((e) => { console.error("TESTE FALHOU:", e); process.exit(1); });
