import {createOddballzSoundOwner} from './sound-queue.js';
import {playOddballzPhysicalSound} from './physical-owner.js';
import {bindOddballzScriptSound} from './script.js';
import {oddballzUnitsOut} from './units.js';

// 1068:13d3 constructs +23a9 only if absent. 10c0:1a22 then selects
// the live model's [+230d] table on each startup or reload.
export function initializeOddballzCatSound(world){
 const {cat,scene,shelfSound,random}=world;
 if(!cat.sound){
  const context=shelfSound.soundContext;
  cat.sound=createOddballzSoundOwner(context.shared,{...context,random});
  // Port addition (units.js): while two or more creatures are out, a creature's stop (its script's, the hand's
  // lift) silences its own sounds and not the other creatures', the toys' or the Pop Box's. One creature out stops
  // the device, as the original's one Cat does.
  cat.sound.ownSamplesOnly=()=>oddballzUnitsOut(world).length>1;
  // Port addition (units.js): each creature has its own sound table, where one number names another file for
  // another kind of creature, so a cache row loaded for a creature is found by its file too (sound-admission.js).
  cat.sound.rowsByFile=true;
 }
 const path=cat.being.model.sounds.toLowerCase();
 cat.sound.setup(scene.catSoundTables.get(path)??null,'');
 if(cat.being.sprite)bindOddballzScriptSound(cat.being.sprite,cat,world.shell);
}

// 1160:093f..099c, after the caller's pettingHistory[3] test. The two
// Ballz virtuals 1030:a333/6d39 read and clear its +5b4 texture override.
export function refreshOddballzPettingSound(world){
 const ballz=world.cat.being.ballz;
 if(ballz.textureOverride===null)return;
 ballz.textureOverride=null;
 if(world.cat.sound)playOddballzCatSound(world,13);
}

// 1130:204e (+1c8), with loop override zero: the owner supplies all four
// defaults for the inline request before its direct +10 admission.
export function playOddballzCatSound({cat,shell},id){
 playOddballzPhysicalSound(cat,id,shell);
}

// 10e0:0dd6 (+230) replaces the Cat table with the selected egg's
// *_snd.txt, then admits the request from Cat +983b on the same device.
export function playOddballzEggVoice({cat,scene,shelfSound,shell,unit},code,id){
 if(cat.sound&&scene.catSoundTables){
  const lower=code.toLowerCase();
  // Port addition (units.js): a unit after the first selects its egg beside the others' (shelf-sound.js).
  if(unit)shelfSound.selectEgg(code,unit);else shelfSound.selectEgg(code);
  cat.sound.setup(scene.catSoundTables.get('\\ptzfiles\\odd\\'+lower+'\\'+lower+'_snd.txt')??null,'');
  const d=cat.sound.requestDefaults,request=cat.eggVoiceRequest??={};
  Object.assign(request,{loop:d.field3a,pan:d.field3c,pitch:d.field40,volume:d.field44,id,filenameFlag:0});
  cat.sound.admit(request,shell);
 }
 cat.field925b=10;
}

// 1118:19ee..1b30 counts registered TAG slots with "Brand New Egg"
// (profile 137, default 1), clearing that one flag for the next launch.
export function initializeOddballzTrayVoices(w){
 const {eggs}=w.crate;
 if(!eggs.length)return;
 const integers=w.scene.creatureProfiles?.integers;
 const newEggSlots=[];
 if(!w.debugWord){
  for(const egg of eggs){
   if(egg.key)continue; // Port addition (egg-copies.js): a copy the player made is no newly installed egg.
   const slot=egg.slot-1,key=egg.tray+'/'+slot+'/137';
   if((integers?.get(key)??1)===0)continue;
   newEggSlots.push({tray:egg.tray,slot});
   integers?.set(key,0);
  }
 }
 w.crate.newEggCount=newEggSlots.length;
 // The manager keeps the pairs themselves at +4a beside this count (+48); 11b8:0152 reads them for dialog 615.
 w.crate.newEggSlots=newEggSlots;
 if(newEggSlots.length)w.scene.writeCreatureProfile?.({newEggSlots});
 // Registering the TAG and clearing profile 137 precede the Cat's optional tray calls.
 w.crate.trayVoicesAvailable=eggs.some(egg=>{
  if(typeof egg.code!=='string')return false;
  const code=egg.code.toLowerCase();
  return w.shelfSound?.hasTrayVoice?.(egg.code)&&w.scene.catSoundTables?.has('\\ptzfiles\\odd\\'+code+'\\'+code+'_snd.txt');
 });
 if(!w.crate.trayVoicesAvailable){w.crate.startupVoices=false;return;}
 // 10c0:0fcf sets all three words only on hidden startup.
 // Port addition (app.js createOddballzIntroMute): marks this opening twelve-slot pass as the startup intro.
 w.crate.startupVoices=true;
 w.cat.field9259=0;w.cat.field925b=0;w.cat.field925d=0;
}

// 10e0:0bea (+228). A tray change restarts the twelve-slot sequence
// after a delay. Once finished the Cat instead samples a random slot.
export function tickOddballzTrayVoices(w){
 const {cat,crate,random}=w;
 if(crate.out.length){crate.startupVoices=false;cat.field9259=-2;return;}
 const eggAt=slot=>crate.eggs.find(egg=>egg.tray===crate.tray&&egg.slot===slot+1);
 if(cat.field9259===-2){
  if(random.next()%101===0){
   const egg=eggAt(random.next()%12);
   // 1118:20bd returns an empty name or ".LNZ" for a slot without an egg.
   if(egg)playOddballzEggVoice(w,egg.code,176+random.next()%2);
  }
  return;
 }
 if(cat.field925b>0){cat.field925b--;return;}
 const egg=cat.field9259<0?null:eggAt(cat.field9259);
 if(egg){
  if(crate.newEggCount&&!cat.field925d)playOddballzEggVoice(w,egg.code,214+random.next()%6);
  else if(random.next()%101<50)playOddballzEggVoice(w,egg.code,176+random.next()%2);
 }
 if(++cat.field9259===12){cat.field9259=-2;cat.field925d=1;crate.startupVoices=false;}
}
