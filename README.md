# BLOB BRAWL 🎮

An original browser-playable 3D obstacle-course game built with Three.js.

## 100 main courses

BLOB BRAWL now has 100 selectable main courses. The original 18 courses have been joined by 82 new stages with distinct themes, route shapes, color palettes, objectives and obstacle combinations.

New course highlights:
- **Lily Lagoon** — bounce-pad hopping across a winding route.
- **Velocity Vault** — boost gates and fast racing lanes.
- **Wall Wave** — a timed survival arena with moving wall hazards.
- **Slime Slide** — a twisting bounce-filled chute.
- **Pinball Panic** — bumper-filled collection challenge.
- **Skybridge Scramble** — suspended platforms and checkpoints.
- **Hexa Hop, Bubble Barrage and Meteor Mayhem** — timed survival challenges.
- Plus 14 more themed courses, including Cannon Cove, Windmill Works, Crystal Climb, Disco Dash, Glacier Glide, Laser Lab and Crown Rush.

Some courses are inspired by familiar party-game obstacle ideas such as bouncing platforms, speed tracks and moving-wall survival, but use original BLOB BRAWL layouts, names and artwork.

## Controls
- **W A S D** or **Arrow keys** — move
- **Space** — jump
- **Shift** — dive
- **F** — grab nearby objectives in front of your blob
- **E** — dash
- **Mouse drag** — rotate camera
- **R** — restart
- **Touch devices** — on-screen movement, jump, dive, grab and dash buttons

## Player actions
- Bean-shaped customizable avatar with animated arms, feet, squash/stretch, jump, dive and grab poses
- Grab reaches forward to collect nearby objectives when course rules allow it
- Mobile action buttons for jump, dive, grab and dash

## Course features
- 3D blob character with customizable color
- Third-person follow camera
- Individually curved course routes and theme palettes
- More than 350 obstacle placements across the course recipes
- Race objectives, collectible challenges and timed survival rounds
- Countdown timers for survival stages
- Personal best times saved in the current browser
- 3D custom level creator with local course saving

## Online party and matchmaking

The Online Party page includes:
- **Quick Play** global queue that groups waiting players into public races of up to 16.
- Private six-character room codes.
- Live lobby player list, ready status and host handoff when the host leaves.
- Synchronized race countdown, remote blob position updates and finish-order notifications.
- Saved player name and color in the current browser.

The multiplayer client is hosted on GitHub Pages, but live rooms require the Cloudflare Worker in `server/`. Deploy it using the instructions in [server/README.md](server/README.md), then paste its `workers.dev` URL into the Online Party page. The server is not deployed automatically by GitHub Pages.

**Multiplayer limitations:** physics currently runs on each player's device and position snapshots are relayed to other players. Server-authoritative physics, player collisions, synchronized moving hazards, reconnect recovery, skill/region matchmaking, account authentication, moderation and cross-device cloud profiles are not implemented yet. Do not treat the current build as a competitive anti-cheat environment.

## Project status

BLOB BRAWL is an actively developed browser-game prototype with 100 authored courses, a local 3D level creator, two standalone mini-games, mobile controls and an initial online party system. GitHub Pages serves the static client; the Cloudflare Worker is a separate deployment.

The sign-in screen currently validates form input but does not create real accounts. Players can use guest mode. Personal bests, custom levels and cosmetics are stored locally in the browser, not synced to an account.

## Play
https://milo-code-ui.github.io/BLOB-BRAWL/main-menu.html

## Level Creator
https://milo-code-ui.github.io/BLOB-BRAWL/level-editor.html

The project uses original placeholder art and course geometry, not Fall Guys assets.


## New vertical courses (41–60)

Twenty additional stages introduce rideable 3D lift platforms. Each lift travels up and down on its own timed motion, and players can land on the moving deck and ride it before jumping to the next platform. The new stages include Sky Lift Summit, Tidal Elevators, Volcano Ascent, Cloudline Climb, Gearshaft Gauntlet, Moonbase Elevators, Jungle Canopy Rise, Icefall Elevator, Neon Shaft, Candy Cake Climb, Robot Rise, Rainbow Tower, Crystal Elevator, Desert Dune Lifts, Sky Pirate Ports, Disco Floor Rise, Haunted House Hoist, Toybox Tower, Storm Cloud Stairs and Crown of the Clouds.


## New party-course collection (61–100)

Forty more original courses bring the main level select to 100 stages. They take inspiration from broad party-platformer challenge types—rotating hazards, tilting bridges, door puzzles, survival arenas, bouncing routes, icy races, moving belts and finales—while using BLOB BRAWL names, layouts, obstacle combinations and color palettes.

The new set includes Whirly Walkway, Tilt Tideway, Doorway Dash, Fruit Fall Frenzy, Hexagon Havoc, Jump Jam Junction, Rollaway Ridges, Block Party Bay, Slime Summit, Tailwind Tag, Hoop Harbor, Ski Slope Sprint, Airtime Archipelago, Hoverboard Harbor, Track Trickery, Pipe Dream Plaza, Cloudy Causeway, Seesaw Skyway, Swinging Safari, Puzzle Passage, Cannonball Circus, Punchy Promenade, Bubble Bayou, Conveyor Crossing, Seaside Scramble, Starlight Stumble, Windy Window Walk, Cobweb Crossing, Frosty Fan Fair, Lava Lane Legs, Neon Night Shift, Royal Rumble Run, Marble Mountain, Springboard Springs, Shifting Shores, Piston Playground, Rainbow Rallyway, Midnight Maze, Cloudburst Climb and Final Floatdown.

Each new stage has its own sky/floor palette, route profile, physics tuning, objective and obstacle recipe. The courses are original adaptations of broad obstacle-game ideas, not copies of Fall Guys levels or assets.


## Visual, lava and collision upgrade

The main courses now include an animated molten underworld beneath the route, three avoidable lava pools per course, bubbling lava details, and a small time penalty with a knockback bounce when a player touches a pool. Falling below the route returns the player to the start.

Every course also receives a themed gateway sequence and a lightweight ambient particle field. Obstacle collision now uses shape-aware checks for rotating beams, fan blades, pendulums, doors, moving blocks, lasers, waves and other hazards rather than one broad rectangular test. These are source-level improvements; gameplay still needs a browser playtest across different devices.


## Futuristic gameplay and physics upgrade

- **Three.js** is loaded from a pinned CDN with a backup source, and the 3D character now has a neon halo and wireframe energy shell.
- **Rapier.js 3D** is initialized as a real WebAssembly physics engine. Its capsule character controller resolves movement against segmented course floors, custom platforms, and per-shape obstacle colliders.
- Animated hazard colliders are synchronized with their Three.js models. Spinner beams, fan blades, pendulums, doors, moving blocks, platforms and other obstacles use matching collision shapes.
- Course-specific gameplay rules now add crosswinds, tilting drift, low gravity, floating jumps, slippery movement, bounce landings, shrinking arenas, lane shifts, portal shortcuts, rising tides, moving crushers, falling hazards and launch pads.
- A holographic grid, neon player halo and energy shell add a consistent futuristic visual layer without replacing each course's own theme.
- A GitHub Actions validation workflow checks the JavaScript module syntax on pushes and pull requests.

The GitHub Actions browser smoke suite uses Chromium to check the account/guest flow, menu panels and settings persistence, 100-level catalogue, authored obstacle profiles, special mechanics, custom terrain/routes, collision probes, mobile controls and standalone mini-games. These automated checks do not replace real-device testing or guarantee every course is perfectly balanced.
