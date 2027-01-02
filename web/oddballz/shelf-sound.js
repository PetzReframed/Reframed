import {loadOddballzVoice,namedResource,oddballzEggSoundModule} from './bundle.js';
import {createOddballzSoundOwner,createOddballzSoundSharedState} from './sound-queue.js';
import {readOddballzSoundTable} from './sound-table.js';
import {createOddballzMixerDevice,createOddballzWaveDevice} from './sound-wave.js';
import {createBrowserSoundOutput,createBrowserSoundLevels} from '../shared/browser-sound-output.js';

const cues=[[0x26,'EC_CLOS1'],[0x2b,'EC_OPEN1'],[0x2e,'EC_SUCK1']];
const irisCues=[[0x28,'EC_IRSO1'],[0x27,'EC_IRSC1']];
const shelfTabCues=[[41,'EC_MAX1'],[42,'EC_MIN1']];
const eggPhysicalCues=[[98,'PULL1','base'],[99,'PUT2','base']];
const slimeCues=[[111,'SF_PICK1'],[112,'SF_PICK2'],[113,'SF_PUT1'],[114,'SF_PUT2']];
const ballCues=[[0,'BB_FDIN1'],[1,'BB_FDOT1'],[2,'BB_HIT1'],[3,'BB_MOVE2'],[4,'BB_ROLL4'],[5,'BB_THUD2']];
const roboPogoCues=[[142,'WU_HOP1'],[143,'WU_HOP2'],[144,'WU_OFF1'],[145,'WU_ON1'],
 [146,'WU_POKE1'],[147,'WU_SOFT2'],[148,'WU_WIND1']];
const magnetCues=[[67,'MA_CRAK1'],[68,'MA_FDOT1'],[69,'MA_FDOT2'],[70,'MA_HIT3'],
 [71,'MA_NUET1'],[72,'MA_ON1'],[73,'MA_PICK1'],[74,'MA_STUK1']];
// 1158:3b9b calls the Magnet's own sound slot when the Cat changes size.
const magnetSizeCues=[[84,'MUTATE17'],[85,'MUTATE18','base'],[86,'MUTATE3'],[89,'MUTATE7'],[87,'MUTATE5']];
// 1108's dangling Grub selects IDs 147..150 in GR_SND, in this order.
const grubCues=[['GR_FEAR1','retail'],['GR_FEAR3','base'],['GR_FEAR4','retail'],['GR_FEAR5','base']];
// GRUB.scp action 21 selects GR_SND slots 169..177 in three variants.
const grubJarCues=[['EY_IDLE1','base'],['EY_IDLE2','base'],['EY_IDLE3','base'],
 ['EY_IDLE4','retail'],['EY_IDLE5','retail'],['EY_IDLE6','retail'],
 ['GR_IDL10','base'],['GR_IDL11','base'],['GR_IDL12','base']];
// EY_SND slots 169..175 for the same action on a loose eye. Slot 176 shares
// the jar's EY_IDLE3 recording. Slot 177's EY_FEAR2 is absent from both libraries.
const eyeCues=['GR_IDLE1','GR_IDLE2','GR_IDLE3','GR_IDLE4','GR_IDLE5','GR_IDLE6','GR_FEAR2'].map(stem=>[stem,'retail']);
// The retail egg tables name these files at slots 13 and 24.
const catWaves=[['catCamouflage','CAMOFLG1'],['catDrop','DY_DROP2']];
// The hatch and singing slots use the active egg's PTZFILES directory.
// Transform and swat cues reference SOUNDS even when the Wave is in the egg.
function eggWaveFilename(code,stem){
 if(stem.startsWith(code+'_'))return 'PTZFILES\\ODD\\'+code+'\\SOUNDS\\'+stem+'.WAV';
 return 'SOUNDS\\'+stem+'.WAV';
}
// Start independent reads together. Report an earlier catalog error as soon
// as its predecessors finish, even if a later transfer is still pending.
async function addWavesInOrder(target,entries,read){
 const pending=entries.map(async entry=>{
  try{return {value:await read(entry)};}catch(error){return {error};}
 });
 for(const task of pending){
  const result=await task;
  if('error' in result)throw result.error;
  const [name,wave]=result.value;
  target.set(name,wave);
 }
}

