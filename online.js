(() => {
  const $ = selector => document.querySelector(selector);
  const saved = key => { try { return localStorage.getItem(key) || ""; } catch { return ""; } };
  const profile = (() => { try { return JSON.parse(localStorage.getItem("blobBrawlPlayer") || "{}"); } catch { return {}; } })();
  let color = /^#[0-9a-f]{6}$/i.test(profile.color || "") ? profile.color : "#5df2d0";
  let socket = null, queueSocket = null, room = "", playerId = "", hostId = "", players = new Map(), ready = false, pingTimer = 0;
  const nameInput = $("#player-name"), serverInput = $("#server-url");
  nameInput.value = (profile.name || saved("blobBrawlOnlineName") || "BLOB PLAYER").slice(0,16);
  serverInput.value = saved("blobBrawlServer");
  document.querySelectorAll("[data-color]").forEach(button => {
    button.style.setProperty("--swatch", button.dataset.color);
    button.classList.toggle("selected", button.dataset.color === color);
    button.addEventListener("click", () => {
      color = button.dataset.color;
      try {
        localStorage.setItem("blobBrawlOnlineColor", color);
        const savedProfile = JSON.parse(localStorage.getItem("blobBrawlPlayer") || "{}");
        savedProfile.color = color;
        localStorage.setItem("blobBrawlPlayer", JSON.stringify(savedProfile));
      } catch {}
      document.querySelectorAll("[data-color]").forEach(item => item.classList.toggle("selected", item === button));
    });
  });
  const setStatus = (message, online) => {
    $("#connection").classList.toggle("online", !!online);
    $("#connection span").textContent = message;
  };
  const feedback = message => { $("#feedback").textContent = message; };
  const baseUrl = () => serverInput.value.trim().replace(/\/$/, "");
  const validServer = () => /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(baseUrl()) && !baseUrl().includes("YOUR-WORKER");
  const cleanName = () => nameInput.value.replace(/[<>]/g, "").trim().slice(0,16) || "BLOB PLAYER";
  const send = data => { if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data)); };
  function renderPlayers() {
    const list = $("#player-list");
    $("#player-count").textContent = players.size + " / 16";
    if (!players.size) {
      list.innerHTML = '<div class="empty"><span>✦</span><b>Your party starts here</b><small>Create a room or join a friend.</small></div>';
      return;
    }
    list.innerHTML = Array.from(players.values()).map(player =>
      '<div class="player"><span class="avatar" style="--blob:' + player.color + '"></span><span style="min-width:0"><b>' + escapeText(player.name) + (player.id === playerId ? " (YOU)" : "") + '</b><small>' + (player.ready ? "READY" : "NOT READY") + '</small></span><span class="status">' + (player.ready ? "✓" : "…") + '</span></div>'
    ).join("");
    const readyCount = Array.from(players.values()).filter(player => player.ready).length;
    $("#ready-status").textContent = readyCount + " / " + players.size + " ready";
    $("#start-race").disabled = !(playerId && playerId === hostId && players.size >= 2 && readyCount === players.size);
  }
  function escapeText(value) {
    return String(value).replace(/[&<>"']/g, character => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[character]));
  }
  function closeRoom() {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = 0;
    if (socket) { socket.onclose = null; socket.close(); }
    socket = null; room = ""; playerId = ""; hostId = ""; players.clear(); ready = false;
    $("#room-title").textContent = "NO ROOM YET";
    $("#room-code-display").textContent = "------";
    $("#copy-code").disabled = true; $("#leave-room").disabled = true; $("#ready-button").disabled = true;
    $("#ready-button").textContent = "MARK READY"; $("#start-race").disabled = true;
    renderPlayers();
  }
  function connect(code, autoReady = false) {
    closeRoom();
    const url = baseUrl().replace(/^https:/, "wss:") + "/room/" + code + "?name=" + encodeURIComponent(cleanName()) + "&color=" + encodeURIComponent(color);
    room = code;
    feedback("Connecting to room " + code + "…");
    try { socket = new WebSocket(url); } catch { room = ""; feedback("Could not open a connection. Check the server URL."); return; }
    socket.onopen = () => {
      setStatus("CONNECTED TO MULTIPLAYER", true);
      $("#room-title").textContent = "ROOM " + code;
      $("#room-code-display").textContent = code;
      $("#copy-code").disabled = false; $("#leave-room").disabled = false; $("#ready-button").disabled = false;
      feedback("Connected! Share the room code with friends.");
      pingTimer = setInterval(() => send({ type:"ping", at:Date.now() }), 12000);
    };
    socket.onmessage = event => {
      let message; try { message = JSON.parse(event.data); } catch { return; }
      if (message.type === "welcome") {
        playerId = message.id; hostId = message.hostId || message.id;
        (message.players || []).forEach(player => players.set(player.id, player));
        if (autoReady) {
          ready = true;
          send({ type:"ready", ready:true });
          const localPlayer = players.get(playerId);
          if (localPlayer) localPlayer.ready = true;
          $("#ready-button").textContent = "CANCEL READY";
          feedback("Matched! You're ready. Waiting for the race host…");
        }
        renderPlayers();
      } else if (message.type === "player-joined" || message.type === "player-updated") {
        players.set(message.player.id, message.player); renderPlayers();
      } else if (message.type === "player-left") {
        players.delete(message.id);
        hostId = message.hostId || hostId;
        renderPlayers();
      } else if (message.type === "lobby-status") { hostId = message.hostId || hostId; $("#ready-status").textContent = message.ready + " / " + message.total + " ready"; renderPlayers();
      } else if (message.type === "race-start") { feedback("Race starting! Loading the course…"); location.href = "./game.html?level=neon-run&room=" + encodeURIComponent(room);
      } else if (message.type === "error") feedback(message.message || "Room error.");
    };
    socket.onerror = () => feedback("Connection error. Check the Worker URL and try again.");
    socket.onclose = () => {
      if (room) feedback("Disconnected from the room. You can reconnect with the code.");
      setStatus("NOT CONNECTED", false);
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = 0;
    };
  }
  async function createRoom() {
    if (!validServer()) { feedback("Add your deployed Worker URL below first."); serverInput.focus(); return; }
    $("#create-room").disabled = true;
    try {
      const response = await fetch(baseUrl() + "/api/rooms", { method:"POST" });
      if (!response.ok) throw new Error("Server returned " + response.status);
      const data = await response.json();
      if (!/^[A-Z0-9]{6}$/.test(data.code || "")) throw new Error("Invalid room code received.");
      connect(data.code);
    } catch (error) { feedback("Could not create a room: " + error.message); }
    finally { $("#create-room").disabled = false; }
  }
  function joinRoom() {
    if (!validServer()) { feedback("Add your deployed Worker URL below first."); serverInput.focus(); return; }
    const code = $("#room-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^[A-Z0-9]{6}$/.test(code)) { feedback("Enter a valid 6-character room code."); return; }
    connect(code);
  }

  function quickPlay() {
    if (!validServer()) { feedback("Add your deployed Worker URL below first."); serverInput.focus(); return; }
    if (queueSocket) { queueSocket.close(); queueSocket=null; $("#quick-play").textContent="⚡ QUICK PLAY — FIND PLAYERS"; feedback("Matchmaking cancelled."); return; }
    $("#quick-play").disabled=true;
    const url=baseUrl().replace(/^https:/,"wss:")+"/matchmaking?name="+encodeURIComponent(cleanName())+"&color="+encodeURIComponent(color);
    try { queueSocket=new WebSocket(url); } catch { $("#quick-play").disabled=false; feedback("Could not join matchmaking."); return; }
    queueSocket.onopen=()=>{ $("#quick-play").disabled=false; $("#quick-play").textContent="CANCEL MATCHMAKING"; feedback("Searching for players… Keep this page open."); };
    queueSocket.onmessage=event=>{
      let message; try { message=JSON.parse(event.data); } catch { return; }
      if(message.type==="queue-status") feedback("Searching for players… "+message.total+" player(s) in the global queue.");
      if(message.type==="match-found") {
        const code=message.code; queueSocket=null;
        $("#quick-play").textContent="⚡ QUICK PLAY — FIND PLAYERS";
        feedback("Match found! Joining your race…"); connect(code,true);
      }
    };
    queueSocket.onerror=()=>feedback("Matchmaking connection failed. Check the Worker deployment.");
    queueSocket.onclose=()=>{ if(queueSocket) { queueSocket=null; $("#quick-play").disabled=false; $("#quick-play").textContent="⚡ QUICK PLAY — FIND PLAYERS"; } };
  }

  $("#quick-play").addEventListener("click", quickPlay);
  $("#create-room").addEventListener("click", createRoom);
  $("#join-room").addEventListener("click", joinRoom);
  $("#room-code").addEventListener("input", event => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0,6); });
  $("#leave-room").addEventListener("click", () => { closeRoom(); feedback("You left the room."); setStatus("NOT CONNECTED", false); });
  $("#start-race").addEventListener("click", () => { if (!$("#start-race").disabled) { send({ type:"start-race" }); feedback("Starting the race for everyone…"); } });
  $("#ready-button").addEventListener("click", () => {
    ready = !ready; send({ type:"ready", ready });
    $("#ready-button").textContent = ready ? "CANCEL READY" : "MARK READY";
  });
  $("#copy-code").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(room); feedback("Room code copied!"); }
    catch { feedback("Your room code is " + room + ". Copy it manually."); }
  });
  serverInput.addEventListener("change", () => {
    try { localStorage.setItem("blobBrawlServer", baseUrl()); } catch {}
    checkServer();
  });
  nameInput.addEventListener("change", () => {
    try { localStorage.setItem("blobBrawlOnlineName", cleanName()); } catch {}
  });
  async function checkServer() {
    if (!validServer()) { setStatus("SERVER URL NEEDED — NOT CONNECTED", false); return; }
    try {
      const response = await fetch(baseUrl() + "/api/health");
      if (!response.ok) throw new Error("offline");
      const data = await response.json();
      setStatus(data.service + " READY · " + data.maxPlayers + " PLAYER ROOMS", true);
    } catch { setStatus("SERVER UNREACHABLE — CHECK URL", false); }
  }
  checkServer();
})();