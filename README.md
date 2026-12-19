# BLOB BRAWL 🎮

An original 3D obstacle-course party game. This first browser-playable prototype uses Three.js as a browser ES module and does not require a local Node.js installation.

## Controls
- **W A S D** or **Arrow keys** — move
- **Space** — jump
- **Shift** — dive
- **Mouse drag** — rotate camera
- **R** — restart
- **Touch devices** — on-screen movement, jump and dive buttons

## Build 0.1.0
- 3D blob character, face and simple animation
- Third-person follow camera with mouse/touch drag
- On-screen touch controls for phones and tablets
- Personal best time saved in this browser
- Movement, jumping, gravity and dive
- Neon course with rotating sweepers
- Finish gate, timer and restart

## Roadmap
1. Improve physics and obstacle interactions.
2. Add original courses and round rules.
3. Add touch controls.
4. Build an authoritative multiplayer server and matchmaking.
5. Add cosmetics, parties, progression and leaderboards.
6. Test performance and package a desktop version.

**Online multiplayer is not included yet.** GitHub Pages serves static files; live multiplayer needs a separate persistent server and hosting.

## Enable GitHub Pages
Open **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**. The workflow in `.github/workflows/pages.yml` will publish the site after the next push or manual workflow run. Once published, the game URL will be:

https://milo-code-ui.github.io/BLOB-BRAWL/

This project uses original placeholder art and course geometry, not Fall Guys assets.
