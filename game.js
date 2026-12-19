import * as THREE from "https://esm.sh/three@0.180.0";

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

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdce8ff, 0x29345e, 2.0));
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
sun.position.set(-8, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -35; sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
scene.add(sun);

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
 "champion-circuit":{mechanic:"mixed",name:"CHAMPION CIRCUIT",hurdles:[-3,-7.5,-12,-16.5,-21,-25.5,-30,-34.5,-39],hurdleLanes:[-4,4,-4,4,-4,4,-4,4,-4],sweepers:[-5,-11,-17,-23,-29,-35,-40],speed:1.58,sky:0xb97892,floor:0x633d63}
};
const requestedLevel=new URLSearchParams(location.search).get("level")||"neon-run";
const level=LEVELS[requestedLevel]||LEVELS["neon-run"];
scene.background=new THREE.Color(level.sky);
scene.fog.color.set(level.sky);

const mat = (color, roughness=0.65, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const floorMat = mat(level.floor);
const platformMat = mat(0x536ba8);
const darkMat = mat(0x202b55);
const cyanMat = new THREE.MeshStandardMaterial({color:0x54f4ff, emissive:0x087caa, emissiveIntensity:2, metalness:.2, roughness:.25});
const pinkMat = new THREE.MeshStandardMaterial({color:0xff4c9a, emissive:0x8c1551, emissiveIntensity:1.3, roughness:.3});
const goldMat = new THREE.MeshStandardMaterial({color:0xffd66e, emissive:0x9c5c10, emissiveIntensity:1.2, roughness:.3});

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

// A long floating course, built from chunky colored platforms.
box("main-floor",0,-.55,-19,14.4,1,64,floorMat);
for(let i=0;i<13;i++){
  const z=8-i*4.4;
  box("lane-left",-7.25,.04,z,.55,.18,4.1,platformMat);
  box("lane-right",7.25,.04,z,.55,.18,4.1,platformMat);
}
for(let i=0;i<9;i++){
  const z=2-i*6.3;
  box("stripe",0,-.015,z,13,.04,.12,mat(i%2?0x6f83bd:0x3b4f8d),false);
}
// Side rails keep the course readable.
box("left-rail",-7.35,.18,-19,.12,.36,64,cyanMat,false);
box("right-rail",7.35,.18,-19,.12,.36,64,cyanMat,false);

// Start platform and finish gate.
box("start-pad",0,.03,7,13,.35,5,pinkMat);
box("finish-pad",0,.05,-46,13,.4,5,goldMat);

// Each show has a signature gameplay mechanic.
const lilyPads=[], movingBlocks=[], boostPads=[], bumpers=[];
const mechanic=level.mechanic||"boost";
const featureZ=[-9,-20,-31,-40];
if(mechanic==="lily"||mechanic==="mixed"){
  featureZ.slice(0,mechanic==="mixed"?2:4).forEach((z,i)=>{
    const x=[-4,0,4,0][i];
    const pad=new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.55,.34,12),new THREE.MeshStandardMaterial({color:0x63f2bb,emissive:0x12694e,emissiveIntensity:1.1,roughness:.35}));
    pad.position.set(x,.22,z);pad.castShadow=true;pad.receiveShadow=true;scene.add(pad);
    const flower=new THREE.Mesh(new THREE.TorusGeometry(.72,.09,8,24),goldMat);flower.rotation.x=Math.PI/2;flower.position.set(x,.42,z);scene.add(flower);
    lilyPads.push({mesh:pad,x,z,cooldown:0});
  });
}
if(mechanic==="moving"||mechanic==="mixed"){
  featureZ.slice(0,mechanic==="mixed"?2:4).forEach((z,i)=>{
    const group=new THREE.Group();group.position.set(0,.95,z);scene.add(group);
    const block=new THREE.Mesh(new THREE.BoxGeometry(2.35,1.9,2.1),i%2?goldMat:cyanMat);block.castShadow=true;block.receiveShadow=true;group.add(block);
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(2.42,.16,2.16),pinkMat);stripe.position.y=.35;group.add(stripe);
    movingBlocks.push({group,z,phase:i*1.7,amplitude:3.9,speed:1.05+i*.12});
  });
}
if(mechanic==="boost"||mechanic==="mixed"){
  featureZ.slice(0,mechanic==="mixed"?2:4).forEach((z,i)=>{
    const x=[0,-3,3,0][i];
    const pad=box("boost-pad",x,.08,z,2.5,.16,2.4,goldMat,false);
    for(let n=-1;n<=1;n++)box("boost-chevron",x+n*.65,.18,z,.12,.06,1.1,cyanMat,false);
    boostPads.push({mesh:pad,x,z,cooldown:0});
  });
}
if(mechanic==="bumper"||mechanic==="mixed"){
  featureZ.slice(0,mechanic==="mixed"?2:4).forEach((z,i)=>{
    const x=[-3.8,3.8,-3.8,3.8][i];
    const orb=new THREE.Mesh(new THREE.SphereGeometry(1.05,24,20),new THREE.MeshStandardMaterial({color:0xff8b65,emissive:0x8c2a20,emissiveIntensity:1.25,roughness:.3}));
    orb.position.set(x,1,z);orb.castShadow=true;scene.add(orb);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.12,.09,8,28),goldMat);ring.position.copy(orb.position);ring.rotation.x=Math.PI/2;scene.add(ring);
    bumpers.push({mesh:orb,x,z,cooldown:0});
  });
}
for(const x of [-4.7,4.7]){
  box("gate-post",x,2.1,-46,.35,4.2,.45,cyanMat);
}
box("gate-top",0,4.1,-46,9.8,.35,.45,cyanMat);
const gateGlow = new THREE.PointLight(0x53f4ff, 35, 15);
gateGlow.position.set(0,3,-46); scene.add(gateGlow);

