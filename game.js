let THREE;
const importWithTimeout = (url, ms, label) => Promise.race([
  import(url),
  new Promise((_, reject) => setTimeout(() => reject(new Error(label + " timed out after " + ms + "ms")), ms))
]);
try {
  THREE = await importWithTimeout("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js", 9000, "Primary Three.js CDN");
} catch (primaryError) {
  console.warn("Primary Three.js CDN failed; trying the backup CDN.", primaryError);
  THREE = await importWithTimeout("https://esm.sh/three@0.180.0", 9000, "Backup Three.js CDN");
}
let createCoursePhysics = null;
// Never let a slow physics CDN prevent the level itself from starting.
try {
  const physicsModule = await Promise.race([
    import("./physics.js"),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Rapier module load timed out")), 10000))
  ]);
  ({ createCoursePhysics } = physicsModule);
} catch (physicsImportError) {
  console.warn("Rapier.js unavailable; starting the playable lightweight controller.", physicsImportError);
}

const stage = document.querySelector("#stage");
const loading = document.querySelector("#loading");
const hud = document.querySelector("#hud");
const timerLabel = document.querySelector("#timer");
const bestLabel = document.querySelector("#best");
const message = document.querySelector("#center-message");
const restartButton = document.querySelector("#restart");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x829ce0);
scene.fog = new THREE.Fog(0x829ce0, 48, 135);

const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 220);
camera.position.set(0, 7, 12);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
// Cap render resolution: high-DPI screens can otherwise draw several times too many pixels.
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 0.8));
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdce8ff, 0x29345e, 2.0));
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
sun.position.set(-8, 18, 10);
sun.castShadow = false;
sun.shadow.camera.left = -35; sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
scene.add(sun);

const HEX_SURVIVAL_COURSES=["hexagon-havoc","hexa-hop","royal-rumble-run","final-floatdown","block-party-bay","shifting-shores","marble-mountain","midnight-maze","bubble-bayou","seaside-scramble"];
const DATA_STREAM_COURSES=["neon-night-shift","neon-run","prism-path","laser-lab","rainbow-rallyway","starfall-sprint","neon-shaft","disco-dash","starlight-stumble","disco-floor-rise","crystal-climb","velocity-vault"];
const COURSE_ARCHETYPES={
 "hex-survival":HEX_SURVIVAL_COURSES,
 "data-streams":DATA_STREAM_COURSES,
 "slime-climb":["slime-slide","slime-summit","lava-leap","lava-lane-legs","volcano-ascent","tidal-tumble","cloudburst-climb","icefall-elevator","storm-cloud-stairs","crown-of-the-clouds"],
 "seesaw-scramble":["seesaw-skyway","tilt-tideway","shifting-shores","skybridge-scramble","whirly-walkway","swinging-safari","tidal-elevators","sky-lift-summit"],
 "door-dash":["doorway-dash","puzzle-passage","midnight-maze","windy-window-walk","cobweb-crossing","haunted-house-hoist","royal-rumble-run","track-trickery"],
 "roll-out-survival":["wall-wave","bubble-trouble","bubble-barrage","bubble-bayou","crater-crash","meteor-mayhem","pinball-panic","disco-floor-rise","robo-rumble","cannonball-circus"],
 "tiptoe-trail":["cloudy-causeway","cloud-hop","cloudburst-climb","airtime-archipelago","cannon-cove","sky-pirate-ports","final-floatdown","marble-mountain"],
 "big-fans":["frosty-fan-fair","windmill-works","jungle-jumble","jungle-jumps","jungle-canopy-rise","frostbite-falls","glacier-glide","ski-slope-sprint","candy-canyon","rainbow-rapids"],
 "bounce-party":["jump-jam-junction","springboard-springs","hoop-harbor","rocket-raceway","cannonball-circus","candy-cake-climb","rainbow-tower","crystal-elevator"],
 "conveyor-chaos":["conveyor-canyon","conveyor-crossing","hoverboard-harbor","pipe-dream-plaza","piston-playground","gearshaft-gauntlet","robot-rise","toybox-tower"]
};
const COURSE_ARCHETYPE_BY_ID=Object.fromEntries(Object.entries(COURSE_ARCHETYPES).flatMap(([kind,ids])=>ids.map(id=>[id,kind])));
for(const id of HEX_SURVIVAL_COURSES)COURSE_ARCHETYPE_BY_ID[id]="hex-survival";
for(const id of DATA_STREAM_COURSES)COURSE_ARCHETYPE_BY_ID[id]="data-streams";