// The rest of a creature's voice: every row of its sound list whose file the bundle holds, by the row's own path.
// 1018:1580 opens a row's file through 1020:14fc, which looks its base name up in the egg's ODX, its ODD, then the
// shared libraries, whatever folder the row names. The egg's own sounds beyond those read at the start are one item
// (cat-waves/<CODE>/voice), the shared libraries' further ones another (cat-waves/common), read once for all eggs.
// Each egg's load is started once; a failed one is forgotten, so that the next request starts it again.
function eggVoiceLoader(bundle,resources){
 const loads=new Map(),stemOf=name=>/(?:^|[\\/])([A-Za-z0-9_]{1,8})\.WAV$/i.exec(name)?.[1].toUpperCase();
 let common=null,atStart=null;
 // The shared libraries' sounds read at the start (sounds/<STEM>), by base name, whichever owner's path holds them.
 function startWaves(){
  const waves=new Map();
  for(const [name,wave] of resources.bytes){const stem=stemOf(name);if(stem&&!waves.has(stem))waves.set(stem,wave);}
  for(const [stem,wave] of resources.sharedCatWaves)waves.set(stem,wave);
  for(const [property,stem] of catWaves)if(resources[property])waves.set(stem,resources[property]);
  return waves;
 }
 const voice=async(key,modules)=>{
  if(!Object.hasOwn(bundle.manifest.files,key))return new Map();
  const waves=await loadOddballzVoice(bundle,key);
  for(const [stem,wave] of waves)if(!modules.includes(wave.module))throw Error('Unexpected module for the voice sound '+stem+'.');
  return waves;
 };
 async function load(code){
  const odd=oddballzEggSoundModule(bundle,code),name=code+'_SND';
  const shared=common??=voice('cat-waves/common',['sounds/retail','sounds/base','common/retail']);
  shared.catch(()=>{if(common===shared)common=null;});
  const [table,own,libraries]=await Promise.all([
   namedResource(bundle,'cat-sounds/'+code,'TXT',name,'text/'+name+'.txt',odd),
   voice('cat-waves/'+code+'/voice',[odd.slice(0,-3)+'odx',odd]),shared]);
  const parsed=readOddballzSoundTable(table,''),start=resources.eggWaves.get(code),paths=new Map();
  atStart??=startWaves();
  for(const row of parsed.names){
   const stem=stemOf(row);
   if(!stem)continue;
   const wave=own.get(stem)?.bytes??start?.get(stem)??libraries.get(stem)?.bytes??atStart.get(stem);
   if(wave)paths.set(parsed.root+row,wave);
  }
  return paths;
 }
 return code=>{
  let pending=loads.get(code);
  if(!pending){
   pending=load(code);
   loads.set(code,pending);
   pending.catch(()=>{if(loads.get(code)===pending)loads.delete(code);});
  }
  return pending;
 };
}