// Raised stepping blocks and a few low hurdles.
for(let i=0;i<level.hurdles.length;i++){
  const z=level.hurdles[i];
  const lane=level.hurdleLanes?.[i]??0;
  const width=lane===0?7.2:5.4;
  box("hurdle",lane,.36,z,width,.52,.34,i%2?pinkMat:platformMat,false);
  for(const x of [lane-width/2-.35,lane+width/2+.35]) cylinder(x,.42,z,.27,.27,.84,cyanMat,12);
  // Lane markers make each course's route readable at a glance.
  box("hurdle-arrow",lane,.68,z,.7,.08,.42,goldMat,false);
}
// Rotating sweepers: the player must jump or time a run through.
const sweepers=[];
for(let i=0;i<level.sweepers.length;i++){
  const z=level.sweepers[i];
  const pivot=new THREE.Group(); pivot.position.set(0,.85,z); scene.add(pivot);
  const beam=new THREE.Mesh(new THREE.BoxGeometry(10.2,.22,.38),pinkMat);
  beam.castShadow=true; beam.receiveShadow=true; pivot.add(beam);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.58,24),goldMat);
  hub.rotation.x=Math.PI/2; pivot.add(hub);
  sweepers.push({pivot,speed:(i%2===1?-1.25:1.05)*level.speed});
}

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


