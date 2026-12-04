// Original XFUDGER.CPP, ODDBALLZ.WAD segment1050, vtable1393. A configured
// Fudger and ScriptSprite's76-bank constructor; browser/state integration is separate.
// Supported modes: idle0, target1, drift2, alignment3, deceleration4, swing5,
// suspended6 and the one-update override. Sprite tether behavior is separate.
import {x87Round,x87Double,x87Int,x87Mul,x87Div,x87Chop,x87Store,x87Sqrt} from './raster.js';
const s16=v=>(v<<16)>>16,s32=v=>v|0,fail=message=>{throw Error(message);};
const D=x87Double,I=x87Int,add=(a,b)=>x87Round(a+b),store=x87Store;
const NO_TARGET=0x55555555;
// 1090:1d20 takes a signed word and retains both -128 and +128. 1cf8's
// shortest difference chooses +128 on a tie (1cdb first makes it nonnegative).
const wrap=value=>{value=s16(value);while(value<-128)value+=256;while(value>128)value-=256;return value;};
const difference=(from,to)=>{
 // Equal numeric angles narrow to the same signed WORD, including either representation of zero.
 if(from===to&&typeof from==='number')return 0;
 const d=(s16(to)-s16(from))&255;return d>128?d-256:d;
};

function createRawFudger({name='*',type=0,
 defaultTarget=NO_TARGET,min=-99999,max=99999,aimDisabled=false}={}){
 if(type!==0&&type!==1&&type!==2)fail(`Fudger type ${type} is not ported.`);
 const f={name,type,mode:0,once:false,aimDisabled:Boolean(aimDisabled),target:0,value:0,velocity:0,
  // +c6 is the dispatcher's comparison reference; no supported setter advances it.
  reference:0,direction:0,oldDirection:0,resumeMode:0,min:s32(min),max:s32(max),defaultTarget:s32(defaultTarget),
  alignmentValue:0,alignmentPending:false,alignmentFrames:0,alignmentTicks:0,alignmentTotal:0,alignmentStep:0,
  swingEnergy:0,swingDelta:0,
  steps:0,lookahead:-1,damping:0,maxSpeed:0,acceleration:0,savedSpeed:0,savedAcceleration:0,savedDamping:0,
  // +0c=0184, +10=0339, +18=01d1, +20=0328. Values are signed longs;
  // target normalization alone takes the low word for either angular kind.
  setTarget(value){this.target=this.type?wrap(value):s32(value);this.mode=1;},
  setDrift(value){this.drift=s32(value);this.mode=2;},
  // +14=0201: raw LONG target, two target histories and a WORD movement.
  // Entry resets energy/history but deliberately retains direction +11e.
  setSwing(value){
   this.swingOlder=this.swingPrevious;this.swingPrevious=this.target;this.target=s32(value);
   if(this.mode!==5){this.swingOlder=this.swingPrevious=this.target;this.swingUnused=0;this.swingEnergy=0;this.swingDelta=0;}
   this.mode=5;
  },
  // 1050:028d: the first native long is unused. 7d03 sets drift before
  // velocity/deceleration; no initial drift value is inferred from stale storage.
  startDeceleration(velocity,deceleration){
   if(this.drift===undefined)fail('Fudger deceleration requires prior drift setup.');
   this.mode=4;this.velocity=s32(velocity);this.deceleration=s32(deceleration);
  },
  setNow(value){this.value=this.target=s32(value);this.mode=0;this.once=true;},
  stop(){this.mode=0;},
  // Direct call0305 returns a signed LONG difference, not the +ba velocity.
  difference(){return s32(this.value-this.reference);},
  // +54=0655 merely arms the saved value. +58=0689 consumes it when the
  // caller has counted the alignment frames (1068:813d/7d03 guard count>0).
  saveAlignment(value){this.alignmentValue=s32(value);this.alignmentPending=true;},
  startAlignment(frames){
   if(!this.alignmentPending)return;
   frames=s16(frames);if(frames<=0)fail('Fudger alignment requires a positive signed-word frame count.');
   const delta=this.type===1?difference(this.value,this.alignmentValue):s16(this.value-this.alignmentValue);
   this.alignmentPending=false;this.alignmentFrames=frames;this.alignmentTicks=0;this.alignmentTotal=0;
   this.alignmentStep=store(x87Div(I(delta),I(frames)));this.mode=3;
  },
  // +24=0357: fild long /100.0f, store double; divide by signed steps,
  // store double, clamp acceleration to at least1. No float32 input rounding.
  setRate(value){
   if(this.steps===0)fail('Fudger zero acceleration divisor is not ported.');
   this.maxSpeed=store(x87Div(I(s32(value)),I(100)));
   this.acceleration=Math.max(1,store(x87Div(D(this.maxSpeed),I(this.steps))));
  },
  // +28=03cc: negative optional words retain their settings, but rate is always set.
  configure(value,newSteps,newDamping,newLookahead){
   newSteps=s16(newSteps);newDamping=s16(newDamping);newLookahead=s16(newLookahead);
   if(newSteps>=0)this.steps=newSteps;
   if(newDamping>=0)this.damping=store(x87Div(I(newDamping),I(100)));
   if(newLookahead>=0)this.lookahead=newLookahead;
   this.setRate(value);this.savedSpeed=this.maxSpeed;this.savedAcceleration=this.acceleration;this.savedDamping=this.damping;
  },
  // +2c=0475, +30=04dd, +34=0489 and +38=04b3. Reset deliberately
  // retains velocity, override and aim-disable, and does not change the limits.
  setDefaultTarget(value){this.defaultTarget=s32(value);},
  reset(){this.maxSpeed=this.savedSpeed;this.acceleration=this.savedAcceleration;this.damping=this.savedDamping;
   if(this.defaultTarget===NO_TARGET)this.mode=0;else this.setTarget(this.defaultTarget);},
  setLimits(low,high){this.min=s32(low);this.max=s32(high);},
  // +44=0588 /+48=05f9 diagnose a repeated suspend/resume but leave the state
  // unchanged. The original diagnostic UI is not part of this arithmetic component.
  suspend(){if(this.mode!==6){this.resumeMode=this.mode;this.mode=6;}},
  resume(){if(this.mode===6)this.mode=this.resumeMode;},
  disableAim(){this.aimDisabled=true;}, // +4c=0633
  enableAim(){this.aimDisabled=false;}, // +50=0644
  update:controllerUpdate.update,
 };
 return f;
}

