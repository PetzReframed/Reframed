//Cat10c0:07fa owns15 XSliders at8ca9+n*52. This is only1a22's slider
//initialization portion, not its sound/brain/controller tail or a world hookup.
import {createOddballzSlider} from './slider.js';
const s16=value=>(value<<16)>>16;
const fail=message=>{throw Error(message);};
const bankOf=bank=>{if(!Array.isArray(bank)||bank.length!==15)fail('Cat requires its15 slider owners.');return bank;};

export function createOddballzCatSliderBank(readTicks){
 if(typeof readTicks!=='function')fail('Cat sliders require the explicit native tick clock.');
 return Array.from({length:15},()=>createOddballzSlider(readTicks));
}

// Normal startup at 10c0:4a4d..4c1d. The closed Shelf returns GS3
// immediately. The open Shelf continues into the ordinary egg setup (GS28).
export function applyOddballzStartupHunger(cat,resolveShelf,retail,random){
 if(!cat.awayOverTwoDays)return 28;
 cat.awayOverTwoDays=0;
 const s=cat.sliders;
 if(!resolveShelf().field7f73){
  s[4].setValue(5);s[0].setValue(100);s[2].setValue(100);s[3].setValue(100);s[9].setValue(0);
  return 3;
 }
 s[8].setValue(0);s[6].setValue(0);
 s[1].setValue(Math.max(50,s[0].value));
 let value=0;
 if(retail&&s16(random.next())%101>=80){
  const draw=s16(random.next()),center=s[6].center; // XSlider +30, 1038:0522.
  if(!Number.isInteger(center))fail('Startup hunger requires the configured center of slider 6.');
  value=draw%(center+1);
 }
 s[6].setValue(value);
 return 28;
}

export function initializeOddballzCatSliderBank(bank,model,context){
 bankOf(bank);
 if(typeof context?.random?.next!=='function'||!Array.isArray(context.date)||context.date.length!==3||
    !context.date.every(Number.isInteger)||!Number.isInteger(context.tray)||!Number.isInteger(context.slot)||context.retail===undefined)
  fail('Cat slider setup requires explicit RNG, native date words, slots and retail flag.');
 for(const name of ['readProfileInt','writeProfileInt','onInvalidProfileSlot'])if(typeof context[name]!=='function')fail(`Cat slider setup requires ${name}.`);
 //1118:270c/2812 helpers require BOTH signed slots>=0. Their callers below
 //test !=-1 instead; other negative slots return defaults, then diagnose writes.
 const read=(id,fallback)=>{const tray=s16(context.tray),slot=s16(context.slot);
  return tray>=0&&slot>=0?s16(context.readProfileInt(id,s16(fallback),tray,slot)):s16(fallback);
 };
 const write=(id,value)=>{const tray=s16(context.tray),slot=s16(context.slot);
  if(tray<0||slot<0)context.onInvalidProfileSlot();else context.writeProfileInt(id,s16(value),tray,slot);
 };
 const selected=()=>s16(context.tray)!==-1&&s16(context.slot)!==-1;
 //The date is native tm_mday,tm_mon+1,tm_year, not a timestamp/full year.
 //1af7 ADD AX,2 wraps before the signed comparison; no calendar arithmetic.
 const day=read(55,0),month=read(56,0),year=read(57,0);
 const dateChanged=Number(s16(context.date[0])!==day||s16(context.date[1])!==month||s16(context.date[2])!==year);
 const awayOverTwoDays=Number(dateChanged!==0&&s16(context.date[0])>s16(day+2));
 for(let i=0;i<12;i++){
  const row=model.defaultFactors[i],base=s16(row[0]),spread=s16(row[1]),mode=s16(row[3]),rate=s16(row[2]),shape=s16(row[4]);
  const slider=bank[i];let value=base;slider.configure(mode,i);
  if(mode===3||mode===4){slider.setPeriod(rate);slider.setShape(shape);}
  else{
   //All five model words were read before configure/RNG. A nonpositive
   //spread skips rand and reuses spread itself as the remainder (1c45).
   const remainder=spread>0?s16(context.random.next())%spread:spread;
   value=s16(base+s16(spread-s16(remainder*2)));slider.setCenter(value);slider.setRate(rate);
  }
  if(dateChanged===0&&selected())value=read(i+6,value);
  slider.setValue(value);
 }
 bank[12].configure(1,12);bank[12].setValue(model.locomoteTypes[0]);
 bank[13].configure(1,13);bank[13].setValue(model.locomoteTypes[1]);
 bank[14].configure(1,14);
 if(selected()){
  bank[14].setValue(read(20,0));
  write(55,context.date[0]);write(56,context.date[1]);write(57,context.date[2]);
 }
 //Fresh(-1,-1) setup retains the constructor's age50 here; a hatch with
 //selected slots instead reads profile20/default0. Never conflate the paths.
 if(bank[14].value>0&&dateChanged!==0)bank[14].add(6);
 if(!context.retail)bank[6].setValue(0);
 bank[9].setValue(50);bank[1].setValue(100);bank[4].setValue(50);
 return{dateChanged,awayOverTwoDays,lastAge:s16(bank[14].value)};
}

//28a9 updates every embedded owner, in address order, before its age/model
//and interaction handlers. A failure retains earlier completed updates.
export function updateOddballzCatSliderBank(bank){bankOf(bank);for(let i=0;i<15;i++)bank[i].update();}

//28a9:299b..2ab1, after all15 updates. These are Cat's inline+93e1 LONG
//and+919b WORD; their lifecycle initialization remains the caller's work.
//refreshModel is the required synchronous380d boundary, not a script reload.
export function maintainOddballzCatAge(owner,bank,refreshModel){
 bankOf(bank);
 if(!Number.isInteger(owner?.ageTicks)||!Number.isInteger(owner?.lastAge))fail('Cat age maintenance requires explicit ageTicks and lastAge.');
 if(typeof refreshModel!=='function')fail('Cat age maintenance requires its model refresh boundary.');
 owner.ageTicks=(owner.ageTicks+1)|0;
 const threshold=s16(bank[14].value)===1?0xc4e0:0x127500;
 if(owner.ageTicks>=threshold){owner.ageTicks=0;bank[14].add(6);}
 //Native calls+0c again for the store, then380d reads age independently.
 //A failed add retains the zero timer; failed refresh retains the new word.
 if(s16(bank[14].value)!==s16(owner.lastAge)){
  owner.lastAge=s16(bank[14].value);refreshModel(owner,bank);
 }
}

//257d only, not1913's selected-slot gate or preceding learning/body saves.
//2597/259f capture slot then tray before the virtual value getter. Each
//2812 call diagnoses negative signed slots; later rows read selection anew.
export function saveOddballzCatSliderValues(bank,context){
 bankOf(bank);
 if(typeof context?.writeProfileInt!=='function'||typeof context.onInvalidProfileSlot!=='function')fail('Cat slider save requires its profile write and invalid-slot diagnostic callbacks.');
 for(let i=0;i<15;i++){
  const rawSlot=context.slot,rawTray=context.tray;
  //JS input boundary: absent selection must not become native slot0.
  if(!Number.isInteger(rawSlot)||!Number.isInteger(rawTray))fail('Cat slider save requires explicit integer selection.');
  const slot=s16(rawSlot),tray=s16(rawTray),value=s16(bank[i].value);
  if(tray<0||slot<0)context.onInvalidProfileSlot();else context.writeProfileInt(i+6,value,tray,slot);
 }
}
