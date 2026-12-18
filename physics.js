const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

export class RiderPhysics{
  constructor(terrain){this.terrain=terrain;this.reset();}
  reset(){
    this.x=0;this.y=this.terrain.heightAt(0,0)+.52;this.z=0;
    this.speed=0;this.heading=0;this.vy=0;
    this.grounded=true;this.crashed=false;
    this.pitch=0;this.roll=0;this.groundPitch=0;
    this.airPitch=0;this.airYaw=0;this.airPitchRate=0;this.airYawRate=0;
    this.throttle=0;this.brake=0;this.steer=0;
    this.distance=0;this.jumpBuffer=0;this.justLaunched=false;
    this.previousGround=this.y-.52;
  }
  jump(charge=0){
    if(this.grounded&&!this.crashed){
      this.vy=Math.max(this.vy,0)+7.8+Math.min(1,charge)*5.2;
      this.grounded=false;this.jumpBuffer=0;this.justLaunched=true;
      return true;
    }
    this.jumpBuffer=Math.max(this.jumpBuffer,.16);
    return false;
  }
  slopeAt(x,z,heading){
    const fx=-Math.sin(heading),fz=-Math.cos(heading),step=.75;
    const hFront=this.terrain.heightAt(x+fx*step,z+fz*step);
    const hBack=this.terrain.heightAt(x-fx*step,z-fz*step);
    return Math.atan2(hFront-hBack,step*2);
  }
  step(dt,input){
    if(this.crashed)return{landed:false,crashed:true,takeoff:false,airborne:!this.grounded,wasGrounded:this.grounded};
    let takeoff=this.justLaunched;this.justLaunched=false;
    const wasGrounded=this.grounded;
    const prevGround=this.terrain.heightAt(this.x,this.z);
    const prevSlope=this.slopeAt(this.x,this.z,this.heading);

    // Smooth acceleration & braking (ArrowUp/Down also work on ground)
    const accel=Boolean(input.accelerate||(wasGrounded&&input.flipForward));
    const braking=Boolean(input.brake||(wasGrounded&&input.flipBack));
    this.throttle+=(Number(accel)-this.throttle)*Math.min(1,dt*10);
    this.brake+=(Number(braking)-this.brake)*Math.min(1,dt*14);
    const drag=this.speed>0?1.65:this.speed<0?-2.4:0;
    this.speed+=(this.throttle*20-this.brake*28-drag)*dt;
    this.speed=clamp(this.speed,-2,34);

    // Correct right-handed steering: left (+heading), right (-heading)
    const turn=(input.left?1:0)-(input.right?1:0);
    this.steer+=(turn-this.steer)*Math.min(1,dt*12);
    const speedFactor=clamp(Math.abs(this.speed)/3.2,0,1);
    if(wasGrounded){
      this.heading+=this.steer*dt*1.95*speedFactor;
      if(turn===0){
        this.heading*=Math.exp(-dt*1.45*speedFactor);
      }
      this.heading=clamp(this.heading,-.78,.78);
    }else{
      this.heading+=this.steer*dt*.32*speedFactor;
      this.heading=clamp(this.heading,-.82,.82);
    }

    // Forward vector matching Three.js rotation.y = heading with front at -Z
    const fwdX=-Math.sin(this.heading),fwdZ=-Math.cos(this.heading);
    this.x+=fwdX*this.speed*dt;
    this.z+=fwdZ*this.speed*dt;
    this.distance+=Math.max(0,this.speed)*dt;

    // Soft track corridor containment so the rider stays on the dirt track
    const trackLimit=10.4;
    if(Math.abs(this.x)>trackLimit){
      const sign=Math.sign(this.x);
      this.x=sign*trackLimit;
      if((sign>0&&this.heading<0)||(sign<0&&this.heading>0)){
        this.heading*=.55;
      }
    }

    const ground=this.terrain.heightAt(this.x,this.z);
    const slope=this.slopeAt(this.x,this.z,this.heading);
    let landed=false,crashed=false;

    // Natural launch when cresting a ramp at speed
    if(wasGrounded&&this.speed>6&&(ground<prevGround-.08||(prevSlope>.16&&slope<prevSlope-.14))){
      this.y=prevGround+.52;
      this.vy=Math.max(3.2,Math.sin(Math.max(0,prevSlope))*this.speed*1.12+(prevGround-ground)*6.5);
      this.grounded=false;takeoff=true;
      this.airPitch=clamp(prevSlope,-.35,.55);
      this.airPitchRate=0;this.airYawRate=0;
    }

    if(!this.grounded){
      this.vy-=17.5*dt;
      this.y+=this.vy*dt;

      // Snappy air flip & spin with clean damping on release
      const flipInput=(input.flipBack?1:0)-(input.flipForward?1:0);
      const targetPitchRate=flipInput*7.4;
      this.airPitchRate+=(targetPitchRate-this.airPitchRate)*Math.min(1,dt*(flipInput?12:14));
      this.airPitch+=this.airPitchRate*dt;

      const targetYawRate=turn*6.4;
      this.airYawRate+=(targetYawRate-this.airYawRate)*Math.min(1,dt*(turn?11:14));
      this.airYaw+=this.airYawRate*dt;

      const targetRoll=input.whip?-.48:this.steer*.16;
      this.roll+=(targetRoll-this.roll)*Math.min(1,dt*(input.whip?9:10));
      this.pitch=this.airPitch;

      const wheelBottom=this.y-.52;
      if(wheelBottom<=ground&&this.vy<=0){
        this.y=ground+.52;this.vy=0;this.grounded=true;landed=true;
        const pitchErr=Math.abs(wrapAngle(this.airPitch-slope));
        const yawErr=Math.abs(wrapAngle(this.airYaw));
        const unsafe=pitchErr>1.12||Math.abs(this.roll)>1.08||yawErr>1.35;
        if(unsafe){
          this.crashed=true;crashed=true;
        }else{
          this.pitch=slope;this.roll=0;
          this.airPitch=0;this.airYaw=0;this.airPitchRate=0;this.airYawRate=0;
        }
      }
    }else{
      this.y=ground+.52;this.vy=0;
      this.airPitch=0;this.airYaw=0;this.airPitchRate=0;this.airYawRate=0;
      this.groundPitch+=(slope-this.groundPitch)*Math.min(1,dt*14);
      this.pitch=this.groundPitch;
      // Positive rotation.z leans LEFT (-X), matching turn > 0
      const targetRoll=this.steer*speedFactor*.32;
      this.roll+=(targetRoll-this.roll)*Math.min(1,dt*10);
    }

    if(this.jumpBuffer>0){
      this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
      if(this.grounded)this.jump(0);
    }
    this.previousGround=ground;
    return{landed,crashed,airborne:!this.grounded,wasGrounded,takeoff};
  }
}
