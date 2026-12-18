import * as THREE from 'three';
import {InfiniteTerrain} from './terrain.js';
import {RiderPhysics} from './physics.js';
import {TrickBook} from './tricks.js';
import {loadProfile,savePaint,saveRun,PAINTS} from './garage.js';
import {Soundscape} from './audio.js';
import {VisualEffects} from './effects.js';
const $=id=>document.getElementById(id);const ui={score:$('score'),combo:$('combo'),speed:$('speed'),distance:$('distance'),record:$('record'),menuRecord:$('menu-record'),trickFeed:$('trick-feed'),air:$('air-meter'),airTime:$('air-time'),airFill:$('air-fill'),toast:$('toast'),start:$('start-screen'),pause:$('pause-screen'),crash:$('crash-screen'),fps:$('fps')};
const profile=loadProfile();ui.record.textContent=ui.menuRecord.textContent=profile.best.toLocaleString('fr-FR');
const soundscape=new Soundscape();
let renderer,scene,camera,terrain,physics,tricks,bike,rider,frontWheel,rearWheel,visualEffects,frameId,lastTime=0,running=false,paused=false,gameOver=false,camMode=0,combo=0,lastLanding=0,runScore=0,runMaxCombo=0,landingShake=0,charge=0,chargeStart=0,frameCount=0,fpsStart=performance.now(),paintIndex=Math.max(0,Math.min(PAINTS.length-1,profile.paint));
const keys=new Set(),justPressed=new Set();
function init(){
 const host=$('viewport');try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){$('start-screen').classList.add('hidden');host.innerHTML='<div style="position:absolute;inset:0;display:grid;place-items:center;padding:28px;background:#12191b;color:#fff;font:20px sans-serif;text-align:center">WebGL est nécessaire pour jouer. Essaie un navigateur récent avec l’accélération matérielle activée.</div>';return;}
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;host.appendChild(renderer.domElement);
 scene=new THREE.Scene();scene.background=new THREE.Color(0x8ebac4);scene.fog=new THREE.Fog(0x9bbcc0,55,190);camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,400);scene.add(new THREE.HemisphereLight(0xe5f3f3,0x74664d,2.1));const sun=new THREE.DirectionalLight(0xffedca,3.2);sun.position.set(-35,55,20);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-30;sun.shadow.camera.right=30;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-25;sun.shadow.bias=-.00025;scene.add(sun);
 terrain=new InfiniteTerrain(scene);terrain.update(0);physics=new RiderPhysics(terrain);tricks=new TrickBook(showTrick);visualEffects=new VisualEffects(scene,renderer.getPixelRatio());
 bike=makeBike();scene.add(bike);applyPaint(paintIndex);buildSwatches();bindUI();resize();animate(0);
}
function material(color,roughness=.75,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness,flatShading:true});}
function beam(parent,a,b,r,color,mat){const p1=new THREE.Vector3(...a),p2=new THREE.Vector3(...b),d=p2.clone().sub(p1);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),7),mat||material(color));mesh.position.copy(p1.add(p2).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());mesh.castShadow=true;parent.add(mesh);return mesh;}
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
 frontWheel=makeWheel();frontWheel.position.set(0,-.23,-.035);frontSlider.add(frontWheel);
 const rearSwingarm=new THREE.Group();rearSwingarm.position.set(0,.68,.36);g.add(rearSwingarm);
 for(const side of [-1,1])beam(rearSwingarm,[side*.13,0,0],[side*.13,-.18,.42],.045,0xb9c1b8,metal);
 rearWheel=makeWheel();rearWheel.position.set(0,-.18,.42);rearSwingarm.add(rearWheel);
 beam(g,[0,.66,.52],[0,1.12,.08],.065,0xff5b35,frame);beam(g,[0,1.12,.08],[0,.69,-.35],.065,0xff5b35,frame);beam(g,[0,.69,-.35],[0,.5,.78],.052,0xff5b35,frame);beam(g,[0,.69,-.35],[0,.91,.49],.052,0xff5b35,frame);beam(g,[0,.91,.49],[0,1.12,.08],.05,0xff5b35,frame);
 const engine=new THREE.Mesh(new THREE.BoxGeometry(.42,.47,.46),dark);engine.position.set(0,.65,.02);engine.castShadow=true;g.add(engine);const engineFace=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.05,10),metal);engineFace.rotation.z=Math.PI/2;engineFace.position.set(.23,.67,.05);g.add(engineFace);
 const tank=new THREE.Mesh(new THREE.IcosahedronGeometry(.36,1),red);tank.scale.set(.72,.55,1.2);tank.position.set(0,1.08,-.08);tank.castShadow=true;g.add(tank);const seat=new THREE.Mesh(new THREE.BoxGeometry(.36,.13,.72),dark);seat.position.set(0,1.22,.36);seat.rotation.x=-.08;g.add(seat);
 const fender=new THREE.Mesh(new THREE.ConeGeometry(.28,.9,5),plastic);fender.rotation.x=Math.PI/2;fender.scale.set(.65,.65,.5);fender.position.set(0,1.04,-.86);g.add(fender);
 beam(g,[0,.7,-.3],[0,1.26,-.8],.035,0xadb6ad,metal);beam(g,[-.25,1.26,-.8],[.25,1.26,-.8],.035,0xadb6ad,metal);
 beam(g,[-.3,.75,.78],[0,.5,.78],.034,0xb9c1b8,metal);beam(g,[.3,.75,.78],[0,.5,.78],.034,0xb9c1b8,metal);
 const rearShock=new THREE.Mesh(new THREE.CylinderGeometry(.045,.06,.47,8),material(0xd8d2bb,.42,.35));rearShock.position.set(0,.88,.34);rearShock.rotation.x=-.72;g.add(rearShock);
 for(const side of [-1,1]){const foot=new THREE.Mesh(new THREE.BoxGeometry(.22,.07,.15),dark);foot.position.set(side*.26,.47,.17);g.add(foot);const guard=new THREE.Mesh(new THREE.BoxGeometry(.11,.2,.36),plastic);guard.position.set(side*.37,.96,.15);g.add(guard);}
 const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,.62,8),metal);exhaust.rotation.x=Math.PI/2;exhaust.position.set(.29,.88,.38);g.add(exhaust);
 rider=new THREE.Group();g.add(rider);const suit=material(0x273d46,.68),pants=material(0xe5e4d9),helmet=material(0xf2f0e8,.4),visor=material(0x142329,.2,.3),glove=material(0x25292a);
 const torso=new THREE.Group();torso.position.set(0,1.46,.26);rider.add(torso);beam(torso,[0,-.08,0],[0,.38,.08],.16,0x273d46,suit);const pelvis=new THREE.Mesh(new THREE.BoxGeometry(.36,.23,.31),pants);pelvis.position.set(0,-.16,.17);pelvis.rotation.x=-.45;torso.add(pelvis);
 const arms=[],legs=[];
 for(const side of [-1,1]){
  const shoulder=new THREE.Group();shoulder.position.set(side*.16,1.67,.08);rider.add(shoulder);
  const elbowPoint=[side*.09,-.12,-.29];beam(shoulder,[0,0,0],elbowPoint,.075,0x273d46,suit);
  const elbow=new THREE.Group();elbow.position.set(...elbowPoint);shoulder.add(elbow);
  beam(elbow,[0,0,0],[side*.025,-.13,-.36],.06,0x25292a,glove);
  const hand=new THREE.Mesh(new THREE.BoxGeometry(.14,.12,.16),glove);hand.position.set(side*.025,-.15,-.39);elbow.add(hand);
  arms.push({shoulder,elbow});
  const hip=new THREE.Group();hip.position.set(side*.14,1.34,.4);rider.add(hip);
  const kneePoint=[side*.08,-.28,-.31];beam(hip,[0,0,0],kneePoint,.095,0xe5e4d9,pants);
  const knee=new THREE.Group();knee.position.set(...kneePoint);hip.add(knee);
  beam(knee,[0,0,0],[side*.06,-.22,-.11],.065,0x25292a,glove);
  const boot=new THREE.Mesh(new THREE.BoxGeometry(.17,.12,.3),glove);boot.position.set(side*.06,-.25,-.17);knee.add(boot);
  legs.push({hip,knee});
 }
 const helmetMesh=new THREE.Mesh(new THREE.SphereGeometry(.25,10,8),helmet);helmetMesh.scale.set(1,1.03,1.12);helmetMesh.position.set(0,.48,-.13);helmetMesh.castShadow=true;torso.add(helmetMesh);const visorMesh=new THREE.Mesh(new THREE.BoxGeometry(.28,.1,.07),visor);visorMesh.position.set(0,.5,-.35);torso.add(visorMesh);const peak=new THREE.Mesh(new THREE.BoxGeometry(.4,.07,.23),frame);peak.position.set(0,.63,-.21);torso.add(peak);
 rider.userData.poseRig={torso,arms,legs};
 g.userData.anim={frontSlider,rearSwingarm,suspensionPulse:0,takeoffPulse:0,airTime:0,activeTrick:null,visualPitch:0,visualRoll:0};
 return g;
}
function applyPaint(index){paintIndex=index;const color=PAINTS[index];if(bike){bike.traverse(o=>{if(o.material&&o.material.color&&o.material.color.getHex()===0xff5b35)o.material.color.setHex(color);if(o.material&&o.material.color&&o.material.color.getHex()===0xe5482b)o.material.color.setHex(color);});}document.querySelectorAll('.swatch').forEach((e,i)=>e.classList.toggle('selected',i===index));savePaint(index);}
function buildSwatches(){const root=$('paint-swatches');PAINTS.forEach((c,i)=>{const b=document.createElement('button');b.className='swatch';b.style.background='#'+c.toString(16).padStart(6,'0');b.setAttribute('aria-label','Couleur '+(i+1));b.addEventListener('click',()=>applyPaint(i));root.appendChild(b);});applyPaint(paintIndex);}
function bindUI(){$('sound-button').textContent=soundscape.enabled?'♫':'×';$('sound-button').title=soundscape.enabled?'Son activé':'Son coupé';$('sound-button').setAttribute('aria-label',soundscape.enabled?'Couper le son':'Activer le son');window.addEventListener('keydown',e=>{const key=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();if(!keys.has(key))justPressed.add(key);keys.add(key);if(key==='escape'){if(!ui.start.classList.contains('hidden'))return;paused?resume():pause();}if(key==='c')camMode=(camMode+1)%2;if(key===' '&&running&&!paused&&!gameOver){chargeStart=performance.now();}});window.addEventListener('keyup',e=>{const key=e.key.toLowerCase();keys.delete(key);if(key===' '&&running&&!paused&&!gameOver){const held=Math.max(0,Math.min(1,(performance.now()-chargeStart)/850));if(physics.grounded)physics.jump(held);}});
  $('start-button').onclick=()=>startGame();$('sound-button').onclick=()=>{const on=soundscape.toggle();$('sound-button').textContent=on?'♫':'×';$('sound-button').title=on?'Son activé':'Son coupé';$('sound-button').setAttribute('aria-label',on?'Couper le son':'Activer le son');};$('pause-button').onclick=()=>running&&!paused?pause():null;$('resume-button').onclick=resume;$('restart-button').onclick=()=>startGame();$('retry-button').onclick=()=>startGame();$('crash-menu-button').onclick=()=>{gameOver=true;running=false;soundscape.setPaused(true);showOnly(ui.start);};window.addEventListener('resize',resize);}