const LEVELS={
 "neon-run":{mechanic:"boost",name:"NEON RUN",hurdles:[-3,-10.2,-17.4,-24.6,-31.8],hurdleLanes:[-2,2,0,-2,2],sweepers:[-12,-27,-39],speed:1.0,sky:0x829ce0,floor:0x344b83},
 "candy-canyon":{mechanic:"lily",name:"CANDY CANYON",hurdles:[-2.5,-7.5,-13,-20,-27,-34,-39],hurdleLanes:[-4,3,-3,4,0,-4,3],sweepers:[-17,-31],speed:1.08,sky:0xd98dbd,floor:0x744b83},
 "skyline-shuffle":{mechanic:"moving",name:"SKYLINE SHUFFLE",hurdles:[-5,-16,-28,-38],hurdleLanes:[-4,4,-4,4],sweepers:[-9,-18,-27,-36],speed:1.18,sky:0x789edb,floor:0x344d83},
 "turbo-tunnel":{mechanic:"boost",name:"TURBO TUNNEL",hurdles:[-2,-6.5,-11,-15.5,-20,-24.5,-29,-33.5,-38],hurdleLanes:[-4,3,-2,4,-3,2,-4,3,-1],sweepers:[-18,-32],speed:1.35,sky:0x6e8bbd,floor:0x35416f},
 "bubble-trouble":{mechanic:"bumper",name:"BUBBLE TROUBLE",hurdles:[-4,-12,-20,-28,-36],hurdleLanes:[-3,3,-3,3,-3],sweepers:[-8,-15,-23,-31,-38],speed:1.28,sky:0x9b83d4,floor:0x4c397b},
 "final-frenzy":{mechanic:"mixed",name:"FINAL FRENZY",hurdles:[-2.5,-7,-11.5,-16,-20.5,-25,-29.5,-34,-38.5],hurdleLanes:[-4,4,-4,4,-4,4,-4,4,-4],sweepers:[-6,-13,-20,-27,-34,-40],speed:1.5,sky:0xd18a73,floor:0x70405d},
 "lava-leap":{mechanic:"lily",name:"LAVA LEAP",hurdles:[-4,-12,-20,-28,-36],hurdleLanes:[-4,4,-4,4,-4],sweepers:[-16,-32],speed:1.12,sky:0xd77955,floor:0x653d4a},
 "frostbite-falls":{mechanic:"moving",name:"FROSTBITE FALLS",hurdles:[-2,-7,-12,-17,-22,-27,-32,-37],hurdleLanes:[-4,3,-3,4,-4,3,-3,4],sweepers:[-20,-35],speed:1.32,sky:0x9bd9ec,floor:0x416d91},
 "jungle-jumble":{mechanic:"bumper",name:"JUNGLE JUMBLE",hurdles:[-3,-10,-17,-24,-31,-38],hurdleLanes:[-4,0,4,0,-4,4],sweepers:[-7,-21,-35],speed:1.16,sky:0x78b879,floor:0x3c684f},
 "clockwork-chaos":{mechanic:"moving",name:"CLOCKWORK CHAOS",hurdles:[-6,-14,-22,-30,-38],hurdleLanes:[-4,4,-4,4,-4],sweepers:[-5,-11,-17,-23,-29,-35,-40],speed:1.22,sky:0xc6a56b,floor:0x6b573e},
 "prism-path":{mechanic:"lily",name:"PRISM PATH",hurdles:[-8,-20,-32],hurdleLanes:[-4,0,4],sweepers:[-14,-28],speed:.96,sky:0xb49be8,floor:0x5c4c8b},
 "rocket-raceway":{mechanic:"boost",name:"ROCKET RACEWAY",hurdles:[-2,-6,-10,-14,-18,-22,-26,-30,-34,-38],hurdleLanes:[-4,4,-4,4,-4,4,-4,4,-4,4],sweepers:[-12,-25,-37],speed:1.48,sky:0x8296dc,floor:0x454c83},
 "crater-crash":{mechanic:"bumper",name:"CRATER CRASH",hurdles:[-4,-10,-18,-24,-32,-39],hurdleLanes:[-4,4,0,-4,4,0],sweepers:[-8,-16,-28,-36],speed:1.3,sky:0x9c8cbb,floor:0x51476f},
 "cloud-hop":{mechanic:"lily",name:"CLOUD HOP",hurdles:[-5,-15,-25,-35],hurdleLanes:[-4,4,-4,4],sweepers:[-20],speed:1.0,sky:0xb5dff2,floor:0x6688b0},
 "tidal-tumble":{mechanic:"moving",name:"TIDAL TUMBLE",hurdles:[-4,-14,-24,-34],hurdleLanes:[-4,4,-4,4],sweepers:[-8,-13,-22,-27,-37],speed:1.18,sky:0x65c9cb,floor:0x347b87},
 "marble-mayhem":{mechanic:"mixed",name:"MARBLE MAYHEM",hurdles:[-2.5,-8,-14,-20,-26,-32,-38],hurdleLanes:[-4,3,-3,4,-4,3,-3],sweepers:[-11,-18,-25,-32,-39],speed:1.3,sky:0xd99fbd,floor:0x76516f},
 "starfall-sprint":{mechanic:"boost",name:"STARFALL SPRINT",hurdles:[-2,-5.8,-9.6,-13.4,-17.2,-21,-24.8,-28.6,-32.4,-36.2,-40],hurdleLanes:[-4,4,-4,4,-4,4,-4,4,-4,4,-4],sweepers:[-15,-30],speed:1.52,sky:0x5f70b8,floor:0x303c70},
 "champion-circuit":{mechanic:"mixed",name:"CHAMPION CIRCUIT",hurdles:[-3,-7.5,-12,-16.5,-21,-25.5,-30,-34.5,-39],hurdleLanes:[-4,4,-4,4,-4,4,-4,4,-4],sweepers:[-5,-11,-17,-23,-29,-35,-40],speed:1.58,sky:0xb97892,floor:0x633d63},
 "lily-lagoon":{mechanic:"lily",name:"LILY LAGOON",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.05,sky:0x7bcbdc,floor:0x276b76},
 "velocity-vault":{mechanic:"track",name:"VELOCITY VAULT",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.52,sky:0x7189df,floor:0x263a79},
 "wall-wave":{mechanic:"wall",name:"WALL WAVE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1,sky:0xb58be5,floor:0x49336f},
 "slime-slide":{mechanic:"slide",name:"SLIME SLIDE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.22,sky:0x8acb8a,floor:0x315d4c},
 "pinball-panic":{mechanic:"pinball",name:"PINBALL PANIC",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.15,sky:0xd58ac0,floor:0x62365f},
 "skybridge-scramble":{mechanic:"bridge",name:"SKYBRIDGE SCRAMBLE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.12,sky:0x86b7e9,floor:0x344d77},
 "magnet-mayhem":{mechanic:"magnet",name:"MAGNET MAYHEM",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.16,sky:0x8aa2b8,floor:0x35475b},
 "conveyor-canyon":{mechanic:"conveyor",name:"CONVEYOR CANYON",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.08,sky:0xd4a16e,floor:0x795239},
 "hexa-hop":{mechanic:"hex",name:"HEXA HOP",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1,sky:0x83c5aa,floor:0x315f56},
 "cannon-cove":{mechanic:"cannon",name:"CANNON COVE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.2,sky:0x79b9d6,floor:0x315c78},
 "windmill-works":{mechanic:"windmill",name:"WINDMILL WORKS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.12,sky:0xc5b879,floor:0x655b35},
 "crystal-climb":{mechanic:"crystal",name:"CRYSTAL CLIMB",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.08,sky:0x9b8be0,floor:0x453c79},
 "disco-dash":{mechanic:"disco",name:"DISCO DASH",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.35,sky:0xb57be0,floor:0x38285f},
 "tumble-towers":{mechanic:"tower",name:"TUMBLE TOWERS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.28,sky:0xe09a79,floor:0x6d4050},
 "bubble-barrage":{mechanic:"bubble",name:"BUBBLE BARRAGE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1,sky:0x79c8e2,floor:0x356e91},
 "glacier-glide":{mechanic:"glacier",name:"GLACIER GLIDE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.28,sky:0x9dd8ee,floor:0x416c8b},
 "jungle-jumps":{mechanic:"jungle",name:"JUNGLE JUMPS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.1,sky:0x7cbd76,floor:0x315d3e},
 "laser-lab":{mechanic:"laser",name:"LASER LAB",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.36,sky:0x7887c8,floor:0x303a70},
 "rainbow-rapids":{mechanic:"rapids",name:"RAINBOW RAPIDS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.18,sky:0x6fc9c3,floor:0x286e77},
 "meteor-mayhem":{mechanic:"meteor",name:"METEOR MAYHEM",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1,sky:0x6c75a9,floor:0x303653},
 "robo-rumble":{mechanic:"robo",name:"ROBO RUMBLE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.32,sky:0x8a9bb4,floor:0x38435d},
 "crown-rush":{mechanic:"crown",name:"CROWN RUSH",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.42,sky:0xd7b36e,floor:0x6a4c35},
 "sky-lift-summit":{mechanic:"lift",name:"SKY LIFT SUMMIT",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7.1,sky:0x8bdcff,floor:0x344b83},
 "tidal-elevators":{mechanic:"lift",name:"TIDAL ELEVATORS",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:6.9,sky:0x55d9dc,floor:0x344b83},
 "volcano-ascent":{mechanic:"lift",name:"VOLCANO ASCENT",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7.3,sky:0xff9364,floor:0x344b83},
 "cloudline-climb":{mechanic:"lift",name:"CLOUDLINE CLIMB",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:6.8,sky:0xd9f0ff,floor:0x344b83},
 "gearshaft-gauntlet":{mechanic:"lift",name:"GEARSHAFT GAUNTLET",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7.2,sky:0xe9c477,floor:0x344b83},
 "moonbase-elevators":{mechanic:"lift",name:"MOONBASE ELEVATORS",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:6.6,sky:0xa9b6ff,floor:0x344b83},
 "jungle-canopy-rise":{mechanic:"lift",name:"JUNGLE CANOPY RISE",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7,sky:0x9be878,floor:0x344b83},
 "icefall-elevator":{mechanic:"lift",name:"ICEFALL ELEVATOR",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:6.7,sky:0xbcefff,floor:0x344b83},
 "neon-shaft":{mechanic:"lift",name:"NEON SHAFT",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7.5,sky:0xff82d2,floor:0x344b83},
 "candy-cake-climb":{mechanic:"lift",name:"CANDY CAKE CLIMB",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:6.9,sky:0xff9fc8,floor:0x344b83},
 "robot-rise":{mechanic:"lift",name:"ROBOT RISE",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7.3,sky:0xb8d4ff,floor:0x344b83},
 "rainbow-tower":{mechanic:"lift",name:"RAINBOW TOWER",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:7.1,sky:0x8effd8,floor:0x344b83},
 "crystal-elevator":{mechanic:"lift",name:"CRYSTAL ELEVATOR",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:6.8,sky:0xd5baff,floor:0x344b83},
 "desert-dune-lifts":{mechanic:"lift",name:"DESERT DUNE LIFTS",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:7,sky:0xffd18b,floor:0x344b83},
 "sky-pirate-ports":{mechanic:"lift",name:"SKY PIRATE PORTS",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:7.2,sky:0x8de8ff,floor:0x344b83},
 "disco-floor-rise":{mechanic:"lift",name:"DISCO FLOOR RISE",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:7.4,sky:0xff82d2,floor:0x344b83},
 "haunted-house-hoist":{mechanic:"lift",name:"HAUNTED HOUSE HOIST",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:6.9,sky:0xb59bdf,floor:0x344b83},
 "toybox-tower":{mechanic:"lift",name:"TOYBOX TOWER",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:7.1,sky:0xffb08a,floor:0x344b83},
 "storm-cloud-stairs":{mechanic:"lift",name:"STORM CLOUD STAIRS",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[-3,3,-3,3,-3,3,0],sweepers:[-10,-22,-34],speed:6.7,sky:0x9dbbff,floor:0x344b83},
 "crown-of-the-clouds":{mechanic:"lift",name:"CROWN OF THE CLOUDS",hurdles:[-6,-12,-18,-24,-30,-36,-42],hurdleLanes:[3,-3,3,-3,3,-3,0],sweepers:[-10,-22,-34],speed:7.6,sky:0xffe28a,floor:0x344b83},
 "whirly-walkway":{mechanic:"mixed",name:"WHIRLY WALKWAY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.02,sky:9161205,floor:3234696},
 "tilt-tideway":{mechanic:"mixed",name:"TILT TIDEWAY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.075,sky:6214863,floor:2386808},
 "doorway-dash":{mechanic:"mixed",name:"DOORWAY DASH",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.1300000000000001,sky:0xe2a4f4,floor:0x613a80},
 "fruit-fall-frenzy":{mechanic:"mixed",name:"FRUIT FALL FRENZY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.185,sky:16757611,floor:9129525},
 "hexagon-havoc":{mechanic:"mixed",name:"HEXAGON HAVOC",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.24,sky:9365703,floor:2648929},
 "jump-jam-junction":{mechanic:"mixed",name:"JUMP JAM JUNCTION",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.295,sky:14262764,floor:5651587},
 "rollaway-ridges":{mechanic:"mixed",name:"ROLLAWAY RIDGES",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.35,sky:11982318,floor:4942993},
 "block-party-bay":{mechanic:"mixed",name:"BLOCK PARTY BAY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.405,sky:15967927,floor:7881822},
 "slime-summit":{mechanic:"mixed",name:"SLIME SUMMIT",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.46,sky:10937724,floor:4092998},
 "tailwind-tag":{mechanic:"mixed",name:"TAILWIND TAG",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.02,sky:10148335,floor:3235456},
 "hoop-harbor":{mechanic:"mixed",name:"HOOP HARBOR",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.075,sky:16766845,floor:8740909},
 "ski-slope-sprint":{mechanic:"mixed",name:"SKI SLOPE SPRINT",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.1300000000000001,sky:12907263,floor:4685722},
 "airtime-archipelago":{mechanic:"mixed",name:"AIRTIME ARCHIPELAGO",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.185,sky:9230847,floor:3958678},
 "hoverboard-harbor":{mechanic:"mixed",name:"HOVERBOARD HARBOR",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.24,sky:7785430,floor:2647159},
 "track-trickery":{mechanic:"mixed",name:"TRACK TRICKERY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.295,sky:15377352,floor:7421287},
 "pipe-dream-plaza":{mechanic:"mixed",name:"PIPE DREAM PLAZA",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.35,sky:9554413,floor:3956102},
 "cloudy-causeway":{mechanic:"mixed",name:"CLOUDY CAUSEWAY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.405,sky:14808319,floor:7246261},
 "seesaw-skyway":{mechanic:"mixed",name:"SEESAW SKYWAY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.46,sky:11716607,floor:4806029},
 "swinging-safari":{mechanic:"mixed",name:"SWINGING SAFARI",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.02,sky:10345602,floor:4157509},
 "puzzle-passage":{mechanic:"mixed",name:"PUZZLE PASSAGE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.075,sky:12888303,floor:5850237},
 "cannonball-circus":{mechanic:"mixed",name:"CANNONBALL CIRCUS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.1300000000000001,sky:15969660,floor:8670272},
 "punchy-promenade":{mechanic:"mixed",name:"PUNCHY PROMENADE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.185,sky:16753828,floor:8734027},
 "bubble-bayou":{mechanic:"mixed",name:"BUBBLE BAYOU",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.24,sky:8903913,floor:2648953},
 "conveyor-crossing":{mechanic:"mixed",name:"CONVEYOR CROSSING",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.295,sky:15122826,floor:7820083},
 "seaside-scramble":{mechanic:"mixed",name:"SEASIDE SCRAMBLE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.35,sky:7591388,floor:2975861},
 "starlight-stumble":{mechanic:"mixed",name:"STARLIGHT STUMBLE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.405,sky:5859768,floor:2698853},
 "windy-window-walk":{mechanic:"mixed",name:"WINDY WINDOW WALK",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.46,sky:10209512,floor:4547978},
 "cobweb-crossing":{mechanic:"mixed",name:"COBWEB CROSSING",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.02,sky:11903449,floor:5063022},
 "frosty-fan-fair":{mechanic:"mixed",name:"FROSTY FAN FAIR",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.075,sky:12185087,floor:4685211},
 "lava-lane-legs":{mechanic:"mixed",name:"LAVA LANE LEGS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.1300000000000001,sky:15895656,floor:7945013},
 "neon-night-shift":{mechanic:"mixed",name:"NEON NIGHT SHIFT",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.185,sky:8228095,floor:3156063},
 "royal-rumble-run":{mechanic:"mixed",name:"ROYAL RUMBLE RUN",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.24,sky:16766845,floor:7884846},
 "marble-mountain":{mechanic:"mixed",name:"MARBLE MOUNTAIN",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.295,sky:12965609,floor:5005432},
 "springboard-springs":{mechanic:"mixed",name:"SPRINGBOARD SPRINGS",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.35,sky:10217922,floor:3438173},
 "shifting-shores":{mechanic:"mixed",name:"SHIFTING SHORES",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.405,sky:8444133,floor:2648952},
 "piston-playground":{mechanic:"mixed",name:"PISTON PLAYGROUND",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.46,sky:16758432,floor:8407884},
 "rainbow-rallyway":{mechanic:"mixed",name:"RAINBOW RALLYWAY",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.02,sky:10285266,floor:3439993},
 "midnight-maze":{mechanic:"mixed",name:"MIDNIGHT MAZE",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.075,sky:7105183,floor:3157332},
 "cloudburst-climb":{mechanic:"mixed",name:"CLOUDBURST CLIMB",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.1300000000000001,sky:10473471,floor:4614806},
 "final-floatdown":{mechanic:"mixed",name:"FINAL FLOATDOWN",hurdles:[-5,-12,-19,-26,-33,-40],hurdleLanes:[-3,3,-3,3,-3,3],sweepers:[-10,-22,-34],speed:1.185,sky:16767374,floor:7951160}
};
const urlParams=new URLSearchParams(location.search);
let customLevelData=null;
const customId=urlParams.get("custom");
if(customId){
  try{
    const saved=JSON.parse(localStorage.getItem("blobBrawlCustomLevels")||"[]");
    customLevelData=saved.find(v=>v&&v.id===customId&&Array.isArray(v.obstacles))||null;
  }catch{customLevelData=null;}
}
const requestedLevel=customLevelData&&LEVELS[customLevelData.theme]?customLevelData.theme:(urlParams.get("level")||"neon-run");
const level={...(LEVELS[requestedLevel]||LEVELS["neon-run"]),name:customLevelData?(String(customLevelData.name||"MY CUSTOM COURSE").slice(0,24).toUpperCase()):LEVELS[requestedLevel].name};
/* Individual route profiles give each main stage its own curves and width. */
const ROUTES={
 "neon-run":{amp:1.0,period:29,phase:0,width:12.5},"candy-canyon":{amp:3.6,period:19,phase:.6,width:10.5},
 "skyline-shuffle":{amp:4.2,period:26,phase:1.1,width:9.8},"turbo-tunnel":{amp:1.5,period:13,phase:.2,width:10.8},
 "bubble-trouble":{amp:3.1,period:15,phase:1.8,width:12.2},"final-frenzy":{amp:2.6,period:11,phase:.8,width:10.2},
 "lava-leap":{amp:4.4,period:23,phase:2.2,width:8.8},"frostbite-falls":{amp:2.1,period:12,phase:1.5,width:9.6},
 "jungle-jumble":{amp:3.8,period:17,phase:2.6,width:10.4},"clockwork-chaos":{amp:2.8,period:9.5,phase:.3,width:9.2},
 "prism-path":{amp:4.6,period:31,phase:1.3,width:8.6},"rocket-raceway":{amp:1.8,period:10.5,phase:2.8,width:11.5},
 "crater-crash":{amp:3.5,period:14,phase:2.1,width:10.8},"cloud-hop":{amp:4.8,period:20,phase:.9,width:8.4},
 "tidal-tumble":{amp:2.7,period:16,phase:1.9,width:11.8},"marble-mayhem":{amp:4.1,period:12.5,phase:2.7,width:9.4},
 "starfall-sprint":{amp:2.2,period:8.8,phase:1.2,width:10.2},"champion-circuit":{amp:3.2,period:18,phase:.4,width:11.2},
 "lily-lagoon":{amp:3.8,period:18,phase:0.3,width:9.4,pattern:"sine"},
 "velocity-vault":{amp:1.4,period:11,phase:1.1,width:11.8,pattern:"switchback"},
 "wall-wave":{amp:1.2,period:15,phase:1.7,width:12.4,pattern:"zigzag"},
 "slime-slide":{amp:4.4,period:24,phase:0.7,width:10.1,pattern:"scurve"},
 "pinball-panic":{amp:3.2,period:16,phase:2.2,width:11.1,pattern:"arc"},
 "skybridge-scramble":{amp:4.8,period:27,phase:1.4,width:9.2,pattern:"sine"},
 "magnet-mayhem":{amp:2.8,period:13,phase:2.4,width:10.2,pattern:"switchback"},
 "conveyor-canyon":{amp:3.5,period:20,phase:0.9,width:10.7,pattern:"zigzag"},
 "hexa-hop":{amp:4.6,period:22,phase:2.3,width:8.8,pattern:"scurve"},
 "cannon-cove":{amp:2.5,period:14,phase:0.2,width:11.3,pattern:"arc"},
 "windmill-works":{amp:3.1,period:17,phase:1.9,width:10.4,pattern:"sine"},
 "crystal-climb":{amp:4.2,period:30,phase:2.7,width:9.1,pattern:"switchback"},
 "disco-dash":{amp:2,period:9.8,phase:0.4,width:11.5,pattern:"zigzag"},
 "tumble-towers":{amp:3.8,period:21,phase:1.5,width:9.8,pattern:"scurve"},
 "bubble-barrage":{amp:3.4,period:16,phase:2.6,width:12.1,pattern:"arc"},
 "glacier-glide":{amp:2.4,period:12,phase:1.1,width:10.8,pattern:"sine"},
 "jungle-jumps":{amp:4.5,period:25,phase:0.5,width:9.7,pattern:"switchback"},
 "laser-lab":{amp:1.8,period:10.2,phase:2.8,width:10.5,pattern:"zigzag"},
 "rainbow-rapids":{amp:3.7,period:19,phase:1.2,width:11.6,pattern:"scurve"},
 "meteor-mayhem":{amp:3.3,period:14.5,phase:1.6,width:11.3,pattern:"arc"},
 "robo-rumble":{amp:2.9,period:12,phase:2.1,width:10.3,pattern:"sine"},
 "crown-rush":{amp:2.7,period:17,phase:0.8,width:10.9,pattern:"switchback"},
 "whirly-walkway":{amp:1.4,period:11,phase:0,width:8.8,pattern:"sine"},
 "tilt-tideway":{amp:1.92,period:13.1,phase:0.37,width:9.350000000000001,pattern:"switchback"},
 "doorway-dash":{amp:2.44,period:15.2,phase:0.74,width:9.9,pattern:"zigzag"},
 "fruit-fall-frenzy":{amp:2.96,period:17.3,phase:1.1099999999999999,width:10.450000000000001,pattern:"scurve"},
 "hexagon-havoc":{amp:3.48,period:19.4,phase:1.48,width:11,pattern:"arc"},
 "jump-jam-junction":{amp:4,period:21.5,phase:1.85,width:11.55,pattern:"sine"},
 "rollaway-ridges":{amp:4.52,period:23.6,phase:2.2199999999999998,width:8.8,pattern:"switchback"},
 "block-party-bay":{amp:1.4,period:25.700000000000003,phase:2.59,width:9.350000000000001,pattern:"zigzag"},
 "slime-summit":{amp:1.92,period:11,phase:2.96,width:9.9,pattern:"scurve"},
 "tailwind-tag":{amp:2.44,period:13.1,phase:0.22999999999999998,width:10.450000000000001,pattern:"arc"},
 "hoop-harbor":{amp:2.96,period:15.2,phase:0.6000000000000001,width:11,pattern:"sine"},
 "ski-slope-sprint":{amp:3.48,period:17.3,phase:0.9700000000000002,width:11.55,pattern:"switchback"},
 "airtime-archipelago":{amp:4,period:19.4,phase:1.3399999999999994,width:8.8,pattern:"zigzag"},
 "hoverboard-harbor":{amp:4.52,period:21.5,phase:1.7099999999999995,width:9.350000000000001,pattern:"scurve"},
 "track-trickery":{amp:1.4,period:23.6,phase:2.0799999999999996,width:9.9,pattern:"arc"},
 "pipe-dream-plaza":{amp:1.92,period:25.700000000000003,phase:2.4499999999999997,width:10.450000000000001,pattern:"sine"},
 "cloudy-causeway":{amp:2.44,period:11,phase:2.82,width:11,pattern:"switchback"},
 "seesaw-skyway":{amp:2.96,period:13.1,phase:0.08999999999999986,width:11.55,pattern:"zigzag"},
 "swinging-safari":{amp:3.48,period:15.2,phase:0.45999999999999996,width:8.8,pattern:"scurve"},
 "puzzle-passage":{amp:4,period:17.3,phase:0.8300000000000001,width:9.350000000000001,pattern:"arc"},
 "cannonball-circus":{amp:4.52,period:19.4,phase:1.2000000000000002,width:9.9,pattern:"sine"},
 "punchy-promenade":{amp:1.4,period:21.5,phase:1.5699999999999994,width:10.450000000000001,pattern:"switchback"},
 "bubble-bayou":{amp:1.92,period:23.6,phase:1.9400000000000004,width:11,pattern:"zigzag"},
 "conveyor-crossing":{amp:2.44,period:25.700000000000003,phase:2.3099999999999996,width:11.55,pattern:"scurve"},
 "seaside-scramble":{amp:2.96,period:11,phase:2.679999999999999,width:8.8,pattern:"arc"},
 "starlight-stumble":{amp:3.48,period:13.1,phase:3.05,width:9.350000000000001,pattern:"sine"},
 "windy-window-walk":{amp:4,period:15.2,phase:0.31999999999999895,width:9.9,pattern:"switchback"},
 "cobweb-crossing":{amp:4.52,period:17.3,phase:0.69,width:10.450000000000001,pattern:"zigzag"},
 "frosty-fan-fair":{amp:1.4,period:19.4,phase:1.0599999999999992,width:11,pattern:"scurve"},
 "lava-lane-legs":{amp:1.92,period:21.5,phase:1.4300000000000002,width:11.55,pattern:"arc"},
 "neon-night-shift":{amp:2.44,period:23.6,phase:1.7999999999999994,width:8.8,pattern:"sine"},
 "royal-rumble-run":{amp:2.96,period:25.700000000000003,phase:2.1700000000000004,width:9.350000000000001,pattern:"switchback"},
 "marble-mountain":{amp:3.48,period:11,phase:2.5399999999999996,width:9.9,pattern:"zigzag"},
 "springboard-springs":{amp:4,period:13.1,phase:2.909999999999999,width:10.450000000000001,pattern:"scurve"},
 "shifting-shores":{amp:4.52,period:15.2,phase:0.17999999999999972,width:11,pattern:"arc"},
 "piston-playground":{amp:1.4,period:17.3,phase:0.5499999999999989,width:11.55,pattern:"sine"},
 "rainbow-rallyway":{amp:1.92,period:19.4,phase:0.9199999999999999,width:8.8,pattern:"switchback"},
 "midnight-maze":{amp:2.44,period:21.5,phase:1.2899999999999991,width:9.350000000000001,pattern:"zigzag"},
 "cloudburst-climb":{amp:2.96,period:23.6,phase:1.6600000000000001,width:9.9,pattern:"scurve"},
 "final-floatdown":{amp:3.48,period:25.700000000000003,phase:2.0299999999999994,width:10.450000000000001,pattern:"arc"}
};
// The 20 lift stages get individual curved routes instead of silently reusing Neon Run.
const liftStageEntries=Object.entries(LEVELS).filter(([,profile])=>profile.mechanic==="lift");
const liftRoutePatterns=["arc","zigzag","switchback","scurve"];
for(const [index,[id]] of liftStageEntries.entries()){
 ROUTES[id]={
  amp:2.25+(index%4)*.48,
  period:15+(index%5)*2.4,
  phase:(index*.73)%(Math.PI*2),
  width:9.4+(index%3)*.45,
  pattern:liftRoutePatterns[index%liftRoutePatterns.length]
 };
}
const route=ROUTES[requestedLevel]||ROUTES["neon-run"];
function routeWave(a){const p=a;if(route.pattern==="switchback")return Math.tanh(2.35*Math.sin(p));if(route.pattern==="zigzag")return Math.sin(p)+.42*Math.sin(p*2.6);if(route.pattern==="scurve")return Math.sin(p)+.38*Math.sin(p*2);if(route.pattern==="arc")return Math.sin(p*.58);return Math.sin(p)+.16*Math.sin(p*3);}
const routeStartWave=routeWave(route.phase);
const customRoutePoints=customLevelData&&Array.isArray(customLevelData.routePoints)&&customLevelData.routePoints.length>1?customLevelData.routePoints.map(p=>({x:Number(p.x)||0,z:Number(p.z)||0})).sort((a,b)=>b.z-a.z):[{x:0,z:7},{x:0,z:-43}];
const customRouteStartZ=customRoutePoints[0].z,customRouteFinishZ=customRoutePoints[customRoutePoints.length-1].z;
function routeCenterAt(z){if(customLevelData){if(z>=customRouteStartZ)return customRoutePoints[0].x;if(z<=customRouteFinishZ)return customRoutePoints[customRoutePoints.length-1].x;let i=1;while(i<customRoutePoints.length&&customRoutePoints[i].z>z)i++;const a=customRoutePoints[i-1],b=customRoutePoints[i],t=(a.z-z)/Math.max(.001,a.z-b.z);return a.x+(b.x-a.x)*t;}const p=(z-7)*Math.PI*2/route.period+route.phase;return route.amp*.72*(routeWave(p)-routeStartWave);}
function routeFrameAt(z){const c=routeCenterAt(z),slope=(routeCenterAt(z+.35)-routeCenterAt(z-.35))/.7,len=Math.hypot(1,slope);return{cx:c,fx:-slope/len,fz:-1/len,rx:1/len,rz:-slope/len};}
scene.background=new THREE.Color(level.sky);
scene.fog.color.set(level.sky);

const mat = (color, roughness=0.65, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const floorMat = mat(level.floor);
const platformMat = mat(level.sky,.48,.08);
const darkMat = mat(0x202b55);
const cyanMat = new THREE.MeshStandardMaterial({color:0x54f4ff, emissive:0x087caa, emissiveIntensity:2, metalness:.2, roughness:.25});
const pinkMat = new THREE.MeshStandardMaterial({color:0xff4c9a, emissive:0x8c1551, emissiveIntensity:1.3, roughness:.3});
const goldMat = new THREE.MeshStandardMaterial({color:0xffd66e, emissive:0x9c5c10, emissiveIntensity:1.2, roughness:.3});
const routeEdgeMat=new THREE.MeshStandardMaterial({color:level.sky,emissive:level.sky,emissiveIntensity:.18,roughness:.55});
const routeEdgeAlt=mat(level.floor,.45,.12);

// Reuse identical obstacle geometry instead of rebuilding it for every bar.
const boxGeometryCache=new Map(), cylinderGeometryCache=new Map();
function box(name, x,y,z, sx,sy,sz, material, cast=true) {
  const geometryKey=[sx,sy,sz].join(",");
  let geometry=boxGeometryCache.get(geometryKey);
  if(!geometry){geometry=new THREE.BoxGeometry(sx,sy,sz);boxGeometryCache.set(geometryKey,geometry);}
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name=name; mesh.position.set(x,y,z); mesh.castShadow=cast; mesh.receiveShadow=cast; scene.add(mesh); return mesh;
}
function cylinder(x,y,z,r1,r2,h,material,segments=24) {
  const geometryKey=[r1,r2,h,segments].join(",");
  let geometry=cylinderGeometryCache.get(geometryKey);
  if(!geometry){geometry=new THREE.CylinderGeometry(r1,r2,h,segments);cylinderGeometryCache.set(geometryKey,geometry);}
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z); mesh.castShadow=false; mesh.receiveShadow=false; scene.add(mesh); return mesh;
}

// Each main course is a segmented ribbon that physically bends through the arena.
if(customLevelData){
 for(let i=1;i<customRoutePoints.length;i++){const a=customRoutePoints[i-1],b=customRoutePoints[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),angle=Math.atan2(dx,dz),cx=(a.x+b.x)/2,cz=(a.z+b.z)/2;const segment=box("custom-route-segment",cx,-.29,cz,14.4,.58,len+.16,i%2?platformMat:floorMat);segment.rotation.y=angle;for(const side of [-1,1]){const rail=box("custom-route-edge",cx+Math.cos(angle)*side*7.05,.13,cz-Math.sin(angle)*side*7.05,.16,.26,len+.16,side<0?routeEdgeMat:routeEdgeAlt,false);rail.rotation.y=angle;}}
}else if(!HEX_SURVIVAL_COURSES.includes(requestedLevel)){

 for(let i=0;i<21;i++){
  const z=6.5-i*3.25,nz=z-3.25,cx=routeCenterAt(z),nx=routeCenterAt(nz),angle=Math.atan2(nx-cx,nz-z);
  const segment=box("route-segment",cx,-.29,(z+nz)/2,route.width,.58,3.55,i%2?platformMat:floorMat);segment.rotation.y=angle;
  for(const side of [-1,1]){
   const rail=box("route-edge",cx+Math.cos(angle)*side*(route.width/2-.08),.13,(z+nz)/2-Math.sin(angle)*side*(route.width/2-.08),.16,.26,3.55,side<0?routeEdgeMat:routeEdgeAlt,false);rail.rotation.y=angle;
  }
  if(i%2===0){const stripe=box("route-marking",cx,.012,(z+nz)/2,route.width*.82,.035,.09,mat(i%4?0x7189bd:0xa1aee0),false);stripe.rotation.y=angle;}
 }
}
box("start-pad",routeCenterAt(customLevelData?customRouteStartZ:7),.03,customLevelData?customRouteStartZ:7,route.width,.35,5,pinkMat);
box("finish-pad",routeCenterAt(customLevelData?customRouteFinishZ-2:-59),.05,customLevelData?customRouteFinishZ-2:-46,route.width,.4,5,goldMat);

// Molten underworld and three avoidable lava pools are present in every main course.
const lavaOceanMat=new THREE.MeshStandardMaterial({color:0x7b210d,emissive:0xff3b08,emissiveIntensity:1.15,roughness:.32,metalness:.05});
const lavaOcean=new THREE.Mesh(new THREE.PlaneGeometry(76,105),lavaOceanMat);
lavaOcean.rotation.x=-Math.PI/2;lavaOcean.position.set(0,-2.55,-25.5);scene.add(lavaOcean);
const holographicGrid=new THREE.GridHelper(105,52,0x35eaff,0x24527e);
holographicGrid.position.set(0,-2.48,-25.5);
holographicGrid.material.transparent=true;holographicGrid.material.opacity=.2;holographicGrid.material.depthWrite=false;
scene.add(holographicGrid);
const lavaGlowMat=new THREE.MeshStandardMaterial({color:0xff8a25,emissive:0xff3d00,emissiveIntensity:2.2,roughness:.25});
const lavaBubbleGeo=new THREE.SphereGeometry(.22,10,8);
const lavaPatches=[];
for(let i=0;i<3;i++){
 const z=[-16,-34,-51][i],side=i%2===0?-1:1,x=routeCenterAt(z)+side*route.width*.29;
 const pool=new THREE.Mesh(new THREE.CylinderGeometry(1.18,1.35,.1,20),lavaOceanMat);pool.position.set(x,.025,z);scene.add(pool);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(1.2,.12,8,24),goldMat);rim.rotation.x=Math.PI/2;rim.position.set(x,.105,z);scene.add(rim);
 const bubbles=[];
 for(let j=0;j<3;j++){const bubble=new THREE.Mesh(lavaBubbleGeo,lavaGlowMat);bubble.position.set(x+(j-1)*.42,.12,z+Math.sin(j*2)*.35);scene.add(bubble);bubbles.push(bubble);}
 lavaPatches.push({x,z,radius:1.18,pool,rim,bubbles,phase:i*1.7});
}


/* DISTINCT COURSE ARCHITECTURE
   The playable floor stays safe while each course gets a genuinely different
   silhouette, route language, and themed set of structures. */
const courseArt=new THREE.Group();scene.add(courseArt);
const themedMat=(color,emissive=0x000000)=>new THREE.MeshStandardMaterial({color,roughness:.72,emissive,emissiveIntensity:.45});
const artBox=(x,y,z,w,h,d,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=false;o.receiveShadow=false;courseArt.add(o);return o;};
const artRing=(x,y,z,r,m)=>{const o=new THREE.Mesh(new THREE.TorusGeometry(r,.22,8,28),m);o.position.set(x,y,z);courseArt.add(o);return o;};
const dataStreamGates=[];
if(DATA_STREAM_COURSES.includes(requestedLevel)){
 const beamMat=new THREE.MeshStandardMaterial({color:0x42f5ff,emissive:0x00baff,emissiveIntensity:2.4,metalness:.25,roughness:.2});
 const pinkBeam=new THREE.MeshStandardMaterial({color:0xff48d8,emissive:0xb800a7,emissiveIntensity:2.1,metalness:.2,roughness:.2});
 for(let i=0;i<4;i++){
  const z=-7-i*10,gate=new THREE.Group();gate.position.set(routeCenterAt(z),0,z);
  for(const x of [-5.5,5.5]){const post=new THREE.Mesh(new THREE.BoxGeometry(.24,4.8,.24),beamMat);post.position.set(x,2.4,0);gate.add(post);}
  const top=new THREE.Mesh(new THREE.BoxGeometry(11.2,.22,.24),pinkBeam);top.position.y=4.8;gate.add(top);
  const scan=new THREE.Mesh(new THREE.BoxGeometry(10.8,.18,.5),i%2?pinkBeam:beamMat);scan.position.y=1.1;gate.add(scan);
  scene.add(gate);dataStreamGates.push({gate,scan,phase:i*.9,speed:1.4+i*.13});
 }
}
const artColors={
 "neon-run":[0x17245d,0x42f5ff],"candy-canyon":[0x9d477b,0xffb6d8],
 "skyline-shuffle":[0x293d70,0x9bd8ff],"turbo-tunnel":[0x222c55,0xffb45e],
 "bubble-trouble":[0x493879,0xe6aaff],"final-frenzy":[0x783d4b,0xffd36c],
 "lava-leap":[0x632d2a,0xff8a42],"frostbite-falls":[0x4b829c,0xd7fbff],
 "jungle-jumble":[0x285b42,0x9ee66c],"clockwork-chaos":[0x66502e,0xffd36c],
 "prism-path":[0x55427c,0xf5aaff],"rocket-raceway":[0x343b70,0xff9a68],
 "crater-crash":[0x4b4268,0xffa0c8],"cloud-hop":[0x9bc8e5,0xffffff],
 "tidal-tumble":[0x226d78,0x8efff0],"marble-mayhem":[0x80516c,0xffc4df],
 "starfall-sprint":[0x252d69,0xffe58a],"champion-circuit":[0x673c59,0xffd16a],
 "lily-lagoon":[0x7bcbdc,0x276b76],
 "velocity-vault":[0x7189df,0x263a79],
 "wall-wave":[0xb58be5,0x49336f],
 "slime-slide":[0x8acb8a,0x315d4c],
 "pinball-panic":[0xd58ac0,0x62365f],
 "skybridge-scramble":[0x86b7e9,0x344d77],
 "magnet-mayhem":[0x8aa2b8,0x35475b],
 "conveyor-canyon":[0xd4a16e,0x795239],
 "hexa-hop":[0x83c5aa,0x315f56],
 "cannon-cove":[0x79b9d6,0x315c78],
 "windmill-works":[0xc5b879,0x655b35],
 "crystal-climb":[0x9b8be0,0x453c79],
 "disco-dash":[0xb57be0,0x38285f],
 "tumble-towers":[0xe09a79,0x6d4050],
 "bubble-barrage":[0x79c8e2,0x356e91],
 "glacier-glide":[0x9dd8ee,0x416c8b],
 "jungle-jumps":[0x7cbd76,0x315d3e],
 "laser-lab":[0x7887c8,0x303a70],
 "rainbow-rapids":[0x6fc9c3,0x286e77],
 "meteor-mayhem":[0x6c75a9,0x303653],
 "robo-rumble":[0x8a9bb4,0x38435d],
 "crown-rush":[0xd7b36e,0x6a4c35],
 "whirly-walkway":[0x315b88,0x8bc9f5],
 "tilt-tideway":[0x246b78,0x5ed4cf],
 "doorway-dash":[0x613a80,0xe2a4f4],
 "fruit-fall-frenzy":[0x8b4e35,0xffb36b],
 "hexagon-havoc":[0x286b61,0x8ee8c7],
 "jump-jam-junction":[0x563c83,0xd9a1ec],
 "rollaway-ridges":[0x4b6c91,0xb6d5ee],
 "block-party-bay":[0x78445e,0xf3a6b7],
 "slime-summit":[0x3e7446,0xa6e57c],
 "tailwind-tag":[0x315e80,0x9ad9ef],
 "hoop-harbor":[0x85602d,0xffd77d],
 "ski-slope-sprint":[0x477f9a,0xc4f2ff],
 "airtime-archipelago":[0x3c6796,0x8cd9ff],
 "hoverboard-harbor":[0x286477,0x76cbd6],
 "track-trickery":[0x713d67,0xeaa3c8],
 "pipe-dream-plaza":[0x3c5d86,0x91c9ed],
 "cloudy-causeway":[0x6e91b5,0xe1f4ff],
 "seesaw-skyway":[0x49558d,0xb2c7ff],
 "swinging-safari":[0x3f7045,0x9ddc82],
 "puzzle-passage":[0x59447d,0xc4a8ef],
 "cannonball-circus":[0x844c40,0xf3ad7c],
 "punchy-promenade":[0x85454b,0xffa4a4],
 "bubble-bayou":[0x286b79,0x87dce9],
 "conveyor-crossing":[0x775333,0xe6c18a],
 "seaside-scramble":[0x286b78,0x80d8e5],
 "starlight-stumble":[0x292e65,0x5969b8],
 "windy-window-walk":[0x45658a,0x9bc8e8],
 "cobweb-crossing":[0x4d416e,0xb5a1d9],
 "frosty-fan-fair":[0x477d9b,0xb9edff],
 "lava-lane-legs":[0x793b35,0xf28c68],
 "neon-night-shift":[0x30285f,0x7d8cff],
 "royal-rumble-run":[0x78502e,0xffd77d],
 "marble-mountain":[0x4c6078,0xc5d6e9],
 "springboard-springs":[0x34765d,0x9be9c2],
 "shifting-shores":[0x286b78,0x80d8e5],
 "piston-playground":[0x804b4c,0xffb6a0],
 "rainbow-rallyway":[0x347d79,0x9cf0d2],
 "midnight-maze":[0x302d54,0x6c6a9f],
 "cloudburst-climb":[0x466a96,0x9fcfff],
 "final-floatdown":[0x795338,0xffd98e]
};
const [trimColor,glowColor]=artColors[requestedLevel]||artColors["neon-run"];
const trimMat=themedMat(trimColor),glowMat=themedMat(glowColor,glowColor);

// Add a themed gateway sequence and one batched atmospheric particle field.
for(let i=0;i<6;i++){
 const z=2-i*9.1,x=routeCenterAt(z),side=i%2?1:-1;
 artBox(x-6.1,1.7,z,.28,3.4,.34,trimMat);
 artBox(x+6.1,1.7,z,.28,3.4,.34,trimMat);
 artBox(x,3.35,z,12.4,.22,.34,glowMat);
 artRing(x,3.05,z,1.15,glowMat);
 const beacon=new THREE.Mesh(new THREE.OctahedronGeometry(.38,0),glowMat);
 beacon.position.set(x+side*7.3,2.2,z);courseArt.add(beacon);
}
const ambiencePositions=[];
for(let i=0;i<72;i++){
 const z=8-(i*.83)%58,x=Math.sin(i*12.9898)*12.8,y=2.2+(i*7%13)*.72;
 ambiencePositions.push(x,y,z);
}
const ambienceGeo=new THREE.BufferGeometry();
ambienceGeo.setAttribute("position",new THREE.Float32BufferAttribute(ambiencePositions,3));
const ambience=new THREE.Points(ambienceGeo,new THREE.PointsMaterial({color:glowColor,size:.16,transparent:true,opacity:.72,sizeAttenuation:true}));
scene.add(ambience);
switch(requestedLevel){
 case "neon-run": // clean sprint stadium with illuminated lane dividers
  for(let i=0;i<12;i++){const z=5-i*4.5;artBox(-4.5,.12,z,.12,.22,3.5,glowMat);artBox(4.5,.12,z,.12,.22,3.5,glowMat);}
  for(const x of [-6,6])for(let i=0;i<5;i++)artBox(x,1.8,-i*10,1.1,3.6,1.1,trimMat);
  break;
 case "candy-canyon": // candy canyon walls and gumdrop pillars
  for(let i=0;i<10;i++){const z=3-i*5;artBox(-7,2,z,2.2,4+(i%3),4,trimMat);artBox(7,2,z,2.2,4+((i+1)%3),4,trimMat);const p=new THREE.Mesh(new THREE.SphereGeometry(1.1,16,12),glowMat);p.position.set(Math.sin(i*1.7)*4,1.1,z);p.scale.y=1.25;courseArt.add(p);}
  break;
 case "skyline-shuffle": // rooftop stepping skyline
  for(let i=0;i<9;i++){const x=i%2?5.8:-5.8,z=-i*5;artBox(x,1.1,z,3.5,2.2,4,trimMat);artBox(x,2.35,z,3.7,.18,4.2,glowMat);for(const dx of [-1.2,1.2])artBox(x+dx,2.8,z, .18,.9,.18,glowMat);}
  break;
 case "turbo-tunnel": // enclosed high-speed tunnel
  for(let i=0;i<8;i++){const z=3-i*6;artBox(-6.4,2.8,z,.5,5.6,.6,trimMat);artBox(6.4,2.8,z,.5,5.6,.6,trimMat);artBox(0,5.5,z,13,.45,.6,glowMat);}
  break;
 case "bubble-trouble": // round arena with concentric rings
  for(let i=0;i<5;i++){const ring=artRing(0,.25,-18,5+i*1.6,i%2?glowMat:trimMat);ring.rotation.x=Math.PI/2;}
  for(let i=0;i<14;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.55+(i%3)*.18,14,10),glowMat);b.position.set(Math.sin(i*2.4)*6,1.2+(i%4),-18+Math.cos(i*2.4)*6);courseArt.add(b);}
  break;
 case "final-frenzy": // championship colonnade
  for(let i=0;i<6;i++){const z=-i*8;for(const x of [-6,6])artBox(x,2.7,z,1,5.4,1,trimMat);artBox(0,5.35,z,13,.4,.7,glowMat);artRing(0,2.8,z,2.4,glowMat);}
  break;
 case "lava-leap": // volcanic ridges and glowing lava channels
  for(let i=0;i<10;i++){const z=3-i*5,x=Math.sin(i*1.9)*5;artBox(x, -.05,z,3.8,.3,3.8,trimMat);artBox(-7,.45,z,2,1.1,4,glowMat);artBox(7,.45,z,2,1.1,4,glowMat);}
  break;
 case "frostbite-falls": // ice cavern stalactites
  for(let i=0;i<18;i++){const x=(i%2?1:-1)*(5.5+(i%3)*.45),z=-i*2.8;const ic=new THREE.Mesh(new THREE.ConeGeometry(.75,3+(i%4),6),glowMat);ic.position.set(x,i%2?4.7:1.6,z);ic.rotation.z=i%2?Math.PI:0;courseArt.add(ic);}
  for(const x of [-6.7,6.7])artBox(x,1.5,-18,.55,3,62,trimMat);
  break;
 case "jungle-jumble": // dense jungle trunks, broad canopies and vines
  for(let i=0;i<18;i++){const x=(i%2?1:-1)*(5.5+(i%3)*.6),z=-i*2.6;artBox(x,2,z,.7,4,.7,trimMat);const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(1.8,1),glowMat);leaf.position.set(x,4.2,z);leaf.scale.set(1.4,.65,1.2);courseArt.add(leaf);if(i%3===0)artRing(x*.75,3,z,1.15,glowMat);}
  break;
 case "clockwork-chaos": // giant clock gears and brass rails
  for(let i=0;i<8;i++){const z=-i*5;const g=artRing(i%2?5.8:-5.8,2,z,1.6,glowMat);g.rotation.y=Math.PI/2;artBox(i%2?5.8:-5.8,.8,z,2,.3,2,trimMat);}
  for(let i=0;i<7;i++)artBox(0,.15,-i*6,12,.2,.24,glowMat);
  break;
 case "prism-path": // crystal forest
  for(let i=0;i<22;i++){const x=(i%2?1:-1)*(4.8+(i%4)*.6),z=-i*2.1;const c=new THREE.Mesh(new THREE.OctahedronGeometry(1.25+(i%3)*.25),i%2?glowMat:trimMat);c.position.set(x,1.7+(i%3)*.5,z);c.scale.y=1.7;courseArt.add(c);}
  break;
 case "rocket-raceway": // launch gantries and engine towers
  for(let i=0;i<6;i++){const z=2-i*8;for(const x of [-6.2,6.2]){artBox(x,2.8,z,.7,5.6,.7,trimMat);const flame=new THREE.Mesh(new THREE.ConeGeometry(.55,1.8,12),glowMat);flame.position.set(x,5.8,z);courseArt.add(flame);}artBox(0,5.5,z,13,.35,.5,glowMat);}
  break;
 case "crater-crash": // broken asteroid field
  for(let i=0;i<22;i++){const x=Math.sin(i*2.3)*7,z=-i*2.2;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.7+(i%4)*.25),trimMat);rock.position.set(x,.25,z);rock.scale.y=.55;courseArt.add(rock);if(i%3===0)artRing(x,.18,z,1.1,glowMat).rotation.x=Math.PI/2;}
  break;
 case "cloud-hop": // floating cloud banks and sky arches
  for(let i=0;i<14;i++){const cloud=new THREE.Group();cloud.position.set(Math.sin(i*1.4)*6,1+(i%3)*.65,-i*3.4);for(let j=0;j<6;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(.85+(j%2)*.2,12,10),glowMat);puff.position.set((j-2.5)*.65,Math.sin(j)*.18,0);cloud.add(puff);}courseArt.add(cloud);}
  break;
 case "tidal-tumble": // sea walls, buoys and wave markers
  for(let i=0;i<16;i++){const z=-i*3.7;for(const x of [-6.8,6.8]){const buoy=new THREE.Mesh(new THREE.SphereGeometry(.48,14,10),glowMat);buoy.position.set(x,1.3,z);courseArt.add(buoy);artBox(x,.4,z,.2,.8,.2,trimMat);}const w=artRing(0,.35,z,5.8,glowMat);w.rotation.x=Math.PI/2;}
  break;
 case "marble-mayhem": // polished marble maze walls
  for(let i=0;i<13;i++){const z=-i*3.8,x=(i%2?1:-1)*(2.5+(i%3));artBox(x,1.25,z,1.1,2.5,7,trimMat);artBox(-x,1.25,z-1.8,1.1,2.5,3.2,glowMat);}
  break;
 case "starfall-sprint": // night sky target corridor
  for(let i=0;i<22;i++){const x=Math.sin(i*1.8)*6,z=-i*2.2;const star=new THREE.Mesh(new THREE.OctahedronGeometry(.55+(i%3)*.2),glowMat);star.position.set(x,3+(i%4),z);star.rotation.set(.5,.5,.5);courseArt.add(star);artRing(x,star.position.y,z,1.1,trimMat);}
  break;
 case "champion-circuit": // grand arena stadium
  for(let i=0;i<10;i++){const z=-i*5.2;for(const x of [-7,7]){artBox(x,3,z,.9,6,1,trimMat);const orb=new THREE.Mesh(new THREE.SphereGeometry(.55,14,10),glowMat);orb.position.set(x,6.4,z);courseArt.add(orb);}if(i%2===0)artBox(0,5.8,z,14,.35,.6,glowMat);}
  break;
}

// Course-specific recipes below provide the obstacle mechanics for each level.
const lilyPads=[],movingBlocks=[],boostPads=[],bumpers=[];
const finishCenter=routeCenterAt(-46);
for(const x of [-4.7,4.7])box("gate-post",finishCenter+x,2.1,-46,.35,4.2,.45,cyanMat);
box("gate-top",finishCenter,4.1,-46,9.8,.35,.45,cyanMat);
const gateGlow = new THREE.PointLight(0x53f4ff, 35, 15);gateGlow.position.set(finishCenter,3,-46);scene.add(gateGlow);

// Shared hurdle and sweeper rows removed: each level uses its own signature hazards.
const sweepers=[];

// Every course gets its own large 3D landmark set and silhouette.
const signatureGroup=new THREE.Group();scene.add(signatureGroup);
const addRing=(x,y,z,r,material=goldMat)=>{const m=new THREE.Mesh(new THREE.TorusGeometry(r,.16,10,36),material);m.position.set(x,y,z);signatureGroup.add(m);return m;};
const addOrb=(x,y,z,r,material=cyanMat)=>{const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),material);m.position.set(x,y,z);signatureGroup.add(m);return m;};
const addPillar=(x,y,z,r,h,material=platformMat)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r*.8,r,h,8),material);m.position.set(x,y,z);signatureGroup.add(m);return m;};
const addArch=(z,width,height,material=cyanMat)=>{for(const x of [-width/2,width/2])box("signature-arch-post",x,height/2,z,.42,height,.5,material,false);box("signature-arch-top",0,height,z,width+.42,.42,.5,material,false);};
switch(requestedLevel){
 case "neon-run":
  for(let i=0;i<8;i++){addRing(i%2?8:-8,2.2+(i%3),-i*6-2,1.25,i%2?cyanMat:pinkMat);}
  break;
 case "candy-canyon":
  for(let i=0;i<9;i++){const x=Math.sin(i*1.4)*5,z=-i*5;addPillar(x,1.1,z,1.5,2.2,i%2?pinkMat:goldMat);addOrb(x,2.8,z,.42,cyanMat);}
  break;
 case "skyline-shuffle":
  for(let i=0;i<7;i++){const x=i%2?9:-9,z=-i*7;box("skyline-tower",x,3,z,2.4,6,2.4,i%2?cyanMat:platformMat,false);box("skyline-roof",x,6.2,z,3,.3,3,pinkMat,false);}
  break;
 case "turbo-tunnel":
  for(let i=0;i<7;i++)addArch(-i*6-1,12,5,i%2?pinkMat:cyanMat);
  break;
 case "bubble-trouble":
  for(let i=0;i<15;i++)addOrb(Math.sin(i*2.1)*9,1.5+(i%4)*.8,-i*3,.65+(i%3)*.25,i%2?pinkMat:cyanMat);
  break;
 case "final-frenzy":
  for(let i=0;i<6;i++){addArch(-i*7,11,4.5,i%2?goldMat:pinkMat);addRing(0,2.2,-i*7,2.1,cyanMat);}
  break;
 case "lava-leap":
  for(let i=0;i<10;i++){const x=Math.sin(i*2.4)*5;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(1.6,0),new THREE.MeshStandardMaterial({color:i%2?0x8f3e35:0x542c3b,roughness:1}));rock.position.set(x,-.1,-i*4);rock.scale.y=.48;signatureGroup.add(rock);addOrb(x,1.6,-i*4,.32,goldMat);}
  break;
 case "frostbite-falls":
  for(let i=0;i<12;i++){const x=i%2?8:-8,z=-i*4;const ice=new THREE.Mesh(new THREE.ConeGeometry(1.4,4,6),new THREE.MeshStandardMaterial({color:0xa8edff,roughness:.18,metalness:.12,transparent:true,opacity:.78}));ice.position.set(x,2,z);signatureGroup.add(ice);}
  break;
 case "jungle-jumble":
  for(let i=0;i<9;i++){const x=Math.sin(i*1.7)*8,z=-i*5;addPillar(x,3,z,.45,6,new THREE.MeshStandardMaterial({color:0x39744f,roughness:1}));const canopy=new THREE.Mesh(new THREE.IcosahedronGeometry(2.1,1),new THREE.MeshStandardMaterial({color:i%2?0x65bd68:0x31865c,roughness:1}));canopy.position.set(x,6,z);signatureGroup.add(canopy);addRing(x,4,z,1.1,goldMat);}
  break;
 case "clockwork-chaos":
  for(let i=0;i<8;i++){const gear=new THREE.Mesh(new THREE.TorusGeometry(1.5,.34,8,12),goldMat);gear.position.set(i%2?8:-8,2,-i*5);gear.rotation.x=Math.PI/2;signatureGroup.add(gear);addPillar(i%2?8:-8,.8,-i*5,.5,1.6,cyanMat);}
  break;
 case "prism-path":
  for(let i=0;i<11;i++){const gem=new THREE.Mesh(new THREE.OctahedronGeometry(1.15),new THREE.MeshStandardMaterial({color:[0x66eaff,0xff7bd5,0xffd86b][i%3],metalness:.35,roughness:.15,emissive:[0x124e88,0x7a1858,0x725019][i%3],emissiveIntensity:.65}));gem.position.set(Math.sin(i*1.3)*8,2.5,-i*4);gem.rotation.set(.3,.5,.2);signatureGroup.add(gem);}
  break;
 case "rocket-raceway":
  for(let i=0;i<5;i++){const z=-i*9;addPillar(-8,2,z,.8,4,cyanMat);addPillar(8,2,z,.8,4,pinkMat);addArch(z,15,5,goldMat);}
  break;
 case "crater-crash":
  for(let i=0;i<8;i++){const crater=new THREE.Mesh(new THREE.TorusGeometry(2.2,.55,8,20),new THREE.MeshStandardMaterial({color:0x665879,roughness:1}));crater.position.set(Math.sin(i*2)*8,-.15,-i*5);crater.rotation.x=Math.PI/2;signatureGroup.add(crater);addOrb(Math.sin(i*2)*8,1.2,-i*5,.6,pinkMat);}
  break;
 case "cloud-hop":
  for(let i=0;i<12;i++){const cloud=new THREE.Group();cloud.position.set(Math.sin(i*1.8)*9,1+(i%3),-i*4);for(let j=0;j<4;j++){const puff=new THREE.Mesh(new THREE.SphereGeometry(.9+(j%2)*.25,16,12),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}));puff.position.set((j-1.5)*.8,Math.sin(j)*.25,0);cloud.add(puff);}signatureGroup.add(cloud);}
  break;
 case "tidal-tumble":
  for(let i=0;i<8;i++){const wave=new THREE.Mesh(new THREE.TorusGeometry(5,.34,10,48,Math.PI),new THREE.MeshStandardMaterial({color:0x8ef6ed,emissive:0x147d91,emissiveIntensity:.8,roughness:.2}));wave.position.set(0,2.2,-i*5);wave.rotation.z=Math.PI;signatureGroup.add(wave);}
  break;
 case "marble-mayhem":
  for(let i=0;i<12;i++){const marble=new THREE.Mesh(new THREE.SphereGeometry(.9+(i%3)*.25,20,16),new THREE.MeshStandardMaterial({color:[0xff8cbd,0x8eeaff,0xffd66e][i%3],metalness:.55,roughness:.18}));marble.position.set(Math.sin(i*1.9)*8,1.4,-i*3.5);signatureGroup.add(marble);}
  break;
 case "starfall-sprint":
  for(let i=0;i<14;i++){const star=new THREE.Mesh(new THREE.OctahedronGeometry(.85),goldMat);star.position.set(Math.sin(i*1.6)*7,2.5+(i%3),-i*3);star.rotation.set(.4,.4,.4);signatureGroup.add(star);addRing(star.position.x,star.position.y,star.position.z,1.25,cyanMat);}
  break;
 case "champion-circuit":
  for(let i=0;i<4;i++){const z=-i*12;addArch(z,14,6,i%2?goldMat:cyanMat);addRing(0,3,z-4,3,pinkMat);for(const x of [-9,9])addPillar(x,3,z,1,6,goldMat);}
  break;
 default:
  for(let i=0;i<8;i++)addRing(i%2?8:-8,2,-i*6,1.2);
}



/* NEW ORIGINAL COURSE SILHOUETTES — each expansion level gets a signature structure. */
const EXTRA_STYLE={"lily-lagoon":"lily","velocity-vault":"track","wall-wave":"wall","slime-slide":"slide","pinball-panic":"pinball","skybridge-scramble":"bridge","magnet-mayhem":"magnet","conveyor-canyon":"conveyor","hexa-hop":"hex","cannon-cove":"cannon","windmill-works":"windmill","crystal-climb":"crystal","disco-dash":"disco","tumble-towers":"tower","bubble-barrage":"bubble","glacier-glide":"glacier","jungle-jumps":"jungle","laser-lab":"laser","rainbow-rapids":"rapids","meteor-mayhem":"meteor","robo-rumble":"robo","crown-rush":"crown",
 "whirly-walkway":"windmill",
 "tilt-tideway":"bridge",
 "doorway-dash":"wall",
 "fruit-fall-frenzy":"meteor",
 "hexagon-havoc":"hex",
 "jump-jam-junction":"disco",
 "rollaway-ridges":"glacier",
 "block-party-bay":"tower",
 "slime-summit":"slide",
 "tailwind-tag":"rapids",
 "hoop-harbor":"crystal",
 "ski-slope-sprint":"glacier",
 "airtime-archipelago":"bridge",
 "hoverboard-harbor":"track",
 "track-trickery":"track",
 "pipe-dream-plaza":"vertical",
 "cloudy-causeway":"vertical",
 "seesaw-skyway":"bridge",
 "swinging-safari":"jungle",
 "puzzle-passage":"wall",
 "cannonball-circus":"cannon",
 "punchy-promenade":"tower",
 "bubble-bayou":"bubble",
 "conveyor-crossing":"conveyor",
 "seaside-scramble":"rapids",
 "starlight-stumble":"meteor",
 "windy-window-walk":"windmill",
 "cobweb-crossing":"tower",
 "frosty-fan-fair":"glacier",
 "lava-lane-legs":"vertical",
 "neon-night-shift":"disco",
 "royal-rumble-run":"crown",
 "marble-mountain":"glacier",
 "springboard-springs":"lily",
 "shifting-shores":"bridge",
 "piston-playground":"tower",
 "rainbow-rallyway":"track",
 "midnight-maze":"wall",
 "cloudburst-climb":"vertical",
 "final-floatdown":"vertical"};
const extraStyle=EXTRA_STYLE[requestedLevel];
if(extraStyle){
 const railMat=glowMat,baseMat=trimMat;
 if(extraStyle==="lily"||extraStyle==="hex"||extraStyle==="bridge"||extraStyle==="jungle"||extraStyle==="crystal"){
  for(let i=0;i<12;i++){const z=-i*3.8-2,x=Math.sin(i*1.55)*4.1;
   if(extraStyle==="hex"){const h=new THREE.Mesh(new THREE.CylinderGeometry(1.65,1.65,.3,6),i%2?railMat:baseMat);h.position.set(x,.1,z);h.rotation.y=i*.18;courseArt.add(h);}
   else if(extraStyle==="crystal"){const c=new THREE.Mesh(new THREE.OctahedronGeometry(1.15+(i%3)*.25),i%2?railMat:baseMat);c.position.set(x,1.1,z);c.scale.y=1.8;courseArt.add(c);}
   else if(extraStyle==="jungle"){artBox(x,2,z,.55,4,.55,baseMat);const leaf=new THREE.Mesh(new THREE.IcosahedronGeometry(1.5,1),railMat);leaf.position.set(x,4,z);leaf.scale.y=.65;courseArt.add(leaf);}
   else {const pad=new THREE.Mesh(new THREE.CylinderGeometry(extraStyle==="lily"?1.5:1.05,extraStyle==="lily"?1.7:1.1,.38,extraStyle==="lily"?16:8),i%2?railMat:baseMat);pad.position.set(x,.25,z);courseArt.add(pad);if(extraStyle==="lily")artRing(x,.48,z,1.1,railMat);}
  }
 }
 if(extraStyle==="vertical"){for(let i=0;i<12;i++){const z=-i*3.8;const x=Math.sin(i*1.25)*4;artBox(x-2.3,2.5,z,.28,5,.28,baseMat);artBox(x+2.3,2.5,z,.28,5,.28,railMat);artRing(x,4.9,z,1.25,railMat);}}
  if(extraStyle==="track"||extraStyle==="disco"||extraStyle==="laser"){
  for(let i=0;i<12;i++){const z=-i*4;for(const x of [-4.2,0,4.2])artBox(x,.05,z,.12,.1,3.4,i%2?railMat:baseMat);if(extraStyle!=="track")artRing(0,2.3,z,2.1,railMat);}
 }
 if(extraStyle==="wall"||extraStyle==="tower"||extraStyle==="robo"){
  for(let i=0;i<10;i++){const z=-i*4.5;const x=i%2?4.8:-4.8;artBox(x,1.65,z,extraStyle==="wall"?2.8:1.2,3.3,extraStyle==="wall"?1.1:1.2,baseMat);if(extraStyle==="wall")artBox(-x,1.65,z-2.1,2.8,3.3,1.1,railMat);else artRing(x,2.8,z,1.2,railMat);}
 }
 if(extraStyle==="slide"||extraStyle==="rapids"||extraStyle==="conveyor"||extraStyle==="glacier"){
  for(let i=0;i<14;i++){const z=-i*3.2,x=Math.sin(i*.8)*4;const rail=artBox(x+(i%2?4.7:-4.7),.35,z,.35,.7,3.8,railMat);rail.rotation.y=Math.sin(i*.8)*.12;if(extraStyle==="glacier"){const ic=new THREE.Mesh(new THREE.ConeGeometry(.8,2.8,6),baseMat);ic.position.set(x,1.3,z);courseArt.add(ic);}}
 }
 if(extraStyle==="pinball"||extraStyle==="magnet"||extraStyle==="bubble"||extraStyle==="meteor"){
  for(let i=0;i<18;i++){const x=Math.sin(i*2.1)*5.8,z=-i*2.5;const r=extraStyle==="bubble"?new THREE.SphereGeometry(.7+(i%3)*.18,16,12):new THREE.DodecahedronGeometry(.75+(i%3)*.2);const o=new THREE.Mesh(r,i%2?railMat:baseMat);o.position.set(x,1+(i%3)*.6,z);courseArt.add(o);if(extraStyle==="pinball"||extraStyle==="magnet")artRing(x,1.2,z,1.15,railMat);}
 }
 if(extraStyle==="cannon"||extraStyle==="windmill"||extraStyle==="crown"){
  for(let i=0;i<8;i++){const z=-i*5.5,x=Math.sin(i*1.4)*4;artRing(x,2.2,z,extraStyle==="cannon"?1.7:2.1,railMat);if(extraStyle==="cannon"){const tube=new THREE.Mesh(new THREE.CylinderGeometry(.55,.75,3,12),baseMat);tube.position.set(x,1.2,z);tube.rotation.x=Math.PI/2;courseArt.add(tube);}else{artBox(x,2.2,z,extraStyle==="windmill"?4.4:.35,.25,.35,baseMat);artBox(x,2.2,z,.25,4.4,.35,railMat);}}
 }
}
// COURSE-SPECIFIC OBSTACLE SYSTEMS
// Each course has a different obstacle recipe and a different route rhythm.
const specialHazards=[];
const addHazard=(type,x,z,opts={})=>{
  const g=new THREE.Group();if(!customLevelData)x+=routeCenterAt(z);g.position.set(x,opts.y??.8,z);scene.add(g);
  const primary=opts.color??pinkMat;
  const makeBox=(px,py,pz,sx,sy,sz,m=primary)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(px,py,pz);o.castShadow=false;o.receiveShadow=false;g.add(o);return o;};
  const makeBall=(px,py,pz,r,m=primary)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,12,10),m);o.position.set(px,py,pz);o.castShadow=false;o.receiveShadow=false;g.add(o);return o;};
  const data={type,x,z,group:g,phase:opts.phase??0,speed:opts.speed??1.5,range:opts.range??3,hit:opts.hit??1.5};
  if(type==="pendulum"){data.arm=makeBox(0,-1.1,0,.22,2.4,.22,goldMat);data.weight=makeBall(0,-2.35,0,.72,pinkMat);}
  if(type==="conveyor"){data.deck=makeBox(0,0,0,5,.28,3,cyanMat);data.direction=opts.direction??1;}
  if(type==="crusher"){data.block=makeBox(0,0,0,3,2.2,2.5,goldMat);}
  if(type==="fan"){data.blades=new THREE.Group();g.add(data.blades);for(let i=0;i<4;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(3.1,.22,.42),cyanMat);b.rotation.z=i*Math.PI/2;data.blades.add(b);}}
  if(type==="spinner"){data.beam=makeBox(0,0,0,7,.28,.48,pinkMat);data.hub=makeBall(0,0,0,.55,goldMat);}
  if(type==="gate"){data.gate=makeBox(0,0,0,5,2.8,.55,pinkMat);}
  if(type==="bounce"){data.pad=makeBall(0,-.28,0,1.25,cyanMat);data.pad.scale.y=.28;}
  if(type==="seesaw"){data.plank=makeBox(0,0,0,6,.3,2.2,goldMat);}
  if(type==="zigzag"){data.wall=makeBox(0,0,0,1.2,2.2,5,pinkMat);}
  if(type==="falling"){data.rock=makeBox(0,0,0,2.2,2.2,2.2,goldMat);}
  if(type==="orbit"){data.orb=makeBall(data.range,0,0,.85,pinkMat);}
  if(type==="laser"){data.beam=makeBox(0,0,0,10,.16,.22,pinkMat);}
  if(type==="door"){data.left=makeBox(-1.3,0,0,2.4,2.8,.55,cyanMat);data.right=makeBox(1.3,0,0,2.4,2.8,.55,goldMat);}
  if(type==="piston"){data.piston=makeBox(0,0,0,2.2,1.5,2.2,pinkMat);}
  if(type==="wave"){data.wave=makeBox(0,0,0,11,1.2,.55,cyanMat);}
  if(type==="platform"){data.platform=makeBox(0,0,0,3.2,.35,3.2,goldMat);}
   if(type==="lift"){data.lift=makeBox(0,0,0,3.5,.42,3.5,cyanMat);data.baseY=opts.y??1.15;data.range=opts.range??.95;data.lastY=data.baseY;data.lastX=x;g.position.y=data.baseY;}
  if(type==="cloud"){data.cloud=new THREE.Group();g.add(data.cloud);for(let i=0;i<5;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(.72,16,12),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1}));puff.position.set((i-2)*.58,0,Math.abs(i-2)*.12);data.cloud.add(puff);}}
  specialHazards.push(data);return data;
};
const recipes={
 "neon-run":[["laser",-2,-8],["spinner",2,-17],["laser",-2,-29],["pendulum",2,-38],["fan",0,-13],["orbit",-3,-23],["crusher",3,-34],["bounce",0,-42]],
 "candy-canyon":[["bounce",-4,-8],["bounce",3,-16],["seesaw",0,-25],["bounce",-3,-36],["pendulum",2,-11],["orbit",-2,-21],["falling",3,-30],["spinner",0,-41]],
 "skyline-shuffle":[["platform",-4,-8],["platform",3,-16],["platform",-3,-25],["platform",4,-35],["crusher",0,-12],["pendulum",-2,-21],["laser",1,-31],["fan",-1,-41]],
 "turbo-tunnel":[["gate",0,-7],["gate",0,-15],["gate",0,-23],["gate",0,-32],["gate",0,-40],["laser",-3,-11],["spinner",3,-19],["piston",-2,-28],["fan",2,-37]],
 "bubble-trouble":[["orbit",-3,-8],["orbit",3,-16],["orbit",-3,-25],["orbit",3,-35],["spinner",0,-12],["fan",-2,-21],["pendulum",2,-30],["wave",0,-40]],
 "final-frenzy":[["crusher",-3,-7],["spinner",3,-14],["pendulum",-3,-22],["crusher",3,-31],["laser",0,-39],["fan",2,-10],["piston",-2,-18],["orbit",2,-27],["wave",0,-35]],
 "lava-leap":[["platform",-4,-8],["platform",0,-15],["platform",4,-22],["platform",0,-30],["platform",-4,-38],["bounce",2,-11],["pendulum",-2,-18],["falling",3,-27],["spinner",-1,-35],["crusher",2,-42]],
 "frostbite-falls":[["falling",-3,-8],["falling",3,-16],["falling",-3,-24],["falling",3,-33],["crusher",0,-12],["laser",-2,-20],["piston",2,-29],["fan",0,-39]],
 "jungle-jumble":[["zigzag",-3,-8],["zigzag",3,-17],["zigzag",-3,-27],["zigzag",3,-37],["orbit",0,-12],["pendulum",2,-22],["falling",-2,-32],["bounce",0,-42]],
 "clockwork-chaos":[["spinner",0,-7],["spinner",0,-15],["spinner",0,-23],["spinner",0,-31],["spinner",0,-39],["crusher",-3,-11],["piston",3,-19],["fan",-2,-27],["laser",2,-35],["pendulum",0,-43]],
 "prism-path":[["fan",-3,-8],["fan",3,-18],["fan",-3,-29],["fan",3,-39],["orbit",0,-12],["laser",-2,-23],["bounce",2,-33],["pendulum",0,-43]],
 "rocket-raceway":[["bounce",0,-7],["bounce",0,-16],["bounce",0,-25],["bounce",0,-34],["gate",-3,-11],["gate",3,-20],["spinner",-2,-29],["piston",2,-39]],
 "crater-crash":[["wave",0,-8],["wave",0,-18],["wave",0,-29],["wave",0,-39],["orbit",-3,-13],["crusher",3,-22],["pendulum",-2,-32],["fan",2,-42]],
 "cloud-hop":[["cloud",-4,-7],["cloud",4,-15],["cloud",-4,-23],["cloud",4,-31],["cloud",0,-39],["platform",0,-11],["bounce",2,-20],["orbit",-2,-29],["pendulum",0,-42]],
 "tidal-tumble":[["conveyor",0,-8],["conveyor",0,-18],["conveyor",0,-28],["conveyor",0,-38],["wave",-2,-13],["spinner",2,-23],["fan",-2,-33],["crusher",2,-43]],
 "marble-mayhem":[["door",0,-8],["door",0,-17],["door",0,-27],["door",0,-37],["orbit",-3,-12],["spinner",3,-22],["piston",-2,-32],["pendulum",2,-42]],
 "starfall-sprint":[["piston",-3,-8],["piston",3,-17],["piston",-3,-27],["piston",3,-37],["laser",0,-12],["fan",-2,-22],["orbit",2,-32],["crusher",0,-42]],
 "champion-circuit":[["pendulum",-3,-7],["seesaw",3,-15],["fan",-3,-23],["crusher",3,-31],["spinner",0,-39],["laser",-2,-11],["orbit",2,-20],["piston",-2,-29],["wave",2,-37],["gate",0,-44]],
 "lily-lagoon":[["bounce",-3,-6],["bounce",3,-11],["bounce",-2,-16],["bounce",4,-22],["bounce",-4,-28],["bounce",2,-34],["bounce",0,-40],["pendulum",2,-18],["spinner",-3,-30],["falling",3,-38]],
 "velocity-vault":[["gate",0,-6],["gate",-3,-12],["gate",3,-18],["gate",0,-24],["gate",-3,-31],["gate",3,-38],["spinner",0,-10],["laser",-2,-20],["piston",2,-29],["fan",0,-41]],
 "wall-wave":[["wave",0,-7],["door",0,-12],["wave",0,-17],["door",0,-22],["wave",0,-27],["door",0,-32],["wave",0,-37],["spinner",0,-10],["crusher",3,-25],["pendulum",-3,-40]],
 "slime-slide":[["bounce",-3,-7],["bounce",3,-14],["seesaw",0,-20],["bounce",-3,-27],["spinner",3,-34],["bounce",0,-41],["orbit",-2,-12],["pendulum",2,-24],["falling",-3,-34],["fan",2,-42]],
 "pinball-panic":[["orbit",-3,-7],["orbit",3,-13],["bounce",0,-18],["spinner",0,-23],["orbit",-3,-29],["bounce",3,-34],["orbit",0,-40],["pendulum",-3,-16],["fan",3,-28],["crusher",0,-43]],
 "skybridge-scramble":[["platform",-4,-7],["platform",4,-13],["platform",-3,-20],["platform",3,-27],["platform",-4,-34],["platform",0,-41],["pendulum",2,-11],["crusher",-2,-23],["laser",2,-34],["fan",0,-42]],
 "magnet-mayhem":[["orbit",-3,-7],["orbit",3,-12],["gate",0,-17],["orbit",-3,-23],["crusher",3,-28],["orbit",0,-34],["spinner",-2,-40],["pendulum",3,-15],["laser",-3,-30],["piston",2,-43]],
 "conveyor-canyon":[["conveyor",0,-7],["conveyor",-3,-13],["conveyor",3,-19],["conveyor",0,-25],["conveyor",-3,-31],["conveyor",3,-37],["spinner",0,-11],["wave",0,-22],["crusher",3,-33],["pendulum",-3,-42]],
 "hexa-hop":[["falling",-3,-7],["falling",3,-12],["falling",-3,-17],["falling",3,-22],["falling",-3,-27],["falling",3,-32],["falling",0,-37],["spinner",0,-10],["orbit",-3,-25],["wave",2,-41]],
 "cannon-cove":[["falling",-3,-7],["falling",3,-13],["bounce",0,-18],["falling",-3,-24],["falling",3,-30],["bounce",0,-36],["orbit",-3,-12],["spinner",3,-25],["pendulum",0,-34],["crusher",2,-42]],
 "windmill-works":[["fan",-3,-7],["fan",3,-14],["spinner",0,-20],["fan",-3,-27],["fan",3,-34],["spinner",0,-41],["pendulum",-2,-12],["wave",2,-24],["crusher",-3,-34],["piston",3,-43]],
 "crystal-climb":[["platform",-3,-7],["platform",3,-13],["platform",-4,-19],["platform",4,-25],["platform",-3,-31],["platform",3,-37],["platform",0,-43],["bounce",0,-16],["pendulum",2,-29],["falling",-2,-40]],
 "disco-dash":[["spinner",0,-7],["laser",0,-12],["spinner",0,-17],["laser",0,-22],["spinner",0,-27],["laser",0,-32],["spinner",0,-37],["fan",-3,-14],["fan",3,-28],["pendulum",0,-42]],
 "tumble-towers":[["crusher",-3,-7],["platform",3,-13],["pendulum",-3,-19],["platform",3,-25],["falling",-3,-31],["platform",3,-37],["crusher",0,-42],["spinner",2,-16],["laser",-2,-29],["fan",0,-40]],
 "bubble-barrage":[["orbit",-3,-7],["orbit",3,-12],["orbit",-3,-17],["orbit",3,-22],["orbit",-3,-27],["orbit",3,-32],["orbit",0,-38],["bounce",0,-10],["spinner",0,-25],["wave",0,-42]],
 "glacier-glide":[["falling",-3,-7],["falling",3,-14],["spinner",0,-20],["falling",-3,-27],["falling",3,-34],["laser",0,-40],["conveyor",-3,-12],["pendulum",3,-25],["crusher",0,-35],["fan",2,-43]],
 "jungle-jumps":[["bounce",-3,-7],["platform",3,-13],["bounce",-3,-19],["platform",3,-25],["bounce",-3,-31],["platform",0,-37],["pendulum",2,-12],["orbit",-2,-24],["falling",3,-34],["spinner",0,-42]],
 "laser-lab":[["laser",0,-6],["laser",-3,-11],["laser",3,-16],["piston",0,-21],["laser",-3,-26],["laser",3,-31],["piston",0,-36],["spinner",-2,-14],["fan",2,-28],["crusher",0,-42]],
 "rainbow-rapids":[["wave",0,-7],["conveyor",-3,-13],["wave",0,-19],["conveyor",3,-25],["wave",0,-31],["spinner",0,-37],["bounce",-3,-12],["pendulum",3,-24],["fan",-2,-34],["crusher",2,-43]],
 "meteor-mayhem":[["falling",-3,-7],["falling",3,-12],["falling",0,-17],["falling",-3,-22],["falling",3,-27],["falling",0,-32],["falling",-3,-37],["wave",0,-11],["orbit",3,-25],["crusher",-2,-42]],
 "robo-rumble":[["spinner",0,-6],["piston",-3,-11],["spinner",0,-16],["piston",3,-21],["spinner",0,-26],["piston",-3,-31],["spinner",0,-36],["crusher",3,-13],["fan",-3,-28],["pendulum",0,-42]],
 "crown-rush":[["pendulum",-3,-7],["spinner",3,-13],["crusher",-3,-19],["fan",3,-25],["laser",0,-31],["orbit",-3,-37],["gate",3,-42],["piston",0,-16],["wave",0,-28],["falling",3,-40]],
 "whirly-walkway":[["fan",-3,-8],["spinner",3,-15],["fan",0,-23],["pendulum",-3,-31],["spinner",3,-39],["gate",0,-44]],
 "tilt-tideway":[["seesaw",-3,-8],["seesaw",3,-16],["platform",0,-24],["seesaw",-3,-32],["seesaw",3,-40],["gate",0,-45]],
 "doorway-dash":[["door",0,-8],["door",0,-17],["door",0,-26],["door",0,-35],["spinner",0,-42]],
 "fruit-fall-frenzy":[["orbit",-3,-8],["orbit",3,-16],["falling",0,-24],["orbit",-3,-32],["falling",3,-40],["wave",0,-45]],
 "hexagon-havoc":[["platform",-3,-8],["platform",3,-14],["platform",-3,-20],["platform",3,-26],["platform",-3,-32],["platform",3,-38]],
 "jump-jam-junction":[["spinner",0,-8],["spinner",0,-16],["spinner",0,-24],["spinner",0,-32],["spinner",0,-40]],
 "rollaway-ridges":[["orbit",-3,-8],["orbit",3,-16],["platform",0,-24],["orbit",-3,-32],["orbit",3,-40]],
 "block-party-bay":[["crusher",-3,-8],["crusher",3,-16],["piston",0,-24],["crusher",-3,-32],["piston",3,-40]],
 "slime-summit":[["bounce",-3,-8],["piston",3,-15],["bounce",0,-22],["crusher",-3,-30],["bounce",3,-38]],
 "tailwind-tag":[["fan",-3,-8],["fan",3,-16],["orbit",0,-24],["fan",-3,-32],["fan",3,-40]],
 "hoop-harbor":[["platform",-3,-8],["platform",3,-14],["bounce",0,-20],["platform",-3,-27],["platform",3,-34],["bounce",0,-41]],
 "ski-slope-sprint":[["gate",-3,-8],["gate",3,-15],["spinner",0,-22],["gate",-3,-30],["gate",3,-38]],
 "airtime-archipelago":[["cloud",-3,-8],["platform",3,-15],["bounce",-3,-22],["cloud",3,-29],["platform",0,-36],["bounce",0,-43]],
 "hoverboard-harbor":[["conveyor",0,-8],["gate",-3,-16],["gate",3,-24],["spinner",0,-32],["conveyor",0,-40]],
 "track-trickery":[["gate",-3,-8],["gate",3,-15],["gate",0,-22],["piston",-3,-30],["gate",3,-38]],
 "pipe-dream-plaza":[["platform",-3,-8],["bounce",3,-15],["platform",0,-22],["fan",-3,-30],["platform",3,-38]],
 "cloudy-causeway":[["cloud",-3,-8],["cloud",3,-16],["platform",0,-24],["cloud",-3,-32],["cloud",3,-40]],
 "seesaw-skyway":[["seesaw",-3,-8],["seesaw",3,-16],["seesaw",0,-24],["seesaw",-3,-32],["seesaw",3,-40]],
 "swinging-safari":[["pendulum",-3,-8],["pendulum",3,-16],["fan",0,-24],["pendulum",-3,-32],["bounce",3,-40]],
 "puzzle-passage":[["door",0,-8],["door",0,-16],["door",0,-24],["door",0,-32],["door",0,-40]],
 "cannonball-circus":[["orbit",-3,-8],["orbit",3,-16],["bounce",0,-24],["orbit",-3,-32],["bounce",3,-40]],
 "punchy-promenade":[["piston",-3,-8],["piston",3,-16],["crusher",0,-24],["piston",-3,-32],["crusher",3,-40]],
 "bubble-bayou":[["orbit",-3,-8],["orbit",3,-16],["wave",0,-24],["orbit",-3,-32],["orbit",3,-40]],
 "conveyor-crossing":[["conveyor",-3,-8],["conveyor",3,-16],["conveyor",0,-24],["spinner",-3,-32],["conveyor",3,-40]],
 "seaside-scramble":[["platform",-3,-8],["wave",3,-16],["platform",0,-24],["fan",-3,-32],["platform",3,-40]],
 "starlight-stumble":[["falling",-3,-8],["falling",3,-16],["wave",0,-24],["falling",-3,-32],["orbit",3,-40]],
 "windy-window-walk":[["fan",0,-8],["door",0,-16],["fan",0,-24],["door",0,-32],["fan",0,-40]],
 "cobweb-crossing":[["platform",-3,-8],["pendulum",3,-16],["platform",0,-24],["pendulum",-3,-32],["platform",3,-40]],
 "frosty-fan-fair":[["fan",-3,-8],["fan",3,-16],["spinner",0,-24],["fan",-3,-32],["fan",3,-40]],
 "lava-lane-legs":[["platform",-3,-8],["platform",3,-16],["bounce",0,-24],["platform",-3,-32],["platform",3,-40]],
 "neon-night-shift":[["gate",-3,-8],["gate",3,-15],["laser",0,-22],["gate",-3,-30],["gate",3,-38]],
 "royal-rumble-run":[["spinner",0,-8],["pendulum",-3,-16],["crusher",3,-24],["spinner",0,-32],["gate",0,-40]],
 "marble-mountain":[["orbit",-3,-8],["orbit",3,-16],["platform",0,-24],["orbit",-3,-32],["orbit",3,-40]],
 "springboard-springs":[["bounce",-3,-8],["bounce",3,-14],["bounce",-3,-20],["bounce",3,-27],["bounce",0,-34],["bounce",0,-41]],
 "shifting-shores":[["platform",-3,-8],["platform",3,-16],["seesaw",0,-24],["platform",-3,-32],["platform",3,-40]],
 "piston-playground":[["piston",-3,-8],["piston",3,-16],["crusher",0,-24],["piston",-3,-32],["crusher",3,-40]],
 "rainbow-rallyway":[["gate",-3,-8],["spinner",3,-16],["gate",0,-24],["spinner",-3,-32],["gate",3,-40]],
 "midnight-maze":[["door",0,-8],["door",0,-15],["door",0,-22],["door",0,-29],["door",0,-36],["door",0,-43]],
 "cloudburst-climb":[["cloud",-3,-8],["bounce",3,-15],["cloud",0,-22],["fan",-3,-30],["cloud",3,-38]],
 "final-floatdown":[["platform",-3,-8],["spinner",3,-16],["cloud",0,-24],["pendulum",-3,-32],["platform",3,-40],["gate",0,-45]]
};
const customTypes=new Set(["pendulum","conveyor","crusher","fan","spinner","gate","bounce","seesaw","zigzag","falling","orbit","laser","door","piston","wave","platform","cloud","lift"]);
// Each official course gets a deterministic, course-specific obstacle choreography.
// The seeded shuffle changes hazard order, lane, timing and spacing; the authored
// course themes, objective rules, route shape and physics profile remain intact.
function courseSeed(value){
 let h=2166136261;
 for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}
 return h>>>0;
}
function makeCourseRecipe(id){
 const seed=courseSeed(id);
 let state=seed||1;
 const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
 const archetype=COURSE_ARCHETYPE_BY_ID[id]||"obstacle-race";

 // Use the hand-authored obstacle choreography for the 80 designed courses.
 // Previously this table was never read: every level got the same random recipe generator.
 const authored=recipes[id];
 if(authored?.length){
  return authored.map(([type,x,z,options={}],index)=>[type,
   THREE.MathUtils.clamp(Number(x)||0,-4.4,4.4),Number(z),
   {...options,phase:options.phase??random()*Math.PI*2,
    speed:options.speed??(.92+random()*.58),
    range:options.range??(2.1+random()*1.35),
    direction:options.direction??(random()>.5?1:-1)}
  ]);
 }

 // The 20 lift rounds have their own authored set-piece blueprints.
 // Each family gets a different sequence and each stage selects a distinct variant.
 const liftBlueprints={
  "slime-climb":[
   [["crusher",-3,-7],["wave",3,-12],["piston",0,-17],["falling",-3,-22],["laser",3,-27],["crusher",0,-32],["wave",-3,-37],["piston",3,-42]],
   [["wave",0,-7],["crusher",-3,-12],["laser",3,-17],["piston",0,-22],["falling",3,-27],["wave",-3,-32],["crusher",3,-37],["laser",0,-42]]
  ],
  "seesaw-scramble":[
   [["seesaw",-3,-7],["pendulum",3,-12],["spinner",0,-17],["seesaw",3,-22],["fan",-3,-27],["wave",0,-32],["seesaw",-3,-37],["gate",3,-42]],
   [["pendulum",-3,-7],["seesaw",3,-12],["fan",0,-17],["spinner",-3,-22],["seesaw",3,-27],["gate",0,-32],["wave",-3,-37],["seesaw",3,-42]]
  ],
  "door-dash":[
   [["door",0,-7],["gate",-3,-12],["door",0,-17],["piston",3,-22],["door",0,-27],["spinner",-3,-32],["door",0,-37],["crusher",3,-42]],
   [["gate",0,-7],["door",0,-12],["spinner",3,-17],["door",0,-22],["piston",-3,-27],["door",0,-32],["crusher",3,-37],["door",0,-42]]
  ],
  "roll-out-survival":[
   [["wave",0,-7],["spinner",-3,-12],["wave",0,-17],["pendulum",3,-22],["fan",-3,-27],["wave",0,-32],["orbit",3,-37],["crusher",-3,-42]],
   [["spinner",3,-7],["wave",0,-12],["fan",-3,-17],["wave",0,-22],["orbit",3,-27],["pendulum",-3,-32],["wave",0,-37],["crusher",3,-42]]
  ],
  "tiptoe-trail":[
   [["cloud",-3,-7],["platform",3,-12],["falling",0,-17],["cloud",3,-22],["gate",-3,-27],["platform",0,-32],["cloud",-3,-37],["bounce",3,-42]],
   [["platform",3,-7],["cloud",-3,-12],["door",0,-17],["cloud",3,-22],["falling",-3,-27],["platform",0,-32],["bounce",3,-37],["cloud",-3,-42]]
  ],
  "big-fans":[
   [["fan",-3,-7],["pendulum",3,-12],["fan",0,-17],["spinner",-3,-22],["fan",3,-27],["wave",0,-32],["fan",-3,-37],["crusher",3,-42]],
   [["pendulum",-3,-7],["fan",3,-12],["spinner",0,-17],["fan",-3,-22],["wave",3,-27],["fan",0,-32],["crusher",-3,-37],["fan",3,-42]]
  ],
  "bounce-party":[
   [["bounce",-3,-7],["platform",3,-12],["bounce",0,-17],["cloud",-3,-22],["bounce",3,-27],["fan",0,-32],["bounce",-3,-37],["gate",3,-42]],
   [["cloud",3,-7],["bounce",-3,-12],["fan",0,-17],["bounce",3,-22],["platform",-3,-27],["bounce",0,-32],["gate",3,-37],["bounce",-3,-42]]
  ],
  "conveyor-chaos":[
   [["conveyor",0,-7],["piston",-3,-12],["conveyor",3,-17],["spinner",0,-22],["conveyor",-3,-27],["gate",3,-32],["conveyor",0,-37],["crusher",-3,-42]],
   [["piston",0,-7],["conveyor",-3,-12],["gate",3,-17],["conveyor",0,-22],["spinner",-3,-27],["conveyor",3,-32],["crusher",0,-37],["conveyor",-3,-42]]
  ]
 };
 if(LEVELS[id]?.mechanic==="lift"){
  const variants=liftBlueprints[archetype]||liftBlueprints["tiptoe-trail"];
  const blueprint=variants[seed%variants.length];
  return blueprint.map(([type,x,z],index)=>[type,x,z,{
   phase:random()*Math.PI*2,speed:.95+random()*.5,
   range:2.2+random()*1.1,direction:random()>.5?1:-1
  }]);
 }
 const hazardPools={
  "hex-survival":["pendulum","spinner","fan","wave","orbit","falling"],
  "data-streams":["laser","conveyor","gate","wave","spinner","piston"],
  "slime-climb":["crusher","wave","falling","piston","laser","pendulum"],
  "seesaw-scramble":["seesaw","pendulum","spinner","platform","fan","wave"],
  "door-dash":["door","gate","zigzag","crusher","piston","spinner"],
  "roll-out-survival":["spinner","wave","pendulum","fan","orbit","falling"],
  "tiptoe-trail":["platform","cloud","falling","door","bounce","gate"],
  "big-fans":["fan","pendulum","platform","wave","bounce","spinner"],
  "bounce-party":["bounce","platform","cloud","fan","lift","gate"],
  "conveyor-chaos":["conveyor","spinner","piston","gate","wave","platform"],
  "obstacle-race":["pendulum","conveyor","crusher","fan","spinner","gate","bounce","seesaw","zigzag","falling","orbit","laser","door","piston","wave","platform","cloud","lift"]
 };
 const hazardTypes=hazardPools[archetype]||hazardPools["obstacle-race"];
 const shuffled=[...hazardTypes];
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 const layout=Math.floor(random()*8);
 const laneFor=i=>{
   const t=i/8;
   if(layout===0)return [-4,0,4,0,-4,0,4,0,0][i];
   if(layout===1)return i%2?-3.7:3.7;
   if(layout===2)return Math.sin(i*1.15)*4.1;
   if(layout===3)return (i%3-1)*3.8;
   if(layout===4)return Math.cos(t*Math.PI*2)*3.9;
   if(layout===5)return (i<4?-1:1)*(i%2?1.8:4);
   if(layout===6)return Math.sin(t*Math.PI*3)*4;
   return random()*7.6-3.8;
 };
 return Array.from({length:9},(_,i)=>{
   const type=shuffled[(i+layout)%shuffled.length];
   const spacing=4.05+random()*1.15;
   const z=-6.5-i*spacing;
   return [type,THREE.MathUtils.clamp(laneFor(i),-4.2,4.2),z,{
     phase:random()*Math.PI*2,
     speed:.85+random()*1.35,
     range:1.8+random()*2.5,
     direction:random()>.5?1:-1,
     y:type==="lift"?1.25:undefined
   }];
 });
}
const activeRecipe=customLevelData
 ?customLevelData.obstacles.filter(o=>o&&customTypes.has(o.type)).slice(0,180).map(o=>[o.type,Number(o.x)||0,Number(o.z)||-8,{}])
 :makeCourseRecipe(requestedLevel);
