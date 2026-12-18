const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));

export class RiderPhysics{
  constructor(terrain){this.terrain=terrain;this.reset();}
  reset(){
    this.z=0;
    this.x=this.terrain.trackCenterX?this.terrain.trackCenterX(0):0;
    this.y=this.terrain.heightAt(this.x,0)+.52;
    this.speed=0;
    this.heading=this.terrain.trackHeading?this.terrain.trackHeading(0):0;
    this.vy=0;
    this.grounded=true;this.crashed=false;
    this.pitch=0;this.roll=0;this.groundPitch=0;
    this.airPitch=0;this.airYaw=0;this.airPitchRate=0;this.airYawRate=0;
    this.throttle=0;this.brake=0;this.steer=0;
    this.boostTimer=0;
    this.distance=0;this.jumpBuffer=0;this.justLaunched=false;
    this.previousGround=this.y-.52;
  }
  triggerBoost(){
    this.boostTimer=1.45;
    this.speed=Math.max(this.speed+13,34);
  }
  jump(charge=0){
    if(this.grounded&&!this.crashed){
      this.vy=Math.max(this.vy,0)+9.2+Math.min(1,charge)*5.6;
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

    if(this.boostTimer>0)this.boostTimer=Math.max(0,this.boostTimer-dt);
    const maxSpeed=this.boostTimer>0?45:36;

    // Smooth acceleration & braking (ArrowUp/Down also work on ground)
    const accel=Boolean(input.accelerate||(wasGrounded&&input.flipForward));
    const braking=Boolean(input.brake||(wasGrounded&&input.flipBack));
    this.throttle+=(Number(accel)-this.throttle)*Math.min(1,dt*10);
    this.brake+=(Number(braking)-this.brake)*Math.min(1,dt*14);
    const drag=this.speed>0?1.5:this.speed<0?-2.4:0;
    const boostPush=this.boostTimer>0?15:0;
    this.speed+=(this.throttle*22+boostPush-this.brake*28-drag)*dt;
    this.speed=clamp(this.speed,-2,maxSpeed);

    // Steering aligned with track curves: left (+heading), right (-heading)
    const trackHead=this.terrain.trackHeading?this.terrain.trackHeading(this.z):0;
    const turn=(input.left?1:0)-(input.right?1:0);
    this.steer+=(turn-this.steer)*Math.min(1,dt*11);
    const speedFactor=clamp(Math.abs(this.speed)/3.2,0,1);
    if(wasGrounded){
      this.heading+=this.steer*dt*2.15*speedFactor;
      if(turn===0){
        this.heading+=(trackHead-this.heading)*Math.min(1,dt*1.35*speedFactor);
      }
      this.heading=clamp(this.heading,trackHead-.85,trackHead+.85);
    }else{
      this.heading+=this.steer*dt*.32*speedFactor;
      this.heading=clamp(this.heading,trackHead-.9,trackHead+.9);
    }

    // Forward vector matching Three.js rotation.y = heading with front at -Z
    const fwdX=-Math.sin(this.heading),fwdZ=-Math.cos(this.heading);
    this.x+=fwdX*this.speed*dt;
    this.z+=fwdZ*this.speed*dt;
    this.distance+=Math.max(0,this.speed)*dt;

    // Wide curving track corridor containment
    const centerX=this.terrain.trackCenterX?this.terrain.trackCenterX(this.z):0;
    const trackLimit=13.4;
    const offset=this.x-centerX;
    if(Math.abs(offset)>trackLimit){
      const sign=Math.sign(offset);
      this.x=centerX+sign*trackLimit;
      const relHead=this.heading-trackHead;
      if((sign>0&&relHead<0)||(sign<0&&relHead>0)){
        this.heading=trackHead+relHead*.45;
      }
    }

    const ground=this.terrain.heightAt(this.x,this.z);
    const slope=this.slopeAt(this.x,this.z,this.heading);
    let landed=false,crashed=false;

    // Strong natural launch when cresting a ramp at speed
    if(wasGrounded&&this.speed>6&&(ground<prevGround-.08||(prevSlope>.15&&slope<prevSlope-.12))){
      this.y=prevGround+.52;
      this.vy=Math.max(5.8,Math.sin(Math.max(0,prevSlope))*this.speed*1.35+(prevGround-ground)*7.5);
      this.grounded=false;takeoff=true;
      this.airPitch=clamp(prevSlope,-.3,.6);
      this.airPitchRate=0;this.airYawRate=0;
    }

    if(!this.grounded){
      this.vy-=16.8*dt;
      this.y+=this.vy*dt;

      // Snappy air flip & spin with clean damping on release
      const flipInput=(input.flipBack?1:0)-(input.flipForward?1:0);
      const targetPitchRate=flipInput*7.8;
      this.airPitchRate+=(targetPitchRate-this.airPitchRate)*Math.min(1,dt*(flipInput?12:14));
      this.airPitch+=this.airPitchRate*dt;

      const targetYawRate=turn*6.6;
      this.airYawRate+=(targetYawRate-this.airYawRate)*Math.min(1,dt*(turn?11:14));
      this.airYaw+=this.airYawRate*dt;

      const targetRoll=input.whip?-.55:this.steer*.18;
      this.roll+=(targetRoll-this.roll)*Math.min(1,dt*(input.whip?9:10));
      this.pitch=this.airPitch;

      const wheelBottom=this.y-.52;
      if(wheelBottom<=ground&&this.vy<=0){
        this.y=ground+.52;this.vy=0;this.grounded=true;landed=true;
        const pitchErr=Math.abs(wrapAngle(this.airPitch-slope));
        const yawErr=Math.abs(wrapAngle(this.airYaw));
        const unsafe=pitchErr>1.25||Math.abs(this.roll)>1.15||yawErr>1.45;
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
      const wheelie=this.boostTimer>0?.15:(accel&&this.speed>3&&this.speed<16?.1:0);
      this.pitch=this.groundPitch+wheelie;
      // Positive rotation.z leans LEFT (-X), matching turn > 0
      const targetRoll=this.steer*speedFactor*.38;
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