export async function loadOddballzShelfWaves(bundle){
 const files=bundle.manifest.files;
 if(!files)return null;
 const foodGroups=[['GR',grubCues],['GR',grubJarCues],['EY',eyeCues]].filter(([,group])=>group.some(([stem])=>Object.hasOwn(files,'sounds/'+stem)));
 // Earlier stageContents=1 exports carried the funnel and Grub groups only.
 const shelfCues=[...cues];
 for(const group of [irisCues,shelfTabCues]){
  if(group.some(([,stem])=>Object.hasOwn(files,'sounds/'+stem)))shelfCues.push(...group);
 }
 if(Object.hasOwn(files,'sounds/EC_ROTA1'))shelfCues.push([44,'EC_ROTA1']);
 if(Object.hasOwn(files,'sounds/CAMERA'))shelfCues.push([12,'CAMERA']);
 const hasShelfWaves=foodGroups.length>0||shelfCues.some(([,name])=>Object.hasOwn(files,'sounds/'+name));
 const hasCatTables=Object.keys(files).some(key=>key.startsWith('cat-sounds/'));
 const hasMagnetWaves=[...magnetCues,...magnetSizeCues].some(([,stem])=>stem!=='MUTATE18'&&Object.hasOwn(files,'sounds/'+stem));
 // 1150:3349 shares slot 85 with the Magnet even in a playpen without its sound group.
 const eggCues=hasMagnetWaves?eggPhysicalCues:[...eggPhysicalCues,[85,'MUTATE18','base']];
 const hasEggPhysicalWaves=eggCues.some(([,stem])=>Object.hasOwn(files,'sounds/'+stem));
 if(!hasShelfWaves){
  if((!hasCatTables&&!hasEggPhysicalWaves)||bundle.manifest.stageContents===1)return null;
  shelfCues.length=0;
 }
 const table=hasShelfWaves||hasEggPhysicalWaves||Object.hasOwn(files,'common/default_sounds')?
  await namedResource(bundle,'common/default_sounds','TXT','ODDSND','text/ODDSND.txt'):null;
 const parsed=table?readOddballzSoundTable(table,''):{names:[]};
 for(const [id,stem] of shelfCues){
  if(parsed.names[id]?.toUpperCase()!==stem+'.WAV')throw Error('Unexpected Oddballz Shelf sound name at '+id+'.');
 }
 const bytes=new Map(await Promise.all(shelfCues.map(async([id,stem])=>[
  parsed.names[id],await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/base')
 ])));
 const individualCues=[[36,'EC_BUTA1','base'],[123,'SS_BUTA1','base'],[37,'EC_BUTB1','base'],[124,'SS_BUTB1','base'],[49,'FE_SPRA1','retail'],[47,'EXPLODE1','base'],[65,'LS_OFF1','retail'],[66,'LS_ON1','retail'],
  [95,'POP','retail'], // Lollipop +120 (1158:bcc3) uses the physical owner's ODDSND root.
  [103,'RG_EMPT1','base'],[104,'RG_FIRE1','base'],[106,'RG_HIT1','base'],[295,'ZZ_XTR1','retail']].filter(([,stem])=>Object.hasOwn(files,'sounds/'+stem));
 const atomicCues=[[76,'MO_FDOT1','base'],[77,'MO_HIGH1','base'],[78,'MO_LOW1','base'],[79,'MO_MDHT1','base'],[80,'MO_MED1','base']];
 const groups=hasShelfWaves?[['Shelf toy',individualCues],['Slime Food',slimeCues],['BigMetalBall',ballCues],['Magnet',hasMagnetWaves?[...magnetCues,...magnetSizeCues]:[]],['Atomic Ball',atomicCues],['Robo Pogo',roboPogoCues]]:[];
 if(hasEggPhysicalWaves)groups.push(['Egg',eggCues.filter(([,stem])=>Object.hasOwn(files,'sounds/'+stem))]);
 for(const [toy,toyCues] of groups){
  if(!toyCues.some(([,stem])=>Object.hasOwn(files,'sounds/'+stem)))continue;
  for(let at=0;at<toyCues.length;at+=4){
   const group=toyCues.slice(at,at+4);
   await addWavesInOrder(bytes,group,async([id,stem,module='retail'])=>{
    const name=parsed.names[id];
    if(name?.toUpperCase()!==stem+'.WAV')throw Error('Unexpected '+toy+' sound name at '+id+'.');
    const wave=await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/'+module);
    return [name,wave];
   });
  }
 }
 for(const [folder,group] of foodGroups){
  for(let at=0;at<group.length;at+=4){
   const reads=await Promise.all(group.slice(at,at+4).map(async([stem,module])=>[
    folder+'\\'+stem+'.WAV',await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/'+module)
   ]));
   for(const [name,data] of reads)bytes.set(name,data);
  }
 }
 const sharedEyeVoice=bytes.get('GR\\EY_IDLE3.WAV');
 if(sharedEyeVoice)bytes.set('EY\\EY_IDLE3.WAV',sharedEyeVoice);
 else if(bytes.has('EY\\GR_IDLE1.WAV'))throw Error('Missing EY_IDLE3 for the original eye sound table.');
 const resources={table,bytes};
 if(hasShelfWaves&&(Object.hasOwn(files,'sounds/DY_PICK1')||Object.hasOwn(files,'sounds/DY_PUT1'))){
  for(const [id,stem,edition='retail'] of [[24,'DY_DROP2'],[25,'DY_PICK1'],[26,'DY_PUT1'],[97,'POP2','base']]){
   if(parsed.names[id]?.toUpperCase()!==stem+'.WAV')throw Error('Unexpected Flavorizer sound at '+id+'.');
   bytes.set(parsed.names[id],await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/'+edition));
  }
 }
 const songs=new Map();
 if(hasShelfWaves&&(Object.hasOwn(files,'sounds/JB_POP1')||Object.hasOwn(files,'sounds/JB_RSET1')||
    Object.keys(files).some(key=>key.startsWith('songs/')))){
  const popBoxCues=[[56,'JB_POP1'],[57,'JB_RSET1']];
  // 1158:5ff4 stops the song through the physical owner's ODDSND slot 96.
  if(Object.hasOwn(files,'sounds/POP1'))popBoxCues.push([96,'POP1']);
  for(const [id,stem] of popBoxCues){
   if(parsed.names[id]?.toUpperCase()!==stem+'.WAV')throw Error('Unexpected Pop Box sound name at '+id+'.');
   bytes.set(parsed.names[id],await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/retail'));
  }
  await addWavesInOrder(songs,[1,2,3,4],async n=>{
   const filename='JB_TUNE'+n+'.WAV',key='songs/'+filename,source=files[key]?.source;
   if(source?.archive!=='ODDBALLZ.Z'||source.path!==key)throw Error('Missing installed Pop Box song '+key+'.');
   return ['\\songs\\'+filename,await bundle.file(key)];
  });
  resources.popBoxSongs=songs;
 }
 resources.sharedCatWaves=new Map();
 const pogoContact=bytes.get('WU_POKE1.WAV');
 if(pogoContact)resources.sharedCatWaves.set('WU_POKE1',pogoContact);
 for(const [,stem] of magnetSizeCues){
  const wave=bytes.get(stem+'.WAV');if(wave)resources.sharedCatWaves.set(stem,wave);
 }
 const sharedCues=[['THUD1','base'],['GROW2','base'],['MUTATE11','base'],['STRETCH1','retail'],['STRETCH2','retail'],
  ['POP','retail'],['POP1','retail'],['POP2','base'],['ZZ_XTR1','retail'],['ZZ_XTR2','retail'],['LO_TRIP1','retail'],
  ['WHISTLE1','base'],['WHISTLE2','retail'],['PAW1','base'],['PAW2','base'],
  ['SLIDE2','retail'],['SPLAT1','retail'],['BONK','retail'],['BONK8','retail'],
  ['BOING','retail'],['MUTATE13','retail'],
  ['EATG5','base'],['EATG6','base'],['EATG7','base'],['EATG8','base'],['EATS7','retail'],['EATS8','retail'],
  ['SWAL2','base'],['SWAL3','retail'],['SWAL4','retail']].filter(([stem])=>Object.hasOwn(files,'sounds/'+stem));
 for(let at=0;at<sharedCues.length;at+=4){
  await addWavesInOrder(resources.sharedCatWaves,sharedCues.slice(at,at+4),async([stem,module])=>{
   const wave=bytes.get(stem+'.WAV')??await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/'+module);
   return [stem,wave];
  });
 }
 // 1158:4f90..50da admits the growth recording on the Atomic Ball's
 // ODDSND owner. These files also serve the active egg's separate root.
 for(const stem of ['STRETCH2','STRETCH1','GROW2','MUTATE11']){
  const wave=resources.sharedCatWaves.get(stem);
  if(wave)bytes.set(stem+'.WAV',wave);
 }
 resources.eggWaves=new Map();
 const eggModules=new Map();
 const eggKeys=Object.keys(files).filter(key=>/^cat-waves\/[A-Z]{2}\/[A-Z0-9_]+$/.test(key));
 for(let at=0;at<eggKeys.length;at+=3){
  const rows=await Promise.all(eggKeys.slice(at,at+3).map(async key=>{
   const [,code,stem]=key.split('/');
   let odd=eggModules.get(code);
   if(odd===undefined){
    odd=oddballzEggSoundModule(bundle,code);
    eggModules.set(code,odd);
   }
   const module=code==='WA'&&stem==='WA_ROAR1'?odd.slice(0,-3)+'odx':odd;
   const wave=await namedResource(bundle,key,'WAV',stem,'sounds/'+stem+'.wav',module);
   return [code,stem,wave];
  }));
  for(const [code,stem,wave] of rows){
   if(!resources.eggWaves.has(code))resources.eggWaves.set(code,new Map());
   resources.eggWaves.get(code).set(stem,wave);
  }
 }
 if(Object.keys(files).some(key=>key==='cat-waves/common'||/^cat-waves\/[A-Z]{2}\/voice$/.test(key)))resources.loadEggVoice=eggVoiceLoader(bundle,resources);
 if(catWaves.some(([,stem])=>Object.hasOwn(files,'sounds/'+stem))||hasCatTables){
  for(const [property,stem] of catWaves){
   const compact=!bundle.manifest.stageContents&&(Object.hasOwn(files,'transforms/names/576')||Object.hasOwn(files,'sounds/DY_PICK1'));
   if((!hasShelfWaves||compact||property==='catDrop')&&!Object.hasOwn(files,'sounds/'+stem))continue;
   resources[property]=bytes.get(stem+'.WAV')??await namedResource(bundle,'sounds/'+stem,'WAV',stem,'sounds/'+stem+'.wav','sounds/retail');
  }
 }
 return resources;
}

// Browser sound is optional. Construction and resume occur in an activating
// event, and requests missed before activation never play later. One audio
// context carries both original outputs: the HMI mixer the playpen uses by
// default and the single SNDPLAYSOUND slot it falls back to.
// Port addition (Sound Options, as in Petz 5): with storage, the context is wrapped by the levels Petz 5 uses
// (shared/browser-sound-output.js), kept under Oddballz's own name: a master gain with Mute, and under it one gain for
// each kind of sound below. A mixed sample sounds through its kind's gain (the kind is the file's place: an egg's own
// sound table has the root ".", so its files are the Oddball's voice and the sounds it makes; the Pop Box plays from
// \songs; every other file is the shelf's, a toy's or the food's). The single Wave slot has the master alone. What the
// program admits, queues and stops is unchanged. backgroundMute (shared, optional) adds its stage before the output.
// introVoices and eggVoices (optional: Sound Options' "Mute intro" and "Mute Oddballz in their eggs", app.js
// createOddballzIntroMute and createOddballzNoCreatureMute): an Oddball sound that starts during the opening tray
// greeting or while the Welcome window is open (introVoices.inIntro()) sounds through introVoices' own gain in front
// of the Oddball kind's, and any later Oddball sound started while every creature is in its egg (eggVoices.inEgg())
// sounds through eggVoices' own gain. Each gain is 0 while its box is ticked and 1 otherwise. Every other kind, and
// every Oddball sound started while a creature is out, hatching or going back, never passes either gain. The single
// Wave slot has no gains of its own: there an in-egg Oddball sound during the intro or during play is not sounded
// while its own box is ticked (the slot falls silent, as it does when a new sound takes it).
export const ODDBALLZ_SOUND_CHANNELS=Object.freeze([{id:'pets',key:'petsVolume',labelKey:'oddballz.sound.creatures'},
 {id:'effects',key:'effectsVolume'},{id:'music',key:'musicVolume'}].map(Object.freeze));
const soundCategory=path=>path.startsWith('\\.\\')?'pets':/^\\songs\\/i.test(path)?'music':'effects';
export function createOddballzPlaypenWaveOutput(win,{storage=null,backgroundMute=null,introVoices=null,eggVoices=null}={}){
 const Audio=win?.AudioContext??win?.webkitAudioContext;
 let context=null,device=null,mixer=null,pending=null,pendingActive=false,disposed=false,levels=null,introGain=null,inEggGain=null;
 const kept={storage,key:'sound-output',channels:ODDBALLZ_SOUND_CHANNELS};
 // Before the browser gives a context, the levels are read and kept all the same: a context without sound stands in.
 const output=()=>levels??createBrowserSoundOutput({createGain:()=>({gain:{},connect(){},disconnect(){}}),destination:{}},kept);
 const gestures=['pointerdown','pointerup','keydown'];
 function silence(){
  try{device?.playWave(null,0);}finally{mixer?.stopAllSamples();}
 }
 function activate(event){
  if(disposed||typeof Audio!=='function')return;
  if(event){
   if(!event.isTrusted||win.navigator?.userActivation?.isActive===false)return;
   if(!win.navigator?.userActivation&&event.type==='pointerdown'&&event.pointerType!=='mouse')return;
  }
  const activated=Boolean(event)&&(win.navigator?.userActivation?.isActive??true);
  try{
   if(!context||context.state==='closed'){
    // Samples of a closed context never end; release them for the program.
    mixer?.stopAllSamples();
    context=new Audio();
    levels=storage?createBrowserSoundOutput(backgroundMute?backgroundMute.attach(context):context,kept):null;
    const sounding=levels?.context??context;
    device=createOddballzWaveDevice(sounding,{cacheSmallPcm:true});
    introGain=levels&&introVoices?context.createGain():null;
    if(introGain){introGain.gain.value=introVoices.enabled?0:1;introGain.connect(levels.destinationFor('pets'));introVoices.changed=()=>{if(introGain)introGain.gain.value=introVoices.enabled?0:1;};}
    inEggGain=levels&&eggVoices?context.createGain():null;
    if(inEggGain){inEggGain.gain.value=eggVoices.enabled?0:1;inEggGain.connect(levels.destinationFor('pets'));eggVoices.changed=()=>{if(inEggGain)inEggGain.gain.value=eggVoices.enabled?0:1;};}
    const petsDestination=()=>introVoices?.inIntro()?introGain??levels.destinationFor('pets'):inEggGain&&eggVoices.inEgg()?inEggGain:levels.destinationFor('pets');
    mixer=createOddballzMixerDevice(sounding,levels?sample=>{
     const kind=sample.category??'effects';
     return kind==='pets'?petsDestination():levels.destinationFor(kind);
    }:undefined);pending=null;pendingActive=false;
   }
   if(context.state==='running'||(pending&&(pendingActive||!activated))||typeof context.resume!=='function')return;
   const resume=Promise.resolve(context.resume());
   pending=resume;pendingActive=activated;
   const settled=()=>{if(pending===resume){pending=null;pendingActive=false;}};
   resume.then(settled,settled);
  }catch{/* Some browsers deny sound even in an active page. A later gesture can retry. */}
 }
 function dispose(){
  if(disposed)return;
  disposed=true;
  if(typeof Audio==='function'){
   for(const type of gestures)win.removeEventListener(type,activate,true);
   win.removeEventListener('pagehide',hide);
  }
  const closing=context;
  try{silence();}catch{/* A device already interrupted by the browser can no longer stop the source. */}
  device=null;mixer=null;context=null;pending=null;levels=null;introGain=null;inEggGain=null;
  if(closing&&closing.state!=='closed'){
   try{void closing.close().catch(()=>{});}catch{/* The stage can still finish closing. */}
  }
 }
 function hide(event){
  if(event.persisted)silence();
  else dispose();
 }
 if(typeof Audio==='function'){
  for(const type of gestures)win.addEventListener(type,activate,true);
  win.addEventListener('pagehide',hide);
 }
 return {dispose,activate,get running(){return !!device&&context.state==='running';},
  // What the Sound Options panel reads and writes (shared/browser-options-panels.js), and the Pop Box panel's Music
  // volume with it: each hears the other's writes (createBrowserSoundLevels). null when the page has no sound.
  soundOptions:storage&&typeof Audio==='function'?createBrowserSoundLevels({snapshot:()=>output().snapshot(),apply:values=>output().setMaster(values)}):null,
  // category: the kind of the file in the slot (resourcePlatform), for the intro and egg voices' boxes alone.
  playWave(bytes,flags,category){
   if(bytes===null){return device?device.playWave(null,flags):1;}
   if(!this.running)return 0;
   if(category==='pets'){
    if(introGain&&introVoices.inIntro())return introVoices.enabled?device.playWave(null,0):device.playWave(bytes,flags);
    if(inEggGain&&eggVoices.enabled&&eggVoices.inEgg())return device.playWave(null,0);
   }
   return device.playWave(bytes,flags);
  },
  samplesPlaying:()=>mixer?mixer.samplesPlaying():0,
  startSample:(sample,done)=>mixer?mixer.startSample(sample,done):-1,
  stopSample(handle,sample){mixer?.stopSample(handle,sample);},
  stopAllSamples(){mixer?.stopAllSamples();}};
}

// Verified in-memory files back both outputs of 1018:1580: the HMI sample
// loader, and the Wave branch's two synchronous opens and three rotating
// locked allocations. Sound bytes stay owned by the bundle.
function resourcePlatform(readFileBytes,output,readShell,callbacks){
 const opened=new Map(),allocations=new WeakMap(),blocks=new Map(),paths=new Map(),kinds=new WeakMap();
 let driver=0,lastError=0;
 return {
  // DS:210a is zero in the playpen, where 1580 may mix through HMI. Mode 1 is
  // the screen saver, which always plays through SNDPLAYSOUND.
  readMode:()=>0,readShell,
  // 11c8:0015 called as (1,-1,window,0) opens the digital driver only. An
  // output without mixing services is a machine whose driver does not open:
  // 1018:1167 then disables mixing for the session (any error but 0x320004).
  hmiInitialize(){
   if(typeof output.startSample!=='function'){lastError=1;return 1;}
   driver=1;return 0;
  },
  hmiDriverReady:()=>driver,hmiLastError:()=>lastError,hmiDriverHandle:()=>0,
  samplesPlaying:()=>output.samplesPlaying(),
  getCallbackCount:callbacks.getCallbackCount,incrementCallbackCount:callbacks.incrementCallbackCount,
  decrementCallbackCount:callbacks.decrementCallbackCount,sampleCallback:callbacks.sampleCallback,
  // 11c8:057e. The file is taken as a RIFF Wave with one 44-byte header: the
  // samples start at 0x2c and the length is the DWORD at 0x28 less 0x2c,
  // held to the file size less 0x36. So a plain file loses its last 44
  // bytes, and one with an extra chunk before "data" plays that chunk too.
  loadSample(path,row){
   const bytes=readFileBytes(path);if(!bytes)return 1;
   const header=new Uint8Array(0x2c);header.set(bytes.subarray(0,0x2c));
   const view=new DataView(header.buffer);
   if(view.getUint32(0,true)!==0x46464952)return 2;
   if(view.getUint16(0x14,true)!==1)return 3;
   let length=(view.getUint32(0x28,true)-0x2c)>>>0;
   const limit=(bytes.length-0x36)>>>0;if(limit<=length)length=limit;
   const bits=view.getUint16(0x22,true),channels=view.getUint16(0x16,true);
   let handle=1;while(blocks.has(handle))handle++;
   blocks.set(handle,bytes.length+0xfe);
   // 1580 overwrites field40 with 1 before every start, so the device reads
   // the file's channel count from its own copy.
   row.sample={bytes,channels,category:soundCategory(path),field10:length,field38:view.getUint32(0x18,true),field3c:bits,field40:channels,
    field44:bits===8?0x8000:0,fieldfc:handle};
   return 0;
  },
  freeSample(sample){blocks.delete(sample.fieldfc);},
  sampleMemorySize:handle=>blocks.get(handle),
  // SOSDIGISTARTSAMPLE leaves the sample handle in the row's first word.
  startSample(row,sample){
   const handle=output.startSample(sample,()=>sample.callback(sample));
   if(handle>=0)row.field0=handle;
  },
  stopAllSamples(){output.stopAllSamples();},
  // One owner's samples (sound-queue.js). An output without it stops them all, as before.
  stopSample(handle,sample){if(typeof output.stopSample==='function')output.stopSample(handle,sample);else output.stopAllSamples();},
  openFile(path,mode,size){
   const bytes=readFileBytes(path);if(!bytes)return -1;
   let handle=0;while(opened.has(handle))handle++;
   opened.set(handle,bytes);paths.set(handle,path);size.value=bytes.length;return handle;
  },
  closeFile(handle){if(!opened.delete(handle))throw Error('Invalid Shelf sound file handle.');},
  readFile(handle,buffer,size){const bytes=opened.get(handle);if(bytes?.length!==size)throw Error('Invalid Shelf sound read.');buffer.set(bytes);kinds.set(buffer,soundCategory(paths.get(handle)));},
  allocateGlobal(flags,size){return {bytes:new Uint8Array(size),locked:false};},
  lockGlobal(handle){handle.locked=true;allocations.set(handle.bytes,handle);return handle.bytes;},
  globalHandle:pointer=>allocations.get(pointer),
  unlockGlobal(handle){if(!handle.locked)throw Error('Shelf Wave allocation already unlocked.');handle.locked=false;},
  freeGlobal(handle){if(handle.locked)throw Error('Shelf Wave allocation still locked.');allocations.delete(handle.bytes);handle.bytes=null;},
  playWave:(bytes,flags)=>output.playWave(bytes,flags,bytes?kinds.get(bytes):undefined)
 };
}

export function bindOddballzShelfWaves(scene,waves,getOutput){
 if(!waves)return;
 if(waves.popBoxSongs)scene.popBoxTunes=Array.from(waves.popBoxSongs.keys());
 scene.createShelfSound=random=>createOddballzShelfSound(waves,getOutput(),random);
}

export function createOddballzShelfSound(resources,output,random,readTicks=()=>Math.floor(performance.now())>>>0){
 const shared=createOddballzSoundSharedState();
 // DS:0d92 (mixing disabled), DS:0d94 (failed driver opens) and DS:6a74
 // (driver opened by 1580) start at zero: the first admitted sound opens the
 // mixer, or disables it when the output has none. The browser activation
 // state gates admission at +214, and both outputs resolve files in the bundle.
 shared.field0d92=0;shared.field0d94=0;shared.field6a74=0;
 let shell;
 function bindShell(target){
  // +214 is the original's "this program is in front" word (WM_ACTIVATEAPP, 11b0:3102): with it clear the program
  // starts no sound. Port deviation (the game goes on sounding in another window or
  // tab): the word no longer follows the browser window's focus or the tab's visibility. It is
  // set for as long as the page has a sounding output, so the game goes on starting its sounds in the background;
  // whether they are heard there is Sound Options' "Mute when the game is in the background" (the output's last
  // gain: shared/browser-sound-output.js). The pointer's own word (target.active, input.js) still follows the focus.
  Object.defineProperty(target,'field214',{configurable:true,get:()=>Number(output.running)});
  // +444 is the INI key "Want Sound Mixing" (default 1). No dialog of the
  // original writes it. +870 is the window handed to the driver.
  target.field216??=0;target.field432??=1;target.field444??=1;target.field2da??=1;target.field2d8??=0;target.field982??=0;target.field54e??='';target.field870??=0;
  shell=target;
  return shell;
 }
 bindShell({active:true});
 const files=new Map(),eggFiles=new Map(),platform=resourcePlatform(path=>eggFiles.get(path)??files.get(path),output,()=>shell,shared.callbacks);
 const soundContext={shared,platform,readTicks,onOverflow(){throw Error('Sound queue full.');}};
 const owner=createOddballzSoundOwner(shared,{...soundContext,random});
 owner.setup(resources.table,'');
 for(const [name,bytes] of resources.bytes)files.set(owner.root+name,bytes);
 // Cat +1c8 uses the active egg table's "." root for the voluntary funnel jump.
 for(const name of ['EC_OPEN1.WAV','EC_CLOS1.WAV']){
  const bytes=resources.bytes.get(name);if(bytes)files.set('\\.\\SOUNDS\\'+name,bytes);
 }
 for(const [filename,bytes] of resources.popBoxSongs??[])files.set(filename,bytes);
 // The selected Cat table supplies both the "." root and the SOUNDS filename.
 for(const [property,stem] of catWaves)if(resources[property])files.set('\\.\\SOUNDS\\'+stem+'.WAV',resources[property]);
 for(const [stem,bytes] of resources.sharedCatWaves??[])files.set('\\.\\SOUNDS\\'+stem+'.WAV',bytes);
 const packet=new Uint8Array(272),view=new DataView(packet.buffer);
 // The voices that have come (loadEggVoice), by egg: the selected egg's are served beside its start-up sounds.
 const voices=new Map();
 // Port addition (units.js): one selected egg for each creature unit, by the unit's number. The original has one.
 const selectedEggs=[];
 const serveVoice=code=>{for(const [path,bytes] of voices.get(code)??[])eggFiles.set(path,bytes);};
 const trayVoices=new Set();
 for(const [code,waves] of resources.eggWaves??[]){
  if([...waves.keys()].some(stem=>stem.startsWith(code+'_LAFF')||stem.startsWith(code+'_EGGG')))trayVoices.add(code);
 }
 function direct(id){
  const d=owner.requestDefaults;
  return owner.admit({loop:d.field3a,pan:d.field3c,pitch:d.field40,volume:d.field44,id,filenameFlag:0},shell);
 }
 return {
  soundContext,bindShell,defaultSounds:resources.table,hasTrayVoice:code=>trayVoices.has(code),
  registerPopBoxTune(filename,bytes){files.set(filename,bytes);},
  // Local Files renamed or deleted one of the player's songs (pop-box-tunes.js): its file goes with it. A sound that
  // is being played keeps the samples it was started with.
  renamePopBoxTune(filename,to){const bytes=files.get(filename);if(bytes===undefined)return false;files.delete(filename);files.set(to,bytes);return true;},
  forgetPopBoxTune(filename){return files.delete(filename);},
  // MYLBPROC (11b8:0f60) stops Cat +23a9 before it copies that owner's
  // request defaults and admits the selected filename. Earlier bundles
  // without Cat sound tables can use the Shelf's loaded physical owner.
  previewPopBoxTune(filename,actorSound=owner){
   actorSound.stop();
   const d=actorSound.requestDefaults;
   return actorSound.admit({loop:d.field3a,pan:d.field3c,pitch:d.field40,volume:d.field44,
    id:0,filename,filenameFlag:filename.charCodeAt(0)},shell);
  },
  // unit: the creature unit that selects (0, the first, when not given). Every unit's selected egg is served; where
  // two eggs name a file alike, the lower unit's is the one found.
  selectEgg(code,unit=0){
   eggFiles.clear();
   selectedEggs[unit]=code;
   for(let i=selectedEggs.length-1;i>=0;i--){
    const selected=selectedEggs[i];if(selected==null)continue;
    for(const [stem,bytes] of resources.eggWaves?.get(selected)??[]){
     eggFiles.set('\\.\\'+eggWaveFilename(selected,stem),bytes);
    }
    serveVoice(selected);
   }
  },
  // Port addition: asks for the rest of an egg's voice (its egg taken out: egg.js; its creature loaded: world.js).
  // Nothing waits for it. Until it has come, a sound of it that is asked for finds no file, as a row whose file no
  // module holds does in the program: 1018:1580 starts nothing that once. Admission draws no random number and
  // nothing of the game reads its answer, so play is the same with the voice or without it. Answers whether it came.
  loadEggVoice(code){
   if(!resources.loadEggVoice)return Promise.resolve(false);
   return resources.loadEggVoice(code).then(paths=>{
    voices.set(code,paths);
    if(selectedEggs.includes(code))serveVoice(code);
    return true;
   },error=>{
    console.warn('Oddballz could not load the voice of '+code+':',error);
    return false;
   });
  },
  irisOpen(){direct(0x28);},
  stepPaintSelector(direction){direct(direction<0?36:123);},
  irisClose(){direct(0x27);},
  buttonClick(even){direct(even?124:37);},
  camera(){if(resources.bytes.has('CAMERA.WAV'))direct(12);},
  refuseEgg(){if(resources.bytes.has('MUTATE18.WAV'))direct(85);},
  turnEggTray(){if(resources.bytes.has('EC_ROTA1.WAV'))direct(44);},
  setShelfMinimized(minimized){
   if(resources.bytes.has(minimized?'EC_MIN1.WAV':'EC_MAX1.WAV'))direct(minimized?42:41);
  },
  // 1150:158f / 15ec: the window-size button asks for 0x29 going to full screen and 0x2a coming back (the tab's two).
  setFullScreen(full){this.setShelfMinimized(!full);},
  open(){direct(0x2b);},
  close(){owner.stop();owner.clear();direct(0x26);},
  busy(){
   // 1150:2441/24a8 clear before +1cc prepares and enqueues the request.
   owner.clear();const d=owner.requestDefaults;
   view.setInt16(0,d.field3a,true);view.setInt32(2,d.field3c,true);view.setInt32(6,d.field40,true);
   view.setInt32(10,d.field44,true);view.setInt16(14,0x2e,true);packet[16]=0;owner.enqueue(packet);
  }
 };
}