window.__BLOB_COURSE_ARCHETYPE=COURSE_ARCHETYPE_BY_ID[requestedLevel]||"obstacle-race";
window.__BLOB_PHYSICS_PROFILE={model:"accelerated-capsule-controller",groundAcceleration:34,airAcceleration:13,groundDrag:12,airDrag:1.6,collisionStumbleSeconds:.62,knockbackSpeed:7.2};
for(const [type,x,z,options={}] of activeRecipe)addHazard(type,x,z,{phase:options.phase??Math.abs(z)*.17,speed:options.speed??1.5,range:options.range??3,direction:options.direction??(z%2?1:-1),y:options.y});


/* DISTINCT GAMEPLAY OBJECTIVES — every course plays by its own rules. */
const MODE={
 "neon-run":{title:"SPRINT RACE",hint:"Reach the finish as fast as possible.",kind:"race",goal:1},
 "candy-canyon":{title:"CANDY COLLECTOR",hint:"Collect 8 candy gems to open the exit.",kind:"collect",goal:8},
 "skyline-shuffle":{title:"ROOFTOP CHECKPOINTS",hint:"Touch all 5 rooftop checkpoints in order.",kind:"checkpoints",goal:5},
 "turbo-tunnel":{title:"TURBO TIME TRIAL",hint:"Activate 4 boost gates, then reach the finish.",kind:"boosts",goal:4},
 "bubble-trouble":{title:"BUBBLE SURVIVOR",hint:"Stay in the arena until the 45-second timer ends.",kind:"survive",goal:45},
 "final-frenzy":{title:"FINAL FRENZY",hint:"Collect 5 crowns and reach the finish.",kind:"crowns",goal:5},
 "lava-leap":{title:"LAVA ISLAND HOP",hint:"Land on 6 safe islands to unlock the finish.",kind:"islands",goal:6},
 "frostbite-falls":{title:"ICE BREAKER",hint:"Break 7 falling ice blocks by dashing into them.",kind:"break",goal:7},
 "jungle-jumble":{title:"JUNGLE SWITCH HUNT",hint:"Find and touch all 4 jungle switches.",kind:"switches",goal:4},
 "clockwork-chaos":{title:"GEAR GRAB",hint:"Collect 10 spinning gears before time runs out.",kind:"gears",goal:10},
 "prism-path":{title:"PRISM RING RUN",hint:"Jump through 7 floating prism rings.",kind:"rings",goal:7},
 "rocket-raceway":{title:"ROCKET CHARGE",hint:"Charge 5 rocket pads, then reach the finish.",kind:"charge",goal:5},
 "crater-crash":{title:"CRATER SURVIVAL",hint:"Avoid the moving crater waves for 40 seconds.",kind:"survive",goal:40},
 "cloud-hop":{title:"CLOUD STAR HUNT",hint:"Collect 6 stars across the floating clouds.",kind:"stars",goal:6},
 "tidal-tumble":{title:"TIDAL ESCAPE",hint:"Outrun the rising tide and reach the finish.",kind:"tide",goal:1},
 "marble-mayhem":{title:"MARBLE MAZE",hint:"Pass through 5 doors in the correct order.",kind:"doors",goal:5},
 "starfall-sprint":{title:"STARFALL TARGETS",hint:"Dash through 9 falling star targets.",kind:"targets",goal:9},
 "champion-circuit":{title:"CHAMPION GAUNTLET",hint:"Collect 3 medals and cross the finish line.",kind:"medals",goal:3},
 "lily-lagoon":{title:"LILY LAGOON",hint:"Bounce across the lily pads and reach the finish.",kind:"islands",goal:7},
 "velocity-vault":{title:"VELOCITY VAULT",hint:"Hit six boost gates and race to the finish.",kind:"boosts",goal:6},
 "wall-wave":{title:"WALL WAVE",hint:"Stay in the arena for 35 seconds while walls sweep across.",kind:"survive",goal:35},
 "slime-slide":{title:"SLIME SLIDE",hint:"Ride the twisting slime chute and reach the finish.",kind:"race",goal:1},
 "pinball-panic":{title:"PINBALL PANIC",hint:"Collect 8 energy orbs while dodging pinball bumpers.",kind:"collect",goal:8},
 "skybridge-scramble":{title:"SKYBRIDGE SCRAMBLE",hint:"Touch all 6 skybridge checkpoints in order.",kind:"checkpoints",goal:6},
 "magnet-mayhem":{title:"MAGNET MAYHEM",hint:"Collect 8 power gears while avoiding magnetic hazards.",kind:"gears",goal:8},
 "conveyor-canyon":{title:"CONVEYOR CANYON",hint:"Survive the moving conveyor arena for 40 seconds.",kind:"survive",goal:40},
 "hexa-hop":{title:"HEXA HOP",hint:"Survive the hex arena for 45 seconds without falling.",kind:"survive",goal:45},
 "cannon-cove":{title:"CANNON COVE",hint:"Collect 6 signal stars across the cannon course.",kind:"stars",goal:6},
 "windmill-works":{title:"WINDMILL WORKS",hint:"Weave through the rotating windmills and reach the finish.",kind:"race",goal:1},
 "crystal-climb":{title:"CRYSTAL CLIMB",hint:"Jump through 7 crystal rings on the climb.",kind:"rings",goal:7},
 "disco-dash":{title:"DISCO DASH",hint:"Survive the disco arena for 35 seconds.",kind:"survive",goal:35},
 "tumble-towers":{title:"TUMBLE TOWERS",hint:"Race through the tower gauntlet to the finish.",kind:"race",goal:1},
 "bubble-barrage":{title:"BUBBLE BARRAGE",hint:"Survive the bubble arena for 40 seconds.",kind:"survive",goal:40},
 "glacier-glide":{title:"GLACIER GLIDE",hint:"Race across the icy turns and reach the finish.",kind:"race",goal:1},
 "jungle-jumps":{title:"JUNGLE JUMPS",hint:"Land on 6 jungle stepping platforms.",kind:"islands",goal:6},
 "laser-lab":{title:"LASER LAB",hint:"Dash through 9 laser targets and reach the finish.",kind:"targets",goal:9},
 "rainbow-rapids":{title:"RAINBOW RAPIDS",hint:"Race down the twisting rapids to the finish.",kind:"race",goal:1},
 "meteor-mayhem":{title:"METEOR MAYHEM",hint:"Survive the meteor shower for 45 seconds.",kind:"survive",goal:45},
 "robo-rumble":{title:"ROBO RUMBLE",hint:"Collect 10 robot gears while dodging machinery.",kind:"gears",goal:10},
 "crown-rush":{title:"CROWN RUSH",hint:"Collect 3 medals and finish the royal gauntlet.",kind:"medals",goal:3},
 "whirly-walkway":{title:"WHIRLY WALKWAY",hint:"Thread through rotating fans and reach the finish.",kind:"race",goal:1},
 "tilt-tideway":{title:"TILT TIDEWAY",hint:"Cross tilting decks and touch five route beacons.",kind:"checkpoints",goal:5},
 "doorway-dash":{title:"DOORWAY DASH",hint:"Find the open passage through four shifting door banks.",kind:"checkpoints",goal:4},
 "fruit-fall-frenzy":{title:"FRUIT FALL FRENZY",hint:"Dodge rolling fruit-shaped hazards in a sunny orchard arena.",kind:"survive",goal:45},
 "hexagon-havoc":{title:"HEXAGON HAVOC",hint:"Stay on the safe platforms while the arena gets tougher.",kind:"survive",goal:50},
 "jump-jam-junction":{title:"JUMP JAM JUNCTION",hint:"Leap over rotating beams and stay in the arena.",kind:"survive",goal:40},
 "rollaway-ridges":{title:"ROLLAWAY RIDGES",hint:"Cross rolling cylinders and narrow ridge paths.",kind:"race",goal:1},
 "block-party-bay":{title:"BLOCK PARTY BAY",hint:"Stay on the moving causeway as walls sweep across it.",kind:"survive",goal:45},
 "slime-summit":{title:"SLIME SUMMIT",hint:"Climb a slippery slope with moving barriers and bounce pads.",kind:"race",goal:1},
 "tailwind-tag":{title:"TAILWIND TAG",hint:"Collect five wind tokens while avoiding sweeping gusts.",kind:"collect",goal:5},
 "hoop-harbor":{title:"HOOP HARBOR",hint:"Pass through seven floating hoops along the harbor route.",kind:"rings",goal:7},
 "ski-slope-sprint":{title:"SKI SLOPE SPRINT",hint:"Race down icy lanes and avoid the sweeping snow gates.",kind:"race",goal:1},
 "airtime-archipelago":{title:"AIRTIME ARCHIPELAGO",hint:"Jump between floating islands and activate six beacons.",kind:"checkpoints",goal:6},
 "hoverboard-harbor":{title:"HOVERBOARD HARBOR",hint:"Follow the curved boardwalk through gates and moving hazards.",kind:"race",goal:1},
 "track-trickery":{title:"TRACK TRICKERY",hint:"Activate five speed gates across a split racing track.",kind:"boosts",goal:5},
 "pipe-dream-plaza":{title:"PIPE DREAM PLAZA",hint:"Navigate a winding pipeway with lifts and spring platforms.",kind:"race",goal:1},
 "cloudy-causeway":{title:"CLOUDY CAUSEWAY",hint:"Cross drifting cloud bridges and floating stepping stones.",kind:"race",goal:1},
 "seesaw-skyway":{title:"SEESAW SKYWAY",hint:"Balance across seesaw bridges and reach five checkpoints.",kind:"checkpoints",goal:5},
 "swinging-safari":{title:"SWINGING SAFARI",hint:"Weave between swinging hazards in a lush safari canyon.",kind:"race",goal:1},
 "puzzle-passage":{title:"PUZZLE PASSAGE",hint:"Choose the correct route through five puzzle gates.",kind:"doors",goal:5},
 "cannonball-circus":{title:"CANNONBALL CIRCUS",hint:"Stay clear of bouncing hazards in a colorful arena.",kind:"survive",goal:45},
 "punchy-promenade":{title:"PUNCHY PROMENADE",hint:"Time your run past piston punches and shifting blocks.",kind:"race",goal:1},
 "bubble-bayou":{title:"BUBBLE BAYOU",hint:"Avoid floating bubble clusters and sweeping waves.",kind:"survive",goal:45},
 "conveyor-crossing":{title:"CONVEYOR CROSSING",hint:"Cross belts moving in different directions to reach the exit.",kind:"race",goal:1},
 "seaside-scramble":{title:"SEASIDE SCRAMBLE",hint:"Collect eight shells along the twisting seaside route.",kind:"collect",goal:8},
 "starlight-stumble":{title:"STARLIGHT STUMBLE",hint:"Survive the falling-star arena until the timer ends.",kind:"survive",goal:50},
 "windy-window-walk":{title:"WINDY WINDOW WALK",hint:"Pass through moving windows while crosswinds push across the path.",kind:"race",goal:1},
 "cobweb-crossing":{title:"COBWEB CROSSING",hint:"Cross suspended web-like bridges and touch four markers.",kind:"checkpoints",goal:4},
 "frosty-fan-fair":{title:"FROSTY FAN FAIR",hint:"Dodge huge snow fans and slippery moving barriers.",kind:"race",goal:1},
 "lava-lane-legs":{title:"LAVA LANE LEGS",hint:"Land on six safe stepping decks above a glowing lava ravine.",kind:"islands",goal:6},
 "neon-night-shift":{title:"NEON NIGHT SHIFT",hint:"Charge six neon gates before the finish.",kind:"boosts",goal:6},
 "royal-rumble-run":{title:"ROYAL RUMBLE RUN",hint:"Collect three royal tokens and cross the finish line.",kind:"medals",goal:3},
 "marble-mountain":{title:"MARBLE MOUNTAIN",hint:"Climb a rolling-stone course with narrow ledges and turns.",kind:"race",goal:1},
 "springboard-springs":{title:"SPRINGBOARD SPRINGS",hint:"Bounce across seven spring platforms to the finish.",kind:"islands",goal:7},
 "shifting-shores":{title:"SHIFTING SHORES",hint:"Cross shifting sandbars and activate five shoreline markers.",kind:"checkpoints",goal:5},
 "piston-playground":{title:"PISTON PLAYGROUND",hint:"Slip between timed piston presses and moving blocks.",kind:"race",goal:1},
 "rainbow-rallyway":{title:"RAINBOW RALLYWAY",hint:"Race across a colorful multi-lane track with rotating gates.",kind:"race",goal:1},
 "midnight-maze":{title:"MIDNIGHT MAZE",hint:"Find the route through six shifting maze doors.",kind:"doors",goal:6},
 "cloudburst-climb":{title:"CLOUDBURST CLIMB",hint:"Climb cloud platforms through gusts and bouncing pads.",kind:"race",goal:1},
 "final-floatdown":{title:"FINAL FLOATDOWN",hint:"A finale of floating decks, timed jumps and sweeping hazards.",kind:"race",goal:1}
};
// Every lift stage has a real multi-step objective, not the generic sprint fallback.
for(const [id,profile] of Object.entries(LEVELS)){
 if(profile.mechanic==="lift"&&!MODE[id]){
  MODE[id]={title:"VERTICAL LIFT RACE",hint:"Ride four moving lift decks, collect their beacons, then reach the finish.",kind:"lift",goal:4};
 }
}
const mode=customLevelData?{title:"CUSTOM COURSE",hint:"Build your own route and reach the finish.",kind:"race",goal:1}:{...(MODE[requestedLevel]||MODE["neon-run"])};
if(COURSE_ARCHETYPE_BY_ID[requestedLevel]==="hex-survival"){mode.title="HEX SURVIVAL";mode.hint="Keep moving across disappearing tiles. Stay above the slime!";mode.kind="survive";mode.goal=45;}
if(COURSE_ARCHETYPE_BY_ID[requestedLevel]==="roll-out-survival"){mode.title="ROLL OUT SURVIVAL";mode.hint="Avoid the rotating hazards until the round timer ends.";mode.kind="survive";mode.goal=40;}

