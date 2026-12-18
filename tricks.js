export const TRICKS={
  nohander:{name:'NO HANDER',points:150,key:'A'},superman:{name:'SUPERMAN',points:400,key:'E'},heelclicker:{name:'HEEL CLICKER',points:250,key:'R'},cancan:{name:'CAN CAN',points:200,key:'F'},tsunami:{name:'TSUNAMI',points:600,key:'T'},whip:{name:'WHIP',points:350,key:'W'}
};
export class TrickBook{
  constructor(onPop){this.onPop=onPop;this.reset();}
  reset(){this.pending=0;this.names=[];this.flipCount=0;this.spinCount=0;this.airtime=0;this.maxHeight=0;this.committed=0;this._flipAwarded=0;this._spinAwarded=0;this._manual=new Set();}
  begin(){this.reset();}
  update(dt,airborne,height,rotation){if(!airborne)return;this.airtime+=dt;this.maxHeight=Math.max(this.maxHeight,height);const flips=Math.floor(Math.abs(rotation.pitch)/(Math.PI*2));const spins=Math.floor(Math.abs(rotation.yaw)/(Math.PI*2));
    while(this._flipAwarded<flips){this._flipAwarded++;this.flipCount++;const double=this._flipAwarded===2?'DOUBLE BACKFLIP':this._flipAwarded===3?'TRIPLE BACKFLIP':null;const name=double||((rotation.pitch<0)?'FRONTFLIP':'BACKFLIP');const pts=double?(this._flipAwarded===2?800:1800):(name==='FRONTFLIP'?350:300);this.add(name,pts);}
    while(this._spinAwarded<spins){this._spinAwarded++;this.spinCount++;this.add(this._spinAwarded===1?'360°':'720°',500);}
  }
  trigger(id){const trick=TRICKS[id];if(!trick||this._manual.has(id))return false;this._manual.add(id);this.add(trick.name,trick.points);return true;}
  add(name,points){this.pending+=points;this.names.push(name);this.onPop?.(name,points);}
  landing(perfect){if(!this.pending&&!this.airtime)return{points:0,names:[],airtime:0,perfect:false};const airBonus=Math.min(600,Math.round(this.airtime*70));const heightBonus=Math.min(800,Math.round(this.maxHeight*22));const perfectBonus=perfect?250:0;return{points:this.pending+airBonus+heightBonus+perfectBonus,names:[...new Set(this.names)],airtime:this.airtime,perfect};}
}
