const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class RiderPhysics{
  constructor(terrain){this.terrain=terrain;this.reset();}
  reset(){this.x=0;this.y=this.terrain.heightAt(0,0)+.52;this.z=0;this.speed=0;this.heading=0;this.vy=0;this.grounded=true;this.crashed=false;this.pitch=0;this.roll=0;this.airPitch=0;this.airYaw=0;this.distance=0;this.jumpBuffer=0;this.justLaunched=false;this.previousGround=this.y-.52;}
  jump(charge=0){if(this.grounded&&!this.crashed){this.vy=7.4+Math.min(1,charge)*4.8;this.grounded=false;this.jumpBuffer=0;this.justLaunched=true;return true;}this.jumpBuffer=Math.max(this.jumpBuffer,.15);return false;}
  step(dt,input){if(this.crashed)return{landed:false,crashed:true,takeoff:false};let takeoff=this.justLaunched;this.justLaunched=false;const wasGrounded=this.grounded;const prevGround=this.terrain.heightAt(this.x,this.z);
    this.speed+=((input.accelerate?17:0)-(input.brake?25:0)-(this.speed>0?2.1:0))*dt;this.speed=clamp(this.speed,-2,39);
    const turn=(input.left?-1:0)+(input.right?1:0);const steerFactor=wasGrounded?1:.48;this.heading+=turn*dt*(wasGrounded?1.45:.82)*steerFactor*Math.min(1,Math.abs(this.speed)/5);
    this.x+=Math.sin(this.heading)*this.speed*dt;this.z-=Math.cos(this.heading)*this.speed*dt;this.distance+=Math.max(0,this.speed)*dt;
    const ground=this.terrain.heightAt(this.x,this.z);let landed=false,crashed=false;
    if(wasGrounded&&ground<prevGround-.10&&this.speed>5){this.y=prevGround+.52;this.vy=Math.max(1.1,(prevGround-ground)*5);this.grounded=false;takeoff=true;}
    if(!this.grounded){this.vy-=18*dt;this.y+=this.vy*dt;this.airPitch+=(input.flipForward?-1:input.flipBack?1:0)*6.8*dt;this.airYaw+=turn*5.2*dt;this.pitch=this.airPitch;this.roll+=(input.whip?-1:0)*2.4*dt;this.roll+=(input.whip?0:-this.roll)*dt*1.8;
      const wheelBottom=this.y-.52;if(wheelBottom<=ground&&this.vy<=0){this.y=ground+.52;this.vy=0;this.grounded=true;landed=true;const unsafe=Math.abs(this.airPitch%(Math.PI*2))>1.05||Math.abs(this.roll)>1.05||Math.abs(this.airYaw%(Math.PI*2))>1.4;if(unsafe){this.crashed=true;crashed=true;}else{this.pitch=0;this.roll=0;this.airPitch=0;this.airYaw=0;}}
    } else {this.y=ground+.52;this.vy=0;this.airPitch=0;this.airYaw=0;this.pitch+=(0-this.pitch)*Math.min(1,dt*8);this.roll+=(turn*.22-this.roll)*Math.min(1,dt*7);}
    if(this.jumpBuffer>0&&this.grounded){this.jump();}
    return{landed,crashed,airborne:!this.grounded,wasGrounded,takeoff};
  }
}