const PHYSICS={
 "neon-run":{speed:7.2,jump:8.4,gravity:20,dash:2.2},
 "candy-canyon":{speed:6.9,jump:10.8,gravity:18,dash:2.2},
 "skyline-shuffle":{speed:7.1,jump:9.5,gravity:19,dash:2.0},
 "turbo-tunnel":{speed:9.4,jump:8.2,gravity:21,dash:1.45},
 "bubble-trouble":{speed:7.4,jump:9.4,gravity:14,dash:2.4},
 "final-frenzy":{speed:8.2,jump:9.2,gravity:22,dash:1.7},
 "lava-leap":{speed:6.8,jump:12.2,gravity:19,dash:2.3},
 "frostbite-falls":{speed:6.2,jump:8.8,gravity:23,dash:2.5},
 "jungle-jumble":{speed:7.8,jump:10.1,gravity:18,dash:2.0},
 "clockwork-chaos":{speed:6.8,jump:8.7,gravity:20,dash:1.6},
 "prism-path":{speed:7.1,jump:10.8,gravity:15,dash:2.2},
 "rocket-raceway":{speed:10.2,jump:9.0,gravity:21,dash:1.25},
 "crater-crash":{speed:6.5,jump:8.1,gravity:25,dash:2.6},
 "cloud-hop":{speed:6.9,jump:11.5,gravity:13,dash:2.4},
 "tidal-tumble":{speed:7.6,jump:9.0,gravity:18,dash:2.0},
 "marble-mayhem":{speed:8.1,jump:8.6,gravity:19,dash:2.1},
 "starfall-sprint":{speed:8.8,jump:10.4,gravity:20,dash:1.0},
 "champion-circuit":{speed:8.4,jump:10.0,gravity:19,dash:1.4},
 "lily-lagoon":{speed:6.625,jump:10.04,gravity:21,dash:1.7},
 "velocity-vault":{speed:7.8,jump:9.52,gravity:19,dash:1.5},
 "wall-wave":{speed:6.5,jump:9.26,gravity:18,dash:2.0999999999999996},
 "slime-slide":{speed:7.05,jump:9.52,gravity:22,dash:2.0999999999999996},
 "pinball-panic":{speed:6.875,jump:9.26,gravity:19,dash:1.6},
 "skybridge-scramble":{speed:6.800000000000001,jump:10.04,gravity:20,dash:1.7999999999999998},
 "magnet-mayhem":{speed:6.8999999999999995,jump:10.04,gravity:21,dash:1.7999999999999998},
 "conveyor-canyon":{speed:6.7,jump:9.65,gravity:18,dash:2.3},
 "hexa-hop":{speed:6.5,jump:9.78,gravity:20,dash:1.6999999999999997},
 "cannon-cove":{speed:7,jump:9.65,gravity:22,dash:1.5999999999999999},
 "windmill-works":{speed:6.800000000000001,jump:9.13,gravity:20,dash:2.3},
 "crystal-climb":{speed:6.7,jump:9.26,gravity:18,dash:2.1},
 "disco-dash":{speed:7.375,jump:9,gravity:22.8,dash:1.7999999999999998},
 "tumble-towers":{speed:7.2,jump:10.04,gravity:19,dash:1.9},
 "bubble-barrage":{speed:6.5,jump:9.52,gravity:19,dash:2},
 "glacier-glide":{speed:7.2,jump:9.52,gravity:20,dash:1.5},
 "jungle-jumps":{speed:6.75,jump:9.65,gravity:18,dash:1.9},
 "laser-lab":{speed:7.4,jump:10.04,gravity:18.2,dash:2.1999999999999997},
 "rainbow-rapids":{speed:6.95,jump:9.91,gravity:22,dash:1.5999999999999999},
 "meteor-mayhem":{speed:6.5,jump:9.39,gravity:22.5,dash:2},
 "robo-rumble":{speed:7.3,jump:10.17,gravity:20,dash:1.5},
 "crown-rush":{speed:7.55,jump:9.91,gravity:20,dash:2.2},
 "whirly-walkway":{speed:6.5,jump:9.1,gravity:17,dash:1.5},
 "tilt-tideway":{speed:6.72,jump:9.52,gravity:18,dash:1.7},
 "doorway-dash":{speed:6.94,jump:9.94,gravity:19,dash:1.9},
 "fruit-fall-frenzy":{speed:7.16,jump:10.36,gravity:20,dash:2.1},
 "hexagon-havoc":{speed:7.38,jump:10.78,gravity:21,dash:1.5},
 "jump-jam-junction":{speed:7.6,jump:9.1,gravity:22,dash:1.7},
 "rollaway-ridges":{speed:7.82,jump:9.52,gravity:17,dash:1.9},
 "block-party-bay":{speed:8.04,jump:9.94,gravity:18,dash:2.1},
 "slime-summit":{speed:6.5,jump:10.36,gravity:19,dash:1.5},
 "tailwind-tag":{speed:6.72,jump:10.78,gravity:20,dash:1.7},
 "hoop-harbor":{speed:6.94,jump:9.1,gravity:21,dash:1.9},
 "ski-slope-sprint":{speed:7.16,jump:9.52,gravity:22,dash:2.1},
 "airtime-archipelago":{speed:7.38,jump:9.94,gravity:17,dash:1.5},
 "hoverboard-harbor":{speed:7.6,jump:10.36,gravity:18,dash:1.7},
 "track-trickery":{speed:7.82,jump:10.78,gravity:19,dash:1.9},
 "pipe-dream-plaza":{speed:8.04,jump:9.1,gravity:20,dash:2.1},
 "cloudy-causeway":{speed:6.5,jump:9.52,gravity:21,dash:1.5},
 "seesaw-skyway":{speed:6.72,jump:9.94,gravity:22,dash:1.7},
 "swinging-safari":{speed:6.94,jump:10.36,gravity:17,dash:1.9},
 "puzzle-passage":{speed:7.16,jump:10.78,gravity:18,dash:2.1},
 "cannonball-circus":{speed:7.38,jump:9.1,gravity:19,dash:1.5},
 "punchy-promenade":{speed:7.6,jump:9.52,gravity:20,dash:1.7},
 "bubble-bayou":{speed:7.82,jump:9.94,gravity:21,dash:1.9},
 "conveyor-crossing":{speed:8.04,jump:10.36,gravity:22,dash:2.1},
 "seaside-scramble":{speed:6.5,jump:10.78,gravity:17,dash:1.5},
 "starlight-stumble":{speed:6.72,jump:9.1,gravity:18,dash:1.7},
 "windy-window-walk":{speed:6.94,jump:9.52,gravity:19,dash:1.9},
 "cobweb-crossing":{speed:7.16,jump:9.94,gravity:20,dash:2.1},
 "frosty-fan-fair":{speed:7.38,jump:10.36,gravity:21,dash:1.5},
 "lava-lane-legs":{speed:7.6,jump:10.78,gravity:22,dash:1.7},
 "neon-night-shift":{speed:7.82,jump:9.1,gravity:17,dash:1.9},
 "royal-rumble-run":{speed:8.04,jump:9.52,gravity:18,dash:2.1},
 "marble-mountain":{speed:6.5,jump:9.94,gravity:19,dash:1.5},
 "springboard-springs":{speed:6.72,jump:10.36,gravity:20,dash:1.7},
 "shifting-shores":{speed:6.94,jump:10.78,gravity:21,dash:1.9},
 "piston-playground":{speed:7.16,jump:9.1,gravity:22,dash:2.1},
 "rainbow-rallyway":{speed:7.38,jump:9.52,gravity:17,dash:1.5},
 "midnight-maze":{speed:7.6,jump:9.94,gravity:18,dash:1.7},
 "cloudburst-climb":{speed:7.82,jump:10.36,gravity:19,dash:1.9},
 "final-floatdown":{speed:8.04,jump:10.78,gravity:20,dash:2.1}
};
// Give lift stages tuned movement profiles rather than inheriting Neon Run physics.
for(const [index,[id]] of liftStageEntries.entries()){
 PHYSICS[id]={
  speed:6.55+(index%5)*.3,
  jump:9.2+(index%4)*.45,
  gravity:17.5+(index%4)*1.25,
  dash:1.55+(index%3)*.2
 };
}
const physics=PHYSICS[requestedLevel]||PHYSICS["neon-run"];