// COURSE-SPECIFIC OBSTACLE SYSTEMS
// Each course has a different obstacle recipe and a different route rhythm.
const specialHazards=[];
const addHazard=(type,x,z,opts={})=>{
  const g=new THREE.Group();g.position.set(x,opts.y??.8,z);scene.add(g);
  const primary=opts.color??pinkMat;
  const makeBox=(px,py,pz,sx,sy,sz,m=primary)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(px,py,pz);o.castShadow=true;g.add(o);return o;};
  const makeBall=(px,py,pz,r,m=primary)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),m);o.position.set(px,py,pz);o.castShadow=true;g.add(o);return o;};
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
  specialHazards.push(data);return data;
};
const recipes={
 "neon-run":[["laser",-2,-8],["spinner",2,-17],["laser",-2,-29],["pendulum",2,-38]],
 "candy-canyon":[["bounce",-4,-8],["bounce",3,-16],["seesaw",0,-25],["bounce",-3,-36]],
 "skyline-shuffle":[["platform",-4,-8],["platform",3,-16],["platform",-3,-25],["platform",4,-35]],
 "turbo-tunnel":[["gate",0,-7],["gate",0,-15],["gate",0,-23],["gate",0,-32],["gate",0,-40]],
 "bubble-trouble":[["orbit",-3,-8],["orbit",3,-16],["orbit",-3,-25],["orbit",3,-35]],
 "final-frenzy":[["crusher",-3,-7],["spinner",3,-14],["pendulum",-3,-22],["crusher",3,-31],["laser",0,-39]],
 "lava-leap":[["platform",-4,-8],["platform",0,-15],["platform",4,-22],["platform",0,-30],["platform",-4,-38]],
 "frostbite-falls":[["falling",-3,-8],["falling",3,-16],["falling",-3,-24],["falling",3,-33]],
 "jungle-jumble":[["zigzag",-3,-8],["zigzag",3,-17],["zigzag",-3,-27],["zigzag",3,-37]],
 "clockwork-chaos":[["spinner",0,-7],["spinner",0,-15],["spinner",0,-23],["spinner",0,-31],["spinner",0,-39]],
 "prism-path":[["fan",-3,-8],["fan",3,-18],["fan",-3,-29],["fan",3,-39]],
 "rocket-raceway":[["bounce",0,-7],["bounce",0,-16],["bounce",0,-25],["bounce",0,-34]],
 "crater-crash":[["wave",0,-8],["wave",0,-18],["wave",0,-29],["wave",0,-39]],
 "cloud-hop":[["platform",-4,-7],["platform",4,-15],["platform",-4,-23],["platform",4,-31],["platform",0,-39]],
 "tidal-tumble":[["conveyor",0,-8],["conveyor",0,-18],["conveyor",0,-28],["conveyor",0,-38]],
 "marble-mayhem":[["door",0,-8],["door",0,-17],["door",0,-27],["door",0,-37]],
 "starfall-sprint":[["piston",-3,-8],["piston",3,-17],["piston",-3,-27],["piston",3,-37]],
 "champion-circuit":[["pendulum",-3,-7],["seesaw",3,-15],["fan",-3,-23],["crusher",3,-31],["spinner",0,-39]]
};
for(const [type,x,z] of (recipes[requestedLevel]||recipes["neon-run"]))addHazard(type,x,z,{phase:Math.abs(z)*.17,direction:z%2?1:-1});