// Every bank uses the same receiver-based implementation. Each bank still owns its replaceable update property.
const controllerUpdate={
  update(input){
   // +1c=144f writes input first. Idle bypasses all of073f, including limits.
   input=s32(input);this.value=input;if(this.mode===0&&!this.once)return input;
   if(this.once){this.value=this.target;this.once=false;}
   else switch(this.mode){
    case 0:case 6:break;
    case 1:targetStep(this,input);break;
    case 2:this.value=s32(input+this.drift);if(this.type)this.value=wrap(this.value);break;
    case 3:alignmentStep(this,input);break;
    case 4:decelerationStep(this,input);break;
    case 5:swingStep(this,input);break;
    default:fail(`Fudger mode ${this.mode} is not ported.`);
   }
   // +60=073f: signed-long clipping, then the direction-change jitter check.
   if(this.value<this.min)this.value=this.min;if(this.value>this.max)this.value=this.max;
   this.oldDirection=this.direction;this.direction=Number(this.reference<this.value);
   if(s32(Math.abs(s32(this.value-this.reference)))<2&&this.direction!==this.oldDirection)this.value=this.reference;
   return this.value;
  },
};

// Keep the existing explicitly configured factory's defaults and unsupported-input guards.
export function createOddballzFudger({name='',type=0,rate=1000,steps=3,damping=90,lookahead=0,
 defaultTarget=NO_TARGET,min=-99999,max=99999,aimDisabled=false}={}){
 const f=createRawFudger({name,type,defaultTarget,min,max,aimDisabled});f.steps=3;f.lookahead=0;
 f.configure(rate,steps,damping,lookahead);f.reset();return f;
}