const COURSE_RULES={
 "whirly-walkway":{kind:"crosswind",force:2.6,label:"CROSSWIND"},
 "tilt-tideway":{kind:"tilt",force:2.1,label:"TILTING DECK"},
 "doorway-dash":{kind:"pulse",force:1.4,label:"PHASE GATES"},
 "fruit-fall-frenzy":{kind:"meteor",force:1.8,label:"FALLING FRUIT"},
 "hexagon-havoc":{kind:"hexagon",force:0,label:"DISAPPEARING HEX TILES"},
 "neon-night-shift":{kind:"datastream",force:3.8,label:"DATA STREAMS"},
 "neon-run":{kind:"datastream",force:3.2,label:"DATA STREAMS"},
 "prism-path":{kind:"datastream",force:4.1,label:"PRISM DATA STREAMS"},
 "jump-jam-junction":{kind:"bounce",force:12,label:"SUPER BOUNCE"},
 "rollaway-ridges":{kind:"ice",force:2.4,label:"LOW FRICTION"},
 "block-party-bay":{kind:"crusher",force:1.7,label:"MOVING BLOCKS"},
 "slime-summit":{kind:"slime",force:.68,label:"SLIME ZONES"},
 "tailwind-tag":{kind:"tailwind",force:2.2,label:"TAILWIND"},
 "hoop-harbor":{kind:"lowgrav",force:.58,label:"LOW GRAVITY"},
 "ski-slope-sprint":{kind:"ice",force:2.8,label:"ICE PHYSICS"},
 "airtime-archipelago":{kind:"float",force:.4,label:"FLOAT MODE"},
 "hoverboard-harbor":{kind:"hover",force:1.5,label:"HOVER BOOST"},
 "track-trickery":{kind:"switch",force:1,label:"SWITCHING LANES"},
 "pipe-dream-plaza":{kind:"portal",force:1,label:"PORTAL ROUTE"},
 "cloudy-causeway":{kind:"gust",force:3.1,label:"CLOUD GUSTS"},
 "seesaw-skyway":{kind:"tilt",force:2.6,label:"TILTING DECK"},
 "swinging-safari":{kind:"swing",force:1.8,label:"SWINGING ROUTE"},
 "puzzle-passage":{kind:"switch",force:1,label:"SWITCH PUZZLE"},
 "cannonball-circus":{kind:"launch",force:15,label:"LAUNCH PADS"},
 "punchy-promenade":{kind:"push",force:2.4,label:"PUSH ZONES"},
 "bubble-bayou":{kind:"float",force:.46,label:"BUBBLE GRAVITY"},
 "conveyor-crossing":{kind:"conveyor",force:3.4,label:"MOVING BELTS"},
 "seaside-scramble":{kind:"tide",force:1.4,label:"RISING TIDE"},
 "starlight-stumble":{kind:"lowgrav",force:.52,label:"MOON GRAVITY"},
 "windy-window-walk":{kind:"crosswind",force:3.4,label:"CROSSWIND"},
 "cobweb-crossing":{kind:"sticky",force:.72,label:"STICKY WEB"},
 "frosty-fan-fair":{kind:"ice",force:2.2,label:"ICE PHYSICS"},
 "lava-lane-legs":{kind:"lava",force:1,label:"LAVA SURGES"},
 "neon-night-shift":{kind:"pulse",force:1.55,label:"ENERGY SURGES"},
 "royal-rumble-run":{kind:"shrink",force:.075,label:"SHRINKING ARENA"},
 "marble-mountain":{kind:"ice",force:2.6,label:"MARBLE SLIDE"},
 "springboard-springs":{kind:"bounce",force:13.5,label:"SUPER SPRINGS"},
 "shifting-shores":{kind:"tide",force:1.8,label:"MOVING TIDE"},
 "piston-playground":{kind:"pulse",force:1.25,label:"PISTON RHYTHM"},
 "rainbow-rallyway":{kind:"switch",force:1,label:"COLOR LANES"},
 "midnight-maze":{kind:"maze",force:1,label:"DYNAMIC MAZE"},
 "cloudburst-climb":{kind:"float",force:.48,label:"CLOUD GRAVITY"},
 "final-floatdown":{kind:"float",force:.42,label:"FLOAT FINALE"}
};
for(const id of DATA_STREAM_COURSES){if(!COURSE_RULES[id])COURSE_RULES[id]={kind:"datastream",force:2.7,label:"DATA STREAMS"};}
for(const id of HEX_SURVIVAL_COURSES){if(!COURSE_RULES[id])COURSE_RULES[id]={kind:"hexagon",force:0,label:"DISAPPEARING HEX TILES"};}

