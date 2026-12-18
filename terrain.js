import * as THREE from 'three';
export const CHUNK=140,WIDTH=136,TRACK_HALF=13.5;
const fract=x=>x-Math.floor(x),hash=(a,b=0)=>fract(Math.sin(a*127.1+b*311.7)*43758.5453),smooth=t=>t*t*(3-2*t);

export class InfiniteTerrain{
 constructor(scene){
  this.scene=scene;this.chunks=new Map();this.lastIndex=null;
  this.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,flatShading:true});
  this.rampMat=new THREE.MeshStandardMaterial({color:0x9b6039,roughness:.9,flatShading:true});
  this.rampWoodMat=new THREE.MeshStandardMaterial({color:0x5e412c,roughness:.95,flatShading:true});
  this.lipMat=new THREE.MeshStandardMaterial({color:0xf3c74d,roughness:.55,flatShading:true});
  this.boostMat=new THREE.MeshStandardMaterial({color:0xc9f44d,emissive:0x6e9e10,emissiveIntensity:.85,roughness:.35});
  this.hoopMat=new THREE.MeshStandardMaterial({color:0xff7b29,emissive:0xc93b0b,emissiveIntensity:.75,roughness:.3,metalness:.25});
  this.rockMats=[
   new THREE.MeshStandardMaterial({color:0x8c765f,roughness:.96,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x756352,roughness:.98,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0xa37f60,roughness:.94,flatShading:true})
  ];
  this.treeMats=[
   new THREE.MeshStandardMaterial({color:0x2d5446,roughness:.92,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x3c674f,roughness:.92,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x527347,roughness:.94,flatShading:true})
  ];
  this.trunkMat=new THREE.MeshStandardMaterial({color:0x604835,roughness:1,flatShading:true});
  this.shrubMat=new THREE.MeshStandardMaterial({color:0x647145,roughness:.96,flatShading:true});
  this.cactusMat=new THREE.MeshStandardMaterial({color:0x4c7c57,roughness:.88,flatShading:true});
  this.markerMat=new THREE.MeshStandardMaterial({color:0xf2ead5,roughness:.65,flatShading:true});
  this.flagMat=new THREE.MeshStandardMaterial({color:0xff5b35,roughness:.58,flatShading:true});
  this.metalMat=new THREE.MeshStandardMaterial({color:0x8b9698,roughness:.45,metalness:.5,flatShading:true});
  this.darkMetalMat=new THREE.MeshStandardMaterial({color:0x2e3538,roughness:.65,metalness:.35,flatShading:true});
  this.tireMat=new THREE.MeshStandardMaterial({color:0x1b2022,roughness:.9,flatShading:true});
  this.hayMat=new THREE.MeshStandardMaterial({color:0xd3b15e,roughness:.96,flatShading:true});
  this.tentMats=[
   new THREE.MeshStandardMaterial({color:0xe85633,roughness:.75,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x257c8f,roughness:.75,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0xe9e4d4,roughness:.8,flatShading:true})
  ];
  this.mesaMats=[
   new THREE.MeshStandardMaterial({color:0x9c7658,roughness:.96,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x82624b,roughness:.98,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0xb58b67,roughness:.95,flatShading:true})
  ];
 }

 // Sweeping S-curves for the endless track
 trackCenterX(z){
  return 18*Math.sin(z*.0085)+9.5*Math.sin(z*.0195);
 }

 trackSlopeX(z){
  return 18*.0085*Math.cos(z*.0085)+9.5*.0195*Math.cos(z*.0195);
 }

 trackHeading(z){
  return Math.atan(this.trackSlopeX(z));
 }

 trackCurvature(z){
  return -18*.0085*.0085*Math.sin(z*.0085)-9.5*.0195*.0195*Math.sin(z*.0195);
 }

 baseHeight(x,z){
  const cx=this.trackCenterX(z);
  const dx=x-cx,absX=Math.abs(dx);
  const hills=.42*Math.sin(z*.018)+.24*Math.sin(dx*.09+z*.028)+.1*Math.cos(dx*.28-z*.05);
  // Banked corners: raise the outside of the turn slightly
  const curv=this.trackCurvature(z);
  const bank=absX<TRACK_HALF+2?Math.max(0,-Math.sign(curv)*dx)*Math.min(1,Math.abs(curv)*140)*.14:0;
  // Raised dirt berms along the track border
  const berm=absX>12.2&&absX<17.5?Math.sin(((absX-12.2)/5.3)*Math.PI)*.75:0;
  // Canyon walls & rolling outer hills across the larger map
  const outer=absX>17?Math.min(8.5,(absX-17)*.18)*(.65+.35*Math.sin(z*.035+dx*.06)):0;
  return hills+bank+berm+outer;
 }

 ramps(index){
  const center=index*CHUNK;
  return [0,1,2].map((_,n)=>{
   const z=center-42+n*44+(hash(index,n+8)-.5)*10;
   const cx=this.trackCenterX(z);
   const lane=n===1?0:(hash(index,n+3)>.5?1:-1);
   const kind=n===0?'kicker':n===1?'tabletop':'kicker';
   return{
    z,
    x:cx+lane*(3.2+hash(index,n+2)*4.2),
    width:kind==='tabletop'?5.6:4.5+hash(index,n+7)*1.2,
    length:kind==='tabletop'?21:14+hash(index,n+5)*3.5,
    height:kind==='tabletop'?2.5+hash(index,n+4)*.8:2.8+hash(index,n+4)*1.2,
    kind
   };
  });
 }

 boostPads(index){
  const center=index*CHUNK;
  return [0,1].map(n=>{
   const z=center-20+n*64+(hash(index,n+25)-.5)*12;
   const offset=(hash(index,n+29)-.5)*10;
   return{id:`${index}:b${n}`,x:this.trackCenterX(z)+offset,z,width:3.4,length:8.5};
  });
 }

 airHoops(index){
  return this.ramps(index).filter(r=>r.kind==='kicker').map((r,n)=>({
   id:`${index}:h${n}`,
   x:r.x,
   z:r.z-r.length*.48,
   y:this.baseHeight(r.x,r.z)+r.height+3.3,
   radius:2.5
  }));
 }

 rampHeight(x,z){
  const index=Math.floor(z/CHUNK);let h=0;
  for(let i=index-1;i<=index+1;i++){
   for(const r of this.ramps(i)){
    const dx=Math.abs(x-r.x),t=(r.z+r.length/2-z)/r.length;
    if(dx<r.width/2&&t>0&&t<1){
     const upEnd=r.kind==='tabletop'?.38:.68;
     const downStart=r.kind==='tabletop'?.72:.86;
     const rise=smooth(Math.min(1,t/upEnd));
     const fall=t>downStart?1-smooth((t-downStart)/(1-downStart)):1;
     h=Math.max(h,r.height*rise*fall);
    }
   }
  }
  return h;
 }

 heightAt(x,z){return this.baseHeight(x,z)+this.rampHeight(x,z);}

 update(z){
  const current=Math.floor(z/CHUNK);
  if(current===this.lastIndex)return;
  this.lastIndex=current;
  const keep=new Set();
  for(let i=current-4;i<=current+3;i++){
   keep.add(i);
   if(!this.chunks.has(i))this.chunks.set(i,this.makeChunk(i));
  }
  for(const [i,g] of this.chunks){
   if(!keep.has(i)){
    this.scene.remove(g);
    g.traverse(o=>{if(o.geometry)o.geometry.dispose();});
    this.chunks.delete(i);
   }
  }
 }

 makeChunk(index){
  const root=new THREE.Group();
  const pos=[],colors=[],indices=[];
  const nx=52,nz=72;
  const palettes=[
   [0xa58359,0x64744e,0xc2a577,0x8a6443],
   [0x9a7558,0x5a6c59,0xc7956d,0x7f583f],
   [0x97845e,0x5d6e4c,0xc9b07d,0x836647]
  ];
  const palette=palettes[((Math.floor(index/3)%palettes.length)+palettes.length)%palettes.length];
  const cDirt=new THREE.Color(palette[0]),cGrass=new THREE.Color(palette[1]),cSand=new THREE.Color(palette[2]),cRut=new THREE.Color(palette[3]);

  for(let iz=0;iz<=nz;iz++){
   const z=index*CHUNK+(iz/nz-.5)*CHUNK;
   const cx=this.trackCenterX(z);
   for(let ix=0;ix<=nx;ix++){
    const localX=(ix/nx-.5)*WIDTH;
    const x=cx+localX,h=this.heightAt(x,z);
    pos.push(x,h,z-index*CHUNK);
    const absX=Math.abs(localX);
    let col;
    if(absX<TRACK_HALF-.8){
     const rut=Math.abs(absX-3.4)<1.2||Math.abs(absX-8.8)<.9;
     col=rut?cRut:(hash(Math.floor(x*1.1),Math.floor(z*.9))>.66?cSand:cDirt);
    }else if(absX<TRACK_HALF+2.2){
     col=cRut;
    }else{
     col=hash(Math.floor(x*.7),Math.floor(z*.7))>.72?cSand:hash(Math.floor(x*.55),Math.floor(z*.65))>.34?cGrass:cDirt;
    }
    const shade=.88+hash(ix+index*37,iz)*.22;
    colors.push(col.r*shade,col.g*shade,col.b*shade);
    if(ix<nx&&iz<nz){
     const a=iz*(nx+1)+ix,b=a+1,c=a+nx+1,d=c+1;
     indices.push(a,c,b,b,c,d);
    }
   }
  }

  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const ground=new THREE.Mesh(geo,this.material);
  ground.receiveShadow=true;
  root.add(ground);

  const chunkStart=index*CHUNK-CHUNK/2,chunkEnd=index*CHUNK+CHUNK/2;
  for(let source=index-1;source<=index+1;source++){
   for(const r of this.ramps(source)){
    if(r.z+r.length/2>chunkStart&&r.z-r.length/2<chunkEnd)root.add(this.makeRamp(r,index));
   }
  }

  // Boost pads on the track
  for(const pad of this.boostPads(index)){
   const pMesh=this.makeBoostPad(pad,index);
   root.add(pMesh);
  }

  // Air hoops above kickers
  for(const hoop of this.airHoops(index)){
   const hMesh=this.makeAirHoop(hoop,index);
   root.add(hMesh);
  }

  // Overhead FMX arch aligned with the curving track
  const archZ=index*CHUNK-22;
  const arch=this.makeTrackArch();
  arch.position.set(this.trackCenterX(archZ),this.baseHeight(this.trackCenterX(archZ),archZ),archZ-index*CHUNK);
  arch.rotation.y=this.trackHeading(archZ);
  root.add(arch);

  // Abundant trees and rock clusters across the expanded landscape
  for(let n=0;n<48;n++){
   const z=index*CHUNK+(hash(index,n+40)-.5)*CHUNK;
   const side=hash(index,n+90)>.5?1:-1;
   const x=this.trackCenterX(z)+side*(16.5+hash(index,n+70)*44);
   const roll=hash(index,n+130);
   const item=roll>.44?this.makeTree(hash(index,n+160)>.35,index*100+n):this.makeRockCluster(index*100+n);
   item.position.set(x,this.heightAt(x,z),z-index*CHUNK);
   item.rotation.y=hash(index,n+180)*Math.PI*2;
   item.scale.setScalar(.75+hash(index,n+200)*1.3);
   root.add(item);
  }

  // Distant layered mesas framing the wider canyon
  for(let n=0;n<8;n++){
   const z=index*CHUNK+(hash(index,n+400)-.5)*CHUNK;
   const side=n%2===0?1:-1;
   const x=this.trackCenterX(z)+side*(42+hash(index,n+500)*24);
   const mesa=this.makeMesa(index*20+n);
   mesa.position.set(x,this.baseHeight(x,z)-1,z-index*CHUNK);
   root.add(mesa);
  }

  this.addTracksideProps(root,index);
  this.addDetailLayer(root,index);
  root.position.z=index*CHUNK;
  root.traverse(o=>{
   if(o.isMesh){
    o.castShadow=!o.isInstancedMesh;
    o.receiveShadow=!o.isInstancedMesh;
   }
  });
  this.scene.add(root);
  return root;
 }

 addTracksideProps(root,index){
  for(let n=0;n<3;n++){
   const side=hash(index,n+610)>.5?1:-1;
   const z=index*CHUNK-46+n*44+(hash(index,n+620)-.5)*10;
   const x=this.trackCenterX(z)+side*(18.5+hash(index,n+630)*4);
   const tent=this.makeCanopyTent((Math.abs(index)+n)%this.tentMats.length);
   tent.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   tent.rotation.y=this.trackHeading(z)+(side>0?-Math.PI/2:Math.PI/2);
   root.add(tent);
  }

  for(let n=0;n<12;n++){
   const side=n%2===0?1:-1;
   const z=index*CHUNK+(hash(index,n+650)-.5)*(CHUNK-12);
   const x=this.trackCenterX(z)+side*(14.2+hash(index,n+660)*1.5);
   const barrier=hash(index,n+670)>.45?this.makeHayBaleStack():this.makeTireStack();
   barrier.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   barrier.rotation.y=this.trackHeading(z)+hash(index,n+680)*.4;
   root.add(barrier);
  }

  // Curve chevron signs & trackside fences aligned to the road heading
  for(let n=0;n<4;n++){
   const z=index*CHUNK-50+n*34;
   const curv=this.trackCurvature(z);
   const outerSide=curv>=0?-1:1;
   const sx=this.trackCenterX(z)+outerSide*14.8;
   const sign=this.makeTrackSign();
   sign.position.set(sx,this.baseHeight(sx,z),z-index*CHUNK);
   sign.rotation.y=this.trackHeading(z)+(outerSide>0?-0.4:0.4);
   root.add(sign);

   const fSide=-outerSide,fx=this.trackCenterX(z)+fSide*14.6;
   const fence=this.makeFence(16);
   fence.position.set(fx,this.baseHeight(fx,z),z-index*CHUNK);
   fence.rotation.y=this.trackHeading(z);
   root.add(fence);
  }

  for(let n=0;n<2;n++){
   const side=n===0?-1:1;
   const z=index*CHUNK+(n===0?-32:32);
   const x=this.trackCenterX(z)+side*19.5;
   const tower=this.makeLightTower();
   tower.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   tower.rotation.y=this.trackHeading(z)+(side>0?-Math.PI/2:Math.PI/2);
   root.add(tower);
  }
 }

 addDetailLayer(root,index){
  for(let n=0;n<40;n++){
   const z=index*CHUNK+(hash(index,n+710)-.5)*CHUNK;
   const side=hash(index,n+730)>.5?1:-1;
   const x=this.trackCenterX(z)+side*(15+hash(index,n+750)*40);
   const plant=hash(index,n+770)>.68?this.makeCactus():this.makeShrub(index*50+n);
   plant.position.set(x,this.heightAt(x,z),z-index*CHUNK);
   plant.rotation.y=hash(index,n+790)*Math.PI*2;
   plant.scale.setScalar(.8+hash(index,n+810)*.8);
   root.add(plant);
  }

  for(let source=index-1;source<=index+1;source++){
   for(const ramp of this.ramps(source)){
    if(ramp.z+ramp.length/2<index*CHUNK-CHUNK/2||ramp.z+ramp.length/2>index*CHUNK+CHUNK/2)continue;
    for(const side of [-1,1]){
     const marker=new THREE.Group();
     const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.07,2.8,6),this.markerMat);
     pole.position.y=1.4;marker.add(pole);
     const flag=new THREE.Mesh(new THREE.BoxGeometry(.65,.42,.04),this.flagMat);
     flag.position.set(side*.35,2.45,0);marker.add(flag);
     const stripe=new THREE.Mesh(new THREE.BoxGeometry(.2,.42,.05),this.markerMat);
     stripe.position.set(side*.35,2.45,0);marker.add(stripe);
     const x=ramp.x+side*(ramp.width/2+.45),z=ramp.z+ramp.length/2;
     marker.position.set(x,this.heightAt(x,z),z-index*CHUNK);
     root.add(marker);
    }
   }
  }
  this.addGroundCover(root,index);
 }

 addGroundCover(root,index){
  const dummy=new THREE.Object3D();
  const grass=new THREE.InstancedMesh(new THREE.ConeGeometry(.17,.46,5),this.shrubMat,160);
  for(let i=0;i<160;i++){
   const side=hash(index,i+1100)>.5?1:-1;
   const z=index*CHUNK+(hash(index,i+1300)-.5)*CHUNK;
   const x=this.trackCenterX(z)+side*(14.5+hash(index,i+1200)*44);
   const size=.65+hash(index,i+1400)*1.1;
   dummy.position.set(x,this.heightAt(x,z)+.2*size,z-index*CHUNK);
   dummy.rotation.set(0,hash(index,i+1500)*Math.PI,0);
   dummy.scale.set(size*.85,size,size*.85);
   dummy.updateMatrix();
   grass.setMatrixAt(i,dummy.matrix);
  }
  grass.instanceMatrix.needsUpdate=true;grass.castShadow=false;grass.receiveShadow=false;grass.computeBoundingSphere();root.add(grass);

  const stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),this.rockMats[0],100);
  for(let i=0;i<100;i++){
   const side=hash(index,i+1600)>.5?1:-1;
   const z=index*CHUNK+(hash(index,i+1800)-.5)*CHUNK;
   const x=this.trackCenterX(z)+side*(13.5+hash(index,i+1700)*44);
   const size=.12+hash(index,i+1900)*.28;
   dummy.position.set(x,this.heightAt(x,z)+size*.4,z-index*CHUNK);
   dummy.rotation.set(hash(index,i+2000),hash(index,i+2100)*Math.PI,hash(index,i+2200));
   dummy.scale.set(size*1.4,size*.7,size);
   dummy.updateMatrix();
   stones.setMatrixAt(i,dummy.matrix);
  }
  stones.instanceMatrix.needsUpdate=true;stones.castShadow=false;stones.receiveShadow=false;stones.computeBoundingSphere();root.add(stones);
 }

 makeBoostPad(pad,index){
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.BoxGeometry(pad.width,.09,pad.length),this.darkMetalMat);
  g.add(base);
  for(let i=-1;i<=1;i++){
   const strip=new THREE.Mesh(new THREE.BoxGeometry(pad.width*.78,.13,1.25),this.boostMat);
   strip.position.set(0,.03,i*2.4);
   g.add(strip);
  }
  g.position.set(pad.x,this.heightAt(pad.x,pad.z)+.05,pad.z-index*CHUNK);
  g.rotation.y=this.trackHeading(pad.z);
  return g;
 }

 makeAirHoop(hoop,index){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(hoop.radius,.2,10,24),this.hoopMat);
  ring.position.set(hoop.x,hoop.y,hoop.z-index*CHUNK);
  ring.rotation.y=this.trackHeading(hoop.z);
  return ring;
 }

 makeTrackArch(){
  const g=new THREE.Group();
  for(const side of [-1,1]){
   const x=side*14.6;
   const legA=new THREE.Mesh(new THREE.BoxGeometry(.38,7.4,.38),this.darkMetalMat);
   legA.position.set(x,3.7,-.38);g.add(legA);
   const legB=new THREE.Mesh(new THREE.BoxGeometry(.38,7.4,.38),this.darkMetalMat);
   legB.position.set(x,3.7,.38);g.add(legB);
   const base=new THREE.Mesh(new THREE.BoxGeometry(1.2,.55,1.5),this.rockMats[1]);
   base.position.set(x,.28,0);g.add(base);
  }
  const beam=new THREE.Mesh(new THREE.BoxGeometry(30.2,1.45,.6),this.flagMat);
  beam.position.set(0,7,0);g.add(beam);
  const inner=new THREE.Mesh(new THREE.BoxGeometry(23,.82,.68),this.darkMetalMat);
  inner.position.set(0,7,0);g.add(inner);
  for(let i=-4;i<=4;i++){
   const chevron=new THREE.Mesh(new THREE.BoxGeometry(.95,.48,.74),i%2===0?this.markerMat:this.lipMat);
   chevron.position.set(i*2.3,7,0);g.add(chevron);
  }
  return g;
 }

 makeCanopyTent(colorIndex){
  const g=new THREE.Group();
  const roofMat=this.tentMats[colorIndex%this.tentMats.length];
  for(const lx of [-1.8,1.8]){
   for(const lz of [-1.8,1.8]){
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2.5,6),this.metalMat);
    leg.position.set(lx,1.25,lz);g.add(leg);
   }
  }
  const skirt=new THREE.Mesh(new THREE.BoxGeometry(4.1,.45,4.1),roofMat);
  skirt.position.y=2.45;g.add(skirt);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(2.95,1.35,4),roofMat);
  roof.rotation.y=Math.PI/4;roof.position.y=3.32;g.add(roof);
  const table=new THREE.Mesh(new THREE.BoxGeometry(2.1,.75,.9),this.rampWoodMat);
  table.position.set(0,.38,-.4);g.add(table);
  const crate=new THREE.Mesh(new THREE.BoxGeometry(.7,.65,.7),this.flagMat);
  crate.position.set(1.1,.33,.9);g.add(crate);
  return g;
 }

 makeHayBaleStack(){
  const g=new THREE.Group();
  const b1=new THREE.Mesh(new THREE.BoxGeometry(1.4,.75,.85),this.hayMat);b1.position.set(-.35,.38,0);g.add(b1);
  const b2=new THREE.Mesh(new THREE.BoxGeometry(1.4,.75,.85),this.hayMat);b2.position.set(.45,.38,.78);b2.rotation.y=.18;g.add(b2);
  const b3=new THREE.Mesh(new THREE.BoxGeometry(1.3,.7,.8),this.hayMat);b3.position.set(.05,1.08,.35);b3.rotation.y=-.12;g.add(b3);
  return g;
 }

 makeTireStack(){
  const g=new THREE.Group();
  for(const [tx,tz,count] of [[0,0,3],[.95,.2,2]]){
   for(let i=0;i<count;i++){
    const tire=new THREE.Mesh(new THREE.TorusGeometry(.36,.15,7,12),i===count-1?this.flagMat:this.tireMat);
    tire.rotation.x=Math.PI/2;tire.position.set(tx,.16+i*.28,tz);g.add(tire);
   }
  }
  return g;
 }

 makeLightTower(){
  const g=new THREE.Group();
  const base=new THREE.Mesh(new THREE.BoxGeometry(1.1,.7,1.1),this.darkMetalMat);base.position.y=.35;g.add(base);
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.11,.19,9.6,6),this.metalMat);mast.position.y=5;g.add(mast);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(2.3,.2,.22),this.darkMetalMat);bar.position.set(0,9.7,0);g.add(bar);
  for(const lx of [-.75,0,.75]){
   const lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.3,.25),this.markerMat);
   lamp.position.set(lx,9.85,.15);lamp.rotation.x=.35;g.add(lamp);
  }
  return g;
 }

 makeMesa(seed){
  const g=new THREE.Group();
  for(let i=0;i<3;i++){
   const rBottom=(14-i*3)*(.85+hash(seed,i+1)*.3);
   const rTop=rBottom*(.78-.04*i);
   const h=5.5+hash(seed,i+10)*4.2;
   const slab=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,h,7),this.mesaMats[(seed+i)%this.mesaMats.length]);
   slab.position.y=i*4.8+h*.5;
   slab.rotation.y=hash(seed,i+20)*Math.PI;
   g.add(slab);
  }
  return g;
 }

 makeTrackSign(){
  const g=new THREE.Group();
  for(const x of [-.85,.85]){
   const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,1.9,6),this.trunkMat);
   post.position.set(x,.95,0);g.add(post);
  }
  const back=new THREE.Mesh(new THREE.BoxGeometry(2.1,.88,.16),this.darkMetalMat);back.position.set(0,1.76,0);g.add(back);
  const face=new THREE.Mesh(new THREE.BoxGeometry(1.92,.68,.04),this.flagMat);face.position.set(0,1.76,.1);g.add(face);
  for(let i=0;i<4;i++){
   const stripe=new THREE.Mesh(new THREE.BoxGeometry(.16,.46,.03),this.lipMat);
   stripe.position.set(-.6+i*.4,1.76,.13);stripe.rotation.z=(i%2?-.26:.26);g.add(stripe);
  }
  return g;
 }

 makeFence(length){
  const g=new THREE.Group();
  for(let z=-length/2;z<=length/2;z+=4){
   const post=new THREE.Mesh(new THREE.BoxGeometry(.14,.95,.14),this.trunkMat);
   post.position.set(0,.47,z);g.add(post);
  }
  for(const y of [.34,.74]){
   const rail=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,length),this.trunkMat);
   rail.position.set(0,y,0);g.add(rail);
  }
  return g;
 }

 makeCactus(){
  const cactus=new THREE.Group();
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.13,.18,2.1,6),this.cactusMat);stem.position.y=1.05;cactus.add(stem);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.13,6,5),this.cactusMat);cap.position.y=2.1;cactus.add(cap);
  const armA=new THREE.Mesh(new THREE.CylinderGeometry(.085,.11,.78,6),this.cactusMat);armA.position.set(.26,.95,0);armA.rotation.z=-.85;cactus.add(armA);
  const armAUp=new THREE.Mesh(new THREE.CylinderGeometry(.08,.09,.55,6),this.cactusMat);armAUp.position.set(.52,1.35,0);cactus.add(armAUp);
  const armB=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,.62,6),this.cactusMat);armB.position.set(-.24,1.2,0);armB.rotation.z=.85;cactus.add(armB);
  const armBUp=new THREE.Mesh(new THREE.CylinderGeometry(.075,.085,.45,6),this.cactusMat);armBUp.position.set(-.45,1.52,0);cactus.add(armBUp);
  return cactus;
 }

 makeShrub(seed){
  const g=new THREE.Group();
  for(let i=0;i<3;i++){
   const b=new THREE.Mesh(new THREE.DodecahedronGeometry(.38+hash(seed,i)*.22,0),i===0?this.shrubMat:this.treeMats[2]);
   b.position.set((hash(seed,i+5)-.5)*.45,.26,(hash(seed,i+9)-.5)*.45);
   b.scale.set(1.1,.75,1.1);
   g.add(b);
  }
  return g;
 }

 makeRamp(r,index){
  const g=new THREE.Group();
  const upEnd=r.kind==='tabletop'?.38:.68;
  const downStart=r.kind==='tabletop'?.72:.86;
  const shape=new THREE.Shape();
  shape.moveTo(-r.length/2,0);
  shape.lineTo(-r.length/2+r.length*upEnd,r.height);
  shape.lineTo(-r.length/2+r.length*downStart,r.height);
  shape.lineTo(r.length/2,0);
  shape.closePath();
  const geom=new THREE.ExtrudeGeometry(shape,{depth:r.width,bevelEnabled:false});
  geom.rotateY(Math.PI/2);
  geom.translate(-r.width/2,0,0);
  const m=new THREE.Mesh(geom,this.rampMat);
  const baseY=this.baseHeight(r.x,r.z),localZ=r.z-index*CHUNK;
  m.position.set(r.x,baseY,localZ);
  g.add(m);
  for(const side of [-1,1]){
   const rail=new THREE.Mesh(new THREE.BoxGeometry(.2,r.height*.55,r.length*.72),this.rampWoodMat);
   rail.position.set(r.x+side*(r.width/2+.08),baseY+r.height*.28,localZ);
   g.add(rail);
  }
  const edge=new THREE.Mesh(new THREE.BoxGeometry(r.width+.24,.18,.42),this.lipMat);
  edge.position.set(r.x,baseY+r.height+.02,localZ-r.length*(downStart-.5));
  g.add(edge);
  return g;
 }

 makeRockCluster(seed=0){
  const g=new THREE.Group();
  const count=2+Math.floor(hash(seed,4)*3);
  for(let i=0;i<count;i++){
   const rad=.6+hash(seed,i+10)*.85;
   const m=new THREE.Mesh(new THREE.DodecahedronGeometry(rad,0),this.rockMats[(seed+i)%this.rockMats.length]);
   m.position.set((hash(seed,i+20)-.5)*1.4,rad*.45,(hash(seed,i+30)-.5)*1.4);
   m.scale.set(1.2,.75+hash(seed,i+40)*.45,1);
   m.rotation.set(hash(seed,i+50)*2,hash(seed,i+60)*Math.PI,hash(seed,i+70)*2);
   g.add(m);
  }
  return g;
 }

 makeTree(pine,seed=0){
  const g=new THREE.Group();
  const trunkH=pine?2.2:2.5;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.11,.22,trunkH,6),this.trunkMat);
  trunk.position.y=trunkH*.5;
  trunk.rotation.z=(hash(seed,1)-.5)*.12;
  g.add(trunk);
  const foliage=this.treeMats[Math.abs(seed)%this.treeMats.length];
  if(pine){
   for(let i=0;i<4;i++){
    const c=new THREE.Mesh(new THREE.ConeGeometry(1.4-i*.26,1.75,6),i%2===0?foliage:this.treeMats[(Math.abs(seed)+1)%this.treeMats.length]);
    c.position.y=1.8+i*.82;c.rotation.y=i*.5;g.add(c);
   }
  }else{
   for(let i=0;i<3;i++){
    const crown=new THREE.Mesh(new THREE.DodecahedronGeometry(1.1-i*.14,0),foliage);
    crown.position.set((i-1)*.58,2.45+(i===1?.35:0),(hash(seed,i+5)-.5)*.45);
    crown.scale.set(1.25,.72,1.15);
    g.add(crown);
   }
  }
  return g;
 }

 dispose(){
  for(const g of this.chunks.values()){
   this.scene.remove(g);
   g.traverse(o=>{if(o.geometry)o.geometry.dispose();});
  }
  this.chunks.clear();
 }
}
