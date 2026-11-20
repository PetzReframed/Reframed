//XSlider1038:0000..0532. Food1108:0d47 configures four instances as mode2.
//readTicks supplies1020:001d's DWORD (OS milliseconds/17), not milliseconds.
//This component owns no browser clock, profile, sound or food object.
import {x87Round,x87Double,x87Int,x87Mul,x87Div,x87Chop,x87Store} from './raster.js';
const s16=value=>(value<<16)>>16,clamp=value=>Math.max(0,Math.min(100,s16(value)));
const fail=message=>{throw Error(message);};
const supported=mode=>{if(mode<0||mode>4)fail(`Slider mode ${mode} is not ported.`);};
const I=x87Int,D=x87Double,store=x87Store,add=(a,b)=>x87Round(a+b);
//11d8:0dfe..0e12: FLOAT50,100,2 and DOUBLE401921fb54442d1c.
const TAU=6.28318530717959;
const period=s=>{if(s.period===undefined)fail('Slider oscillator requires its configured period.');return s16(s.period);};
const finite=value=>{if(!Number.isFinite(value))fail('Slider oscillator nonfinite arithmetic is not ported.');return value;};
const long=value=>{const n=x87Chop(value);if(n<-2147483648||n>2147483647)fail('Slider oscillator LONG overflow is not ported.');return n|0;};
//Math.sin/asin/pow retain the port's transcendental precision boundary. Their
//finite results enter the recovered x87 arithmetic, double stores and __ftol;
//this does not emulate Borland's domain-error or floating-exception handlers.
function alignedPhase(s,value,tick){
 const exponent=store(x87Div(I(s16(s.shape)),I(50))),base=store(x87Div(I(value),I(100)));
 const argument=store(add(x87Mul(D(finite(Math.pow(base,exponent))),I(2)),-I(1)));
 let angle=finite(Math.asin(argument));if(angle<0)angle=store(add(D(TAU),D(angle)));
 const scaled=store(x87Div(x87Mul(I(Math.imul(period(s),60)>>>0),D(angle)),D(TAU)));
 return long(add(D(scaled),-I(tick())));
}
function sineValue(s,tick){
 const time=(tick()+(s.phase>>>0))>>>0,span=Math.imul(period(s),60)>>>0;
 if(span===0)fail('Slider mode3 requires a nonzero period.');
 const angle=store(x87Div(x87Mul(I(time),D(TAU)),I(span))),wave=finite(Math.sin(angle)),shape=s16(s.shape);
 if(shape===0)fail('Slider mode3 requires a nonzero shape for update.');
 const exponent=store(x87Div(I(50),I(shape))),base=store(x87Div(add(D(wave),I(1)),I(2)));
 return s16(long(x87Mul(D(finite(Math.pow(base,exponent))),I(100))));
}
function squareValue(s,tick){
 const time=s16(tick()+s16(s.phase)),span=s16(period(s)*60);
 if(span===0)fail('Slider mode4 requires a nonzero narrowed period divisor.');
 const remainder=time%span,threshold=s16(long(x87Div(x87Mul(I(s16(s.shape)),I(span)),I(100))));
 return remainder<threshold?100:0;
}
export function createOddballzSlider(readTicks){
 const tick=()=>{
  if(typeof readTicks!=='function')fail('Slider update requires the native tick clock.');
  const value=readTicks();if(!Number.isInteger(value))fail('Slider clock did not return a DWORD tick.');
  return value>>>0;
 };
 return{
  //0000 writes these values; period/center/id are genuinely unwritten until
  //setup. Do not manufacture defaults for those native memory fields.
  value:50,previous:50,shape:50,rate:0,mode:0,deadline:0,phase:0,
  period:undefined,center:undefined,id:undefined,
  configure(mode,id){mode=s16(mode);supported(mode);this.mode=mode;this.id=s16(id);},
  setValue(value){supported(this.mode);value=clamp(value);if(this.mode===3)this.phase=alignedPhase(this,value,tick);this.value=value;},
  //0219/023e call virtual+10 after the AX arithmetic, so retain setter dispatch.
  add(amount){this.setValue(s16(this.value+s16(amount)));},
  subtract(amount){this.setValue(s16(this.value-s16(amount)));},
  setPeriod(value){this.period=s16(value);},
  setShape(value){this.shape=s16(value);},
  setCenter(value){this.center=clamp(value);},
  setRate(value){this.rate=s16(value);},
  difference(){return s16(this.value-this.previous);},
  update(){
   //02cc saves current before either clock call. Modes0/1 have no work.
   const old=this.value,mode=this.mode;supported(mode);
   if(mode===2&&tick()>(this.deadline>>>0)){
    if(this.center===undefined)fail('Slider mode2 requires its configured center.');
    //Two ordered comparisons in041b..045c; one step, never elapsed catch-up.
    if(this.value<this.center)this.value=s16(this.value+1);
    if(this.value>this.center)this.value=s16(this.value-1);
    //Even an unchanged value at center reschedules. The second clock observes
    //the new current but the old previous/deadline; DWORD arithmetic wraps.
    const now=tick();this.deadline=(now+Math.imul(s16(this.rate),60))>>>0;
   }
   else if(mode===3)this.value=sineValue(this,tick);
   else if(mode===4)this.value=squareValue(this,tick);
   if(this.value!==old)this.previous=old;
  }
 };
}