// Every named round family receives a real gameplay modifier, not just a visual theme.
// Hand-authored course rules above take priority over these family defaults.
const ARCHETYPE_RULES={
 "slime-climb":{kind:"slime",force:.72,label:"SLIPPERY SLIME"},
 "seesaw-scramble":{kind:"tilt",force:2.25,label:"TILTING PLATFORMS"},
 "door-dash":{kind:"maze",force:1,label:"SHIFTING DOORWAYS"},
 "roll-out-survival":{kind:"push",force:1.65,label:"SWEEPING PUSH WAVES"},
 "tiptoe-trail":{kind:"float",force:.52,label:"FLOATING ISLANDS"},
 "big-fans":{kind:"gust",force:2.6,label:"GIANT FAN GUSTS"},
 "bounce-party":{kind:"bounce",force:13,label:"SUPER BOUNCE PADS"},
 "conveyor-chaos":{kind:"conveyor",force:3.1,label:"MOVING CONVEYORS"}
};
// Explicit course rules take priority, then lift mechanics, then broad family defaults.
for(const [id,profile] of Object.entries(LEVELS)){
 if(profile.mechanic==="lift"&&!COURSE_RULES[id])COURSE_RULES[id]={kind:"lift",force:1,label:"MOVING LIFT CLIMB"};
}
for(const [id,archetype] of Object.entries(COURSE_ARCHETYPE_BY_ID)){
 if(!COURSE_RULES[id]&&ARCHETYPE_RULES[archetype])COURSE_RULES[id]={...ARCHETYPE_RULES[archetype]};
}
const courseRule=COURSE_RULES[requestedLevel]||null;

const courseMechanicHazards={
 datastream:[["laser",-3,-10],["conveyor",3,-18],["laser",0,-27],["conveyor",-3,-36]],
 meteor:[["falling",-3,-10],["falling",3,-18],["falling",-2,-27],["falling",3,-36]],
 crusher:[["crusher",-3,-12],["crusher",3,-24],["crusher",0,-36]],
 launch:[["bounce",-3,-10],["bounce",3,-20],["bounce",-3,-30],["bounce",3,-40]],
 bounce:[["bounce",-3,-10],["bounce",3,-20],["bounce",-3,-30],["bounce",3,-40]],
 swing:[["pendulum",-3,-12],["pendulum",3,-25],["pendulum",0,-38]],
 lava:[["wave",0,-12],["wave",0,-25],["wave",0,-38]],
 slime:[["crusher",-3,-12],["wave",3,-24],["piston",0,-36]],
 tilt:[["seesaw",-3,-12],["seesaw",3,-25],["seesaw",0,-38]],
 push:[["wave",-3,-12],["crusher",3,-25],["wave",0,-38]],
 float:[["cloud",-3,-12],["platform",3,-25],["cloud",0,-38]],
 gust:[["fan",-3,-12],["fan",3,-25],["pendulum",0,-38]],
 conveyor:[["conveyor",-3,-12],["conveyor",3,-25],["piston",0,-38]],
 lift:[["lift",-3,-12],["lift",3,-21],["lift",-3,-30],["lift",3,-39]],
 maze:[["door",0,-10],["door",0,-19],["door",0,-29],["door",0,-39]]
};
for(const [type,x,z] of (courseMechanicHazards[courseRule?.kind]||[])){
  addHazard(type,x,z,{
    phase:Math.abs(z)*.21,
    speed:courseRule.kind==="meteor"?2.4:1.7,
    range:type==="lift"?1.15:undefined,
    y:type==="lift"?1.25:undefined
  });
}
const mechanicPortals=[];
if(courseRule?.kind==="portal"){
  for(const [z,color] of [[-14,0x43f4ff],[-25,0xb56cff]]){
    const portal=new THREE.Mesh(new THREE.TorusGeometry(1.35,.16,12,40),new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2.2,metalness:.25,roughness:.2}));
    portal.position.set(routeCenterAt(z),1.55,z);scene.add(portal);mechanicPortals.push(portal);
    const core=new THREE.Mesh(new THREE.CircleGeometry(1.17,32),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.18,side:THREE.DoubleSide}));
    core.position.set(routeCenterAt(z),1.55,z);scene.add(core);
  }
}



let objectiveCount=0, objectiveClock=0, tideZ=15, gameWon=false;
const tideSurface=new THREE.Mesh(new THREE.BoxGeometry(14,.25,8),new THREE.MeshStandardMaterial({color:0x32d8e8,transparent:true,opacity:.58,emissive:0x087caa,emissiveIntensity:.8}));
tideSurface.position.set(0,-.15,15);if(mode.kind==="tide"||courseRule?.kind==="tide")scene.add(tideSurface);
const objectiveItems=[];
const objectiveMat=new THREE.MeshStandardMaterial({color:0xffdf62,emissive:0xa76b12,emissiveIntensity:1.6,metalness:.25,roughness:.22});
const objectiveBlue=new THREE.MeshStandardMaterial({color:0x66f5ff,emissive:0x087caa,emissiveIntensity:1.5,roughness:.25});
function addObjectiveItem(kind,x,y,z,index){
 x+=routeCenterAt(z);
 const geo=kind==="medal"?new THREE.TorusGeometry(.55,.18,10,24):kind==="switch"?new THREE.BoxGeometry(.8,1.2,.35):new THREE.OctahedronGeometry(.62);
 const mesh=new THREE.Mesh(geo,kind==="switch"?pinkMat:objectiveMat);mesh.position.set(x,y,z);mesh.castShadow=true;scene.add(mesh);
 objectiveItems.push({kind,mesh,x,y,z,index,active:true});
}
const itemLayouts={
 collect:[[-4,1,-5],[3,1,-11],[-2,1,-17],[4,1,-23],[0,1,-29],[-4,1,-35],[3,1,-39],[0,2,-43]],
 crowns:[[-4,1,-6],[4,1,-14],[-3,1,-22],[3,1,-31],[0,2,-40]],
 gears:[[-4,2,-5],[3,2,-9],[-3,2,-14],[4,2,-18],[-4,2,-23],[3,2,-27],[-3,2,-32],[4,2,-36],[0,2,-40],[0,3,-44]],
 stars:[[-4,2,-6],[4,3,-13],[-3,2,-20],[3,3,-27],[-4,2,-34],[0,3,-41]],
 targets:[[-4,2,-5],[3,2,-9],[-3,2,-13],[4,2,-17],[-4,2,-21],[3,2,-25],[-3,2,-29],[4,2,-34],[0,3,-40]],
 medals:[[-4,2,-10],[4,2,-25],[0,3,-40]]
};
if(itemLayouts[mode.kind])itemLayouts[mode.kind].forEach((p,i)=>addObjectiveItem(mode.kind,p[0],p[1],p[2],i));
if(["checkpoints","islands","switches","rings","boosts","charge","doors","break","lift"].includes(mode.kind)){
 const n=mode.goal;
 for(let i=0;i<n;i++){
  const x=mode.kind==="lift"?[-3,3,-3,3][i%4]:[-4,4,0,-3,3,0][i%6];
  const z=mode.kind==="lift"?-10-i*10:-5-i*(36/Math.max(1,n-1));
  const kind=mode.kind==="switches"?"switch":mode.kind==="rings"?"ring":mode.kind==="break"?"break":mode.kind;
  const geo=kind==="ring"?new THREE.TorusGeometry(1,.18,10,24):kind==="switch"?new THREE.BoxGeometry(.8,1.2,.35):new THREE.OctahedronGeometry(.65);
  const worldX=x+routeCenterAt(z),itemY=kind==="ring"?2.3:mode.kind==="lift"?2.15+(i%2)*.3:1;const mesh=new THREE.Mesh(geo,kind==="switch"?pinkMat:objectiveBlue);mesh.position.set(worldX,itemY,z);mesh.castShadow=true;scene.add(mesh);
  objectiveItems.push({kind,mesh,x:worldX,y:mesh.position.y,z,index:i,active:true});
 }
}

// Player-built 3D terrain pieces: platforms, tall blocks, bounce pads and launch pads.
const terrainTiles=[];
if(customLevelData&&Array.isArray(customLevelData.terrain)){box("custom-start-ramp",routeCenterAt(customRouteStartZ),.0,customRouteStartZ-1.5,13,.55,8,platformMat);box("custom-finish-ramp",routeCenterAt(customRouteFinishZ-2),.0,customRouteFinishZ-2,13,.55,4,platformMat);}
const terrainPalette={grass:0x4cae75,rock:0x78869a,ice:0x8ce8ff,lava:0xf06a3c,bounce:0x9b75ef,cloud:0xe8f5ff};
if(customLevelData&&Array.isArray(customLevelData.terrain)){
 for(const tile of customLevelData.terrain.slice(0,180)){
  if(!tile)continue;
  const x=Number(tile.x)||0,z=Number(tile.z)||-5,height=THREE.MathUtils.clamp(Number(tile.height)||0,0,3);
  const kind=["platform","block","bounce-pad","launch-pad"].includes(tile.kind)?tile.kind:"platform",type=Object.hasOwn(terrainPalette,tile.type)?tile.type:"grass";
  const block=kind==="block",thickness=block?1.8:.55,top=height+thickness-.275;
  const material=new THREE.MeshStandardMaterial({color:terrainPalette[type],roughness:type==="ice"?.22:.82,metalness:type==="ice"?.18:0,emissive:kind==="bounce-pad"?0x4620a0:kind==="launch-pad"?0x9b4b10:type==="lava"?0x9b2608:0x000000,emissiveIntensity:kind==="platform"?.0:.65});
  const tileMesh=new THREE.Mesh(new THREE.BoxGeometry(block?3.7:4.45,thickness,3.68),material);
  tileMesh.position.set(x,height+thickness/2-.275,z);if(customLevelData){const frame=routeFrameAt(z);tileMesh.rotation.y=Math.atan2(frame.fx,frame.fz);}tileMesh.castShadow=true;tileMesh.receiveShadow=true;scene.add(tileMesh);
  if(kind==="bounce-pad"||kind==="launch-pad"){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.05,.12,8,24),new THREE.MeshStandardMaterial({color:kind==="bounce-pad"?0xc5a0ff:0xffd16b,emissive:kind==="bounce-pad"?0x7544ff:0xff7a20,emissiveIntensity:1.5}));ring.rotation.x=Math.PI/2;ring.position.set(x,top+.08,z);scene.add(ring);}
  terrainTiles.push({x,z,height,type,kind,top,mesh:tileMesh});
 }
}
const hexTiles=[];
const hexDummy=new THREE.Object3D();
if(HEX_SURVIVAL_COURSES.includes(requestedLevel)){
 const hexMat=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0x101820,emissiveIntensity:.28,roughness:.38,metalness:.12});
 const hexGeo=new THREE.CylinderGeometry(.72,.72,.2,6,1,false);
 const hexInstances=new THREE.InstancedMesh(hexGeo,hexMat,48*11);
 hexInstances.frustumCulled=false;
 let hexIndex=0;
 for(let row=0;row<48;row++){
  const z=3.8-row*.99,offset=row%2?.575:0,cx=routeCenterAt(z);
  for(let col=0;col<11;col++){
   const x=cx-5.75+col*1.15+offset;
   const mesh={visible:true,scale:{y:1}};
   hexDummy.position.set(x,-.02,z);hexDummy.rotation.set(0,Math.PI/6,0);hexDummy.scale.set(1,1,1);hexDummy.updateMatrix();
   hexInstances.setMatrixAt(hexIndex,hexDummy.matrix);
   hexInstances.setColorAt(hexIndex,(row+col)%2?new THREE.Color(0x28c9d7):new THREE.Color(0x9a68ef));
   hexTiles.push({x,z,mesh,instanceId:hexIndex,top:.08,stepAt:-1,respawnAt:0,visualDirty:false});
   hexIndex++;
  }
 }
 hexInstances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 scene.add(hexInstances);
 for(const tile of hexTiles)tile.instanceMesh=hexInstances;
}
window.__BLOB_LEVEL_PROFILE={
 id:requestedLevel,
 archetype:window.__BLOB_COURSE_ARCHETYPE,
 hexTileCount:hexTiles.length,
 dataStreamGateCount:dataStreamGates.length,
 obstacleSignature:activeRecipe.map(([type,x,z])=>type+":"+x.toFixed(2)+":"+z.toFixed(2)).join("|"),
 obstacleCount:activeRecipe.length,
 recipeSource:customLevelData?"player-built":recipes[requestedLevel]?"authored":"family-blueprint",
 recipeSequence:activeRecipe.map(([type])=>type).join(" → "),
 mechanic:courseRule?.kind||"standard",
 mechanicLabel:courseRule?.label||"STANDARD COURSE",
 mechanicHazards:specialHazards.map(h=>h.type),
 objectiveKind:mode.kind,
 routePattern:customLevelData?"player-built-curves":route.pattern,
 customRoutePointCount:customRoutePoints.length,
 customRouteMaxX:Math.max(...customRoutePoints.map(p=>p.x)),
 customRouteMinX:Math.min(...customRoutePoints.map(p=>p.x)),
 customRouteLength:customLevelData?Math.round(customRoutePoints.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-customRoutePoints[i-1].x,p.z-customRoutePoints[i-1].z):0,0)):null,
 routeAmplitude:route.amp,
 routePeriod:route.period,
 movementSpeed:physics.speed,
 jumpImpulse:physics.jump,
 gravity:physics.gravity,
 layoutSeed:courseSeed(requestedLevel)
};

function nearestHexTile(x,z){
 const row=Math.round((3.8-z)/.99);
 if(row<0||row>=48)return null;
 const offset=row%2?.575:0;
 const col=Math.round((x-(routeCenterAt(z)-5.75+offset))/1.15);
 let best=null,bestD=Infinity;
 for(let rr=Math.max(0,row-1);rr<=Math.min(47,row+1);rr++){
  const off=rr%2?.575:0;
  for(let cc=Math.max(0,col-1);cc<=Math.min(10,col+1);cc++){
   const tile=hexTiles[rr*11+cc];if(!tile||!tile.mesh.visible)continue;
   const dx=x-tile.x,dz=z-tile.z,d=dx*dx+dz*dz;
   if(d<bestD){bestD=d;best=tile;}
  }
 }
 return best&&bestD<.72*.72?best:null;
}
function terrainGroundAt(x,z){
 if(HEX_SURVIVAL_COURSES.includes(requestedLevel)){
  if(z>4.5||z<-61.5)return 0;
  const tile=nearestHexTile(x,z);
  return tile?tile.top:-100;
 }
 if(!customLevelData){if(z>4.5||z<-44.5)return 0;return Math.abs(x-routeCenterAt(z))<=route.width/2-.45?0:-100;}
 if(z>customRouteStartZ-2||z<customRouteFinishZ+2)return 0;
 const tile=terrainTiles.find(t=>Math.hypot(x-t.x,z-t.z)<2.55);
 const frame=routeFrameAt(z),lateral=(x-frame.cx)*frame.rx;
 return tile?tile.top:(terrainTiles.length===0&&Math.abs(lateral)<=6.85?0:-100);
}

