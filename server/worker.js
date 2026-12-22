export class LobbyRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.players = new Map();
    this.sockets = new Map();
    this.hostId = null;
    this.raceStartAt = 0;
    this.finishers = [];
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("WebSocket upgrade required", { status: 426 });
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const socket = pair[1];
    socket.accept();

    const name = this.cleanName(url.searchParams.get("name"));
    const color = this.cleanColor(url.searchParams.get("color"));
    if (this.players.size >= 16) {
      socket.send(JSON.stringify({ type: "error", message: "This room is full (16 players)." }));
      socket.close(1008, "Room full");
      return new Response(null, { status: 101, webSocket: client });
    }

    const id = crypto.randomUUID();
    const player = { id, name, color, ready: false, x: 0, y: 0, z: 0, updatedAt: Date.now(), lastStateAt: 0 };
    this.players.set(id, player);
    this.sockets.set(socket, id);
    if (!this.hostId) this.hostId = id;
    socket.send(JSON.stringify({ type: "welcome", id, hostId: this.hostId, raceStartAt: this.raceStartAt, finishers: this.finishers, room: url.pathname.split("/").pop(), players: Array.from(this.players.values()) }));
    this.broadcast({ type: "player-joined", player });
    socket.addEventListener("message", event => this.onMessage(socket, event.data));
    socket.addEventListener("close", () => this.remove(socket));
    socket.addEventListener("error", () => this.remove(socket));
    return new Response(null, { status: 101, webSocket: client });
  }

  cleanName(value) {
    return String(value || "BLOB PLAYER").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 16) || "BLOB PLAYER";
  }
  cleanColor(value) {
    return /^#[0-9a-f]{6}$/i.test(value || "") ? value : "#5df2d0";
  }
  onMessage(socket, raw) {
    const id = this.sockets.get(socket);
    const current = this.players.get(id);
    if (!current || typeof raw !== "string" || raw.length > 1200) return;
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    if (message.type === "ready") {
      current.ready = message.ready === true;
      this.broadcast({ type: "player-updated", player: current });
      this.broadcast({ type: "lobby-status", ready: Array.from(this.players.values()).filter(p => p.ready).length, total: this.players.size, hostId: this.hostId });
      return;
    }
    if (message.type === "state") {
      // Keep snapshots near the client rate and prevent one tab flooding a room.
      const now = Date.now();
      if (now - current.lastStateAt < 50) return;
      const n = value => Number.isFinite(value) ? Math.max(-500, Math.min(500, value)) : 0;
      current.x = n(message.x);
      current.y = n(message.y);
      current.z = n(message.z);
      current.lastStateAt = now;
      current.updatedAt = now;
      this.broadcast({ type: "player-state", id, x: current.x, y: current.y, z: current.z, updatedAt: current.updatedAt }, socket);
      return;
    }
    if (message.type === "start-race" && id === this.hostId && this.players.size >= 2 && Array.from(this.players.values()).every(p => p.ready)) {
      this.raceStartAt = Date.now() + 7000;
      this.finishers = [];
      this.broadcast({ type: "race-start", startAt: this.raceStartAt });
      return;
    }
    if (message.type === "finished" && this.raceStartAt && Date.now() >= this.raceStartAt &&
        Number.isFinite(message.time) && message.time >= 0 && message.time <= 3600 &&
        !this.finishers.some(p => p.id === id)) {
      const result = { id, name: current.name, place: this.finishers.length + 1, time: message.time };
      this.finishers.push(result);
      this.broadcast({ type: "player-finished", result, total: this.players.size });
      return;
    }
    if (message.type === "ping") socket.send(JSON.stringify({ type: "pong", at: message.at }));
  }
  remove(socket) {
    const id = this.sockets.get(socket);
    if (!id) return;
    const player = this.players.get(id);
    this.sockets.delete(socket);
    this.players.delete(id);
    if (id === this.hostId) this.hostId = this.players.keys().next().value || null;
    this.broadcast({ type: "player-left", id, name: player && player.name, hostId: this.hostId });
  }
  broadcast(message, except) {
    const payload = JSON.stringify(message);
    for (const socket of this.sockets.keys()) {
      if (socket === except) continue;
      try { socket.send(payload); } catch { this.remove(socket); }
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }
    if (url.pathname === "/matchmaking" && request.headers.get("Upgrade") === "websocket") {
      const queue = env.MATCHMAKER.get(env.MATCHMAKER.idFromName("global-queue"));
      return queue.fetch(request);
    }
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, service: "BLOB BRAWL LOBBIES", maxPlayers: 16 }, { headers: corsHeaders() });
    }
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      const code = randomCode();
      return Response.json({ code, maxPlayers: 16 }, { headers: corsHeaders() });
    }
    const match = url.pathname.match(/^\/room\/([A-Z0-9]{6})$/i);
    if (match) {
      const id = match[1].toUpperCase();
      const stub = env.LOBBIES.get(env.LOBBIES.idFromName(id));
      return stub.fetch(request);
    }
    return new Response("BLOB BRAWL multiplayer server", { status: 200, headers: corsHeaders() });
  }
};

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => chars[byte % chars.length]).join("");
}
function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store"
  };
}


export class Matchmaker {
  constructor(ctx, env) { this.ctx=ctx; this.env=env; this.queue=new Map(); }
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket upgrade required",{status:426});
    const pair=new WebSocketPair(), client=pair[0], socket=pair[1]; socket.accept();
    const url=new URL(request.url);
    const name=String(url.searchParams.get("name")||"BLOB PLAYER").replace(/[<>\u0000-\u001f]/g,"").trim().slice(0,16)||"BLOB PLAYER";
    const raw=url.searchParams.get("color")||"", color=/^#[0-9a-f]{6}$/i.test(raw)?raw:"#5df2d0";
    this.queue.set(socket,{name,color});
    socket.send(JSON.stringify({type:"queue-joined"}));
    this.broadcast();
    socket.addEventListener("close",()=>this.remove(socket));
    socket.addEventListener("error",()=>this.remove(socket));
    await this.ctx.storage.setAlarm(Date.now()+10000);
    return new Response(null,{status:101,webSocket:client});
  }
  broadcast() {
    const total=this.queue.size;
    for(const socket of this.queue.keys()) try { socket.send(JSON.stringify({type:"queue-status",total})); } catch { this.remove(socket); }
  }
  remove(socket) { if(this.queue.delete(socket)) this.broadcast(); }
  async alarm() {
    const group=Array.from(this.queue.entries()).slice(0,16);
    if(group.length<2) { if(group.length) await this.ctx.storage.setAlarm(Date.now()+10000); return; }
    const code=randomCode();
    for(const [socket] of group) {
      this.queue.delete(socket);
      try { socket.send(JSON.stringify({type:"match-found",code})); socket.close(1000,"Match found"); } catch {}
    }
    this.broadcast();
    if(this.queue.size) await this.ctx.storage.setAlarm(Date.now()+10000);
  }
}
