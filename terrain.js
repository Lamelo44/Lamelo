import * as THREE from 'three';
export const CHUNK=120,WIDTH=68;
const fract=x=>x-Math.floor(x),hash=(a,b=0)=>fract(Math.sin(a*127.1+b*311.7)*43758.5453),smooth=t=>t*t*(3-2*t);

export class InfiniteTerrain{
 constructor(scene){
  this.scene=scene;this.chunks=new Map();this.lastIndex=null;
  this.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,flatShading:true});
  this.rampMat=new THREE.MeshStandardMaterial({color:0x9b6039,roughness:.92,flatShading:true});
  this.rampWoodMat=new THREE.MeshStandardMaterial({color:0x5e412c,roughness:.95,flatShading:true});
  this.lipMat=new THREE.MeshStandardMaterial({color:0xf3c74d,roughness:.6,flatShading:true});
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

 baseHeight(x,z){
  const hills=.34*Math.sin(z*.022)+.22*Math.sin(x*.1+z*.032)+.11*Math.cos(x*.32-z*.06)+.07*Math.sin(z*.1+x*.05);
  const absX=Math.abs(x);
  // Subtle raised dirt berms framing the track corridor (|x| ~ 10.6..13)
  const berm=absX>9.6&&absX<14.2?Math.sin(((absX-9.6)/4.6)*Math.PI)*.42:0;
  // Rolling outer canyon banks beyond the track
  const outerBank=absX>14?Math.min(4.5,(absX-14)*.14)*(0.7+0.3*Math.sin(z*.045+x*.08)):0;
  return hills+berm+outerBank;
 }

 ramps(index){
  const center=index*CHUNK;
  return [0,1,2].map((_,n)=>{
   const lane=n===1?0:(hash(index,n+3)>.5?1:-1);
   return{
    z:center+24+n*34+(hash(index,n+8)-.5)*10,
    x:lane*(2.8+hash(index,n+2)*3.8),
    width:3.8+hash(index,n+7)*1.4,
    length:13+hash(index,n+5)*4.5,
    height:2.1+hash(index,n+4)*1.5,
    type:n
   };
  });
 }

 rampHeight(x,z){
  const index=Math.floor(z/CHUNK);let h=0;
  for(let i=index-1;i<=index+1;i++){
   for(const r of this.ramps(i)){
    const dx=Math.abs(x-r.x),t=(r.z+r.length/2-z)/r.length;
    if(dx<r.width/2&&t>0&&t<1){
     const rise=smooth(Math.min(1,t/.62));
     const fall=t>.84?1-smooth((t-.84)/.16):1;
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
  for(let i=current-3;i<=current+2;i++){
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
  const nx=42,nz=72;
  const palettes=[
   [0xa58359,0x64744e,0xc2a577,0x8a6443],
   [0x9a7558,0x5a6c59,0xc7956d,0x7f583f],
   [0x97845e,0x5d6e4c,0xc9b07d,0x836647]
  ];
  const palette=palettes[((Math.floor(index/3)%palettes.length)+palettes.length)%palettes.length];
  const cDirt=new THREE.Color(palette[0]),cGrass=new THREE.Color(palette[1]),cSand=new THREE.Color(palette[2]),cRut=new THREE.Color(palette[3]);

  for(let iz=0;iz<=nz;iz++){
   for(let ix=0;ix<=nx;ix++){
    const x=(ix/nx-.5)*WIDTH,z=index*CHUNK+(iz/nz-.5)*CHUNK,h=this.heightAt(x,z);
    pos.push(x,h,z-index*CHUNK);
    const absX=Math.abs(x);
    let col;
    if(absX<9.6){
     const rut=Math.abs(absX-2.8)<1.15||Math.abs(absX-6.8)<.8;
     col=rut?cRut:(hash(Math.floor(x*1.1),Math.floor(z*.9))>.68?cSand:cDirt);
    }else if(absX<12.4){
     col=cRut;
    }else{
     col=hash(Math.floor(x*.8),Math.floor(z*.8))>.72?cSand:hash(Math.floor(x*.6),Math.floor(z*.7))>.35?cGrass:cDirt;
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

  // Overhead FMX checkpoint arch once per chunk
  const archZ=index*CHUNK-18;
  const arch=this.makeTrackArch();
  arch.position.set(0,this.baseHeight(0,archZ),archZ-index*CHUNK);
  root.add(arch);

  // Richer trees and multi-boulder formations along both sides
  for(let n=0;n<38;n++){
   const z=index*CHUNK+(hash(index,n+40)-.5)*CHUNK;
   const side=hash(index,n+90)>.5?1:-1;
   const x=side*(12.4+hash(index,n+70)*19.5);
   const roll=hash(index,n+130);
   const item=roll>.46?this.makeTree(hash(index,n+160)>.35,index*100+n):this.makeRockCluster(index*100+n);
   item.position.set(x,this.heightAt(x,z),z-index*CHUNK);
   item.rotation.y=hash(index,n+180)*Math.PI*2;
   item.scale.setScalar(.72+hash(index,n+200)*1.15);
   root.add(item);
  }

  // Layered flat-topped canyon mesas in the background
  for(let n=0;n<6;n++){
   const z=index*CHUNK+(hash(index,n+400)-.5)*CHUNK;
   const side=n%2===0?1:-1;
   const x=side*(28+hash(index,n+500)*12);
   const mesa=this.makeMesa(index*20+n);
   mesa.position.set(x,this.baseHeight(x,z)-.5,z-index*CHUNK);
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
  // Spectator canopies / paddock tents
  for(let n=0;n<3;n++){
   const side=hash(index,n+610)>.5?1:-1;
   const z=index*CHUNK-42+n*38+(hash(index,n+620)-.5)*10;
   const x=side*(14.8+hash(index,n+630)*2.8);
   const tent=this.makeCanopyTent((Math.abs(index)+n)%this.tentMats.length);
   tent.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   tent.rotation.y=side>0?-Math.PI/2:Math.PI/2;
   root.add(tent);
  }

  // Hay bales and tire stacks hugging the track borders
  for(let n=0;n<10;n++){
   const side=n%2===0?1:-1;
   const z=index*CHUNK+(hash(index,n+650)-.5)*(CHUNK-10);
   const x=side*(10.8+hash(index,n+660)*1.1);
   const barrier=hash(index,n+670)>.45?this.makeHayBaleStack():this.makeTireStack();
   barrier.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   barrier.rotation.y=hash(index,n+680)*.5;
   root.add(barrier);
  }

  // Trackside fences, chevron signs, and tall floodlight towers
  for(let n=0;n<3;n++){
   const side=n%2===0?1:-1;
   const z=index*CHUNK-36+n*36;
   const x=side*11.2;
   const fence=this.makeFence(16);
   fence.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   root.add(fence);

   const sign=this.makeTrackSign();
   const sx=side*11.6,sz=z+12;
   sign.position.set(sx,this.baseHeight(sx,sz),sz-index*CHUNK);
   sign.rotation.y=side===1?-0.35:Math.PI+0.35;
   root.add(sign);
  }

  // Floodlight towers for vertical scale in isometric view
  for(let n=0;n<2;n++){
   const side=n===0?-1:1;
   const z=index*CHUNK+(n===0?-28:28);
   const x=side*15.5;
   const tower=this.makeLightTower();
   tower.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   tower.rotation.y=side>0?-Math.PI/2:Math.PI/2;
   root.add(tower);
  }
 }

 addDetailLayer(root,index){
  for(let n=0;n<34;n++){
   const z=index*CHUNK+(hash(index,n+710)-.5)*CHUNK;
   const side=hash(index,n+730)>.5?1:-1;
   const x=side*(11.4+hash(index,n+750)*20);
   const plant=hash(index,n+770)>.68?this.makeCactus():this.makeShrub(index*50+n);
   plant.position.set(x,this.heightAt(x,z),z-index*CHUNK);
   plant.rotation.y=hash(index,n+790)*Math.PI*2;
   plant.scale.setScalar(.8+hash(index,n+810)*.75);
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
  const grass=new THREE.InstancedMesh(new THREE.ConeGeometry(.16,.44,5),this.shrubMat,140);
  for(let i=0;i<140;i++){
   const side=hash(index,i+1100)>.5?1:-1;
   const x=side*(10.8+hash(index,i+1200)*21);
   const z=index*CHUNK+(hash(index,i+1300)-.5)*CHUNK;
   const size=.6+hash(index,i+1400)*1.05;
   dummy.position.set(x,this.heightAt(x,z)+.2*size,z-index*CHUNK);
   dummy.rotation.set(0,hash(index,i+1500)*Math.PI,0);
   dummy.scale.set(size*.85,size,size*.85);
   dummy.updateMatrix();
   grass.setMatrixAt(i,dummy.matrix);
  }
  grass.instanceMatrix.needsUpdate=true;grass.castShadow=false;grass.receiveShadow=false;grass.computeBoundingSphere();root.add(grass);

  const stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),this.rockMats[0],90);
  for(let i=0;i<90;i++){
   const side=hash(index,i+1600)>.5?1:-1;
   const x=side*(9.8+hash(index,i+1700)*22);
   const z=index*CHUNK+(hash(index,i+1800)-.5)*CHUNK;
   const size=.11+hash(index,i+1900)*.26;
   dummy.position.set(x,this.heightAt(x,z)+size*.4,z-index*CHUNK);
   dummy.rotation.set(hash(index,i+2000),hash(index,i+2100)*Math.PI,hash(index,i+2200));
   dummy.scale.set(size*1.4,size*.7,size);
   dummy.updateMatrix();
   stones.setMatrixAt(i,dummy.matrix);
  }
  stones.instanceMatrix.needsUpdate=true;stones.castShadow=false;stones.receiveShadow=false;stones.computeBoundingSphere();root.add(stones);
 }

 makeTrackArch(){
  const g=new THREE.Group();
  for(const side of [-1,1]){
   const x=side*11.4;
   const legA=new THREE.Mesh(new THREE.BoxGeometry(.35,6.8,.35),this.darkMetalMat);
   legA.position.set(x,3.4,-.35);g.add(legA);
   const legB=new THREE.Mesh(new THREE.BoxGeometry(.35,6.8,.35),this.darkMetalMat);
   legB.position.set(x,3.4,.35);g.add(legB);
   const base=new THREE.Mesh(new THREE.BoxGeometry(1.1,.5,1.4),this.rockMats[1]);
   base.position.set(x,.25,0);g.add(base);
  }
  const beam=new THREE.Mesh(new THREE.BoxGeometry(23.6,1.35,.55),this.flagMat);
  beam.position.set(0,6.4,0);g.add(beam);
  const inner=new THREE.Mesh(new THREE.BoxGeometry(18,.78,.62),this.darkMetalMat);
  inner.position.set(0,6.4,0);g.add(inner);
  for(let i=-3;i<=3;i++){
   const chevron=new THREE.Mesh(new THREE.BoxGeometry(.95,.46,.68),i%2===0?this.markerMat:this.lipMat);
   chevron.position.set(i*2.3,6.4,0);g.add(chevron);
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
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.11,.19,9.2,6),this.metalMat);mast.position.y=4.8;g.add(mast);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(2.2,.2,.22),this.darkMetalMat);bar.position.set(0,9.3,0);g.add(bar);
  for(const lx of [-.75,0,.75]){
   const lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.3,.25),this.markerMat);
   lamp.position.set(lx,9.45,.15);lamp.rotation.x=.35;g.add(lamp);
  }
  return g;
 }

 makeMesa(seed){
  const g=new THREE.Group();
  const layers=3;
  for(let i=0;i<layers;i++){
   const rBottom=(11-i*2.4)*(.85+hash(seed,i+1)*.3);
   const rTop=rBottom*(.78-.04*i);
   const h=3.8+hash(seed,i+10)*3.2;
   const slab=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,h,7),this.mesaMats[(seed+i)%this.mesaMats.length]);
   slab.position.y=i*3.4+h*.5;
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
  const shape=new THREE.Shape();
  shape.moveTo(-r.length/2,0);
  shape.lineTo(-r.length/2+r.length*.62,r.height);
  shape.lineTo(-r.length/2+r.length*.84,r.height);
  shape.lineTo(r.length/2,0);
  shape.closePath();
  const geom=new THREE.ExtrudeGeometry(shape,{depth:r.width,bevelEnabled:false});
  geom.rotateY(Math.PI/2);
  geom.translate(-r.width/2,0,0);
  const m=new THREE.Mesh(geom,this.rampMat);
  m.position.set(r.x,this.baseHeight(r.x,r.z),r.z-index*CHUNK);
  g.add(m);

  // Side timber trim + yellow takeoff lip
  const baseY=this.baseHeight(r.x,r.z),localZ=r.z-index*CHUNK;
  for(const side of [-1,1]){
   const rail=new THREE.Mesh(new THREE.BoxGeometry(.18,r.height*.55,r.length*.72),this.rampWoodMat);
   rail.position.set(r.x+side*(r.width/2+.08),baseY+r.height*.28,localZ);
   g.add(rail);
  }
  const edge=new THREE.Mesh(new THREE.BoxGeometry(r.width+.22,.16,.38),this.lipMat);
  edge.position.set(r.x,baseY+r.height+.02,localZ-r.length*.34);
  g.add(edge);
  return g;
 }

 makeRockCluster(seed=0){
  const g=new THREE.Group();
  const count=2+Math.floor(hash(seed,4)*3);
  for(let i=0;i<count;i++){
   const rad=.55+hash(seed,i+10)*.75;
   const m=new THREE.Mesh(new THREE.DodecahedronGeometry(rad,0),this.rockMats[(seed+i)%this.rockMats.length]);
   m.position.set((hash(seed,i+20)-.5)*1.3,rad*.45,(hash(seed,i+30)-.5)*1.3);
   m.scale.set(1.2,.75+hash(seed,i+40)*.45,1);
   m.rotation.set(hash(seed,i+50)*2,hash(seed,i+60)*Math.PI,hash(seed,i+70)*2);
   g.add(m);
  }
  return g;
 }

 makeTree(pine,seed=0){
  const g=new THREE.Group();
  const trunkH=pine?2.1:2.4;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.11,.22,trunkH,6),this.trunkMat);
  trunk.position.y=trunkH*.5;
  trunk.rotation.z=(hash(seed,1)-.5)*.12;
  g.add(trunk);
  const foliage=this.treeMats[Math.abs(seed)%this.treeMats.length];
  if(pine){
   for(let i=0;i<4;i++){
    const c=new THREE.Mesh(new THREE.ConeGeometry(1.35-i*.26,1.65,6),i%2===0?foliage:this.treeMats[(Math.abs(seed)+1)%this.treeMats.length]);
    c.position.y=1.75+i*.78;c.rotation.y=i*.5;g.add(c);
   }
  }else{
   for(let i=0;i<3;i++){
    const crown=new THREE.Mesh(new THREE.DodecahedronGeometry(1.05-i*.14,0),foliage);
    crown.position.set((i-1)*.55,2.35+(i===1?.35:0),(hash(seed,i+5)-.5)*.45);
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