function showOnly(target){[ui.start,ui.pause,ui.crash].forEach(el=>el.classList.add('hidden'));if(target)target.classList.remove('hidden');}
function startGame(){soundscape.start();soundscape.setPaused(false);physics.reset();terrain.update(0);Object.assign(bike.userData.anim,{suspensionPulse:0,takeoffPulse:0,airTime:0,activeTrick:null,visualPitch:0,visualRoll:0});runScore=0;combo=0;lastLanding=0;runMaxCombo=0;tricks.begin();gameOver=false;paused=false;running=true;camMode=0;ui.score.textContent='000000';ui.combo.classList.add('hidden');ui.trickFeed.innerHTML='';showOnly(null);$('controls-hint').classList.remove('hidden');}
function pause(){if(!running||gameOver)return;paused=true;soundscape.setPaused(true);showOnly(ui.pause);}
function resume(){paused=false;soundscape.setPaused(false);showOnly(null);lastTime=performance.now();}
function inputState(){return{accelerate:keys.has('z'),brake:keys.has('s'),left:keys.has('q')||keys.has('arrowleft'),right:keys.has('d')||keys.has('arrowright'),flipForward:keys.has('arrowup'),flipBack:keys.has('arrowdown'),whip:keys.has('w')||keys.has('x')};}
function showTrick(name,points){const n=document.createElement('div');n.className='trick-pop';n.innerHTML='<span>'+name+'</span><b>+'+points+'</b>';ui.trickFeed.prepend(n);while(ui.trickFeed.children.length>4)ui.trickFeed.lastChild.remove();setTimeout(()=>n.remove(),2600);}
function toast(text){ui.toast.textContent=text;ui.toast.classList.remove('show');void ui.toast.offsetWidth;ui.toast.classList.add('show');}
function crash(){running=false;gameOver=true;soundscape.setPaused(true);visualEffects.impact(physics.x,terrain.heightAt(physics.x,physics.z)+.06,physics.z,physics.heading);landingShake=.6;const result=saveRun(runScore,runMaxCombo);ui.record.textContent=ui.menuRecord.textContent=result.best.toLocaleString('fr-FR');$('crash-summary').textContent='Run : '+runScore.toLocaleString('fr-FR')+' pts · '+Math.floor(physics.distance)+' m. Les figures non posées ne comptent pas.';showOnly(ui.crash);}
function land(){const angle=Math.abs(physics.pitch)+Math.abs(physics.roll);const perfect=angle<.25&&physics.speed>15;const result=tricks.landing(perfect);visualEffects.landing(physics.x,terrain.heightAt(physics.x,physics.z),physics.z,physics.heading,perfect);landingShake=perfect ? 0.48 : 0.28;bike.userData.anim.activeTrick=null;if(result.points){const now=performance.now();combo=now-lastLanding<7500?Math.min(10,combo+1):1;lastLanding=now;const gained=Math.round(result.points*combo);runScore+=gained;runMaxCombo=Math.max(runMaxCombo,combo);ui.score.textContent=String(runScore).padStart(6,'0');ui.combo.textContent='COMBO ×'+combo;ui.combo.classList.remove('hidden');toast((perfect?'RÉCEPTION PARFAITE · ':'')+'+'+gained+' PTS');}tricks.begin();ui.air.classList.add('hidden');}
function animateBike(dt,state,event){
 const anim=bike.userData.anim;
 if(event.takeoff){anim.airTime=0;anim.suspensionPulse=.08;anim.takeoffPulse=.2;anim.activeTrick=null;}
 if(event.landed)anim.suspensionPulse=.18;
 const speedFactor=Math.min(1,Math.abs(physics.speed)/12);
 const roadVibe=physics.grounded?Math.sin(performance.now()*.035)*.008*speedFactor:0;
 const compression=THREE.MathUtils.clamp(anim.suspensionPulse*Math.cos(performance.now()*.04)+roadVibe,-.025,.15);
 anim.suspensionPulse*=Math.exp(-dt*8);
 anim.takeoffPulse*=Math.exp(-dt*9);
 anim.frontSlider.position.y=-.42+compression*.72;
 anim.rearSwingarm.rotation.x=-compression*.85;
 const ease=1-Math.exp(-dt*15);
 anim.visualPitch+=(physics.pitch-anim.visualPitch)*ease;
 anim.visualRoll+=(physics.roll-anim.visualRoll)*ease;
 bike.rotation.order='YXZ';bike.rotation.y=physics.heading;bike.rotation.x=anim.visualPitch;bike.rotation.z=anim.visualRoll;
 if(frontWheel)frontWheel.rotation.x-=physics.speed*dt/.44;
 if(rearWheel)rearWheel.rotation.x-=physics.speed*dt/.44;
}
function animateRider(dt,event,state){
 if(!rider)return;const rig=rider.userData.poseRig;if(!rig)return;const anim=bike.userData.anim;
 if(event.takeoff)anim.airTime=0;if(!physics.grounded)anim.airTime+=dt;
 const airborne=!physics.grounded,turn=(state.right?1:0)-(state.left?1:0),wave=Math.sin(anim.airTime*8);
 const altitude=Math.max(0,physics.y-terrain.heightAt(physics.x,physics.z)-.52);
 const landingPrep=airborne?THREE.MathUtils.clamp((-physics.vy-2)/5,0,1)*THREE.MathUtils.clamp(1-altitude/1.8,0,1):0;
 const takeoffCrouch=anim.takeoffPulse;
 const t=performance.now()*.001;
 const target={torsoX:airborne?-.18-THREE.MathUtils.clamp(physics.pitch*.2,-.35,.35):(state.accelerate?-.1:state.brake?.14:0)+Math.sin(t*5)*.018,
  torsoY:airborne?-physics.airYaw*.08:turn*.07,torsoZ:airborne?-physics.roll*.34:-turn*.05,
  arms:[{x:airborne?-.13:0,y:airborne?-physics.airYaw*.04:turn*.06,z:0,elbow:-.46},
        {x:airborne?-.13:0,y:airborne?-physics.airYaw*.04:turn*.06,z:0,elbow:-.46}],
  legs:[{x:airborne?.12:0,z:0,knee:airborne?-.62:-.12},{x:airborne?.12:0,z:0,knee:airborne?-.62:-.12}]};
 target.torsoX+=landingPrep*.2+takeoffCrouch*.12;
 target.legs[0].knee+=landingPrep*.48+takeoffCrouch*.3;target.legs[1].knee+=landingPrep*.48+takeoffCrouch*.3;
 target.arms[0].elbow-=landingPrep*.18;target.arms[1].elbow-=landingPrep*.18;
 const trick=airborne?anim.activeTrick:null;
 if(trick==='nohander'){target.arms[0].z=-1.08;target.arms[1].z=1.08;target.arms[0].elbow=-.22;target.arms[1].elbow=-.22;}
 else if(trick==='superman'){target.torsoX=-.72;target.legs[0].x=.72;target.legs[1].x=.72;target.legs[0].knee=.08;target.legs[1].knee=.08;}
 else if(trick==='heelclicker'){target.legs[0].x=-.58;target.legs[1].x=-.58;target.legs[0].z=-.92;target.legs[1].z=.92;target.legs[0].knee=-.28;target.legs[1].knee=-.28;target.torsoX=.16;}
 else if(trick==='cancan'){target.legs[0].x=-.62;target.legs[0].z=-1.2;target.legs[1].x=.16;target.legs[1].knee=-.28;target.torsoZ=.12;}
 else if(trick==='tsunami'){target.torsoX=-.88;target.arms[0].z=-.44;target.arms[1].z=.44;target.legs[0].x=.42;target.legs[1].x=-.2;}
 else if(trick==='whip'){target.torsoZ=.34+wave*.09;target.torsoY=-.24;target.arms[0].z=-.2;target.arms[1].z=.2;target.legs[0].z=-.18;target.legs[1].z=.18;}
 const ease=1-Math.exp(-dt*(airborne?10:16));
 const move=(obj,axis,value)=>{obj.rotation[axis]+=(value-obj.rotation[axis])*ease;};
 move(rig.torso,'x',target.torsoX);move(rig.torso,'y',target.torsoY);move(rig.torso,'z',target.torsoZ);
 for(let i=0;i<2;i++){const arm=rig.arms[i],leg=rig.legs[i];move(arm.shoulder,'x',target.arms[i].x);move(arm.shoulder,'y',target.arms[i].y);move(arm.shoulder,'z',target.arms[i].z);move(arm.elbow,'x',target.arms[i].elbow);move(leg.hip,'x',target.legs[i].x);move(leg.hip,'z',target.legs[i].z);move(leg.knee,'x',target.legs[i].knee);}
 rider.position.y=physics.grounded?Math.sin(t*8)*.012*Math.min(1,Math.abs(physics.speed)/5):0;
}
function updateBike(dt){
 const state=inputState(),anim=bike.userData.anim;
 for(const key of justPressed){if(!physics.grounded){const id=({a:'nohander',e:'superman',r:'heelclicker',f:'cancan',t:'tsunami',w:'whip',x:'whip'})[key];if(id&&tricks.trigger(id))anim.activeTrick=id;}if(key===' '&&running&&!paused&&physics.grounded){}}
 const wasAirborne=!physics.grounded,event=physics.step(dt,state);
 if(wasAirborne)tricks.update(dt,!physics.grounded,Math.max(0,physics.y-terrain.heightAt(physics.x,physics.z)),{pitch:physics.airPitch,yaw:physics.airYaw});
 bike.position.set(physics.x,physics.y,physics.z);
 animateBike(dt,state,event);animateRider(dt,event,state);
 soundscape.update(physics.speed,!physics.grounded);
 if(physics.grounded){const dustX=physics.x-Math.sin(physics.heading)*.72;const dustZ=physics.z+Math.cos(physics.heading)*.72;visualEffects.trail(dt,dustX,terrain.heightAt(dustX,dustZ)+.08,dustZ,physics.heading,physics.speed);}
 if(event.landed){if(event.crashed)crash();else land();}if(event.crashed&&!event.landed)crash();terrain.update(physics.z);
 ui.speed.textContent=Math.round(Math.abs(physics.speed)*3.6);ui.distance.textContent=Math.floor(physics.distance).toLocaleString('fr-FR');if(!physics.grounded){ui.air.classList.remove('hidden');ui.airTime.textContent=tricks.airtime.toFixed(1)+'s';ui.airFill.style.width=Math.min(100,tricks.airtime/3*100)+'%';}justPressed.clear();
}
 function updateCamera(dt){const dist=camMode===0?9:15,height=camMode===0?3.5:5.1;const target=new THREE.Vector3(physics.x-Math.sin(physics.heading)*dist,physics.y+height,physics.z+Math.cos(physics.heading)*dist);camera.position.lerp(target,Math.min(1,dt*3.4));if(landingShake>0){const shake=landingShake;const time=performance.now()*.04;camera.position.x+=Math.sin(time)*shake*.42;camera.position.y+=Math.cos(time*1.37)*shake*.2;landingShake=Math.max(0,landingShake-dt*1.7);}const look=new THREE.Vector3(physics.x,physics.y+.85,physics.z-2.5);camera.lookAt(look);const targetFov=physics.grounded?65:Math.min(76,65+Math.max(0,physics.vy)*.8);camera.fov+=(targetFov-camera.fov)*Math.min(1,dt*2);camera.updateProjectionMatrix();}
function animate(now){frameId=requestAnimationFrame(animate);const dt=Math.min(.04,(now-(lastTime||now))/1000||0);lastTime=now;if(running&&!paused&&!gameOver)updateBike(dt);if(visualEffects)visualEffects.update(dt);if(physics&&camera){updateCamera(dt);renderer.render(scene,camera);}frameCount++;if(now-fpsStart>1000){ui.fps.textContent=Math.round(frameCount*1000/(now-fpsStart))+' FPS';frameCount=0;fpsStart=now;}}
function resize(){if(!renderer||!camera)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
init();