// Player blob: squishy-looking body, eyes and tiny feet.
const player=new THREE.Group(); scene.add(player);
const savedBlobColor=(()=>{try{const d=JSON.parse(localStorage.getItem("blobBrawlPlayer")||"{}");return /^#[0-9a-f]{6}$/i.test(d.color||"")?d.color:"#5df2d0"}catch{return "#5df2d0"}})();
const bodyMat=new THREE.MeshStandardMaterial({color:savedBlobColor,roughness:.32,metalness:.08});
const body=new THREE.Mesh(new THREE.SphereGeometry(.72,40,32),bodyMat);
body.scale.set(.78,.96,.74); body.position.y=.84; body.castShadow=true; body.receiveShadow=true; player.add(body);
const belly=new THREE.Mesh(new THREE.SphereGeometry(.48,28,20),new THREE.MeshStandardMaterial({color:0x9bffe9,roughness:.45}));
belly.scale.set(.82,.64,.22); belly.position.set(0,.78,.51); player.add(belly);
const eyeMat=mat(0x10172d,.25);
for(const x of [-.23,.23]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.105,20,16),eyeMat);
  eye.position.set(x,.99,.61); player.add(eye);
  const shine=new THREE.Mesh(new THREE.SphereGeometry(.035,12,10),mat(0xffffff,.1));
  shine.position.set(x-.025,1.02,.69); player.add(shine);
}
for(const x of [-.36,.36]){
  const foot=new THREE.Mesh(new THREE.SphereGeometry(.25,20,16),bodyMat);
  foot.scale.set(.9,.48,1.02); foot.position.set(x,.19,.03); foot.castShadow=true; player.add(foot);
}

const bestKey="blobBrawlBest:"+requestedLevel;
const state={x:0,y:0,z:7,vy:0,grounded:true,started:false,finished:false,elapsed:0,best:Number(localStorage.getItem(bestKey))||null,diving:0,boost:0,hitCooldown:0,dash:0,dashCooldown:0};
const courseStartZ=7, courseFinishZ=-43;
const hurdleZones=level.hurdles;
if(state.best!==null)bestLabel.textContent=state.best.toFixed(1)+"s";
const courseName=document.querySelector("#course-name");if(courseName)courseName.textContent=level.name;
document.title="BLOB BRAWL — "+level.name;
const keys=new Set();
const clock=new THREE.Clock();
const direction=new THREE.Vector3();
let cameraYaw=0, cameraPitch=.18, pointerDown=false, lastPointerX=0,lastPointerY=0;

function reset(){
  state.x=0;state.y=0;state.z=7;state.vy=0;state.grounded=true;
  state.started=false;state.finished=false;state.elapsed=0;state.diving=0;state.boost=0;state.hitCooldown=0;state.dash=0;state.dashCooldown=0;
  player.position.set(0,0,7);player.rotation.set(0,0,0);
  message.hidden=true;hud.hidden=false;
  updateTimer();
}
function updateTimer(){
  const t=state.elapsed;
  const m=Math.floor(t/60),s=Math.floor(t%60),d=Math.floor((t%1)*10);
  timerLabel.textContent=String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+"."+d;
  const progress=Math.max(0,Math.min(100,(courseStartZ-state.z)/(courseStartZ-courseFinishZ)*100));
  const progressFill=document.querySelector("#progress-fill");
  const progressLabel=document.querySelector("#progress-label");
  if(progressFill)progressFill.style.width=progress+"%";
  if(progressLabel)progressLabel.textContent=Math.round(progress)+"%";
}
function finish(){
  state.finished=true;
  const score=state.elapsed;
  if(state.best===null||score<state.best){state.best=score;localStorage.setItem(bestKey,String(score));bestLabel.textContent=score.toFixed(1)+"s";}
  message.innerHTML="COURSE CLEARED!<small>Time: "+score.toFixed(1)+" seconds · Press R or Restart to race again</small>";
  message.hidden=false;
}
function jump(){
  if(state.grounded&&!state.finished){state.vy=8.4;state.grounded=false;state.started=true;}
}
function dive(){
  if(state.grounded||state.finished||state.diving>0)return;
  state.diving=.42;state.vy=Math.min(state.vy,-2.5);state.started=true;
}
function dash(){
  if(state.finished||state.dashCooldown>0)return;
  state.dash=.34;state.dashCooldown=2.2;state.started=true;
  if(state.grounded)state.vy=1.4;
}
window.addEventListener("keydown",e=>{
  if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.code==="Space"&&!e.repeat)jump();
  if(e.code==="ShiftLeft"||e.code==="ShiftRight")dive();
  if(e.code==="KeyE"&&!e.repeat)dash();
  if(e.code==="KeyR")reset();
});
window.addEventListener("keyup",e=>keys.delete(e.code));
renderer.domElement.addEventListener("pointerdown",e=>{pointerDown=true;lastPointerX=e.clientX;lastPointerY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener("pointerup",()=>pointerDown=false);
renderer.domElement.addEventListener("pointermove",e=>{
  if(!pointerDown)return;
  cameraYaw-=(e.clientX-lastPointerX)*.004;
  cameraPitch=THREE.MathUtils.clamp(cameraPitch+(e.clientY-lastPointerY)*.003,-.05,.65);
  lastPointerX=e.clientX;lastPointerY=e.clientY;
});
renderer.domElement.addEventListener("contextmenu",e=>e.preventDefault());
restartButton.addEventListener("click",reset);
// Touch controls use the same input system as the keyboard.
document.querySelectorAll("[data-key]").forEach(button=>{
  const code=button.dataset.key;
  const press=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(code);button.classList.add("pressed");};
  const release=e=>{e.preventDefault();keys.delete(code);button.classList.remove("pressed");};
  button.addEventListener("pointerdown",press);button.addEventListener("pointerup",release);
  button.addEventListener("pointercancel",release);button.addEventListener("lostpointercapture",release);
});
const bindAction=(id,action)=>{const el=document.querySelector(id);el.addEventListener("pointerdown",e=>{e.preventDefault();action();el.classList.add("pressed");});el.addEventListener("pointerup",()=>el.classList.remove("pressed"));el.addEventListener("pointercancel",()=>el.classList.remove("pressed"));};
bindAction("#touch-jump",jump);bindAction("#touch-dive",dive);bindAction("#touch-dash",dash);

function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
window.addEventListener("resize",resize);resize();

const cameraTarget=new THREE.Vector3();
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);
  const now=clock.elapsedTime;
  for(const s of sweepers)s.pivot.rotation.y=now*s.speed;
  for(const b of movingBlocks)b.group.rotation.y=Math.sin(now*1.5+b.phase)*.08;
  for(const child of scene.children){if(child.geometry?.type==="TorusGeometry")child.rotation.z=now*.35;}
  if(!state.finished){
    const forward=(keys.has("KeyW")||keys.has("ArrowUp")?1:0)-(keys.has("KeyS")||keys.has("ArrowDown")?1:0);
    const side=(keys.has("KeyD")||keys.has("ArrowRight")?1:0)-(keys.has("KeyA")||keys.has("ArrowLeft")?1:0);
    direction.set(side,0,-forward);
    if(direction.lengthSq()>0){
      direction.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),cameraYaw);
      const speed=state.dash>0?19:(state.diving>0?13:(state.boost>0?15.5:7.2));
      state.x+=direction.x*speed*dt;state.z+=direction.z*speed*dt;
      player.rotation.y=Math.atan2(direction.x,direction.z);
      state.started=true;
    }
    state.x=THREE.MathUtils.clamp(state.x,-6.9,6.9);
    state.vy-=20*dt;state.y+=state.vy*dt;
    if(state.y<=0){state.y=0;state.vy=0;state.grounded=true;}
    if(state.diving>0)state.diving=Math.max(0,state.diving-dt);
    state.boost=Math.max(0,state.boost-dt);
    state.dash=Math.max(0,state.dash-dt);
    state.dashCooldown=Math.max(0,state.dashCooldown-dt);
    state.hitCooldown=Math.max(0,state.hitCooldown-dt);
    for(const p of lilyPads){
      p.cooldown=Math.max(0,p.cooldown-dt);
      if(p.cooldown===0&&Math.hypot(state.x-p.x,state.z-p.z)<1.35&&state.y<.65){
        state.vy=13.2;state.grounded=false;p.cooldown=1.05;
        p.mesh.scale.set(1.25,.72,1.25);
      }
      p.mesh.scale.lerp(new THREE.Vector3(1,1,1),Math.min(1,dt*8));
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

    // Unique course hazards: each recipe has its own movement and collision behavior.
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
      if(h.type==="conveyor"&&Math.abs(state.z-h.z)<2&&Math.abs(state.x-h.x)<2.7)state.z-=h.direction*dt*3.2;
      let hit=false;
      if(h.type==="pendulum"){const hx=h.x+Math.sin(g.rotation.z)*2.1;if(Math.hypot(state.x-hx,state.z-h.z)<1.05&&state.y<2.2)hit=true;}
      else if(["spinner","fan","laser","wave"].includes(h.type)){if(Math.abs(state.z-h.z)<.65&&Math.abs(state.x-h.x)<(h.type==="spinner"?3.8:4.8)&&state.y<1)hit=true;}
      else if(["crusher","falling","piston"].includes(h.type)){if(Math.abs(state.x-h.x)<1.5&&Math.abs(state.z-h.z)<1.5&&state.y<1.4)hit=true;}
      else if(h.type==="orbit"){if(Math.hypot(state.x-(h.x+h.orb.position.x),state.z-h.z)<1.2&&state.y<1.5)hit=true;}
      else if(h.type==="gate"||h.type==="door"){if(Math.abs(state.z-h.z)<.7&&Math.abs(state.x-h.x)<2.5&&g.position.y<1.8)hit=true;}
      else if(h.type==="zigzag"){if(Math.abs(state.x-h.x)<.9&&Math.abs(state.z-h.z)<2.7&&state.y<1.8)hit=true;}
      else if(h.type==="seesaw"&&Math.abs(state.z-h.z)<1.1&&Math.abs(state.x-h.x)<2.8&&state.y<.8)state.x+=Math.sin(t)*dt*5;
      else if(h.type==="bounce"&&Math.hypot(state.x-h.x,state.z-h.z)<1.1&&state.y<.8&&state.grounded){state.vy=13.8;state.grounded=false;}
      if(hit&&state.hitCooldown===0){state.x+=Math.sign(state.x-h.x||1)*1.6;state.z+=.85;state.vy=Math.max(state.vy,3.5);state.grounded=false;state.hitCooldown=.55;}
    }

    // Solid hurdle bars: jump over them or they push the player back.
    for(let i=0;i<hurdleZones.length;i++){
      const z=hurdleZones[i], lane=level.hurdleLanes?.[i]??0;
      const width=lane===0?7.2:5.4;
      const overlapsBar=Math.abs(state.z-z)<.48 && Math.abs(state.x-lane)<(width/2+.45);
      if(overlapsBar && state.y<.82){
        state.z=z+.52;
        state.vy=Math.max(state.vy,1.2);
        state.grounded=false;
      }
    }
    // Sweeper beams knock the blob back if caught at ground level.
    for(const s of sweepers){
      const a=s.pivot.rotation.y;
      const dx=Math.sin(a)*5.2,dz=Math.cos(a)*5.2;
      const px=state.x, pz=state.z-s.pivot.position.z;
      const cross=Math.abs(px*dz-pz*dx)/5.2;
      const along=(px*dx+pz*dz)/5.2;
      if(cross<.68&&Math.abs(along)<5.4&&state.y<.9){
        state.x+=Math.sign(px-dx*.1||1)*.2;
        state.z+=.42;
        state.vy=Math.max(state.vy,1.5);
        state.grounded=false;
      }
    }
    player.position.set(state.x,state.y,state.z);
    body.scale.y=1.05+(state.grounded?Math.sin(now*10)*.025:0);
    if(state.started)state.elapsed+=dt;
    updateTimer();
    if(state.z<courseFinishZ&&Math.abs(state.x)<5.2)finish();
    if(state.z>13||state.y<-8){reset();}
  }
  const followYaw=cameraYaw;
  const behind=new THREE.Vector3(Math.sin(followYaw)*9.2,5.1+cameraPitch*4,Math.cos(followYaw)*9.2);
  camera.position.lerp(new THREE.Vector3(state.x,state.y+1,state.z).add(behind),1-Math.pow(.001,dt));
  cameraTarget.set(state.x,state.y+.95,state.z-3.2);
  camera.lookAt(cameraTarget);
  renderer.render(scene,camera);
}
reset();
loading.remove();
hud.hidden=false;
animate();
