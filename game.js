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

// Decorative floating rings.
for(let i=0;i<12;i++){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.2,.07,10,40),i%2?cyanMat:pinkMat);
  ring.position.set((i%2?1:-1)*10,2+(i%3),-i*4-3);
  ring.rotation.y=.5; scene.add(ring);
}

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
