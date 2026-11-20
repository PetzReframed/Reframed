//1108:0178 owns four XSliders;0d47 initializes them and the sound table.
//This is the real settings routine, not the food's machines/world lifecycle.
import{createOddballzSlider}from './slider.js';
const s16=value=>value<<16>>16;

export function createOddballzFoodSliderBank(readTicks){
 if(typeof readTicks!=='function')throw Error('Food sliders require the native tick clock.');
 return Array.from({length:4},()=>createOddballzSlider(readTicks));
}

function randomWord(context){
 const random=context?.random;
 if(typeof random?.next!=='function')throw Error('Food settings require the live random source.');
 const value=random.next();
 if(!Number.isInteger(value))throw Error('Food random must return a synchronous integer.');
 return s16(value);
}

//resource is a loadOddballzFood entry: its own model and verified Sounds bytes.
//readProfileInt owns1020:01bb's global profile/LOADSTRING context, not Cat slots.
export function initializeOddballzFoodSettings(bank,resource,sound,context){
 if(!Array.isArray(bank)||bank.length!==4)throw Error('Food settings require four slider owners.');
 for(let i=0;i<4;i++)bank[i].configure(2,i);
 for(let i=0;i<4;i++){
  const row=resource?.model?.defaultFactors?.[i],base=row?.[0],spread=row?.[1],rate=row?.[2];
  if(![base,spread,rate].every(Number.isInteger))throw Error('Food settings require the three model factor WORDs.');
  //All three words are captured before setRate; the next row is still live.
  //Food ignores the model's mode/shape columns and always draws for spread0.
  const initial=s16(base),width=s16(spread),slider=bank[i];
  slider.setRate(s16(rate));
  const divisor=width===0?1:width,draw=randomWord(context);
  //Actual C rand cannot produce this signed AX, but an injected provider can.
  if(draw===-32768&&divisor===-1)throw Error('Unsupported food RNG signed IDIV overflow.');
  const chosen=s16(initial+s16(width-s16((draw%divisor)*2)));
  slider.setCenter(chosen);
  if(typeof context?.readProfileInt!=='function')throw Error('Food settings require readProfileInt.');
  //Native passes the original chosen WORD, even when setCenter clamped it.
  const value=context.readProfileInt(21+i,chosen);
  if(!Number.isInteger(value))throw Error('Food profile must return a synchronous integer.');
  slider.setValue(s16(value));
 }
 bank[0].setPeriod(100);
 bank[0].setShape(50);
 bank[1].setValue(s16(randomWord(context)%50+50));
 //This late setup performs the actual cache-ID/table retirement and parsing;
 //a failure retains the completed slider/RNG/profile effects and sound prefix.
 if(typeof sound?.setup!=='function')throw Error('Food settings require sound setup.');
 sound.setup(resource.sounds,context.stageRoot);
}