// 1050:10a9. The direction LONG +11e is not initialized by the constructor or
// setter. On normal first setter/update, zero movement makes work zero for any
// retained LONG, then the nonpositive-energy branch assigns direction before use.
// Repeated setters that need the unknown direction remain an explicit boundary.
// Cosine retains the existing port's Math.cos precision boundary; surrounding
// arithmetic, FSQRT, double stores and __ftol use the existing x87 helpers.
function swingStep(f,input){
 const delta=s16(f.target-f.swingPrevious),change=add(I(delta),-I(s16(f.swingDelta)));
 if(f.swingDirection===undefined&&change!==0n)fail('Fudger swing requires a known direction after target movement.');
 const work=change===0n?0n:x87Mul(x87Mul(change,I(s32(f.swingDirection))),I(5));
 const subtract=change===I(Number(f.swingDirection>0));
 f.swingEnergy=store(add(D(f.swingEnergy),subtract?-work:work));
 if(f.swingEnergy<0){f.swingDirection=s32(-f.swingDirection);f.swingEnergy=store(-D(f.swingEnergy));}
 f.swingDelta=delta;
 const angle=store(x87Div(x87Mul(I(input),D(6.28318530717959)),I(256)));
 const potential=()=>x87Mul(add(I(1),-D(Math.cos(angle))),I(256));
 let remaining=store(add(D(f.swingEnergy),-potential()));
 if(remaining<=0){
  f.swingDirection=input<0?1:-1;f.swingEnergy=store(potential());
  // Native turning points take a square root here AND another one below.
  remaining=store(x87Sqrt(D(f.swingEnergy)));
 }
 const step=store(x87Mul(x87Sqrt(D(remaining)),D(1.1)));
 f.swingEnergy=store(add(D(f.swingEnergy),-x87Mul(D(remaining),D(0.5))));
 f.value=s32(x87Chop(add(I(input),x87Mul(I(s32(f.swingDirection)),D(step)))));
 // Reversal tests the original input, in max-then-min order. The dispatcher
 // clips the new output separately; mode5 does not wrap angular values.
 if(input>f.max){input=f.max;f.swingDirection=-1;}
 if(input<f.min)f.swingDirection=1;
}

// 1050:0916: output uses the old velocity, wrapping angles before adding drift.
// The stop test compares new velocity with the low signed WORD of the old __ftol,
// so a negative velocity that reaches zero takes one more update than a positive one.
function decelerationStep(f,input){
 let value=s32(x87Chop(add(I(input),D(f.velocity))));if(f.type)value=wrap(value);
 const old=s16(x87Chop(D(f.velocity))),delta=f.velocity>0?s32(-f.deceleration):f.deceleration;
 f.velocity=store(add(D(f.velocity),I(delta)));if((f.velocity>0)!==(old>0))f.mode=0;
 f.value=s32(value+f.drift);
}

// 1050:0a28: both __ftol results are narrowed to words BEFORE subtraction,
// then their signed-word difference extends to the input long. The fractional
// accumulator is stored to double each update. Do not replace this with a lerp
// or force the final fraction to the endpoint: those change native rounding.
function alignmentStep(f,input){
 const before=s16(x87Chop(D(f.alignmentTotal)));
 f.alignmentTotal=store(add(D(f.alignmentStep),D(f.alignmentTotal)));
 const change=s16(s16(x87Chop(D(f.alignmentTotal)))-before);
 f.value=s32(input+change);if(f.type)f.value=wrap(f.value);
 f.alignmentTicks=s16(f.alignmentTicks+1);if(f.alignmentTicks>=f.alignmentFrames)f.mode=0;
}

// 1050:0b04. Stored doubles round at each original fstp; comparisons and the
// sum passed to __ftol retain the x87's64-bit significand. __ftol truncates toward
// zero, then long/word stores wrap. Reuse the port's existing exact x87 helpers.
function targetStep(f,input){
 if(f.aimDisabled)return;
 const delta=f.type===0?s16(s16(f.target)-s16(input)):f.type===1?difference(input,f.target):s32(f.target-input);
 let braking=0,trial=f.velocity,count=0;const positive=trial>0;
 if(trial!==0)do{
  braking=store(add(D(trial),D(braking)));
  trial=store(add(D(trial),D(positive?-f.acceleration:f.acceleration)));
  // Original debug-key abort is omitted; its independent10000-iteration bound stays.
  if((trial>0)!==positive||++count>9999)break;
 }while(true);
 const divisor=s16(f.lookahead+1);if(divisor===0)fail('Fudger zero braking divisor is not ported.');
 // With zero velocity, the exact integer goal is inside input ± nonnegative acceleration.
 // Braking and the damped velocity both store positive zero. Keep the divisor check and the common limits.
 if(f.velocity===0&&input===f.target&&Number.isFinite(f.acceleration)&&f.acceleration>=0&&Number.isFinite(f.damping)){
  f.value=f.target;f.velocity=0;
 }else{
  braking=store(x87Div(D(braking),I(divisor)));
  const at=add(I(input),D(f.velocity)),low=add(at,D(-f.acceleration)),high=add(at,D(f.acceleration)),goal=I(f.target);
  if(f.velocity>f.acceleration||f.velocity<-f.acceleration||goal<low||high<goal){
   const stop=add(I(input),D(braking)),crossed=(input<=f.target&&goal<=stop)||(f.target<=input&&stop<=goal);
   const change=crossed?(f.velocity>0?-f.acceleration:f.acceleration):(delta<1?-f.acceleration:f.acceleration);
   f.velocity=store(add(D(f.velocity),D(change)));
   if(f.velocity>f.maxSpeed)f.velocity=f.maxSpeed;if(f.velocity<-f.maxSpeed)f.velocity=-f.maxSpeed;
   f.value=s32(x87Chop(add(I(input),D(f.velocity))));
  }else{f.velocity=0;f.value=f.target;}
  f.velocity=store(x87Mul(D(f.damping),D(f.velocity)));
 }
 if(f.type)f.value=wrap(f.value);
 if(f.value<=f.min){f.value=f.min;f.velocity=0;}
 if(f.value>=f.max){f.value=f.max;f.velocity=0;}
}

