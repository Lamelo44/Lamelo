import * as THREE from 'three';
export const CHUNK=135,WIDTH=140,TRACK_HALF=13.5;
const fract=x=>x-Math.floor(x),hash=(a,b=0)=>fract(Math.sin(a*127.1+b*311.7)*43758.5453),smooth=t=>t*t*(3-2*t);

export class InfiniteTerrain{
 constructor(scene){
  this.scene=scene;this.chunks=new Map();this.lastIndex=null;
  this.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96,flatShading:true});
  this.dirtJumpMat=new THREE.MeshStandardMaterial({color:0x966e49,roughness:.95,flatShading:true});
  this.dirtTopMat=new THREE.MeshStandardMaterial({color:0xb28c61,roughness:.92,flatShading:true});
  this.rockMats=[
   new THREE.MeshStandardMaterial({color:0x867460,roughness:.97,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x6d6154,roughness:.98,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0xa17f5e,roughness:.95,flatShading:true})
  ];
  this.mossMat=new THREE.MeshStandardMaterial({color:0x4f6d43,roughness:.96,flatShading:true});
  this.treeMats=[
   new THREE.MeshStandardMaterial({color:0x274c3e,roughness:.92,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x36624a,roughness:.92,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x4b7044,roughness:.94,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x637d47,roughness:.94,flatShading:true})
  ];
  this.trunkMat=new THREE.MeshStandardMaterial({color:0x5d4533,roughness:1,flatShading:true});
  this.birchMat=new THREE.MeshStandardMaterial({color:0xd4cec0,roughness:.92,flatShading:true});
  this.shrubMat=new THREE.MeshStandardMaterial({color:0x5c6f42,roughness:.96,flatShading:true});
  this.flowerMat=new THREE.MeshStandardMaterial({color:0xe2c46d,roughness:.85,flatShading:true});
  this.cactusMat=new THREE.MeshStandardMaterial({color:0x4b7a54,roughness:.9,flatShading:true});
  this.mesaMats=[
   new THREE.MeshStandardMaterial({color:0x9b7556,roughness:.97,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0x7e614b,roughness:.98,flatShading:true}),
   new THREE.MeshStandardMaterial({color:0xb18a66,roughness:.95,flatShading:true})
  ];
  this.mountainMat=new THREE.MeshStandardMaterial({color:0x6d7c78,roughness:.98,flatShading:true});
 }

 // Sweeping natural backcountry trail curves
 trackCenterX(z){
  return 18*Math.sin(z*.0082)+9*Math.sin(z*.019);
 }

 trackSlopeX(z){
  return 18*.0082*Math.cos(z*.0082)+9*.019*Math.cos(z*.019);
 }

 trackHeading(z){
  return Math.atan(this.trackSlopeX(z));
 }

 trackCurvature(z){
  return -18*.0082*.0082*Math.sin(z*.0082)-9*.019*.019*Math.sin(z*.019);
 }

 baseHeight(x,z){
  const cx=this.trackCenterX(z);
  const dx=x-cx,absX=Math.abs(dx);
  const hills=.45*Math.sin(z*.016)+.24*Math.sin(dx*.085+z*.025)+.11*Math.cos(dx*.26-z*.048);
  // Subtle natural banking on outer curves
  const curv=this.trackCurvature(z);
  const bank=absX<TRACK_HALF+2?Math.max(0,-Math.sign(curv)*dx)*Math.min(1,Math.abs(curv)*150)*.14:0;
  // Soft natural trail embankments
  const berm=absX>12.4&&absX<18?Math.sin(((absX-12.4)/5.6)*Math.PI)*.68:0;
  // Wild rolling valleys & canyon hillsides beyond the trail
  const outer=absX>17.5?Math.min(9.5,(absX-17.5)*.19)*(.6+.4*Math.sin(z*.032+dx*.055)):0;
  return hills+bank+berm+outer;
 }

 // Evenly spaced natural freeride jumps: exactly every 45m (3 per 135m chunk), alternating lanes
 ramps(index){
  const center=index*CHUNK;
  const lanes=[-4.2,0,4.2];
  return [0,1,2].map(n=>{
   const z=center+(n-1)*45;
   const cx=this.trackCenterX(z);
   const laneIdx=((Math.abs(index)*2+n)%3);
   const kind=n===1?'tabletop':'kicker';
   return{
    z,
    x:cx+lanes[laneIdx],
    width:kind==='tabletop'?5.8:4.8,
    length:kind==='tabletop'?20:14.5,
    height:kind==='tabletop'?2.45:2.95+(hash(index,n+4)-.5)*.5,
    kind
   };
  });
 }

 rampHeight(x,z){
  const index=Math.floor(z/CHUNK);let h=0;
  for(let i=index-1;i<=index+1;i++){
   for(const r of this.ramps(i)){
    const dx=Math.abs(x-r.x),t=(r.z+r.length/2-z)/r.length;
    if(dx<r.width/2&&t>0&&t<1){
     const edgeSoft=1-smooth(Math.max(0,(dx-r.width*.34)/(r.width*.16)));
     const upEnd=r.kind==='tabletop'?.38:.68;
     const downStart=r.kind==='tabletop'?.72:.86;
     const rise=smooth(Math.min(1,t/upEnd));
     const fall=t>downStart?1-smooth((t-downStart)/(1-downStart)):1;
     h=Math.max(h,r.height*rise*fall*(.35+.65*edgeSoft));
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
  const nx=54,nz=72;
  // Wild nature biome palettes: alpine pine meadow, red-rock forest canyon, golden steppe
  const palettes=[
   [0x9e7d54,0x4f6d46,0xb89b6e,0x82623f],
   [0x987051,0x586949,0xc18f66,0x7c553b],
   [0x948058,0x556c44,0xc2a773,0x7d6342]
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
    if(absX<TRACK_HALF-1){
     const rut=Math.abs(absX-3.2)<1.1||Math.abs(absX-8.2)<.8;
     col=rut?cRut:(hash(Math.floor(x*1.1),Math.floor(z*.9))>.68?cSand:cDirt);
    }else if(absX<TRACK_HALF+2.5){
     col=hash(Math.floor(x*1.2),Math.floor(z*1.1))>.45?cGrass:cRut;
    }else{
     col=hash(Math.floor(x*.65),Math.floor(z*.65))>.76?cSand:hash(Math.floor(x*.5),Math.floor(z*.6))>.22?cGrass:cDirt;
    }
    const shade=.86+hash(ix+index*37,iz)*.24;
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

  // Natural dirt jumps with subtle stone cairn edge markers (no race flags/rails)
  const chunkStart=index*CHUNK-CHUNK/2,chunkEnd=index*CHUNK+CHUNK/2;
  for(let source=index-1;source<=index+1;source++){
   for(const r of this.ramps(source)){
    if(r.z+r.length/2>chunkStart&&r.z-r.length/2<chunkEnd)root.add(this.makeNaturalJump(r,index));
   }
  }

  // Occasional natural sandstone arch spanning high over the backcountry trail
  if(Math.abs(index)%2===1){
   const archZ=index*CHUNK-20;
   const arch=this.makeNaturalStoneArch(index);
   const acx=this.trackCenterX(archZ);
   arch.position.set(acx,this.baseHeight(acx,archZ)-.4,archZ-index*CHUNK);
   arch.rotation.y=this.trackHeading(archZ);
   root.add(arch);
  }

  // Dense wild forest & canyon rock formations
  for(let n=0;n<64;n++){
   const z=index*CHUNK+(hash(index,n+40)-.5)*CHUNK;
   const side=hash(index,n+90)>.5?1:-1;
   const x=this.trackCenterX(z)+side*(15.2+hash(index,n+70)*48);
   const roll=hash(index,n+130);
   let item;
   if(roll>.36){
    const treeType=hash(index,n+160);
    item=this.makeTree(treeType>.42?'pine':treeType>.2?'broad':'birch',index*100+n);
   }else{
    item=this.makeRockCluster(index*100+n);
   }
   item.position.set(x,this.heightAt(x,z),z-index*CHUNK);
   item.rotation.y=hash(index,n+180)*Math.PI*2;
   item.scale.setScalar(.75+hash(index,n+200)*1.35);
   root.add(item);
  }

  // Fallen logs & weathered stumps along the natural trailside
  for(let n=0;n<10;n++){
   const side=n%2===0?1:-1;
   const z=index*CHUNK+(hash(index,n+650)-.5)*(CHUNK-14);
   const x=this.trackCenterX(z)+side*(14.4+hash(index,n+660)*4.5);
   const wood=hash(index,n+670)>.4?this.makeFallenLog(index*30+n):this.makeStump();
   wood.position.set(x,this.baseHeight(x,z),z-index*CHUNK);
   wood.rotation.y=hash(index,n+680)*Math.PI;
   root.add(wood);
  }

  // Distant layered mesas & wild mountain ridges
  for(let n=0;n<9;n++){
   const z=index*CHUNK+(hash(index,n+400)-.5)*CHUNK;
   const side=n%2===0?1:-1;
   const x=this.trackCenterX(z)+side*(42+hash(index,n+500)*26);
   const landmark=n%3===0?this.makeMountainPeak(index*25+n):this.makeMesa(index*20+n);
   landmark.position.set(x,this.baseHeight(x,z)-1.2,z-index*CHUNK);
   root.add(landmark);
  }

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

 addDetailLayer(root,index){
  for(let n=0;n<46;n++){
   const z=index*CHUNK+(hash(index,n+710)-.5)*CHUNK;
   const side=hash(index,n+730)>.5?1:-1;
   const x=this.trackCenterX(z)+side*(14.2+hash(index,n+750)*44);
   const plant=hash(index,n+770)>.74?this.makeCactus():this.makeShrub(index*50+n);
   plant.position.set(x,this.heightAt(x,z),z-index*CHUNK);
   plant.rotation.y=hash(index,n+790)*Math.PI*2;
   plant.scale.setScalar(.8+hash(index,n+810)*.85);
   root.add(plant);
  }
  this.addGroundCover(root,index);
 }

 addGroundCover(root,index){
  const dummy=new THREE.Object3D();
  const grass=new THREE.InstancedMesh(new THREE.ConeGeometry(.18,.5,5),this.shrubMat,180);
  for(let i=0;i<180;i++){
   const side=hash(index,i+1100)>.5?1:-1;
   const z=index*CHUNK+(hash(index,i+1300)-.5)*CHUNK;
   const x=this.trackCenterX(z)+side*(13.8+hash(index,i+1200)*46);
   const size=.65+hash(index,i+1400)*1.15;
   dummy.position.set(x,this.heightAt(x,z)+.22*size,z-index*CHUNK);
   dummy.rotation.set(0,hash(index,i+1500)*Math.PI,0);
   dummy.scale.set(size*.9,size,size*.9);
   dummy.updateMatrix();
   grass.setMatrixAt(i,dummy.matrix);
  }
  grass.instanceMatrix.needsUpdate=true;grass.castShadow=false;grass.receiveShadow=false;grass.computeBoundingSphere();root.add(grass);

  const flowers=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.14,0),this.flowerMat,60);
  for(let i=0;i<60;i++){
   const side=hash(index,i+2300)>.5?1:-1;
   const z=index*CHUNK+(hash(index,i+2400)-.5)*CHUNK;
   const x=this.trackCenterX(z)+side*(14.2+hash(index,i+2500)*32);
   const size=.7+hash(index,i+2600)*.7;
   dummy.position.set(x,this.heightAt(x,z)+.28*size,z-index*CHUNK);
   dummy.rotation.set(0,hash(index,i+2700)*Math.PI,0);
   dummy.scale.setScalar(size);
   dummy.updateMatrix();
   flowers.setMatrixAt(i,dummy.matrix);
  }
  flowers.instanceMatrix.needsUpdate=true;flowers.castShadow=false;flowers.receiveShadow=false;flowers.computeBoundingSphere();root.add(flowers);

  const stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),this.rockMats[0],110);
  for(let i=0;i<110;i++){
   const side=hash(index,i+1600)>.5?1:-1;
   const z=index*CHUNK+(hash(index,i+1800)-.5)*CHUNK;
   const x=this.trackCenterX(z)+side*(13+hash(index,i+1700)*46);
   const size=.12+hash(index,i+1900)*.3;
   dummy.position.set(x,this.heightAt(x,z)+size*.4,z-index*CHUNK);
   dummy.rotation.set(hash(index,i+2000),hash(index,i+2100)*Math.PI,hash(index,i+2200));
   dummy.scale.set(size*1.4,size*.7,size);
   dummy.updateMatrix();
   stones.setMatrixAt(i,dummy.matrix);
  }
  stones.instanceMatrix.needsUpdate=true;stones.castShadow=false;stones.receiveShadow=false;stones.computeBoundingSphere();root.add(stones);
 }

 makeNaturalJump(r,index){
  const g=new THREE.Group();
  const baseY=this.baseHeight(r.x,r.z),localZ=r.z-index*CHUNK;
  // Natural earthen mound skirt + small flanking boulders (blends right into the dirt trail)
  const upEnd=r.kind==='tabletop'?.38:.68;
  const downStart=r.kind==='tabletop'?.72:.86;
  const shape=new THREE.Shape();
  shape.moveTo(-r.length/2,0);
  shape.lineTo(-r.length/2+r.length*upEnd,r.height);
  shape.lineTo(-r.length/2+r.length*downStart,r.height);
  shape.lineTo(r.length/2,0);
  shape.closePath();
  const geom=new THREE.ExtrudeGeometry(shape,{depth:r.width*.88,bevelEnabled:true,bevelThickness:.35,bevelSize:.3,bevelSegments:2});
  geom.rotateY(Math.PI/2);
  geom.translate(-r.width*.44,0,0);
  const mound=new THREE.Mesh(geom,this.dirtJumpMat);
  mound.position.set(r.x,baseY-.08,localZ);
  g.add(mound);

  // Subtle lighter packed-dirt crest + small natural stone cairns on the sides
  const crest=new THREE.Mesh(new THREE.BoxGeometry(r.width*.72,.12,.55),this.dirtTopMat);
  crest.position.set(r.x,baseY+r.height-.02,localZ-r.length*(downStart-.5));
  g.add(crest);
  for(const side of [-1,1]){
   const rockA=new THREE.Mesh(new THREE.DodecahedronGeometry(.42,0),this.rockMats[side>0?0:1]);
   rockA.position.set(r.x+side*(r.width/2+.35),baseY+.22,localZ+r.length*.28);
   rockA.scale.set(1.2,.75,1.1);g.add(rockA);
   const rockB=new THREE.Mesh(new THREE.DodecahedronGeometry(.26,0),this.rockMats[2]);
   rockB.position.set(r.x+side*(r.width/2+.42),baseY+.56,localZ+r.length*.26);
   g.add(rockB);
  }
  return g;
 }

 makeNaturalStoneArch(seed){
  const g=new THREE.Group();
  const matA=this.mesaMats[Math.abs(seed)%this.mesaMats.length];
  const matB=this.mesaMats[(Math.abs(seed)+1)%this.mesaMats.length];
  for(const side of [-1,1]){
   const pillar=new THREE.Mesh(new THREE.CylinderGeometry(2.2,3.6,10.5,7),matA);
   pillar.position.set(side*16.2,5.2,0);
   pillar.rotation.z=side*.12;g.add(pillar);
  }
  for(let i=-2;i<=2;i++){
   const span=new THREE.Mesh(new THREE.DodecahedronGeometry(3.3-Math.abs(i)*.25,0),i%2===0?matA:matB);
   span.position.set(i*6.8,10.2-Math.abs(i)*.35,(i%2)*.4);
   span.scale.set(2.4,.62,1.05);g.add(span);
  }
  return g;
 }

 makeFallenLog(seed){
  const g=new THREE.Group();
  const len=2.6+hash(seed,1)*2.2;
  const log=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,len,7),this.trunkMat);
  log.rotation.z=Math.PI/2;log.position.y=.24;g.add(log);
  const moss=new THREE.Mesh(new THREE.DodecahedronGeometry(.28,0),this.mossMat);
  moss.position.set(.3,.42,.08);moss.scale.set(1.8,.55,.9);g.add(moss);
  return g;
 }

 makeStump(){
  const g=new THREE.Group();
  const s=new THREE.Mesh(new THREE.CylinderGeometry(.32,.44,.75,7),this.trunkMat);
  s.position.y=.38;g.add(s);
  const m=new THREE.Mesh(new THREE.DodecahedronGeometry(.24,0),this.mossMat);
  m.position.set(.26,.16,.2);m.scale.set(1.1,.6,1);g.add(m);
  return g;
 }

 makeMesa(seed){
  const g=new THREE.Group();
  for(let i=0;i<3;i++){
   const rBottom=(15-i*3.2)*(.85+hash(seed,i+1)*.3);
   const rTop=rBottom*(.78-.04*i);
   const h=5.8+hash(seed,i+10)*4.4;
   const slab=new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,h,7),this.mesaMats[(seed+i)%this.mesaMats.length]);
   slab.position.y=i*5+h*.5;
   slab.rotation.y=hash(seed,i+20)*Math.PI;
   g.add(slab);
  }
  return g;
 }

 makeMountainPeak(seed){
  const g=new THREE.Group();
  const h=18+hash(seed,1)*16,r=14+hash(seed,2)*10;
  const main=new THREE.Mesh(new THREE.ConeGeometry(r,h,6),this.mountainMat);
  main.position.y=h*.5;main.rotation.y=hash(seed,3)*Math.PI;g.add(main);
  const side=new THREE.Mesh(new THREE.ConeGeometry(r*.68,h*.66,6),this.rockMats[1]);
  side.position.set(r*.45,h*.33,r*.2);g.add(side);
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
   const b=new THREE.Mesh(new THREE.DodecahedronGeometry(.4+hash(seed,i)*.24,0),i===0?this.shrubMat:this.treeMats[2]);
   b.position.set((hash(seed,i+5)-.5)*.48,.28,(hash(seed,i+9)-.5)*.48);
   b.scale.set(1.15,.75,1.15);
   g.add(b);
  }
  return g;
 }

 makeRockCluster(seed=0){
  const g=new THREE.Group();
  const count=2+Math.floor(hash(seed,4)*3);
  for(let i=0;i<count;i++){
   const rad=.65+hash(seed,i+10)*.9;
   const m=new THREE.Mesh(new THREE.DodecahedronGeometry(rad,0),this.rockMats[(seed+i)%this.rockMats.length]);
   m.position.set((hash(seed,i+20)-.5)*1.5,rad*.45,(hash(seed,i+30)-.5)*1.5);
   m.scale.set(1.22,.74+hash(seed,i+40)*.48,1);
   m.rotation.set(hash(seed,i+50)*2,hash(seed,i+60)*Math.PI,hash(seed,i+70)*2);
   g.add(m);
  }
  if(hash(seed,80)>.5){
   const moss=new THREE.Mesh(new THREE.DodecahedronGeometry(.45,0),this.mossMat);
   moss.position.set(.2,.68,.1);moss.scale.set(1.4,.4,1.2);g.add(moss);
  }
  return g;
 }

 makeTree(kind,seed=0){
  const g=new THREE.Group();
  const trunkH=kind==='pine'?2.4:kind==='birch'?3.1:2.6;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.11,.23,trunkH,6),kind==='birch'?this.birchMat:this.trunkMat);
  trunk.position.y=trunkH*.5;
  trunk.rotation.z=(hash(seed,1)-.5)*.14;
  g.add(trunk);
  const foliage=this.treeMats[Math.abs(seed)%this.treeMats.length];
  if(kind==='pine'){
   for(let i=0;i<4;i++){
    const c=new THREE.Mesh(new THREE.ConeGeometry(1.5-i*.28,1.85,6),i%2===0?foliage:this.treeMats[(Math.abs(seed)+1)%this.treeMats.length]);
    c.position.y=1.9+i*.86;c.rotation.y=i*.5;g.add(c);
   }
  }else if(kind==='birch'){
   for(let i=0;i<3;i++){
    const crown=new THREE.Mesh(new THREE.DodecahedronGeometry(.95-i*.1,0),this.treeMats[3]);
    crown.position.set((i-1)*.45,3.05+(i===1?.45:0),(hash(seed,i+5)-.5)*.4);
    crown.scale.set(1.1,.95,1.05);g.add(crown);
   }
  }else{
   for(let i=0;i<3;i++){
    const crown=new THREE.Mesh(new THREE.DodecahedronGeometry(1.15-i*.14,0),foliage);
    crown.position.set((i-1)*.62,2.5+(i===1?.38:0),(hash(seed,i+5)-.5)*.45);
    crown.scale.set(1.28,.72,1.18);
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