// Rapier supplies the real 3D capsule controller and narrow-phase obstacle hitboxes.
let rapierCourse = null;
try {
  if (createCoursePhysics) {
    rapierCourse = await Promise.race([
      createCoursePhysics({ route, routeCenterAt, routeFrameAt, terrainTiles, specialHazards, customLevelData, courseId: requestedLevel, hexTiles }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Rapier world initialization timed out")), 10000))
    ]);
  }
} catch (physicsInitError) {
  console.error("Rapier.js initialization failed; using the built-in fallback controller.", physicsInitError);
}
const engineStatus = document.querySelector("#engine-status");
if (engineStatus) engineStatus.textContent = rapierCourse ? "THREE.JS + RAPIER" : "THREE.JS · FALLBACK";
if(rapierCourse&&loading)loading.textContent="THREE.JS + RAPIER ONLINE · BUILDING ARENA…";

// Player blob: squishy-looking body, eyes and tiny feet.
const player=new THREE.Group(); scene.add(player);
const savedBlobColor=(()=>{try{const d=JSON.parse(localStorage.getItem("blobBrawlPlayer")||"{}");const onlineColor=urlParams.get("room")?localStorage.getItem("blobBrawlOnlineColor"):"";return /^#[0-9a-f]{6}$/i.test(onlineColor||"")?onlineColor:/^#[0-9a-f]{6}$/i.test(d.color||"")?d.color:"#5df2d0"}catch{return "#5df2d0"}})();
const bodyMat=new THREE.MeshStandardMaterial({color:savedBlobColor,roughness:.32,metalness:.08});
const body=new THREE.Mesh(new THREE.CapsuleGeometry(.56,.34,8,20),bodyMat);
body.scale.set(1.02,1.04,.88); body.position.y=.84; body.castShadow=true; body.receiveShadow=true; player.add(body);
const belly=new THREE.Mesh(new THREE.SphereGeometry(.48,18,14),new THREE.MeshStandardMaterial({color:0x9bffe9,roughness:.45}));
belly.scale.set(.82,.64,.22); belly.position.set(0,.78,.51); player.add(belly);
const eyeMat=mat(0x10172d,.25);
for(const x of [-.23,.23]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.105,12,10),eyeMat);
  eye.position.set(x,.99,.61); player.add(eye);
  const shine=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),mat(0xffffff,.1));
  shine.position.set(x-.025,1.02,.69); player.add(shine);
}
const smileCurve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.13,.76,.675),new THREE.Vector3(0,.69,.71),new THREE.Vector3(.13,.76,.675));
const smile=new THREE.Mesh(new THREE.TubeGeometry(smileCurve,12,.018,6,false),new THREE.MeshBasicMaterial({color:0x17233c}));player.add(smile);
for(const x of [-.36,.36]){
  const foot=new THREE.Mesh(new THREE.SphereGeometry(.25,12,10),bodyMat);
  foot.scale.set(.9,.48,1.02); foot.position.set(x,.19,.03); foot.castShadow=true; player.add(foot);
}
// Rounded bean arms with mitten-like hands. Pivots make the movement readable from the camera.
const armPivots=[];
for(const side of [-1,1]){
  const pivot=new THREE.Group();
  pivot.position.set(side*.53,.88,.02);
  player.add(pivot);
  const upperArm=new THREE.Mesh(new THREE.CapsuleGeometry(.145,.38,5,10),bodyMat);
  upperArm.rotation.z=side*.28;
  upperArm.position.set(side*.08,-.22,.02);
  pivot.add(upperArm);
  const hand=new THREE.Mesh(new THREE.SphereGeometry(.17,12,10),bodyMat);
  hand.scale.set(1,.82,1.08);hand.position.set(side*.13,-.43,.08);pivot.add(hand);
  const gloveGlow=new THREE.Mesh(new THREE.TorusGeometry(.12,.025,6,16),new THREE.MeshBasicMaterial({color:0xcffff8}));
  gloveGlow.position.set(side*.13,-.43,.19);pivot.add(gloveGlow);
  armPivots.push(pivot);
}
const shoeSoles=[];
for(const foot of player.children.filter(o=>o.geometry?.type==="SphereGeometry"&&o.position.y===.19)){
  const sole=new THREE.Mesh(new THREE.SphereGeometry(.19,10,8),new THREE.MeshStandardMaterial({color:0x172344,roughness:.7}));
  sole.scale.set(1,.32,1.08);sole.position.set(foot.position.x,.075,.07);player.add(sole);shoeSoles.push(sole);
}
const playerHalo=new THREE.Mesh(new THREE.TorusGeometry(.82,.045,8,48),new THREE.MeshBasicMaterial({color:0x4df5ff,transparent:true,opacity:.88}));
playerHalo.rotation.x=Math.PI/2;playerHalo.position.y=.13;player.add(playerHalo);
const playerEnergyShell=new THREE.Mesh(new THREE.SphereGeometry(.79,18,14),new THREE.MeshBasicMaterial({color:0x54eaff,wireframe:true,transparent:true,opacity:.12}));
playerEnergyShell.position.y=.84;player.add(playerEnergyShell);

const bestKey="blobBrawlBest:"+(customLevelData?"custom:"+customLevelData.id:requestedLevel);
const state={x:0,y:0,z:7,vx:0,vz:0,vy:0,grounded:true,started:false,finished:false,elapsed:0,best:Number(localStorage.getItem(bestKey))||null,diving:0,grabbing:0,grabCooldown:0,boost:0,hitCooldown:0,dash:0,dashCooldown:0,slideX:0,slideZ:0,portalCooldown:0,stumble:0,stumbleSpin:0,hitX:0,hitZ:0};
const courseStartZ=customLevelData?customRouteStartZ:7, courseFinishZ=customLevelData?customRouteFinishZ-1:-59;
const multiplayerRoom=urlParams.get("room");
const remoteBlobs=new Map();
let multiplayerSocket=null,multiplayerId="",multiplayerStartAt=0,multiplayerSendClock=0,multiplayerFinished=false;
const multiplayerHud=document.createElement("div");
multiplayerHud.style.cssText="position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:8;padding:8px 13px;border:1px solid #7cf3df66;border-radius:20px;background:#101a32dd;color:#8af7e2;font:900 10px system-ui;letter-spacing:1px;pointer-events:none;white-space:nowrap";
multiplayerHud.textContent=multiplayerRoom?"CONNECTING TO PARTY…":"";
if(multiplayerRoom)stage.appendChild(multiplayerHud);
function makeRemoteBlob(info){
 const group=new THREE.Group();
 const color=/^#[0-9a-f]{6}$/i.test(info.color||"")?info.color:"#83a7ff";
 const shell=new THREE.Mesh(new THREE.CapsuleGeometry(.56,.34,6,12),new THREE.MeshStandardMaterial({color,roughness:.38,metalness:.04}));
 shell.position.y=.84;group.add(shell);
 const belly=new THREE.Mesh(new THREE.SphereGeometry(.43,12,10),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.6}));
 belly.scale.set(.8,.62,.22);belly.position.set(0,.78,.5);group.add(belly);
 const eyeMat=new THREE.MeshBasicMaterial({color:0x10172d});
 for(const x of [-.21,.21]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.09,8,8),eyeMat);eye.position.set(x,1,.61);group.add(eye);}
 const halo=new THREE.Mesh(new THREE.TorusGeometry(.78,.035,6,28),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.75}));
 halo.rotation.x=Math.PI/2;halo.position.y=.12;group.add(halo);
 scene.add(group);
 remoteBlobs.set(info.id,{group,target:{x:info.x||0,y:info.y||0,z:info.z||courseStartZ}});
}
function removeRemoteBlob(id){const remote=remoteBlobs.get(id);if(remote){scene.remove(remote.group);remote.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});remoteBlobs.delete(id);}}
function sendMultiplayer(data){if(multiplayerSocket&&multiplayerSocket.readyState===WebSocket.OPEN)multiplayerSocket.send(JSON.stringify(data));}
function connectMultiplayer(){
 if(!multiplayerRoom)return;
 let server="";try{server=localStorage.getItem("blobBrawlServer")||"";}catch{}
 if(!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(server)){multiplayerHud.textContent="PARTY SERVER URL NOT SET";return;}
 const profile=(()=>{try{return JSON.parse(localStorage.getItem("blobBrawlPlayer")||"{}");}catch{return {};}})();
 const name=String(profile.name||localStorage.getItem("blobBrawlOnlineName")||"BLOB PLAYER").slice(0,16);
 const color=/^#[0-9a-f]{6}$/i.test(profile.color||"")?profile.color:"#5df2d0";
 const wsUrl=server.replace(/^https:/,"wss:")+"/room/"+encodeURIComponent(multiplayerRoom)+"?name="+encodeURIComponent(name)+"&color="+encodeURIComponent(color);
 try{multiplayerSocket=new WebSocket(wsUrl);}catch{multiplayerHud.textContent="PARTY CONNECTION FAILED";return;}
 multiplayerSocket.onopen=()=>{multiplayerHud.textContent="ONLINE PARTY · "+multiplayerRoom;};
 multiplayerSocket.onmessage=event=>{
  let msg;try{msg=JSON.parse(event.data);}catch{return;}
  if(msg.type==="welcome"){
   multiplayerId=msg.id;multiplayerStartAt=Number(msg.raceStartAt)||0;
   const roster=msg.players||[];const spawnIndex=Math.max(0,roster.findIndex(p=>p.id===multiplayerId));
   state.x=routeCenterAt(courseStartZ)+([-3,-1,1,3][spawnIndex%4]);state.z=courseStartZ+Math.floor(spawnIndex/4)*1.8;player.position.set(state.x,state.y,state.z);
   roster.forEach(p=>{if(p.id!==multiplayerId)makeRemoteBlob(p);});
   multiplayerHud.textContent="ONLINE · "+Math.max(0,(msg.players||[]).length-1)+" OTHER BLOBS";
  }else if(msg.type==="player-joined"){
   if(msg.player.id!==multiplayerId)makeRemoteBlob(msg.player);
  }else if(msg.type==="player-left"){removeRemoteBlob(msg.id);}
  else if(msg.type==="player-state"){
   const remote=remoteBlobs.get(msg.id);if(remote)remote.target={x:msg.x,y:msg.y,z:msg.z};
  }else if(msg.type==="race-start"){multiplayerStartAt=Number(msg.startAt)||0;}
  else if(msg.type==="player-finished"){multiplayerHud.textContent=msg.result.name+" FINISHED · #"+msg.result.place;}
  else if(msg.type==="error"){multiplayerHud.textContent=msg.message||"PARTY ERROR";}
 };
 multiplayerSocket.onerror=()=>{multiplayerHud.textContent="PARTY CONNECTION ERROR";};
 multiplayerSocket.onclose=()=>{if(!multiplayerFinished)multiplayerHud.textContent="PARTY DISCONNECTED";};
}
connectMultiplayer();

// A read-only state probe is enabled only for the automated browser playtester.
if(urlParams.get("bot")==="1"){
 window.__BLOB_BOT_PROBE=()=>({
  x:state.x,y:state.y,z:state.z,vx:state.vx,vz:state.vz,grounded:state.grounded,finished:state.finished,
  progress:Math.max(0,Math.min(100,(courseStartZ-state.z)/(courseStartZ-courseFinishZ)*100)),
  hazards:specialHazards.map(h=>({type:h.type,x:h.group.position.x,z:h.group.position.z})),
  inputs:[...keys]
 });
}
const hurdleZones=level.hurdles;
if(state.best!==null)bestLabel.textContent=state.best.toFixed(1)+"s";
const courseName=document.querySelector("#course-name");if(courseName)courseName.textContent=level.name;
document.title="BLOB BRAWL — "+level.name;
const keys=new Set();
const clock=new THREE.Clock();
const direction=new THREE.Vector3();
let cameraYaw=0, cameraPitch=.18, pointerDown=false, lastPointerX=0,lastPointerY=0;