// ScriptSprite1068:10d0, instructions1a6f..1c49 and232b..2408; final reset
// loop25d8. These are rotation/pan, roll, tilt, head rotation and head tilt, not
// five interchangeable angles. Rotation alone has no default target and starts
// aim-disabled. This existing five-bank API remains independently configured.
export function createOddballzPrimaryFudgers(){
 return[
  createOddballzFudger({name:'rotation',type:1,aimDisabled:true}),
  createOddballzFudger({name:'roll',type:1,defaultTarget:0,min:-70,max:70}),
  createOddballzFudger({name:'tilt',type:1,defaultTarget:0,min:-70,max:70}),
  createOddballzFudger({name:'head rotation',type:2,defaultTarget:0,min:-80,max:80}),
  createOddballzFudger({name:'head tilt',type:1,defaultTarget:0,min:-75,max:75}),
 ];
}

// 1068:0524 constructs76 raw XFudgers; 1068:10d0 configures the banks below and resets all of them.
// Port compatibility decision: fields native1050:0000 leaves unwritten start at zero, including scalar type
// for12/13, saved rates/steps/target/directions, drift and swing histories. These are NOT recovered native heap
// values. Preserve every native-written value, notably lookahead-1 and defaultTarget NO_TARGET. Raw12/13/75
// receive no invented configure(1000,...) call: translation drift/deceleration uses the caller's actual setup.
function configureScriptFudgers(){
 const banks=Array.from({length:76},()=>Object.assign(createRawFudger(),{
  drift:0,deceleration:0,swingDirection:0,swingOlder:0,swingPrevious:0,swingUnused:0,
 }));
 const configure=(i,name,type=0,rate=1000,steps=3,target=0)=>{
  const f=banks[i];f.name=name;f.type=type;f.configure(rate,steps,90,0);f.setDefaultTarget(target);
 };
 configure(0,'rotation',1,1000,3,NO_TARGET);banks[0].disableAim();
 configure(1,'roll',1);configure(2,'tilt',1);configure(3,'head rotation',2);configure(4,'head tilt',1);configure(5,'head cock',1);
 configure(6,'rEyelid height',0,5000,3,30);configure(7,'lEyelid height',0,5000,3,30);
 configure(8,'rEyelid tilt');configure(9,'lEyelid tilt');configure(10,'eyeTargetX',0,1000,1);configure(11,'eyeTargetY',0,1000,1);
 // Both original translation-name/configure sequences address+3111 (bank9), not raw12/13.
 configure(9,'XTrans',0,4000);configure(9,'YTrans',0,1000);
 const shapes=['Body Extend','Front Leg Extend','hind Leg Extend','Face Extend','Head Enlarge','Head Enlarge Balance','Ear Extend','Foot Enlarge','Foot Enlarge Balance'];
 shapes.forEach((name,i)=>configure(30+i,name));banks[75].name='Morph';banks[75].type=0;
 for(const [i,limit]of [[1,70],[2,70],[3,80],[4,75],[5,70]])banks[i].setLimits(-limit,limit);
 for(let i=14;i<30;i++)configure(i,`sizeDiff${i}`);
 for(let i=39;i<75;i++){configure(i,`addBallz${i}`);banks[i].update(0);}
 for(const f of banks)f.reset();
 return banks;
}

// The constructor takes no actor data or RNG. All configured fields are scalars
// and receiver-based methods. Each sprite owns the records and their writable
// methods, while exact rate calculations and method allocations happen once.
let scriptDefaults;
export function createOddballzScriptFudgers(){
 scriptDefaults??=configureScriptFudgers();
 return scriptDefaults.map(controller=>({...controller}));
}
