import * as THREE from 'three';
import {InfiniteTerrain} from './terrain.js';
import {RiderPhysics} from './physics.js';
import {TrickBook} from './tricks.js';
import {loadProfile,savePaint,saveRun,PAINTS} from './garage.js';
import {Soundscape} from './audio.js';
import {VisualEffects} from './effects.js';
const $=id=>document.getElementById(id);const ui={score:$('score'),combo:$('combo'),speed:$('speed'),distance:$('distance'),record:$('record'),menuRecord:$('menu-record'),trickFeed:$('trick-feed'),air:$('air-meter'),airTime:$('air-time'),airFill:$('air-fill'),airTricks:$('air-tricks'),atmo:$('atmo-label'),toast:$('toast'),start:$('start-screen'),pause:$('pause-screen'),crash:$('crash-screen'),fps:$('fps')};
const profile=loadProfile();ui.record.textContent=ui.menuRecord.textContent=profile.best.toLocaleString('fr-FR');
const soundscape=new Soundscape();
const ATMOSPHERES=[
 {name:'PLEIN JOUR',sky:0x8ebac4,fog:0xa5c3c6,fogNear:110,fogFar:340,hemiSky:0xeef6f6,hemiGround:0x7c684d,hemiInt:2.2,sunCol:0xffedca,sunInt:3.2,sunPos:[-32,56,22],orbCol:0xfff6d6},
 {name:'COUCHER DE SOLEIL',sky:0xd9865b,fog:0xdfa072,fogNear:64,fogFar:255,hemiSky:0xffc692,hemiGround:0x5f4135,hemiInt:1.85,sunCol:0xff9642,sunInt:3.4,sunPos:[-48,22,-40],orbCol:0xffb24c},
 {name:'CRÉPUSCULE',sky:0x3e4b6e,fog:0x535c7c,fogNear:56,fogFar:220,hemiSky:0x8da0d4,hemiGround:0x2f2d3c,hemiInt:1.5,sunCol:0xc6a3ff,sunInt:1.7,sunPos:[36,16,-48],orbCol:0xd8c8ff},
 {name:'AUBE BRUMEUSE',sky:0xb5cad2,fog:0xc6d5d9,fogNear:46,fogFar:195,hemiSky:0xffe4d6,hemiGround:0x666d5e,hemiInt:2.0,sunCol:0xffd3b5,sunInt:2.6,sunPos:[44,26,-30],orbCol:0xffe7c9}
];
let renderer,scene,camera,hemi,sun,sunOrb,terrain,physics,tricks,bike,rider,frontWheel,rearWheel,visualEffects,frameId,lastTime=0,running=false,paused=false,gameOver=false,combo=0,lastLanding=0,runScore=0,runMaxCombo=0,charge=0,chargeStart=0,frameCount=0,fpsStart=performance.now(),paintIndex=Math.max(0,Math.min(PAINTS.length-1,profile.paint)),camHeading=0,camRoll=0,atmoPhase=0,lastAtmoIdx=-1;
const keys=new Set(),justPressed=new Set(),tmpColA=new THREE.Color(),tmpColB=new THREE.Color();
const DIR_TRICKS={forward:['superman','tsunami','kissofdeath'],back:['lazyboy','cordova','cliffhanger'],left:['whip','nacnac','cancan'],right:['heelclicker','indianair','nohander']};
const KEY_TO_DIR={z:'forward',w:'forward',arrowup:'forward',s:'back',arrowdown:'back',q:'left',a:'left',arrowleft:'left',d:'right',arrowright:'right'};
const dirCursor={forward:0,back:0,left:0,right:0};
const airHoldTime={forward:0,back:0,left:0,right:0};
const takeoffHeldDirs=new Set();
function init(){
 const host=$('viewport');try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){$('start-screen').classList.add('hidden');host.innerHTML='<div style="position:absolute;inset:0;display:grid;place-items:center;padding:28px;background:#12191b;color:#fff;font:20px sans-serif;text-align:center">WebGL est nécessaire pour jouer. Essaie un navigateur récent avec l’accélération matérielle activée.</div>';return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;host.appendChild(renderer.domElement);
 scene=new THREE.Scene();scene.background=new THREE.Color(0x8ebac4);scene.fog=new THREE.Fog(0xa5c3c6,110,340);camera=new THREE.PerspectiveCamera(68,innerWidth/innerHeight,.1,520);hemi=new THREE.HemisphereLight(0xeef6f6,0x7c684d,2.2);scene.add(hemi);sun=new THREE.DirectionalLight(0xffedca,3.2);sun.position.set(-32,52,22);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-44;sun.shadow.camera.right=44;sun.shadow.camera.top=48;sun.shadow.camera.bottom=-36;sun.shadow.camera.near=5;sun.shadow.camera.far=190;sun.shadow.bias=-.0003;scene.add(sun);scene.add(sun.target);
 sunOrb=new THREE.Mesh(new THREE.SphereGeometry(12,16,12),new THREE.MeshBasicMaterial({color:0xfff6d6,fog:false}));scene.add(sunOrb);
 terrain=new InfiniteTerrain(scene);terrain.update(0);physics=new RiderPhysics(terrain);tricks=new TrickBook(showTrick);visualEffects=new VisualEffects(scene,renderer.getPixelRatio());
 bike=makeBike();scene.add(bike);applyPaint(paintIndex);buildSwatches();bindUI();resize();animate(0);
}
function material(color,roughness=.75,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness,flatShading:true});}
function beam(parent,a,b,r,color,mat){const p1=new THREE.Vector3(...a),p2=new THREE.Vector3(...b),d=p2.clone().sub(p1);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),7),mat||material(color));mesh.position.copy(p1.add(p2).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());mesh.castShadow=true;parent.add(mesh);return mesh;}
function oval(parent,mat,position,scale){const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,12,10),mat);mesh.position.set(...position);mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
function plate(parent,mat,size,position,rotation=[0,0,0]){const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);mesh.position.set(...position);mesh.rotation.set(...rotation);mesh.castShadow=true;parent.add(mesh);return mesh;}
function makeWheel(){const g=new THREE.Group();const tire=new THREE.Mesh(new THREE.TorusGeometry(.44,.105,8,16),material(0x151a19,.88));tire.rotation.y=Math.PI/2;tire.castShadow=true;g.add(tire);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.22,10),material(0xc2c9bd,.36,.65));hub.rotation.z=Math.PI/2;g.add(hub);for(let i=0;i<6;i++){const a=i*Math.PI/3;beam(g,[0,Math.cos(a)*.12,Math.sin(a)*.12],[0,Math.cos(a)*.39,Math.sin(a)*.39],.018,0xb7c2bd,material(0xb7c2bd,.35,.6));}return g;}
function makeBike(){
 const g=new THREE.Group();
 const frame=material(0xff5b35,.43,.16),dark=material(0x242a28,.73),metal=material(0xc1c7be,.35,.65),plastic=material(0xf0eee3,.42),red=material(0xe5482b,.4);
 const frontFork=new THREE.Group();frontFork.position.set(0,1.15,-.78);g.add(frontFork);
 const frontSlider=new THREE.Group();frontSlider.position.y=-.42;frontFork.add(frontSlider);
 for(const side of [-1,1]){
  beam(frontFork,[side*.13,0,0],[side*.13,-.42,-.035],.037,0xadb6ad,metal);
  beam(frontSlider,[side*.13,0,0],[side*.13,-.23,-.035],.047,0xadb6ad,metal);
 }
 // Handlebar & front fender move with the steerable front fork
 beam(frontFork,[-.34,.12,-.02],[.34,.12,-.02],.036,0xadb6ad,metal);
 for(const side of [-1,1]){
  const grip=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.14,8),dark);
  grip.rotation.z=Math.PI/2;grip.position.set(side*.34,.12,-.02);frontFork.add(grip);
 }
 const fender=new THREE.Mesh(new THREE.ConeGeometry(.28,.9,5),plastic);fender.rotation.x=Math.PI/2;fender.scale.set(.65,.65,.5);fender.position.set(0,-.11,-.08);frontFork.add(fender);
 frontWheel=makeWheel();frontWheel.position.set(0,-.23,-.035);frontSlider.add(frontWheel);
 const rearSwingarm=new THREE.Group();rearSwingarm.position.set(0,.68,.36);g.add(rearSwingarm);
 for(const side of [-1,1])beam(rearSwingarm,[side*.13,0,0],[side*.13,-.18,.42],.045,0xb9c1b8,metal);
 rearWheel=makeWheel();rearWheel.position.set(0,-.18,.42);rearSwingarm.add(rearWheel);
 beam(g,[0,.66,.52],[0,1.12,.08],.065,0xff5b35,frame);beam(g,[0,1.12,.08],[0,.69,-.35],.065,0xff5b35,frame);beam(g,[0,.69,-.35],[0,.5,.78],.052,0xff5b35,frame);beam(g,[0,.69,-.35],[0,.91,.49],.052,0xff5b35,frame);beam(g,[0,.91,.49],[0,1.12,.08],.05,0xff5b35,frame);
 const engine=new THREE.Mesh(new THREE.BoxGeometry(.42,.47,.46),dark);engine.position.set(0,.65,.02);engine.castShadow=true;g.add(engine);const engineFace=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.05,10),metal);engineFace.rotation.z=Math.PI/2;engineFace.position.set(.23,.67,.05);g.add(engineFace);
 const tank=new THREE.Mesh(new THREE.IcosahedronGeometry(.36,1),red);tank.scale.set(.72,.55,1.2);tank.position.set(0,1.08,-.08);tank.castShadow=true;g.add(tank);const seat=new THREE.Mesh(new THREE.BoxGeometry(.36,.13,.72),dark);seat.position.set(0,1.22,.36);seat.rotation.x=-.08;g.add(seat);
 beam(g,[0,.7,-.3],[0,1.15,-.78],.036,0xadb6ad,metal);
 beam(g,[-.3,.75,.78],[0,.5,.78],.034,0xb9c1b8,metal);beam(g,[.3,.75,.78],[0,.5,.78],.034,0xb9c1b8,metal);
 const rearShock=new THREE.Mesh(new THREE.CylinderGeometry(.045,.06,.47,8),material(0xd8d2bb,.42,.35));rearShock.position.set(0,.88,.34);rearShock.rotation.x=-.72;g.add(rearShock);
 for(const side of [-1,1]){const foot=new THREE.Mesh(new THREE.BoxGeometry(.22,.07,.15),dark);foot.position.set(side*.26,.47,.17);g.add(foot);const guard=new THREE.Mesh(new THREE.BoxGeometry(.11,.2,.36),plastic);guard.position.set(side*.37,.96,.15);g.add(guard);}
 const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,.62,8),metal);exhaust.rotation.x=Math.PI/2;exhaust.position.set(.29,.88,.38);g.add(exhaust);
 rider=new THREE.Group();g.add(rider);
 const jersey=material(0x173b4a,.72),jerseyLight=material(0xe6e8df,.6),pants=material(0x252d32,.78),armor=material(0x3d474a,.5,.12),bootMat=material(0xeeeae0,.52),gearAccent=material(0xf15b38,.48),helmet=material(0xe8e9e1,.34),visor=material(0x101c22,.2,.35),goggle=material(0x32bdd0,.22,.25),glove=material(0x1e282c,.62);
 const torso=new THREE.Group();torso.position.set(0,1.46,.26);rider.add(torso);beam(torso,[0,-.08,0],[0,.38,.08],.16,0x173b4a,jersey);
 const chest=oval(torso,armor,[0,.15,-.07],[.245,.25,.12]);chest.scale.set(.25,.25,.115);
 oval(torso,jersey,[0,.12,.045],[.205,.23,.115]);
 plate(torso,gearAccent,[.075,.27,.035],[0,.16,-.19]);
 for(const side of [-1,1]){plate(torso,jerseyLight,[.065,.2,.03],[side*.115,.16,-.177],[0,0,side*-.12]);oval(torso,armor,[side*.205,.27,-.015],[.12,.105,.115]);oval(torso,gearAccent,[side*.22,.27,-.07],[.055,.07,.055]);}
 const pelvis=new THREE.Mesh(new THREE.BoxGeometry(.38,.22,.32),pants);pelvis.position.set(0,-.16,.17);pelvis.rotation.x=-.45;pelvis.castShadow=true;torso.add(pelvis);
 plate(torso,armor,[.38,.065,.3],[0,-.19,.16],[.1,0,0]);
 const neckGuard=new THREE.Mesh(new THREE.TorusGeometry(.13,.035,7,14),armor);neckGuard.rotation.x=Math.PI/2;neckGuard.position.set(0,.37,.025);torso.add(neckGuard);
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const shoulder=new THREE.Group();shoulder.position.set(side*.16,.21,-.18);torso.add(shoulder);
  oval(shoulder,armor,[0,-.025,-.035],[.125,.12,.11]);oval(shoulder,gearAccent,[side*-.025,-.005,-.115],[.085,.075,.04]);
  const elbowPoint=[side*.09,-.12,-.29];beam(shoulder,[0,0,0],elbowPoint,.078,0x173b4a,jersey);
  beam(shoulder,[side*.055,-.035,-.09],[side*.12,-.18,-.28],.027,0xf15b38,gearAccent);
  const elbow=new THREE.Group();elbow.position.set(...elbowPoint);shoulder.add(elbow);
  oval(elbow,armor,[0,-.025,-.055],[.085,.09,.065]);beam(elbow,[0,0,0],[side*.025,-.13,-.36],.061,0x173b4a,jersey);
  plate(elbow,jerseyLight,[.075,.16,.025],[side*.02,-.105,-.18],[.18,0,side*.08]);
  oval(elbow,gearAccent,[side*.025,-.13,-.335],[.07,.055,.055]);
  const hand=new THREE.Mesh(new THREE.BoxGeometry(.15,.115,.18),glove);hand.position.set(side*.025,-.15,-.39);hand.rotation.x=-.12;hand.castShadow=true;elbow.add(hand);oval(elbow,armor,[side*.025,-.105,-.405],[.075,.045,.065]);
  arms.push({shoulder,elbow});
  const hip=new THREE.Group();hip.position.set(side*.14,-.12,.14);torso.add(hip);
  const kneePoint=[side*.08,-.28,-.31];beam(hip,[0,0,0],kneePoint,.096,0x252d32,pants);
  oval(hip,jerseyLight,[side*.045,-.16,-.13],[.085,.14,.075]);plate(hip,gearAccent,[.035,.2,.025],[side*.095,-.17,-.12],[0,0,side*.12]);
  const knee=new THREE.Group();knee.position.set(...kneePoint);hip.add(knee);
  oval(knee,armor,[0,0,-.055],[.105,.12,.065]);oval(knee,gearAccent,[0,.01,-.112],[.07,.065,.025]);
  beam(knee,[0,0,0],[side*.06,-.22,-.11],.074,0xeeeae0,bootMat);oval(knee,armor,[side*.025,-.12,-.09],[.07,.105,.045]);
  for(const buckleY of [-.045,-.105,-.165])plate(knee,gearAccent,[.04,.022,.045],[side*.078,buckleY,-.07],[0,0,side*.12]);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.19,.14,.31),bootMat);boot.position.set(side*.06,-.25,-.17);boot.castShadow=true;knee.add(boot);
  plate(knee,armor,[.12,.035,.08],[side*.06,-.27,-.305]);plate(knee,gearAccent,[.1,.025,.025],[side*.06,-.23,-.31]);
  legs.push({hip,knee});
 }
 const head=new THREE.Group();head.position.set(0,.42,-.06);torso.add(head);
 const helmetMesh=new THREE.Mesh(new THREE.SphereGeometry(.25,12,10),helmet);helmetMesh.scale.set(1,1.05,1.14);helmetMesh.position.set(0,.06,-.07);helmetMesh.castShadow=true;head.add(helmetMesh);
 oval(head,armor,[0,-.1,-.225],[.16,.105,.13]);plate(head,helmet,[.18,.065,.09],[0,-.14,-.28],[.18,0,0]);
 plate(head,visor,[.34,.13,.045],[0,.07,-.295]);plate(head,goggle,[.265,.078,.026],[0,.07,-.325]);
 for(const side of [-1,1]){plate(head,gearAccent,[.045,.065,.12],[side*.21,.06,-.21],[0,side*-.2,0]);oval(head,armor,[side*.21,-.08,-.12],[.045,.07,.07]);}
 const peak=new THREE.Mesh(new THREE.BoxGeometry(.42,.065,.24),gearAccent);peak.position.set(0,.24,-.16);peak.rotation.x=.08;peak.castShadow=true;head.add(peak);
 rider.userData.poseRig={torso,head,arms,legs};
 g.userData.anim={frontFork,frontSlider,rearSwingarm,suspPos:0,suspVel:0,landingSquat:0,takeoffPulse:0,airTime:0,trickTime:0,activeTrick:null,visualPitch:0,visualRoll:0,visualTrickPitch:0,visualTrickRoll:0,visualTrickYaw:0};
 return g;
}
function applyPaint(index){paintIndex=index;const color=PAINTS[index];if(bike){bike.traverse(o=>{if(o.material&&o.material.color&&o.material.color.getHex()===0xff5b35)o.material.color.setHex(color);if(o.material&&o.material.color&&o.material.color.getHex()===0xe5482b)o.material.color.setHex(color);});}document.querySelectorAll('.swatch').forEach((e,i)=>e.classList.toggle('selected',i===index));savePaint(index);}
function buildSwatches(){const root=$('paint-swatches');PAINTS.forEach((c,i)=>{const b=document.createElement('button');b.className='swatch';b.style.background='#'+c.toString(16).padStart(6,'0');b.setAttribute('aria-label','Couleur '+(i+1));b.addEventListener('click',()=>applyPaint(i));root.appendChild(b);});applyPaint(paintIndex);}
function bindUI(){$('sound-button').textContent=soundscape.enabled?'♫':'×';$('sound-button').title=soundscape.enabled?'Son activé':'Son coupé';$('sound-button').setAttribute('aria-label',soundscape.enabled?'Couper le son':'Activer le son');window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();if(!keys.has(key))justPressed.add(key);keys.add(key);if(key==='escape'){if(!ui.start.classList.contains('hidden'))return;paused?resume():pause();}if(key==='m'&&running&&!paused&&!gameOver){atmoPhase=(Math.floor(atmoPhase)+1)%ATMOSPHERES.length;toast(ATMOSPHERES[Math.floor(atmoPhase)].name);}if(key===' '&&running&&!paused&&!gameOver){chargeStart=performance.now();}});window.addEventListener('keyup',e=>{const key=e.key.toLowerCase();keys.delete(key);if(key===' '&&running&&!paused&&!gameOver){const held=Math.max(0,Math.min(1,(performance.now()-chargeStart)/850));if(physics.grounded)physics.jump(held);}});
  $('start-button').onclick=()=>startGame();$('sound-button').onclick=()=>{const on=soundscape.toggle();$('sound-button').textContent=on?'♫':'×';$('sound-button').title=on?'Son activé':'Son coupé';$('sound-button').setAttribute('aria-label',on?'Couper le son':'Activer le son');};$('pause-button').onclick=()=>running&&!paused?pause():null;$('resume-button').onclick=resume;$('restart-button').onclick=()=>startGame();$('retry-button').onclick=()=>startGame();$('crash-menu-button').onclick=()=>{gameOver=true;running=false;soundscape.setPaused(true);showOnly(ui.start);};window.addEventListener('resize',resize);}