function reset(){
  state.x=routeCenterAt(courseStartZ);state.y=0;state.z=courseStartZ;state.vx=0;state.vz=0;state.vy=0;state.grounded=true;state.ridingLift=null;state.stumble=0;state.stumbleSpin=0;state.hitX=0;state.hitZ=0;
  state.started=false;state.finished=false;state.elapsed=0;state.diving=0;state.grabbing=0;state.grabCooldown=0;state.boost=0;state.hitCooldown=0;state.dash=0;state.dashCooldown=0;
  player.position.set(state.x,0,courseStartZ);player.rotation.set(0,0,0);
  message.hidden=true;hud.hidden=false;
  updateTimer();
}
function pointSegmentDistance(px,py,ax,ay,bx,by){
 const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
 const u=len?THREE.MathUtils.clamp(((px-ax)*dx+(py-ay)*dy)/len,0,1):0;
 return Math.hypot(px-(ax+u*dx),py-(ay+u*dy));
}
function hazardBoxHit(cx,cz,hx,hz,bottom,top,angle=0){
 const playerBottom=state.y+.12,playerTop=state.y+1.48;
 if(playerTop<bottom||playerBottom>top)return false;
 const dx=state.x-cx,dz=state.z-cz,c=Math.cos(angle),sn=Math.sin(angle);
 const lx=c*dx+sn*dz,lz=-sn*dx+c*dz;
 return Math.abs(lx)<hx+.43&&Math.abs(lz)<hz+.43;
}
function hazardCircleHit(cx,cy,cz,r){
 const playerCenterY=state.y+.82;
 return Math.hypot(state.x-cx,playerCenterY-cy,(state.z-cz)*1.15)<r+.48;
}
function hazardSeesawHit(h,g){
 const angle=h.plank.rotation.z,dx=state.x-h.x,dy=state.y+.82-g.position.y,dz=state.z-h.z;
 const c=Math.cos(angle),sn=Math.sin(angle);
 const along=c*dx+sn*dy,across=-sn*dx+c*dy;
 return Math.abs(along)<3+.43&&Math.abs(across)<.15+.68&&Math.abs(dz)<1.1+.43;
}
function hazardCollision(h,t,g){
 const y=g.position.y,py=state.y;
 if(h.type==="pendulum"){
  const angle=g.rotation.z,bx=h.x+Math.sin(angle)*2.35,by=y-Math.cos(angle)*2.35;
  return Math.abs(state.z-h.z)<.72&&hazardCircleHit(bx,by,h.z,.72);
 }
 if(h.type==="spinner")return hazardBoxHit(h.x,h.z,3.5,.24,y-.16,y+.16,g.rotation.y);
 if(h.type==="fan"){
  if(Math.abs(state.z-h.z)>.48)return false;
  const a=h.blades.rotation.z,px=state.x-h.x,pyc=py+.82-g.position.y;
  for(let i=0;i<4;i++){const angle=a+i*Math.PI/2,dx=Math.cos(angle)*1.55,dy=Math.sin(angle)*1.55;if(pointSegmentDistance(px,pyc,-dx,-dy,dx,dy)<.48)return true;}
  return false;
 }
 if(h.type==="laser")return hazardBoxHit(h.x,h.z,5,.11,y-.12,y+.12);
 if(h.type==="wave")return hazardBoxHit(h.x,h.z,5.5,.28,y+h.wave.position.y-.6,y+h.wave.position.y+.6);
 if(h.type==="crusher")return hazardBoxHit(h.x,h.z,1.5,1.25,y+h.block.position.y-1.1,y+h.block.position.y+1.1);
 if(h.type==="falling")return hazardBoxHit(h.x,h.z,1.1,1.1,y+h.rock.position.y-1.1,y+h.rock.position.y+1.1);
 if(h.type==="piston")return hazardBoxHit(h.x,h.z,1.1,1.1,y+h.piston.position.y-.75,y+h.piston.position.y+.75);
 if(h.type==="gate")return hazardBoxHit(h.x,h.z,2.5,.28,g.position.y-1.4,g.position.y+1.4);
 if(h.type==="door"){
  const gap=Math.abs(h.left.position.x);
  return hazardBoxHit(h.x-gap,h.z,1.2,.28,y-1.4,y+1.4)||hazardBoxHit(h.x+gap,h.z,1.2,.28,y-1.4,y+1.4);
 }
 if(h.type==="orbit")return hazardCircleHit(h.x+h.orb.position.x,y,h.z,.85);
 if(h.type==="zigzag")return hazardBoxHit(h.x,h.z,.6,2.5,y-1.1,y+1.1);
 if(h.type==="seesaw")return hazardSeesawHit(h,g);
 return false;
}
if(urlParams.get("bot")==="1"){
 window.__BLOB_HITBOX_PROBE=()=>{
  const h=specialHazards.find(item=>item.type==="seesaw");
  if(!h)return false;
  const old={x:state.x,y:state.y,z:state.z,angle:h.plank.rotation.z};
  const angle=.6;
  h.plank.rotation.z=angle;
  state.x=h.x+Math.cos(angle)*3;
  state.y=Math.sin(angle)*3-.82;
  state.z=h.z;
  const hit=hazardCollision(h,0,h.group);
  state.x=old.x;state.y=old.y;state.z=old.z;h.plank.rotation.z=old.angle;
  return hit;
 };
}
function updateTimer(){
  const t=state.elapsed;
  const m=Math.floor(t/60),s=Math.floor(t%60),d=Math.floor((t%1)*10);
  const clockValue=mode.kind==="survive"?Math.max(0,mode.goal-t):t,cm=Math.floor(clockValue/60),cs=Math.floor(clockValue%60),cd=Math.floor((clockValue%1)*10);timerLabel.textContent=String(cm).padStart(2,"0")+":"+String(cs).padStart(2,"0")+"."+cd;
  const progress=Math.max(0,Math.min(100,(courseStartZ-state.z)/(courseStartZ-courseFinishZ)*100));
  const progressFill=document.querySelector("#progress-fill");
  const progressLabel=document.querySelector("#progress-label");
  if(progressFill)progressFill.style.width=progress+"%";
  if(progressLabel)progressLabel.textContent=Math.round(progress)+"%";
  const objectiveLabel=document.querySelector("#objective-label");if(objectiveLabel)objectiveLabel.textContent=mode.kind==="survive"?("SURVIVE · "+Math.max(0,mode.goal-state.elapsed).toFixed(1)+"s left"):mode.kind==="race"?"RACE TO FINISH":("RACE · "+mode.title+" · "+objectiveCount+"/"+mode.goal);
}
function finish(){
  state.finished=true;
  if(multiplayerRoom&&!multiplayerFinished){multiplayerFinished=true;sendMultiplayer({type:"finished",time:state.elapsed});}
  const score=state.elapsed;
  if(state.best===null||score<state.best){state.best=score;localStorage.setItem(bestKey,String(score));bestLabel.textContent=score.toFixed(1)+"s";}
  message.innerHTML="CHALLENGE COMPLETE!<small>"+mode.title+" · "+score.toFixed(1)+" seconds · Press R to play again</small>";
  message.hidden=false;
}
function jump(){
  if(multiplayerRoom&&multiplayerStartAt&&Date.now()<multiplayerStartAt)return;
  if(state.grounded&&!state.finished){state.vy=physics.jump;state.grounded=false;state.started=true;}
}
function dive(){
  if(multiplayerRoom&&multiplayerStartAt&&Date.now()<multiplayerStartAt)return;
  if(state.grounded||state.finished||state.diving>0)return;
  state.diving=.42;state.vy=Math.min(state.vy,-2.5);state.started=true;
}
function grab(){
  if(multiplayerRoom&&multiplayerStartAt&&Date.now()<multiplayerStartAt)return;
  if(state.finished||state.grabCooldown>0)return;
  state.grabbing=.34;state.grabCooldown=.62;state.started=true;
  // A short forward reach; this is an animation/action, not a remote-player grab.
}
function dash(){
  if(multiplayerRoom&&multiplayerStartAt&&Date.now()<multiplayerStartAt)return;
  if(state.finished||state.dashCooldown>0)return;
  state.dash=.34;state.dashCooldown=physics.dash;state.started=true;
  if(state.grounded)state.vy=1.4;
}
window.addEventListener("keydown",e=>{
  if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.code==="Space"&&!e.repeat)jump();
  if(e.code==="ShiftLeft"||e.code==="ShiftRight")dive();
  if(e.code==="KeyE"&&!e.repeat)dash();
  if(e.code==="KeyF"&&!e.repeat)grab();
  if(e.code==="KeyR")reset();
});
window.addEventListener("keyup",e=>keys.delete(e.code));
// Clear held controls if the browser loses focus so movement cannot get stuck.
window.addEventListener("blur",()=>{keys.clear();pointerDown=false;});
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){keys.clear();pointerDown=false;}
});
renderer.domElement.addEventListener("pointerdown",e=>{pointerDown=true;lastPointerX=e.clientX;lastPointerY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener("pointerup",()=>pointerDown=false);
renderer.domElement.addEventListener("pointercancel",()=>pointerDown=false);
renderer.domElement.addEventListener("lostpointercapture",()=>pointerDown=false);
renderer.domElement.addEventListener("pointermove",e=>{
  if(!pointerDown)return;
  cameraYaw-=(e.clientX-lastPointerX)*.004;
  cameraPitch=THREE.MathUtils.clamp(cameraPitch+(e.clientY-lastPointerY)*.003,-.05,.65);
  lastPointerX=e.clientX;lastPointerY=e.clientY;
});
renderer.domElement.addEventListener("contextmenu",e=>e.preventDefault());
restartButton.addEventListener("click",reset);
// Touch controls share the keyboard input set and support simultaneous multi-touch.
const releasePointer = (button, code, pointerId) => {
  keys.delete(code);
  button.classList.remove("pressed");
  if (button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId);
};
document.querySelectorAll("[data-key]").forEach(button => {
  const code = button.dataset.key;
  button.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (button.setPointerCapture) button.setPointerCapture(e.pointerId);
    keys.add(code);
    button.classList.add("pressed");
  });
  const release = e => { e.preventDefault(); releasePointer(button, code, e.pointerId); };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", () => {
    keys.delete(code);
    button.classList.remove("pressed");
  });
});
const bindAction = (id, action) => {
  const el = document.querySelector(id);
  if (!el) return;
  el.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    action();
    el.classList.add("pressed");
  });
  const release = e => {
    e.preventDefault();
    el.classList.remove("pressed");
    if (el.hasPointerCapture?.(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("lostpointercapture", () => el.classList.remove("pressed"));
};
bindAction("#touch-jump", jump);
bindAction("#touch-dive", dive);
bindAction("#touch-grab", grab);
bindAction("#touch-dash", dash);

function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
window.addEventListener("resize",resize);resize();

const cameraTarget=new THREE.Vector3();
const cameraDesired=new THREE.Vector3();
const cameraBehind=new THREE.Vector3();
const worldUp=new THREE.Vector3(0,1,0);
const lilyRestScale=new THREE.Vector3(1,1,1);
let hudAccumulator=0;
let renderAccumulator=0;
let rapierAccumulator=0;
function animate(){
  requestAnimationFrame(animate);
  if(document.hidden)return;
  const dt=Math.min(clock.getDelta(),.04);
  const now=clock.elapsedTime;
  for(const s of sweepers)s.pivot.rotation.y=now*s.speed;
  for(const b of movingBlocks)b.group.rotation.y=Math.sin(now*1.5+b.phase)*.08;
  // Static course decorations do not need per-frame rotation.
  if(!state.finished){
    if(rapierCourse)rapierCourse.clearHits();
    const raceLocked=!!(multiplayerRoom&&multiplayerStartAt&&Date.now()<multiplayerStartAt);
    if(multiplayerRoom&&multiplayerStartAt&&!raceLocked&&!state.started){state.started=true;multiplayerHud.textContent="GO! GO! GO!";}
    const forward=raceLocked?0:(keys.has("KeyW")||keys.has("ArrowUp")?1:0)-(keys.has("KeyS")||keys.has("ArrowDown")?1:0);
    const side=raceLocked?0:(keys.has("KeyD")||keys.has("ArrowRight")?1:0)-(keys.has("KeyA")||keys.has("ArrowLeft")?1:0);
    if(raceLocked)multiplayerHud.textContent="RACE STARTS IN "+Math.max(1,Math.ceil((multiplayerStartAt-Date.now())/1000));
    direction.set(side,0,-forward);
    if(direction.lengthSq()>0){
      direction.normalize().applyAxisAngle(worldUp,cameraYaw);
      let speed=state.dash>0?19:(state.diving>0?physics.speed*1.8:(state.boost>0?physics.speed*2.15:physics.speed));
      if(courseRule?.kind==="slime"&&state.z<-12&&state.z>-38)speed*=courseRule.force;
      if(courseRule?.kind==="sticky"&&state.z<-10&&state.z>-40)speed*=courseRule.force;
      if(courseRule?.kind==="pulse"&&Math.sin(now*1.7)>0.35)speed*=courseRule.force;
      if(courseRule?.kind==="hover"&&state.boost>0)speed*=courseRule.force;
      let forceX=0,forceZ=0;
      if(courseRule?.kind==="crosswind"||courseRule?.kind==="gust"||courseRule?.kind==="tilt")forceX=Math.sin(now*(courseRule.kind==="tilt"?.85:1.8)+state.z*.19)*courseRule.force;
      if(courseRule?.kind==="tailwind")forceZ=-courseRule.force;
      if(courseRule?.kind==="conveyor"&&state.z<-5&&state.z>-42)forceZ=-courseRule.force;
      if(courseRule?.kind==="push"&&Math.sin(now*2.1+state.z*.35)>.65)forceX=Math.sign(Math.sin(now*3.2))*courseRule.force;
      if(courseRule?.kind==="switch"){
        const desiredLane=Math.floor((courseStartZ-state.z)/8)%2===0?-3.6:3.6;
        forceX+=THREE.MathUtils.clamp(desiredLane-state.x,-2.4,2.4)*.62;
      }
      if(courseRule?.kind==="swing")forceX+=Math.sin(now*2.4+state.z*.2)*courseRule.force;
      if(courseRule?.kind==="magnet")forceX+=(state.x<0?1:-1)*Math.max(0,1.8-Math.abs(state.x))*courseRule.force;
      if(courseRule?.kind==="hover"&&state.y>.4)forceZ-=.8;
      if(courseRule?.kind==="lava"&&state.z<-8&&state.z>-42)forceX+=Math.sin(now*3.1)*1.1;
      if(courseRule?.kind==="ice"){
        state.slideX+=direction.x*courseRule.force*dt;
        state.slideZ+=direction.z*courseRule.force*dt;
        state.slideX*=Math.pow(.965,dt*60);state.slideZ*=Math.pow(.965,dt*60);
        forceX+=state.slideX;forceZ+=state.slideZ;
      }
      const controlScale=state.stumble>0?.28:1;
      const frame=customLevelData?routeFrameAt(state.z):null;
      const targetVX=(customLevelData?(direction.z*speed*frame.fx+direction.x*speed*frame.rx+forceX):direction.x*speed+forceX)*controlScale;
      const targetVZ=(customLevelData?(direction.z*speed*frame.fz+direction.x*speed*frame.rz+forceZ):direction.z*speed+forceZ)*controlScale;
      const acceleration=state.grounded?34:13;
      const response=1-Math.exp(-acceleration*dt);
      state.vx+=(targetVX-state.vx)*response;
      state.vz+=(targetVZ-state.vz)*response;
      if(state.dash>0){if(customLevelData){state.vx+=frame.fx*direction.z*18*dt+frame.rx*direction.x*18*dt;state.vz+=frame.fz*direction.z*18*dt+frame.rz*direction.x*18*dt;}else{state.vx+=direction.x*18*dt;state.vz+=direction.z*18*dt;}}
      const wantedX=state.vx*dt,wantedZ=state.vz*dt;
      if(rapierCourse){
        const solved=rapierCourse.movePlayer(state.x,state.y,state.z,wantedX,wantedZ);
        state.x+=solved.x;state.z+=solved.z;
        const movedX=Math.abs(solved.x),movedZ=Math.abs(solved.z);
        if(movedX+0.0001<Math.abs(wantedX))state.vx*=.35;
        if(movedZ+0.0001<Math.abs(wantedZ))state.vz*=.35;
      }else{
        state.x+=wantedX;state.z+=wantedZ;
      }
      player.rotation.y=Math.atan2(direction.x,direction.z);
      state.started=true;
    }else{
      // Preserve momentum after input release, then smoothly damp it on ground or in air.
      const drag=Math.exp(-(state.grounded?12:1.6)*dt);
      state.vx*=drag;state.vz*=drag;
      const wantedX=state.vx*dt,wantedZ=state.vz*dt;
      if(rapierCourse){
        const solved=rapierCourse.movePlayer(state.x,state.y,state.z,wantedX,wantedZ);
        state.x+=solved.x;state.z+=solved.z;
        if(Math.abs(solved.x)+.0001<Math.abs(wantedX))state.vx*=.35;
        if(Math.abs(solved.z)+.0001<Math.abs(wantedZ))state.vz*=.35;
      }else{
        state.x+=wantedX;state.z+=wantedZ;
      }
    }
    const shrinkAmount=courseRule?.kind==="shrink"?Math.min(3.8,Math.max(0,state.elapsed)*courseRule.force):0;
    const routeHalfWidth=(customLevelData?6.9:6.4)-shrinkAmount;
    if(customLevelData){const frame=routeFrameAt(state.z),lateral=(state.x-frame.cx)*frame.rx;const bounded=THREE.MathUtils.clamp(lateral,-routeHalfWidth,routeHalfWidth);state.x=frame.cx+frame.rx*bounded;state.z+=frame.rz*(bounded-lateral);}else state.x=THREE.MathUtils.clamp(state.x,routeCenterAt(state.z)-routeHalfWidth,routeCenterAt(state.z)+routeHalfWidth);
    const gravityScale=courseRule?.kind==="lowgrav"||courseRule?.kind==="float"?(courseRule.force||.5):1;
    state.vy-=physics.gravity*gravityScale*dt;state.y+=state.vy*dt;
    const groundY=terrainGroundAt(state.x,state.z);
    if(HEX_SURVIVAL_COURSES.includes(requestedLevel)&&state.y<=groundY+.28&&state.vy<=0){
      const stepped=nearestHexTile(state.x,state.z);
      if(stepped&&stepped.stepAt<0){stepped.stepAt=now;stepped.respawnAt=now+4.8;}
    }
    for(const tile of hexTiles){
      if(tile.stepAt>=0){
        const age=now-tile.stepAt;
        if(age>.58){tile.mesh.visible=false;tile.mesh.scale.y=1;}
        else{const blink=age>.28&&Math.floor(age*18)%2===0;tile.mesh.visible=!blink;tile.mesh.scale.y=Math.max(.08,1-age*.9);}
        if(now>=tile.respawnAt){tile.stepAt=-1;tile.mesh.visible=true;tile.mesh.scale.y=1;}
        tile.visualDirty=true;
      }
      if(tile.visualDirty){
        hexDummy.position.set(tile.x,tile.mesh.visible?-.02:-20,tile.z);
        hexDummy.rotation.set(0,Math.PI/6,0);
        hexDummy.scale.set(1,tile.mesh.visible?tile.mesh.scale.y:0,1);
        hexDummy.updateMatrix();
        tile.instanceMesh.setMatrixAt(tile.instanceId,hexDummy.matrix);
        tile.visualDirty=false;
        tile.instanceMesh.instanceMatrix.needsUpdate=true;
      }
    }
    if(state.y<=groundY){if(groundY>-50){state.y=groundY;const landed=terrainTiles.find(t=>Math.abs(state.x-t.x)<2.2&&Math.abs(state.z-t.z)<1.82);const padBounce=state.vy<0&&landed&&(landed.kind==="bounce-pad"||landed.kind==="launch-pad");const ruleBounce=state.vy<0&&courseRule?.kind==="bounce";const bounced=padBounce||ruleBounce;state.vy=padBounce?(landed.kind==="launch-pad"?19:13.5):ruleBounce?courseRule.force:0;state.grounded=!bounced;}else{state.grounded=false;}}
    if(state.diving>0)state.diving=Math.max(0,state.diving-dt);
    state.grabbing=Math.max(0,state.grabbing-dt);
    state.grabCooldown=Math.max(0,state.grabCooldown-dt);
    state.boost=Math.max(0,state.boost-dt);
    state.dash=Math.max(0,state.dash-dt);
    state.dashCooldown=Math.max(0,state.dashCooldown-dt);
    state.hitCooldown=Math.max(0,state.hitCooldown-dt);
    state.stumble=Math.max(0,state.stumble-dt);
    state.stumbleSpin*=Math.exp(-5.5*dt);
    state.portalCooldown=Math.max(0,state.portalCooldown-dt);
    for(const lava of lavaPatches){
      const pulse=1+Math.sin(now*3+lava.phase)*.09;
      lava.pool.scale.set(pulse,1,pulse);lava.rim.rotation.z=now*.18+lava.phase;
      lava.bubbles.forEach((b,i)=>{b.position.y=.12+Math.max(0,Math.sin(now*3.2+i*2+lava.phase))*.34;b.scale.setScalar(.7+Math.max(0,Math.sin(now*2.4+i+lava.phase))*.55);});
      if(state.hitCooldown===0&&state.y<.72&&Math.hypot(state.x-lava.x,state.z-lava.z)<lava.radius+.42){
        const dx=state.x-lava.x,dz=state.z-lava.z,len=Math.hypot(dx,dz)||1;
        state.x+=dx/len*1.05;state.z+=.65;state.vy=12.4;state.grounded=false;state.hitCooldown=1.05;state.elapsed+=2.5;
      }
    }
    for(const p of lilyPads){
      p.cooldown=Math.max(0,p.cooldown-dt);
      if(p.cooldown===0&&Math.hypot(state.x-p.x,state.z-p.z)<1.35&&state.y<.65){
        state.vy=13.2;state.grounded=false;p.cooldown=1.05;
        p.mesh.scale.set(1.25,.72,1.25);
      }
      p.mesh.scale.lerp(lilyRestScale,Math.min(1,dt*8));
    }
    for(const b of movingBlocks){
      b.group.position.x=Math.sin(now*b.speed+b.phase)*b.amplitude;
      if(state.hitCooldown===0&&Math.abs(state.x-b.group.position.x)<1.65&&Math.abs(state.z-b.z)<1.55&&state.y<1.75){
        state.x+=Math.sign(state.x-b.group.position.x||1)*1.6;
        state.z+=.9;state.vy=Math.max(state.vy,4.5);state.hitCooldown=.65;
      }
    }
    for(const p of boostPads){
      p.cooldown=Math.max(0,p.cooldown-dt);
      if(p.cooldown===0&&Math.abs(state.x-p.x)<1.35&&Math.abs(state.z-p.z)<1.35){
        state.boost=1.25;p.cooldown=1.5;
      }
    }
    for(const b of bumpers){
      b.cooldown=Math.max(0,b.cooldown-dt);
      b.mesh.position.y=1+Math.sin(now*2+b.z)*.12;
      if(b.cooldown===0&&Math.hypot(state.x-b.x,state.z-b.z)<1.55&&state.y<1.8){
        state.x+=Math.sign(state.x-b.x||1)*2.2;state.z+=.65;
        state.vy=Math.max(state.vy,5.2);b.cooldown=.9;
      }
    }


    if(courseRule?.kind==="datastream"){
      const lane=Math.floor((Math.abs(state.z)+2)/5)%3;
      const streamX=routeCenterAt(state.z)+[-3.6,0,3.6][lane];
      state.vx+=Math.sign(streamX-state.x)*Math.min(4.2,Math.abs(streamX-state.x)*1.3)*dt;
    }
    if(courseRule?.kind==="portal"&&state.portalCooldown===0&&Math.abs(state.z+14)<1.15&&Math.abs(state.x-routeCenterAt(-14))<1.8){
      state.z=-25;state.x=routeCenterAt(-25);state.portalCooldown=1.4;state.vy=Math.max(state.vy,3.2);
    }
    // Level-specific objective interactions and win rules.
    if(state.started)objectiveClock+=dt;
    if(mode.kind==="tide"||courseRule?.kind==="tide"){tideZ=15-objectiveClock*(courseRule?.force||1.25);tideSurface.position.x=routeCenterAt(tideZ);tideSurface.position.z=tideZ;if(state.z>tideZ-1.5){state.hitCooldown=Math.max(state.hitCooldown,.35);state.z+=dt*5;}}
    if(mode.kind==="survive"&&state.elapsed>=mode.goal)finish();
    for(const item of objectiveItems){
      if(!item.active)continue;
      item.mesh.rotation.y+=dt*1.8;item.mesh.rotation.x+=dt*.65;
      if((mode.kind==="checkpoints"||mode.kind==="doors")&&item.index!==objectiveCount)continue;
      if(mode.kind==="rings"&&state.grounded)continue;
      if(mode.kind==="targets"&&state.dash<=0)continue;
      if(mode.kind==="islands"&&!state.grounded)continue;
      const nearNormally=Math.hypot(state.x-item.mesh.position.x,state.z-item.mesh.position.z)<1.15;
      const grabbedAhead=state.grabbing>0&&item.z<state.z&&state.z-item.z<2.7&&Math.abs(state.x-item.mesh.position.x)<1.75&&Math.abs(state.y-item.mesh.position.y)<2.4;
      if((nearNormally||grabbedAhead)&&Math.abs(state.y-item.mesh.position.y)<2.1){
        if(mode.kind==="break"&&state.dash<=0)continue;
        item.active=false;item.mesh.visible=false;objectiveCount++;
        if(mode.kind==="boosts"||mode.kind==="charge")state.boost=1.8;
        if(mode.kind==="islands"||mode.kind==="rings")state.vy=Math.max(state.vy,9.5);
        if(mode.kind==="break")state.dashCooldown=0;
      }
    }
    if(mode.kind==="checkpoints"||mode.kind==="islands"||mode.kind==="switches"||mode.kind==="rings"||mode.kind==="boosts"||mode.kind==="charge"||mode.kind==="doors"||mode.kind==="break"){
      for(const item of objectiveItems){if(!item.active)continue;}
    }
    const objectiveComplete=objectiveCount>=mode.goal;
    if(mode.kind==="collect"||mode.kind==="crowns"||mode.kind==="gears"||mode.kind==="stars"||mode.kind==="targets"||mode.kind==="medals"){
      if(objectiveComplete&&state.z<courseFinishZ+3&&Math.abs(state.x-routeCenterAt(courseFinishZ))<6)finish();
    } else if(mode.kind==="survive"){
      // Survival courses end when the clock is beaten, not at a finish gate.
    } else if(mode.kind==="tide"){
      if(state.z<courseFinishZ&&Math.abs(state.x-routeCenterAt(courseFinishZ))<5.2)finish();
    } else if(mode.kind==="race"){
      if(state.z<courseFinishZ&&Math.abs(state.x-routeCenterAt(courseFinishZ))<5.2)finish();
    } else if(objectiveComplete&&state.z<courseFinishZ&&Math.abs(state.x-routeCenterAt(courseFinishZ))<5.2)finish();

    // Unique course hazards: each recipe has its own movement and collision behavior.
    for(const gate of dataStreamGates){gate.scan.position.y=.65+((Math.sin(now*gate.speed+gate.phase)+1)*.5)*3.65;gate.scan.position.x=Math.sin(now*.9+gate.phase)*.9;}
    for(const h of specialHazards){
      const t=now*h.speed+h.phase,g=h.group;
      if(h.type==="pendulum")g.rotation.z=Math.sin(t)*.85;
      if(h.type==="spinner")g.rotation.y=t*1.8;
      if(h.type==="fan")h.blades.rotation.z=t*2.2;
      if(h.type==="orbit")h.orb.position.x=Math.cos(t)*h.range;
      if(h.type==="crusher")h.block.position.y=.2+Math.max(0,Math.sin(t))*2.4;
      if(h.type==="falling")h.rock.position.y=-1.5+Math.max(0,Math.sin(t))*3.2;
      if(h.type==="gate")g.position.y=.8+Math.max(0,Math.sin(t))*1.5;
      if(h.type==="door"){const gap=1.3+Math.sin(t)*1.1;h.left.position.x=-gap;h.right.position.x=gap;}
      if(h.type==="piston")h.piston.position.y=-.2+Math.max(0,Math.sin(t))*2.4;
      if(h.type==="seesaw")h.plank.rotation.z=Math.sin(t)*.28;
      if(h.type==="wave")h.wave.position.y=Math.sin(t)*1.15;
      if(h.type==="platform"){g.position.x=h.x+Math.sin(t)*h.range;g.position.y=.35+Math.sin(t*1.4)*.35;}
       if(h.type==="lift"){const previousY=g.position.y,previousX=g.position.x;h.lastY=previousY;h.lastX=previousX;g.position.y=h.baseY+Math.sin(t*.82)*h.range;g.position.x=h.x+Math.sin(t*.43+h.phase)*.8;}
      if(h.type==="cloud"){g.position.x=h.x+Math.sin(t*.8)*1.1;g.position.y=.55+Math.sin(t*1.3)*.45;h.cloud.rotation.y=Math.sin(t)*.12;}
       if(h.type==="lift"){
         const top=g.position.y+.22;
         const dx=state.x-g.position.x,dz=state.z-h.z;
         if(state.ridingLift===h&&Math.abs(dx)<2&&Math.abs(dz)<2){state.y+=g.position.y-h.lastY;state.x+=g.position.x-h.lastX;}
         if(Math.abs(dx)<1.72&&Math.abs(dz)<1.72&&state.vy<=0&&state.y>=top-.55&&state.y<=top+.28){state.y=top;state.vy=0;state.grounded=true;state.ridingLift=h;}
         else if(state.ridingLift===h&&(Math.abs(dx)>1.9||Math.abs(dz)>1.9))state.ridingLift=null;
       }
      if(h.type==="conveyor"&&Math.abs(state.z-h.z)<2&&Math.abs(state.x-h.x)<2.7)state.z-=h.direction*dt*3.2;
      if(h.type==="seesaw"&&Math.abs(state.z-h.z)<1.1&&Math.abs(state.x-h.x)<2.8&&state.y<.8)state.x+=Math.sin(t)*dt*5;
      if(h.type==="bounce"&&Math.hypot(state.x-h.x,state.z-h.z)<1.1&&state.y<.8&&state.grounded){state.vy=13.8;state.grounded=false;}
      if(h.type==="cloud"&&Math.abs(state.x-g.position.x)<1.5&&Math.abs(state.z-h.z)<1.5&&state.y<1.0&&state.vy<=0){state.y=1.0;state.vy=9.2;state.grounded=false;}
    }

    // Synchronize the Rapier world with the animated Three.js hazards, then use
    // Rapier's actual capsule-vs-shape contacts for hit reactions.
    if(rapierCourse){
      rapierAccumulator+=dt;
      if(rapierAccumulator>=1/30){
        rapierCourse.sync(state.x,state.y,state.z,rapierAccumulator);
        rapierAccumulator%=1/30;
      }
      for(const h of specialHazards){
        if(rapierCourse.hit(h)&&state.hitCooldown===0){
          const dx=state.x-h.x,dz=state.z-h.z,len=Math.hypot(dx,dz)||1;
          state.x+=dx/len*.28;state.z+=.12;
          state.vx+=dx/len*7.2;state.vz+=Math.max(2.5,dz/len*5.5);
          state.hitX=dx/len;state.hitZ=dz/len;state.stumble=.62;state.stumbleSpin=(dx>=0?1:-1)*5.5;
          state.vy=Math.max(state.vy,5.2);state.grounded=false;state.hitCooldown=.58;
        }
      }
    }else{
      for(const h of specialHazards){
        if(hazardCollision(h,now*h.speed+h.phase,h.group)&&state.hitCooldown===0){
          const dx=state.x-h.x,dz=state.z-h.z,len=Math.hypot(dx,dz)||1;
          state.x+=dx/len*.28;state.z+=.12;
          state.vx+=dx/len*7.2;state.vz+=Math.max(2.5,dz/len*5.5);
          state.hitX=dx/len;state.hitZ=dz/len;state.stumble=.62;state.stumbleSpin=(dx>=0?1:-1)*5.5;
          state.vy=Math.max(state.vy,5.2);state.grounded=false;state.hitCooldown=.58;
        }
      }
    }

    // No one-size-fits-all hurdle or sweeper collision: this course's recipe handles it.
    player.position.set(state.x,state.y,state.z);
    if(multiplayerRoom&&multiplayerSocket?.readyState===WebSocket.OPEN){multiplayerSendClock+=dt;if(multiplayerSendClock>=1/15){multiplayerSendClock=0;sendMultiplayer({type:"state",x:state.x,y:state.y,z:state.z});}}
    for(const remote of remoteBlobs.values()){remote.group.position.x=THREE.MathUtils.lerp(remote.group.position.x,remote.target.x,Math.min(1,dt*14));remote.group.position.y=THREE.MathUtils.lerp(remote.group.position.y,remote.target.y,Math.min(1,dt*14));remote.group.position.z=THREE.MathUtils.lerp(remote.group.position.z,remote.target.z,Math.min(1,dt*14));}
    const moving=Math.hypot(state.vx,state.vz)>.55&&state.grounded;
    const runCycle=now*(state.boost>0?17:12);
    const stumbleBlend=state.stumble>0?Math.sin((.62-state.stumble)*24)*Math.min(1,state.stumble*3):0;
    const travelLean=THREE.MathUtils.clamp(state.vx*.055,-.42,.42);
    const jumpBlend=state.grounded?0:THREE.MathUtils.clamp(state.vy/11,-.65,1);
    const diveBlend=state.diving>0?1:0;
    const grabBlend=state.grabbing>0?1:0;
    // Squash/stretch and a forward belly-flop give jump and dive a clear silhouette.
    body.scale.set(.78*(1+diveBlend*.18),.96+(jumpBlend>0?jumpBlend*.16:0)-diveBlend*.34,.74*(1+diveBlend*.24));
    body.rotation.x=THREE.MathUtils.lerp(body.rotation.x,diveBlend*1.05+jumpBlend*.12,Math.min(1,dt*13));
    belly.rotation.x=body.rotation.x*.65;
    player.rotation.z=THREE.MathUtils.lerp(player.rotation.z,(moving?Math.sin(runCycle)*.055:0)-travelLean+stumbleBlend*.22,Math.min(1,dt*(state.stumble>0?5:9)));
    player.rotation.x=THREE.MathUtils.lerp(player.rotation.x,state.stumble>0?-.42+stumbleBlend*.18:(state.diving>0?.18:0),Math.min(1,dt*7));
    player.rotation.y+=state.stumbleSpin*dt;
    body.rotation.z=THREE.MathUtils.lerp(body.rotation.z,-travelLean*.7+stumbleBlend*.12,Math.min(1,dt*8));
    armPivots.forEach((arm,i)=>{
      const side=i===0?-1:1;
      const swing=moving?Math.sin(runCycle+side*Math.PI)*.62:0;
      arm.rotation.x=THREE.MathUtils.lerp(arm.rotation.x, diveBlend*-.9+grabBlend*-.85+swing,Math.min(1,dt*15));
      arm.rotation.z=THREE.MathUtils.lerp(arm.rotation.z,side*(.18+grabBlend*.2),Math.min(1,dt*12));
    });
    for(let i=0;i<2;i++){
      const foot=player.children.find(o=>o.geometry?.type==="SphereGeometry"&&Math.abs(o.position.x)>.3&&o.position.y===.19&&Math.sign(o.position.x)===(i===0?-1:1));
      if(foot)foot.position.y=.19+(moving?Math.max(0,Math.sin(runCycle+i*Math.PI))*.13:0);
    }
    playerHalo.rotation.z=now*1.45;playerHalo.scale.setScalar(1+Math.sin(now*2.2)*.055);playerEnergyShell.rotation.y=-now*.48;playerEnergyShell.rotation.x=Math.sin(now*.7)*.12;
    if(state.started)state.elapsed+=dt;
    hudAccumulator+=dt;
    if(hudAccumulator>=.1){updateTimer();hudAccumulator=0;}
    if(state.z>13||state.y<-2.2){reset();}
  }
  const followYaw=cameraYaw;
  cameraBehind.set(Math.sin(followYaw)*9.2,5.1+cameraPitch*4,Math.cos(followYaw)*9.2);
  cameraDesired.set(state.x,state.y+1,state.z).add(cameraBehind);
  camera.position.lerp(cameraDesired,1-Math.pow(.001,dt));
  cameraTarget.set(state.x,state.y+.95,state.z-3.2);
  camera.lookAt(cameraTarget);
  // Keep the simulation responsive while avoiding needless GPU submissions on fast displays.
  renderAccumulator+=dt;
  if(renderAccumulator>=1/40){
    renderAccumulator%=1/40;
    renderer.render(scene,camera);
  }
}
reset();
loading.remove();
hud.hidden=false;
animate();
