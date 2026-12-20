import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"]
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  // The account screen must validate locally and clearly avoid pretending auth is connected.
  await page.goto("http://127.0.0.1:4173/index.html", { waitUntil: "domcontentloaded" });
  await page.locator("#signup-tab").click();
  if (!(await page.locator("#confirm-wrap").isVisible())) throw new Error("Sign-up did not reveal password confirmation.");
  await page.locator("#username").fill("CI PLAYER");
  await page.locator("#password").fill("test-password-123");
  await page.locator("#confirm-password").fill("different-password");
  await page.locator("#submit-auth").click();
  if (!(await page.locator("#auth-feedback").innerText()).includes("passwords don't match")) {
    throw new Error("Sign-up did not catch mismatched passwords.");
  }
  await page.locator("#confirm-password").fill("test-password-123");
  await page.locator("#submit-auth").click();
  if (!(await page.locator("#auth-feedback").innerText()).includes("Account services aren't connected yet")) {
    throw new Error("The account page does not clearly report that authentication is unavailable.");
  }
  await page.locator(".guest-button").click();
  await page.waitForURL(/main-menu\.html/);

  // Player-built routes must extend and curve in world space, then play as real 3D paths.
  await page.goto("http://127.0.0.1:4173/level-editor.html", { waitUntil: "domcontentloaded" });
  await page.locator('[data-route="right"]').click();
  await page.locator('[data-route="left"]').click();
  const extendedGridCount = await page.locator("#course-grid .course-cell").count();
  if (extendedGridCount <= 30) throw new Error("Adding route sections did not extend the obstacle editor.");
  await page.locator("#course-grid .course-cell").first().click();
  await page.locator("#save-course").click();
  const builtRoute = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("blobBrawlCustomLevels") || "[]")[0];
    return saved && {
      id: saved.id,
      sectionCount: saved.routeSections?.length || 0,
      length: saved.routePoints?.reduce((sum, p, i, points) => i ? sum + Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z) : 0, 0) || 0,
      maxX: Math.max(...(saved.routePoints || []).map(p => p.x)),
      obstacleCount: saved.obstacles?.length || 0
    };
  });
  if (!builtRoute || builtRoute.sectionCount < 10 || builtRoute.length < 100 || builtRoute.maxX < 5 || builtRoute.obstacleCount !== 1) {
    throw new Error("The level editor did not save a longer curved route with its obstacle: " + JSON.stringify(builtRoute));
  }
  await page.goto("http://127.0.0.1:4173/game.html?custom=" + encodeURIComponent(builtRoute.id) + "&bot=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__BLOB_LEVEL_PROFILE, null, { timeout: 45000 });
  const customRouteProfile = await page.evaluate(() => window.__BLOB_LEVEL_PROFILE);
  if (customRouteProfile.customRouteLength < 70 || customRouteProfile.customRoutePointCount < 40 || customRouteProfile.customRouteMaxX < 5) {
    throw new Error("The game did not load the editor's full curved route: " + JSON.stringify(customRouteProfile));
  }

  // The hub should expose the full course catalogue and working help panel.
  await page.goto("http://127.0.0.1:4173/main-menu.html", { waitUntil: "domcontentloaded" });
  await page.locator('[data-panel="levels"]').first().click();
  await page.waitForSelector(".level-card");
  const levelCount = await page.locator(".level-card").count();
  if (levelCount !== 100) throw new Error(`Expected 100 level cards, found ${levelCount}.`);
  await page.locator("#hub-dialog-close").click();
  await page.locator("#how-to-play").click();
  if (!(await page.locator("#hub-dialog-content").innerText()).includes("Grab objectives")) {
    throw new Error("The help panel does not explain the grab action.");
  }

  // Exercise every main-hub panel and its core local interactions.
  await page.locator("#hub-dialog-close").click();
  await page.locator('[data-panel="locker"]').first().click();
  if (!(await page.locator("#hub-dialog-title").innerText()).includes("CUSTOMIZE YOUR BLOB")) {
    throw new Error("The locker panel did not open.");
  }
  await page.locator("#blob-name").fill("TEST BLOB");
  await page.locator('[data-blob-color="#ff79b8"]').click();
  if (!(await page.locator("#locker-preview-name").innerText()).includes("TEST BLOB")) {
    throw new Error("The locker name preview did not update.");
  }
  await page.locator("#save-blob-look").click();
  if (await page.locator("#hub-dialog").evaluate(el => el.open)) {
    throw new Error("Saving the locker look did not close the dialog.");
  }

  await page.locator('[data-panel="shop"]').click();
  await page.locator('[data-equip-color="#83a7ff"]').click();
  if (!(await page.locator("#shop-status").innerText()).includes("equipped")) {
    throw new Error("The style shop did not apply the selected blob color.");
  }
  await page.locator("#hub-dialog-close").click();

  await page.locator('[data-panel="settings"]').click();
  await page.locator("#button-shape").selectOption("pill");
  await page.locator("#button-style").selectOption("solid");
  await page.locator("#reduced-motion").check();
  const settingsState = await page.evaluate(() => ({
    shape: document.documentElement.dataset.buttonShape,
    finish: document.documentElement.dataset.buttonFinish,
    reducedMotion: document.documentElement.classList.contains("hub-reduced-motion")
  }));
  if (settingsState.shape !== "pill" || settingsState.finish !== "solid" || !settingsState.reducedMotion) {
    throw new Error("Menu settings did not apply their selected values.");
  }
  await page.locator("#hub-dialog-close").click();
  await page.reload();
  const persistedProfile = await page.evaluate(() => ({
    name: document.querySelector(".hub-profile b")?.textContent,
    color: getComputedStyle(document.documentElement).getPropertyValue("--blob-color").trim(),
    shape: document.documentElement.dataset.buttonShape,
    finish: document.documentElement.dataset.buttonFinish,
    reducedMotion: document.documentElement.classList.contains("hub-reduced-motion")
  }));
  if (persistedProfile.name !== "TEST BLOB" || persistedProfile.color.toLowerCase() !== "#83a7ff" ||
      persistedProfile.shape !== "pill" || persistedProfile.finish !== "solid" || !persistedProfile.reducedMotion) {
    throw new Error("Saved player appearance or menu settings did not persist after reloading the hub.");
  }

  await page.locator('[data-panel="party"]').click();
  const onlinePartyLink = page.locator('.hub-dialog-play[href="./online.html"]');
  if (!(await onlinePartyLink.isVisible())) {
    throw new Error("The party panel does not expose the Online Party page.");
  }
  await page.locator("#hub-dialog-close").click();

  // Build, save, and launch a custom course through the terrain + obstacle editor.
  await page.goto("http://127.0.0.1:4173/level-editor.html", { waitUntil: "domcontentloaded" });
  await page.locator("#level-name").fill("CI TEST COURSE");
  await page.locator("#obstacle-type").selectOption("spinner");
  await page.locator(".course-cell").nth(4).click();
  await page.locator("#starter-layout").click();
  const builtTerrain = await page.locator("#terrain-grid .terrain-cell.built").count();
  if (builtTerrain < 8) throw new Error("The starter terrain layout did not create enough build pieces.");
  await page.locator("#save-course").click();
  if (!(await page.locator("#creator-status").innerText()).includes("Saved")) {
    throw new Error("The level editor did not confirm saving the custom course.");
  }
  await Promise.all([
    page.waitForURL(/game\.html\?custom=/),
    page.locator("#preview-course").click()
  ]);
  await page.waitForSelector("#stage canvas", { timeout: 45000 });

  // Verify Three.js + Rapier, movement, and action inputs in a real browser.
  await page.goto("http://127.0.0.1:4173/game.html?level=neon-run", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#stage canvas", { timeout: 45000 });
  await page.waitForFunction(() => !!window.__BLOB_PHYSICS_PROFILE, null, { timeout: 45000 });
  const physicsProfile = await page.evaluate(() => window.__BLOB_PHYSICS_PROFILE);
  if (physicsProfile.model !== "accelerated-capsule-controller" || physicsProfile.groundAcceleration <= physicsProfile.airAcceleration || physicsProfile.collisionStumbleSeconds < 0.4) {
    throw new Error("Fall Guys-style movement / stumble physics profile is missing or invalid.");
  }
  await page.waitForFunction(
    () => /RAPIER|FALLBACK/.test(document.querySelector("#engine-status")?.textContent || ""),
    null,
    { timeout: 60000 }
  );
  await page.waitForTimeout(900);
  await page.keyboard.down("w");
  await page.waitForTimeout(900);
  await page.keyboard.up("w");
  for (const key of ["Space", "Shift", "KeyF", "KeyE"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(120);
  }

  const result = await page.evaluate(() => ({
    engine: document.querySelector("#engine-status")?.textContent || "",
    course: document.querySelector("#course-name")?.textContent || "",
    canvasWidth: document.querySelector("#stage canvas")?.width || 0,
    canvasHeight: document.querySelector("#stage canvas")?.height || 0,
    progress: document.querySelector("#progress-label")?.textContent || "0%",
    mobileGrabButton: !!document.querySelector("#touch-grab")
  }));

  if (!/RAPIER|FALLBACK/.test(result.engine)) throw new Error("Neither Rapier nor the playable fallback controller initialized.");
  if (!result.canvasWidth || !result.canvasHeight) throw new Error("Three.js did not create a rendered canvas.");
  if (Number.parseInt(result.progress, 10) <= 0) throw new Error("The player did not move when keyboard input was sent.");
  if (!result.mobileGrabButton) throw new Error("The mobile grab button is missing.");

  // Releasing movement must coast briefly, then damp momentum instead of freezing instantly.
  await page.goto("http://127.0.0.1:4173/game.html?level=neon-run&bot=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof window.__BLOB_BOT_PROBE === "function", null, { timeout: 45000 });
  await page.keyboard.down("w");
  await page.waitForTimeout(350);
  await page.keyboard.up("w");
  const releaseState = await page.evaluate(() => window.__BLOB_BOT_PROBE());
  await page.waitForTimeout(220);
  const coastState = await page.evaluate(() => window.__BLOB_BOT_PROBE());
  if (Math.abs(releaseState.vz) < 0.1 || Math.abs(coastState.vz) >= Math.abs(releaseState.vz)) {
    throw new Error("Movement momentum did not decay smoothly after releasing the forward key.");
  }
  if (Math.abs(coastState.z - releaseState.z) < 0.04) {
    throw new Error("Player position froze immediately after movement input was released.");
  }
  await page.keyboard.down("w");
  await page.waitForTimeout(100);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const blurState = await page.evaluate(() => window.__BLOB_BOT_PROBE());
  await page.keyboard.up("w");
  if (blurState.inputs.includes("KeyW")) {
    throw new Error("Movement input remained stuck after the game lost browser focus.");
  }

  // Lightweight AI playtester: read nearby hazards, choose the clearest lane, and jump on approach.
  await page.goto("http://127.0.0.1:4173/game.html?level=neon-run&bot=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof window.__BLOB_BOT_PROBE === "function", null, { timeout: 45000 });
  await page.keyboard.down("w");
  for (let tick = 0; tick < 35; tick++) {
    const snapshot = await page.evaluate(() => window.__BLOB_BOT_PROBE());
    const ahead = snapshot.hazards
      .map(h => ({ ...h, distance: snapshot.z - h.z }))
      .filter(h => h.distance > 0 && h.distance < 7);
    const lanes = [-3.6, 0, 3.6];
    const bestLane = lanes
      .map(lane => ({
        lane,
        score: ahead.reduce((score, h) => {
          const clearance = Math.abs(lane - h.x);
          return score - Math.max(0, 2.8 - clearance) * (1 + (7 - h.distance) * .18);
        }, 0)
      }))
      .sort((a, b) => b.score - a.score)[0]?.lane ?? 0;
    if (bestLane < snapshot.x - .65) {
      await page.keyboard.down("a"); await page.keyboard.up("d");
    } else if (bestLane > snapshot.x + .65) {
      await page.keyboard.down("d"); await page.keyboard.up("a");
    } else {
      await page.keyboard.up("a"); await page.keyboard.up("d");
    }
    if (ahead.some(h => h.distance < 2.5) && snapshot.grounded) {
      await page.keyboard.press("Space");
    }
    await page.waitForTimeout(120);
  }
  await page.keyboard.up("w");
  const botProgress = await page.evaluate(() => window.__BLOB_BOT_PROBE().progress);
  if (botProgress < 10) throw new Error("AI playtester failed to make meaningful forward progress: " + botProgress + "%.");

  // Representative courses must each build a different obstacle choreography.
  const courseProfiles = [];
  for (const level of ["candy-canyon", "lava-leap", "hexa-hop", "puzzle-passage", "final-floatdown"]) {
    await page.goto(`http://127.0.0.1:4173/game.html?level=${level}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__BLOB_LEVEL_PROFILE, null, { timeout: 45000 });
    courseProfiles.push(await page.evaluate(() => window.__BLOB_LEVEL_PROFILE));
  }
  const uniqueRecipes = new Set(courseProfiles.map(profile => profile.obstacleSignature));
  if (uniqueRecipes.size !== courseProfiles.length) {
    throw new Error("Different courses unexpectedly share an obstacle choreography.");
  }
  if (courseProfiles.some(profile => profile.obstacleCount < 5 || profile.obstacleCount > 10 || profile.recipeSource !== "authored")) {
    throw new Error("A designed course did not load its hand-authored obstacle choreography.");
  }

  // Hex survival and Data Streams must load as different game modes, not just themes.
  const specialProfiles = {};
  for (const level of ["hexagon-havoc", "hexa-hop", "block-party-bay", "neon-night-shift", "laser-lab", "rainbow-rallyway", "slime-slide", "slime-summit", "seesaw-skyway", "tilt-tideway", "wall-wave", "bubble-trouble", "cloud-hop", "cannon-cove", "jump-jam-junction", "springboard-springs", "conveyor-canyon", "conveyor-crossing", "sky-lift-summit", "tidal-elevators", "volcano-ascent"]) {
    await page.goto(`http://127.0.0.1:4173/game.html?level=${level}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__BLOB_LEVEL_PROFILE, null, { timeout: 45000 });
    specialProfiles[level] = await page.evaluate(() => window.__BLOB_LEVEL_PROFILE);
  }
  for (const level of ["hexagon-havoc", "hexa-hop", "block-party-bay"]) {
    if (specialProfiles[level].archetype !== "hex-survival" || specialProfiles[level].hexTileCount < 400) {
      throw new Error(`${level} did not build its disappearing hex tile floor.`);
    }
  }
  for (const level of ["neon-night-shift", "laser-lab", "rainbow-rallyway"]) {
    if (specialProfiles[level].archetype !== "data-streams" || specialProfiles[level].dataStreamGateCount !== 4) {
      throw new Error(`${level} did not build its moving data gates.`);
    }
  }


  const expectedArchetypes = {
    "slime-slide":"slime-climb","slime-summit":"slime-climb",
    "seesaw-skyway":"seesaw-scramble","tilt-tideway":"seesaw-scramble",
    "wall-wave":"roll-out-survival","bubble-trouble":"roll-out-survival",
    "cloud-hop":"tiptoe-trail","cannon-cove":"tiptoe-trail",
    "jump-jam-junction":"bounce-party","springboard-springs":"bounce-party",
    "conveyor-canyon":"conveyor-chaos","conveyor-crossing":"conveyor-chaos"
  };
  for (const [level, expected] of Object.entries(expectedArchetypes)) {
    if (specialProfiles[level]?.archetype !== expected) throw new Error(`${level} did not load its ${expected} round archetype.`);
  }

  // Each special family must have its own gameplay rule and dedicated physical hazards.
  const expectedMechanics = {
    "slime-slide":"slime","slime-summit":"slime",
    "seesaw-skyway":"tilt","tilt-tideway":"tilt",
    "wall-wave":"push","bubble-trouble":"push",
    "cloud-hop":"float","cannon-cove":"float",
    "jump-jam-junction":"bounce","springboard-springs":"bounce",
    "conveyor-canyon":"conveyor","conveyor-crossing":"conveyor"
  };
  for (const [level, expected] of Object.entries(expectedMechanics)) {
    const profile = specialProfiles[level];
    if (profile?.mechanic !== expected) throw new Error(level + " did not activate its " + expected + " gameplay modifier.");
    if (!Array.isArray(profile.mechanicHazards) || profile.mechanicHazards.length < 8) {
      throw new Error(level + " is missing its family-specific physical hazards.");
    }
  }
  // Elevator courses must spawn multiple moving lift platforms as a real mechanic.
  for (const level of ["sky-lift-summit", "tidal-elevators", "volcano-ascent"]) {
    const profile = specialProfiles[level];
    const liftCount = profile?.mechanicHazards?.filter(type => type === "lift").length || 0;
    if (profile?.mechanic !== "lift" || liftCount < 4) {
      throw new Error(level + " is missing its dedicated moving-lift course mechanic.");
    }
    if (profile.objectiveKind !== "lift" || !profile.routePattern || profile.movementSpeed < 6) {
      throw new Error(level + " is missing its lift objective, custom route, or tuned movement profile.");
    }
    if (profile.recipeSource !== "family-blueprint" || profile.obstacleCount !== 8) {
      throw new Error(level + " did not load its bespoke lift-round obstacle blueprint.");
    }
  }
  const liftRouteSignatures = new Set(
    ["sky-lift-summit", "tidal-elevators", "volcano-ascent"].map(level => {
      const p = specialProfiles[level];
      return [p.routePattern, p.routeAmplitude, p.routePeriod].join(":");
    })
  );
  if (liftRouteSignatures.size !== 3) throw new Error("Lift stages unexpectedly share the same route profile.");

  // The lightweight fallback collision test must follow the tilted seesaw plank, not an axis-aligned box.
  await page.goto("http://127.0.0.1:4173/game.html?level=seesaw-skyway&bot=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof window.__BLOB_HITBOX_PROBE === "function", null, { timeout: 45000 });
  const seesawHitboxWorks = await page.evaluate(() => window.__BLOB_HITBOX_PROBE());
  if (!seesawHitboxWorks) throw new Error("The seesaw fallback hitbox does not follow the plank's rotation.");

  // Mobile portrait: touch controls must be visible, reachable and accept simultaneous input.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:4173/game.html?level=neon-run", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#stage canvas", { timeout: 45000 });
  await page.waitForFunction(() => /RAPIER|FALLBACK/.test(document.querySelector("#engine-status")?.textContent || ""), null, { timeout: 20000 });
  const mobileLayout = await page.evaluate(() => {
    const controls = document.querySelector("#touch-controls");
    const jump = document.querySelector("#touch-jump");
    const pad = document.querySelector('[data-key="KeyW"]');
    const r = controls.getBoundingClientRect();
    const j = jump.getBoundingClientRect();
    const p = pad.getBoundingClientRect();
    const style = getComputedStyle(controls);
    return {
      display: style.display,
      controlsVisible: r.width > 0 && r.height > 0 && r.bottom <= innerHeight && r.top >= 0,
      jumpVisible: j.width >= 50 && j.height >= 50 && j.bottom <= innerHeight,
      moveVisible: p.width >= 48 && p.height >= 48 && p.bottom <= innerHeight
    };
  });
  if (mobileLayout.display === "none" || !mobileLayout.controlsVisible || !mobileLayout.jumpVisible || !mobileLayout.moveVisible) {
    throw new Error("Mobile touch controls are hidden, too small, or outside the screen: " + JSON.stringify(mobileLayout));
  }
  // Send a real pointer hold through the on-screen movement pad, not just a visibility check.
  await page.goto("http://127.0.0.1:4173/game.html?level=neon-run&bot=1", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#stage canvas", { timeout: 45000 });
  await page.waitForFunction(() => /RAPIER|FALLBACK/.test(document.querySelector("#engine-status")?.textContent || ""), null, { timeout: 60000 });
  await page.waitForFunction(() => typeof window.__BLOB_BOT_PROBE === "function", null, { timeout: 45000 });
  const forwardPad = page.locator('[data-key="KeyW"]');
  const padBox = await forwardPad.boundingBox();
  if (!padBox) throw new Error("The mobile forward control has no clickable area.");
  await page.mouse.move(padBox.x + padBox.width / 2, padBox.y + padBox.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await page.mouse.up();
  const mobileProgress = await page.evaluate(() => window.__BLOB_BOT_PROBE().progress);
  if (mobileProgress < 1) throw new Error("The mobile movement pad did not move the player.");

  // Both standalone mini-games must also be playable with touch controls.
  for (const miniGame of ["survival.html", "scramble.html"]) {
    await page.goto("http://127.0.0.1:4173/" + miniGame, { waitUntil: "domcontentloaded" });
    await page.locator("#start").click();
    await page.waitForTimeout(100);
    const before = await page.evaluate(() => window.__BLOB_MINIGAME_PROBE());
    const upButton = page.locator('[data-touch-key="ArrowUp"]');
    const upBox = await upButton.boundingBox();
    if (!upBox) throw new Error(miniGame + " is missing its mobile movement pad.");
    await page.mouse.move(upBox.x + upBox.width / 2, upBox.y + upBox.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
    const after = await page.evaluate(() => window.__BLOB_MINIGAME_PROBE());
    if (!after.active || after.y >= before.y) {
      throw new Error(miniGame + " touch movement did not move the player.");
    }
  }

  // Public Quick Play: mock the Worker transport and verify a matched player
  // automatically becomes ready in the newly-created room.
  await page.addInitScript(() => {
    localStorage.setItem("blobBrawlServer", "https://mock-worker.example");
    window.__mockSockets = [];
    class MockSocket {
      static OPEN = 1;
      constructor(url) {
        this.url = url;
        this.readyState = 1;
        this.sent = [];
        window.__mockSockets.push(this);
        setTimeout(() => this.onopen && this.onopen({}), 0);
      }
      send(value) { this.sent.push(JSON.parse(value)); }
      close() { this.readyState = 3; if (this.onclose) this.onclose({}); }
      emit(message) { if (this.onmessage) this.onmessage({ data: JSON.stringify(message) }); }
    }
    window.WebSocket = MockSocket;
  });
  await page.route("https://mock-worker.example/api/health", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok:true, service:"TEST SERVER", maxPlayers:16 })
  }));
  await page.goto("http://127.0.0.1:4173/online.html", { waitUntil: "domcontentloaded" });
  await page.locator('[data-color="#ff79b8"]').click();
  const selectedOnlineColor = await page.evaluate(() => JSON.parse(localStorage.getItem("blobBrawlPlayer") || "{}").color);
  if (selectedOnlineColor !== "#ff79b8") throw new Error("The selected online blob color was not saved to the player profile.");
  await page.locator("#quick-play").click();
  await page.waitForFunction(() => window.__mockSockets?.length === 1);
  const queueUrl = await page.evaluate(() => window.__mockSockets[0].url);
  if (!queueUrl.includes(encodeURIComponent("#ff79b8"))) throw new Error("Quick Play did not send the selected blob color to matchmaking.");
  await page.evaluate(() => window.__mockSockets[0].emit({ type:"queue-status", total:2 }));
  await page.evaluate(() => window.__mockSockets[0].emit({ type:"match-found", code:"ABC234" }));
  await page.waitForFunction(() => window.__mockSockets?.length === 2);
  await page.evaluate(() => window.__mockSockets[1].emit({
    type:"welcome", id:"local-player", hostId:"other-player",
    players:[
      { id:"other-player", name:"FIRST PLAYER", color:"#83a7ff", ready:true },
      { id:"local-player", name:"TEST PLAYER", color:"#5df2d0", ready:false }
    ]
  }));
  await page.waitForFunction(() => window.__mockSockets[1].sent.some(
    message => message.type === "ready" && message.ready === true
  ));
  if (!(await page.locator("#ready-button").innerText()).includes("CANCEL READY")) {
    throw new Error("Quick Play did not mark the matched player ready automatically.");
  }
  await page.evaluate(() => window.__mockSockets[1].emit({
    type:"player-left", id:"other-player", hostId:"local-player"
  }));
  if (await page.locator("#start-race").isDisabled()) {
    throw new Error("The lobby did not transfer race-host controls after the host left.");
  }
  await page.locator("#start-race").click();
  if (!(await page.evaluate(() => window.__mockSockets[1].sent.some(message => message.type === "start-race")))) {
    throw new Error("The Quick Play host could not send the synchronized race-start request.");
  }

  if (pageErrors.length) throw new Error("Browser runtime errors: " + pageErrors.join(" | "));

  console.log("BLOB BRAWL browser smoke test passed:", JSON.stringify({ levelCount, physicsProfile, specialProfiles, ...result }));
} finally {
  await browser.close();
}