function showOnly(target){[ui.start,ui.pause,ui.crash].forEach(el=>el.classList.add('hidden'));if(target)target.classList.remove('hidden');}
function startGame(){soundscape.start();soundscape.setPaused(false);physics.reset();terrain.update(0);camHeading=physics.heading;camRoll=0;takeoffHeldDirs.clear();airHoldTime.forward=airHoldTime.back=airHoldTime.left=airHoldTime.right=0;Object.assign(bike.userData.anim,{suspPos:0,suspVel:0,landingSquat:0,takeoffPulse:0,airTime:0,trickTime:0,activeTrick:null,visualPitch:0,visualRoll:0,visualTrickPitch:0,visualTrickRoll:0,visualTrickYaw:0});if(rider)rider.position.set(0,0,0);runScore=0;combo=0;lastLanding=0;runMaxCombo=0;tricks.begin();gameOver=false;paused=false;running=true;ui.score.textContent='000000';ui.combo.classList.add('hidden');ui.trickFeed.innerHTML='';showOnly(null);$('controls-hint').classList.remove('hidden');}
function pause(){if(!running||gameOver)return;paused=true;soundscape.setPaused(true);showOnly(ui.pause);}
function resume(){paused=false;soundscape.setPaused(false);showOnly(null);lastTime=performance.now();}
function isDirHeld(dir){
 if(dir==='forward')return keys.has('z')||keys.has('w')||keys.has('arrowup');
 if(dir==='back')return keys.has('s')||keys.has('arrowdown');
 if(dir==='left')return keys.has('q')||keys.has('a')||keys.has('arrowleft');
 if(dir==='right')return keys.has('d')||keys.has('arrowright');
 return false;
}
function triggerDirTrick(dir){
 const pool=DIR_TRICKS[dir];if(!pool||!pool.length)return;
 let pick=null;
 for(let i=0;i<pool.length;i++){
  const idx=(dirCursor[dir]+i)%pool.length;
  if(!tricks.done.has(pool[idx])){pick=pool[idx];dirCursor[dir]=(idx+1)%pool.length;break;}
 }
 if(!pick){pick=pool[dirCursor[dir]%pool.length];dirCursor[dir]=(dirCursor[dir]+1)%pool.length;}
 tricks.trigger(pick);
 bike.userData.anim.activeTrick=pick;
 bike.userData.anim.trickTime=0;
}
function inputState(){
 const grounded=!physics||physics.grounded;
 const fwd=isDirHeld('forward'),back=isDirHeld('back'),left=isDirHeld('left'),right=isDirHeld('right');
 if(grounded)return{accelerate:fwd,brake:back,left,right,flipForward:false,flipBack:false,whip:false};
 return{
  accelerate:false,brake:false,
  left:left&&!takeoffHeldDirs.has('left')&&airHoldTime.left>.24,
  right:right&&!takeoffHeldDirs.has('right')&&airHoldTime.right>.24,
  flipForward:fwd&&!takeoffHeldDirs.has('forward')&&airHoldTime.forward>.26,
  flipBack:back&&!takeoffHeldDirs.has('back')&&airHoldTime.back>.26,
  whip:bike?.userData?.anim?.activeTrick==='whip'
 };
}
function showTrick(name,points){const n=document.createElement('div');n.className='trick-pop';n.innerHTML='<span>'+name+'</span><b>+'+points+'</b>';ui.trickFeed.prepend(n);while(ui.trickFeed.children.length>4)ui.trickFeed.lastChild.remove();setTimeout(()=>n.remove(),2600);}
function toast(text){ui.toast.textContent=text;ui.toast.classList.remove('show');void ui.toast.offsetWidth;ui.toast.classList.add('show');}
function crash(){running=false;gameOver=true;soundscape.setPaused(true);visualEffects.impact(physics.x,terrain.heightAt(physics.x,physics.z)+.06,physics.z,physics.heading);const result=saveRun(runScore,runMaxCombo);ui.record.textContent=ui.menuRecord.textContent=result.best.toLocaleString('fr-FR');$('crash-summary').textContent='Run : '+runScore.toLocaleString('fr-FR')+' pts · '+Math.floor(physics.distance)+' m. Les figures non posées ne comptent pas.';showOnly(ui.crash);}
function land(){const perfect=Math.abs(physics.roll)<.35&&physics.speed>14;const result=tricks.landing(perfect);visualEffects.landing(physics.x,terrain.heightAt(physics.x,physics.z),physics.z,physics.heading,perfect);bike.userData.anim.activeTrick=null;if(result.points){const now=performance.now();combo=now-lastLanding<8500?Math.min(10,combo+1):1;lastLanding=now;const gained=Math.round(result.points*combo);runScore+=gained;runMaxCombo=Math.max(runMaxCombo,combo);ui.score.textContent=String(runScore).padStart(6,'0');ui.combo.textContent='COMBO ×'+combo;ui.combo.classList.remove('hidden');toast((perfect?'RÉCEPTION PARFAITE · ':'')+'+'+gained+' PTS');}tricks.begin();ui.air.classList.add('hidden');if(ui.airTricks)ui.airTricks.classList.add('hidden');}
function animateBike(dt,state,event){
 const anim=bike.userData.anim;
 if(event.takeoff){anim.airTime=0;anim.trickTime=0;anim.suspVel=-1.6;anim.takeoffPulse=1;anim.activeTrick=null;}
 if(event.landed){const imp=Math.max(.35,event.impact||.5);anim.suspVel=2.4*imp;anim.landingSquat=Math.min(1,imp*1.1);}
 const chargeAmt=physics.grounded&&keys.has(' ')?Math.min(1,(performance.now()-chargeStart)/750):0;
 const targetSusp=physics.grounded?(chargeAmt*.11+(state.brake?.05:0)-(state.accelerate?.03:0)): -.075;
 const k=65,damp=10;
 anim.suspVel+=((targetSusp-anim.suspPos)*k-anim.suspVel*damp)*dt;
 anim.suspPos=THREE.MathUtils.clamp(anim.suspPos+anim.suspVel*dt,-.09,.19);
 anim.takeoffPulse*=Math.exp(-dt*7.5);
 anim.landingSquat*=Math.exp(-dt*6.5);
 const speedFactor=Math.min(1,Math.abs(physics.speed)/12);
 const roadVibe=physics.grounded?Math.sin(performance.now()*.038)*.01*speedFactor:0;
 const comp=THREE.MathUtils.clamp(anim.suspPos+roadVibe,-.09,.2);
 anim.frontSlider.position.y=-.42+comp*.85;
 anim.rearSwingarm.rotation.x=-comp*1.05;

 // Steerable front fork & handlebars (counter-steers on whip!)
 let targetBarYaw=physics.grounded?physics.steer*.34:physics.steer*.18;
 if(!physics.grounded&&anim.activeTrick==='whip')targetBarYaw=.52*Math.sin(Math.min(Math.PI,anim.trickTime*4.2));
 anim.frontFork.rotation.y+=(targetBarYaw-anim.frontFork.rotation.y)*(1-Math.exp(-dt*14));

 const ease=1-Math.exp(-dt*15);
 anim.visualPitch+=(physics.pitch-anim.visualPitch)*ease;
 anim.visualRoll+=(physics.roll-anim.visualRoll)*ease;

 // Expressive airborne bike counter-motion per trick
 const wave=Math.sin(anim.trickTime*7.5);
 let trickPitch=0,trickRoll=0,trickYaw=0;
 if(!physics.grounded&&anim.activeTrick){
  anim.trickTime+=dt;
  if(anim.activeTrick==='nohander'){trickPitch=.06;trickRoll=wave*.05;}
  else if(anim.activeTrick==='superman'){trickPitch=-.18;}
  else if(anim.activeTrick==='heelclicker'){trickPitch=.12;trickRoll=wave*.08;}
  else if(anim.activeTrick==='cancan'){trickRoll=.24;trickYaw=-.12;}
  else if(anim.activeTrick==='tsunami'){trickPitch=-.28;trickYaw=wave*.07;}
  else if(anim.activeTrick==='whip'){const w=Math.sin(Math.min(Math.PI,anim.trickTime*3.6));trickRoll=-.42*w;trickYaw=.52*w;trickPitch=.1*w;}
  else if(anim.activeTrick==='nacnac'){trickRoll=-.22;trickYaw=.26;}
  else if(anim.activeTrick==='cordova'){trickPitch=.22;trickRoll=wave*.05;}
  else if(anim.activeTrick==='indianair'){trickPitch=-.16;trickRoll=wave*.09;}
  else if(anim.activeTrick==='lazyboy'){trickPitch=.14;trickRoll=wave*.04;}
  else if(anim.activeTrick==='cliffhanger'){trickPitch=.18;}
  else if(anim.activeTrick==='kissofdeath'){trickPitch=-.44;trickYaw=wave*.05;}
 }
 const trickEase=1-Math.exp(-dt*9);
 anim.visualTrickPitch+=(trickPitch-anim.visualTrickPitch)*trickEase;
 anim.visualTrickRoll+=(trickRoll-anim.visualTrickRoll)*trickEase;
 anim.visualTrickYaw+=(trickYaw-anim.visualTrickYaw)*trickEase;

 bike.rotation.order='YXZ';
 bike.rotation.y=physics.heading+physics.airYaw+anim.visualTrickYaw;
 bike.rotation.x=anim.visualPitch+anim.visualTrickPitch;
 bike.rotation.z=anim.visualRoll+anim.visualTrickRoll;
 if(frontWheel)frontWheel.rotation.x-=physics.speed*dt/.44;
 if(rearWheel)rearWheel.rotation.x-=physics.speed*dt/.44;
}
function animateRider(dt,event,state){
 if(!rider)return;const rig=rider.userData.poseRig;if(!rig)return;const anim=bike.userData.anim;
 if(event.takeoff)anim.airTime=0;if(!physics.grounded)anim.airTime+=dt;
 const airborne=!physics.grounded,turn=physics.steer,t=performance.now()*.001;
 const wave=Math.sin(anim.airTime*8),speedRatio=Math.min(1,Math.abs(physics.speed)/24);
 const altitude=Math.max(0,physics.y-terrain.heightAt(physics.x,physics.z)-.52);
 const landingPrep=airborne?THREE.MathUtils.clamp((-physics.vy-2.5)/5.5,0,1)*THREE.MathUtils.clamp(1-altitude/2.4,0,1):0;
 const chargeAmt=physics.grounded&&keys.has(' ')?Math.min(1,(performance.now()-chargeStart)/750):0;
 const flipHold=airborne?(state.flipBack?1:state.flipForward?-1:0):0;

 // Dynamic base posture (standing attack stance at speed, leaning into curves, crouching on charge/landing)
 const standLift=physics.grounded?speedRatio*.09-chargeAmt*.18-anim.landingSquat*.15:anim.takeoffPulse*.12;
 let rPosX=physics.grounded?-turn*.12:0;
 let rPosY=physics.grounded?(standLift+Math.sin(t*10)*.016*speedRatio):standLift;
 let rPosZ=physics.grounded?(state.accelerate?-.08:state.brake?.12:0)+chargeAmt*.08:0;

 const target={
  torsoX:airborne?(-.22+flipHold*.34):(-.16*speedRatio+(state.accelerate?-.14:state.brake?.2:0)+chargeAmt*.36+anim.landingSquat*.26+Math.sin(t*6)*.02),
  torsoY:airborne?(-physics.airYawRate*.06):(-turn*.18),
  torsoZ:airborne?(-physics.roll*.35):(turn*.28),
  headX:airborne?(landingPrep*.32-flipHold*.24):(.08+(state.accelerate?.1:0)-chargeAmt*.18),
  headY:airborne?(physics.airYawRate*.09):(turn*.34),
  headZ:airborne?(physics.roll*.2):(-turn*.16),
  arms:[
   {x:airborne?-.16:(-.06-chargeAmt*.25),y:airborne?0:(-turn*.14),z:turn>0?-.14*turn:0,elbow:-.48-chargeAmt*.35-anim.landingSquat*.28},
   {x:airborne?-.16:(-.06-chargeAmt*.25),y:airborne?0:(-turn*.14),z:turn<0?-.14*turn:0,elbow:-.48-chargeAmt*.35-anim.landingSquat*.28}
  ],
  legs:[
   {x:airborne?(.18+Math.abs(flipHold)*.25):(turn>.2?.16*turn:0),z:turn>.2?-.22*turn:0,knee:airborne?(-.72-Math.abs(flipHold)*.38):(-.14-speedRatio*.12+chargeAmt*.45+anim.landingSquat*.42)},
   {x:airborne?(.18+Math.abs(flipHold)*.25):(turn<-.2?-.16*turn:0),z:turn<-.2?-.22*turn:0,knee:airborne?(-.72-Math.abs(flipHold)*.38):(-.14-speedRatio*.12+chargeAmt*.45+anim.landingSquat*.42)}
  ]
 };

 // Blend smoothly into landing-ready posture just before touchdown
 target.torsoX+=landingPrep*.24;
 target.legs[0].knee+=landingPrep*.52;target.legs[1].knee+=landingPrep*.52;
 target.arms[0].elbow-=landingPrep*.2;target.arms[1].elbow-=landingPrep*.2;

 // Bold, unmistakable FMX trick poses (fading cleanly into landing prep near ground)
 const trickStrength=airborne&&anim.activeTrick?(1-landingPrep*.85):0;
 const trick=trickStrength>.08?anim.activeTrick:null;
 if(trick==='nohander'){
  target.torsoX=.24;target.headX=-.14;rPosY+=.12*trickStrength;
  target.arms[0].z=-1.45-wave*.08;target.arms[1].z=1.45+wave*.08;
  target.arms[0].x=-.35;target.arms[1].x=-.35;
  target.arms[0].elbow=-.1;target.arms[1].elbow=-.1;
 }else if(trick==='superman'){
  rPosY+=.34*trickStrength;rPosZ+=.56*trickStrength;
  target.torsoX=-1.12;target.headX=.55;
  target.arms[0].x=-.65;target.arms[1].x=-.65;target.arms[0].elbow=-.08;target.arms[1].elbow=-.08;
  target.legs[0].x=1.22;target.legs[1].x=1.22;target.legs[0].knee=.06;target.legs[1].knee=.06;
 }else if(trick==='heelclicker'){
  rPosY+=.16*trickStrength;rPosZ+=.14*trickStrength;
  target.torsoX=.26;target.headX=-.18;
  target.legs[0].x=-1.05;target.legs[1].x=-1.05;
  target.legs[0].z=-.95+Math.abs(wave)*.35;target.legs[1].z=.95-Math.abs(wave)*.35;
  target.legs[0].knee=-.22;target.legs[1].knee=-.22;
 }else if(trick==='cancan'){
  rPosX+=.24*trickStrength;rPosY+=.14*trickStrength;
  target.torsoZ=.28;target.torsoY=-.25;target.headY=.25;
  target.legs[0].x=-.75;target.legs[0].z=-1.45;target.legs[0].knee=-.15;
  target.legs[1].x=.25;target.legs[1].z=-.18;target.legs[1].knee=-.32;
 }else if(trick==='tsunami'){
  rPosY+=.54*trickStrength;rPosZ-=.16*trickStrength;
  target.torsoX=-1.35;target.headX=.62;
  target.arms[0].x=-.9;target.arms[1].x=-.9;target.arms[0].z=-.22;target.arms[1].z=.22;
  target.arms[0].elbow=-.06;target.arms[1].elbow=-.06;
  target.legs[0].x=.95+wave*.1;target.legs[1].x=.55-wave*.1;
  target.legs[0].knee=-.25;target.legs[1].knee=-.4;
 }else if(trick==='whip'){
  const w=Math.sin(Math.min(Math.PI,anim.trickTime*3.6));
  rPosX-=.2*w*trickStrength;rPosY+=.14*w*trickStrength;
  target.torsoZ=.52*w;target.torsoY=-.44*w;target.headY=.42*w;
  target.arms[0].z=-.35*w;target.arms[1].z=.35*w;
  target.legs[0].z=-.38*w;target.legs[1].z=.22*w;
 }else if(trick==='nacnac'){
  rPosX-=.26*trickStrength;rPosY+=.16*trickStrength;rPosZ+=.18*trickStrength;
  target.torsoY=.52;target.torsoZ=-.24;target.headY=-.38;
  target.legs[0].x=.25;target.legs[0].z=-.22;target.legs[0].knee=-.32;
  target.legs[1].x=1.28;target.legs[1].z=.68;target.legs[1].knee=.08;
 }else if(trick==='cordova'){
  rPosY+=.24*trickStrength;rPosZ-=.12*trickStrength;
  target.torsoX=.96;target.headX=-.55;
  target.arms[0].x=-.35;target.arms[1].x=-.35;target.arms[0].elbow=-.15;target.arms[1].elbow=-.15;
  target.legs[0].x=-1.12;target.legs[1].x=-1.12;target.legs[0].knee=.28;target.legs[1].knee=.28;
 }else if(trick==='indianair'){
  const sc=Math.sin(anim.trickTime*11);
  rPosY+=.36*trickStrength;rPosZ+=.58*trickStrength;
  target.torsoX=-1.14;target.headX=.52;
  target.arms[0].x=-.68;target.arms[1].x=-.68;target.arms[0].elbow=-.08;target.arms[1].elbow=-.08;
  target.legs[0].x=1.18+sc*.38;target.legs[1].x=1.18-sc*.38;
  target.legs[0].z=.42*sc;target.legs[1].z=-.42*sc;
  target.legs[0].knee=.06;target.legs[1].knee=.06;
 }else if(trick==='lazyboy'){
  rPosY+=.08*trickStrength;rPosZ+=.28*trickStrength;
  target.torsoX=1.26;target.headX=-.42;
  target.arms[0].x=-1.55;target.arms[1].x=-1.55;target.arms[0].z=-.85;target.arms[1].z=.85;
  target.arms[0].elbow=-.75;target.arms[1].elbow=-.75;
  target.legs[0].x=-.95;target.legs[1].x=-.95;target.legs[0].knee=.18;target.legs[1].knee=.18;
 }else if(trick==='cliffhanger'){
  rPosY+=.42*trickStrength;rPosZ-=.06*trickStrength;
  target.torsoX=.12;target.headX=-.25;
  target.arms[0].x=-2.25;target.arms[1].x=-2.25;target.arms[0].z=-.52-wave*.08;target.arms[1].z=.52+wave*.08;
  target.arms[0].elbow=-.08;target.arms[1].elbow=-.08;
  target.legs[0].x=-.92;target.legs[1].x=-.92;target.legs[0].knee=.12;target.legs[1].knee=.12;
 }else if(trick==='kissofdeath'){
  rPosY+=.5*trickStrength;rPosZ-=.28*trickStrength;
  target.torsoX=-1.42;target.headX=.72;
  target.arms[0].x=-.82;target.arms[1].x=-.82;target.arms[0].elbow=-.18;target.arms[1].elbow=-.18;
  target.legs[0].x=1.26;target.legs[1].x=1.12;target.legs[0].knee=-.28;target.legs[1].knee=-.35;
 }

 // Crash slump pose so wipeouts look physical
 if(gameOver&&physics.crashed){
  rPosY=-.18;rPosZ=-.22;target.torsoX=.85;target.torsoZ=.45;target.headX=.4;
  target.arms[0].z=-.9;target.arms[1].z=.7;target.legs[0].x=.3;target.legs[1].x=-.4;
 }

 const ease=1-Math.exp(-dt*(airborne?11:16));
 const move=(obj,axis,value)=>{obj.rotation[axis]+=(value-obj.rotation[axis])*ease;};
 move(rig.torso,'x',target.torsoX);move(rig.torso,'y',target.torsoY);move(rig.torso,'z',target.torsoZ);
 if(rig.head){move(rig.head,'x',target.headX);move(rig.head,'y',target.headY);move(rig.head,'z',target.headZ);}
 for(let i=0;i<2;i++){
  const arm=rig.arms[i],leg=rig.legs[i];
  move(arm.shoulder,'x',target.arms[i].x);move(arm.shoulder,'y',target.arms[i].y);move(arm.shoulder,'z',target.arms[i].z);move(arm.elbow,'x',target.arms[i].elbow);
  move(leg.hip,'x',target.legs[i].x);move(leg.hip,'z',target.legs[i].z);move(leg.knee,'x',target.legs[i].knee);
 }
 rider.position.x+=(rPosX-rider.position.x)*ease;
 rider.position.y+=(rPosY-rider.position.y)*ease;
 rider.position.z+=(rPosZ-rider.position.z)*ease;
}
function updateAtmosphere(dt){
 if(running&&!paused&&!gameOver)atmoPhase=(atmoPhase+dt/42)%ATMOSPHERES.length;
 const idx=Math.floor(atmoPhase)%ATMOSPHERES.length;
 const nextIdx=(idx+1)%ATMOSPHERES.length;
 const f=atmoPhase-Math.floor(atmoPhase);
 const blend=f*f*(3-2*f);
 const a=ATMOSPHERES[idx],b=ATMOSPHERES[nextIdx];
 tmpColA.setHex(a.sky);tmpColB.setHex(b.sky);scene.background.copy(tmpColA).lerp(tmpColB,blend);
 tmpColA.setHex(a.fog);tmpColB.setHex(b.fog);scene.fog.color.copy(tmpColA).lerp(tmpColB,blend);
 scene.fog.near=a.fogNear+(b.fogNear-a.fogNear)*blend;
 scene.fog.far=a.fogFar+(b.fogFar-a.fogFar)*blend;
 tmpColA.setHex(a.hemiSky);tmpColB.setHex(b.hemiSky);hemi.color.copy(tmpColA).lerp(tmpColB,blend);
 tmpColA.setHex(a.hemiGround);tmpColB.setHex(b.hemiGround);hemi.groundColor.copy(tmpColA).lerp(tmpColB,blend);
 hemi.intensity=a.hemiInt+(b.hemiInt-a.hemiInt)*blend;
 tmpColA.setHex(a.sunCol);tmpColB.setHex(b.sunCol);sun.color.copy(tmpColA).lerp(tmpColB,blend);
 sun.intensity=a.sunInt+(b.sunInt-a.sunInt)*blend;
 const sx=a.sunPos[0]+(b.sunPos[0]-a.sunPos[0])*blend;
 const sy=a.sunPos[1]+(b.sunPos[1]-a.sunPos[1])*blend;
 const sz=a.sunPos[2]+(b.sunPos[2]-a.sunPos[2])*blend;
 if(physics){
  sun.position.set(physics.x+sx,physics.y+sy,physics.z+sz);
  sun.target.position.set(physics.x,physics.y,physics.z-10);
  sun.target.updateMatrixWorld();
  if(sunOrb){
   tmpColA.setHex(a.orbCol);tmpColB.setHex(b.orbCol);sunOrb.material.color.copy(tmpColA).lerp(tmpColB,blend);
   sunOrb.position.set(physics.x+sx*4.2,physics.y+Math.max(12,sy*2.8),physics.z-240);
  }
 }
 if(ui.atmo&&idx!==lastAtmoIdx){lastAtmoIdx=idx;ui.atmo.textContent=a.name;}
}
function updateBike(dt){
 const anim=bike.userData.anim;
 if(!physics.grounded){
  for(const dir of ['forward','back','left','right']){
   if(!isDirHeld(dir)){takeoffHeldDirs.delete(dir);airHoldTime[dir]=0;}
   else if(!takeoffHeldDirs.has(dir)){airHoldTime[dir]+=dt;}
  }
  const triggered=new Set();
  for(const key of justPressed){
   const dir=KEY_TO_DIR[key];
   if(dir&&!triggered.has(dir)){
    takeoffHeldDirs.delete(dir);
    airHoldTime[dir]=0;
    triggerDirTrick(dir);
    triggered.add(dir);
   }
  }
 }else{
  takeoffHeldDirs.clear();
  airHoldTime.forward=airHoldTime.back=airHoldTime.left=airHoldTime.right=0;
 }
 const state=inputState();
 const wasAirborne=!physics.grounded,event=physics.step(dt,state);
 if(event.takeoff){
  takeoffHeldDirs.clear();
  for(const dir of ['forward','back','left','right']){
   airHoldTime[dir]=0;
   if(isDirHeld(dir))takeoffHeldDirs.add(dir);
  }
 }
 if(wasAirborne)tricks.update(dt,!physics.grounded,Math.max(0,physics.y-terrain.heightAt(physics.x,physics.z)),{pitch:physics.airPitch,yaw:physics.airYaw});
 bike.position.set(physics.x,physics.y,physics.z);
 animateBike(dt,state,event);animateRider(dt,event,state);
 soundscape.update(physics.speed,!physics.grounded);
 if(physics.grounded){const dustX=physics.x+Math.sin(physics.heading)*.72;const dustZ=physics.z+Math.cos(physics.heading)*.72;visualEffects.trail(dt,dustX,terrain.heightAt(dustX,dustZ)+.08,dustZ,physics.heading,physics.speed);}
 if(event.landed){if(event.crashed)crash();else land();}if(event.crashed&&!event.landed)crash();terrain.update(physics.z);
 ui.speed.textContent=Math.round(Math.abs(physics.speed)*3.6);ui.distance.textContent=Math.floor(physics.distance).toLocaleString('fr-FR');
 if(!physics.grounded){ui.air.classList.remove('hidden');if(ui.airTricks)ui.airTricks.classList.remove('hidden');ui.airTime.textContent=tricks.airtime.toFixed(1)+'s';ui.airFill.style.width=Math.min(100,tricks.airtime/3*100)+'%';}
 justPressed.clear();
}
function updateCamera(dt){
 const followEase=1-Math.exp(-dt*5.5);
 camHeading+=(physics.heading-camHeading)*followEase;
 const dist=8.1+Math.min(1.5,Math.abs(physics.speed)*.038);
 const height=3.1+(physics.grounded?0:.45);
 const sinH=Math.sin(camHeading),cosH=Math.cos(camHeading);
 const desired=new THREE.Vector3(physics.x+sinH*dist,physics.y+height,physics.z+cosH*dist);
 camera.position.lerp(desired,1-Math.exp(-dt*9.5));
 const look=new THREE.Vector3(physics.x-sinH*7.5,physics.y+1.1,physics.z-cosH*7.5);
 camera.lookAt(look);
 const targetRoll=physics.grounded?-physics.steer*.055:0;
 camRoll+=(targetRoll-camRoll)*(1-Math.exp(-dt*6));
 camera.rotation.z+=camRoll;
 const speedFov=Math.min(10,Math.max(0,physics.speed-12)*.42);
 const targetFov=68+speedFov+(physics.grounded?0:3.5);
 camera.fov+=(targetFov-camera.fov)*(1-Math.exp(-dt*5));
 camera.updateProjectionMatrix();
}
function animate(now){frameId=requestAnimationFrame(animate);const dt=Math.min(.04,(now-(lastTime||now))/1000||0);lastTime=now;if(running&&!paused&&!gameOver)updateBike(dt);else if(gameOver&&physics?.crashed)animateRider(dt,{takeoff:false},inputState());if(visualEffects)visualEffects.update(dt);if(physics&&camera){updateAtmosphere(dt);updateCamera(dt);renderer.render(scene,camera);}frameCount++;if(now-fpsStart>1000){ui.fps.textContent=Math.round(frameCount*1000/(now-fpsStart))+' FPS';frameCount=0;fpsStart=now;}}
function resize(){if(!renderer||!camera)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
init();
