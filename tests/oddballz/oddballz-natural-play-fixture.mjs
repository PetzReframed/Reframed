// Natural-play harness (oddballz-natural-play.test.mjs): the stage, the scripted
// hand, the observers and the report.
//
// The stage is built from the asset tree with the fixtures the other stage
// tests use (original egg scene, stage contents, Transformer forms, shared
// Brain defaults, the egg's own .rdb). What this file adds to them:
//  - the crate the retail program gives the creature (the seven disk eggs, and
//    the creature's own egg when it is a downloaded one);
//  - a sound owner whose output runs: every Wave the tree holds for the tables
//    in use, and a silent mixer on the mocked clock (the playpen's default
//    output, sound-wave.js createOddballzMixerDevice, without an audio device);
//  - the page's profile storage (storage.js on the in-memory origin model), so a
//    visit ends as a closing page does and the next one reads what it saved.
// The hand only moves the pointer and its buttons, one step per stage update.
// Nothing here forces a Brain answer, enters a state or writes a creature or
// toy field. The observers wrap functions to count their calls and run them
// unchanged. The stage is never drawn (except the photo's own capture), so
// random draws made by drawing are absent from the stream, as in the soak.
import {existsSync,readFileSync} from 'node:fs';
import {stockPlaypenClock} from './oddballz-stock-clock-fixture.mjs';
import {addTransformerFilmstrips,readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {readSweepBrainDefaults,readSweepBrainFile,sweepTree} from './oddballz-response-sweep-fixture.mjs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {readOddballzFrameTable} from '../../web/oddballz/art.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {oddballzCrateRects,oddballzFunnelX,oddballzNearFunnel} from '../../web/oddballz/egg.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {readOddballzSoundTable} from '../../web/oddballz/sound-table.js';
import {readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {ODDBALLZ_UPDATE_MS,oddballzCreatureHitBall,oddballzCreaturePickupRect} from '../../web/oddballz/creature.js';
import {oddballzCatOut} from '../../web/oddballz/states.js';
import {captureOddballzPhoto} from '../../web/oddballz/camera.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';

const read=path=>readFileSync(new URL(path,sweepTree));
const present=path=>existsSync(new URL(path,sweepTree));
const json=path=>JSON.parse(read(path).toString('utf8'));

// ---- Roster -------------------------------------------------------------
// index.json lists the thirteen eggs with their origin (retail disk or
// downloaded cabinet), TAG tray and slot.
let rosterRows;
export function naturalRoster(){
 rosterRows??=json('index.json').creatures.map(row=>({...row,directory:row.egg.split('/').pop()}));
 return rosterRows;
}
// The crate of a player with this creature: the disk's seven eggs, and the
// creature's own egg when it had to be installed. 'all' is a crate with every
// downloaded egg installed too.
export function naturalCrate(code,mode){
 return naturalRoster().filter(row=>mode==='all'||row.origin==='retail'||row.code===code);
}

// ---- Sound files ----------------------------------------------------------
const moduleWaves=new Map();
function wavesOf(module){
 if(!moduleWaves.has(module)){
  const found=new Map();
  if(present(module+'/module.json')){
   for(const row of json(module+'/module.json').entries){
    if(row.type==='WAV'&&present(module+'/'+row.file))found.set(String(row.name).toUpperCase(),module+'/'+row.file);
   }
  }
  moduleWaves.set(module,found);
 }
 return moduleWaves.get(module);
}
const waveBytes=new Map();
// The egg's own modules are searched before the shared ones, as 1020:14fc does.
function findWave(stem,egg){
 const key=stem.toUpperCase();
 // common/retail (ODDZREZX.DLL) holds two more: PIG1, which Grinnz's table names, and CHICKEN2.
 for(const module of [egg&&egg+'/odd',egg&&egg+'/odx','sounds/base','sounds/retail','common/retail']){
  if(!module)continue;
  const path=wavesOf(module).get(key);
  if(!path)continue;
  if(!waveBytes.has(path))waveBytes.set(path,read(path));
  return waveBytes.get(path);
 }
 return null;
}
const stemOf=name=>name.split('\\').pop().replace(/\.wav$/i,'');
// Whether any module of the tree holds a Wave of this name (for the report:
// a request the fixture could not serve against one the tree cannot serve).
let everyStem;
export function treeHasWave(stem){
 if(!everyStem){
  everyStem=new Set();
  for(const module of ['sounds/base','sounds/retail','common/retail',...naturalRoster().flatMap(row=>[row.egg+'/odd',row.egg+'/odx'])]){
   for(const key of wavesOf(module).keys())everyStem.add(key);
  }
 }
 return everyStem.has(stem.toUpperCase());
}
const eggSounds=new Map();
function eggSound(row){
 if(!eggSounds.has(row.code)){
  const table=read(row.egg+'/odd/text/'+row.code+'_SND.txt'),waves=new Map();
  for(const name of readOddballzSoundTable(table,'').names){
   const stem=stemOf(name),bytes=findWave(stem,row.egg);
   if(bytes)waves.set(stem,bytes);
  }
  eggSounds.set(row.code,{table,waves});
 }
 return eggSounds.get(row.code);
}
let shelfBytes;
function shelfSounds(table){
 if(!shelfBytes){
  shelfBytes=new Map();
  for(const name of readOddballzSoundTable(table,'').names){
   const bytes=findWave(stemOf(name),null);
   if(bytes)shelfBytes.set(name,bytes);
  }
  // The Grubs' and the eyes' tables name their files under GR\ and EY\
  // (shelf-sound.js loadOddballzShelfWaves stores them that way).
  for(const module of ['sounds/base','sounds/retail'])for(const stem of wavesOf(module).keys()){
   if(!stem.startsWith('GR_')&&!stem.startsWith('EY_'))continue;
   const bytes=findWave(stem,null);
   for(const folder of ['GR','EY'])shelfBytes.set(folder+'\\'+stem+'.WAV',bytes);
  }
 }
 return shelfBytes;
}
let songs;
function popBoxSongs(){
 if(!songs){
  songs=new Map();
  for(const n of [1,2,3,4]){
   const path='songs/JB_TUNE'+n+'.WAV';
   if(present(path))songs.set('\\songs\\JB_TUNE'+n+'.WAV',read(path));
  }
 }
 return songs;
}

let songSet;
const songBytes=()=>songSet??=new Set(popBoxSongs().values());
// The HMI driver's three calls (sound-wave.js createOddballzMixerDevice) with
// no audio device: a sample plays for its own length on the stage clock and
// its completion callback runs at the start of the first update after its end.
export function createSilentMixer(now){
 const playing=new Map();
 const finish=handle=>{const {done}=playing.get(handle);playing.delete(handle);done();};
 return {
  running:true,started:0,
  // admitting: the owner whose request is being admitted (set by the observer), kept with the sample it starts.
  admitting:null,sounding:()=>[...playing.values()],
  playWave:()=>1,
  samplesPlaying:()=>playing.size,
  startSample(sample,done){
   const {bytes,channels,field3c:bits,field38:rate}=sample;
   if((channels!==1&&channels!==2)||(bits!==8&&bits!==16)||!rate)return -1;
   const frames=Math.floor(Math.min(sample.field10,bytes.length-0x2c)/(channels*bits/8));
   if(!(frames>0))return -1;
   let handle=0;while(playing.has(handle))handle++;
   playing.set(handle,{sample,owner:this.admitting,end:now()+(sample.field34+1)*frames*1000/rate,done});
   this.started++;
   return handle;
  },
  stopAllSamples(){for(const handle of [...playing.keys()])finish(handle);},
  advance(){
   const time=now();
   for(const handle of [...playing.keys()].sort((a,b)=>a-b))if(playing.has(handle)&&playing.get(handle).end<=time)finish(handle);
  }
 };
}

// ---- The scene --------------------------------------------------------------
const transformResolvers=new Map();
let playpenTile;
function creatureScene(subject,crate,seed){
 const strip=path=>{
  const frames=readOddballzFrameTable(read(path));
  return {frames,named:name=>frames.find(frame=>frame.name===name)};
 };
 const {code}=subject,base='common/base/',egg=subject.egg+'/odd/';
 const master=read(base+'lnz/MASTER.lnz'),model=file=>readOddballzLnzModel(read(egg+'lnz/'+file),readOddballzLnzModel(master));
 const adult=model(code+'.lnz'),young=model(code+'_SMALL.lnz'),random=createOddballzRandom(seed);
 const tables=createOddballzSpanTables(random);
 const cache=new Map(),animations=n=>{
  if(!cache.has(n)){
   const file=`animations/ODD${n}.bdt`;
   cache.set(n,read((present(base+file)?base:'common/retail/')+file));
  }
  return cache.get(n);
 };
 // A flat coat inside the first colour ramp (texture.js takes no pixel below 10): the photo draws it.
 const texture=new Uint8Array(128*64).fill(15);
 // The subject first (world.js takes scene.eggs[0] nowhere, but the hand does).
 const eggs=[subject,...crate.filter(row=>row.code!==code)].map(row=>(
  {code:row.code,name:row.name,tray:row.tray,slot:row.slot,filmstrip:strip(row.egg+'/odd/filmstrips/'+row.code+'.json')}));
 const scene={shelf:strip(base+'filmstrips/SHLF.json'),funnel:strip(base+'filmstrips/FUNL.json'),eggs,
  // index: the photo's Ballz draw maps colours through it (bundle.js gives colours.index; here colours are indices).
  header:readOddballzBallzHeader(read(base+'animations/ODD.bhd')),animations,drawing:{tables,index:id=>id},
  creatures:new Map([[code,{name:subject.name,model:adult,parents:{primary:adult,secondary:young},
   scripts:read(egg+'scripts/'+code+'.json'),textures:()=>texture}]])};
 if(code==='JE'){
  const library=scene.creatures.get(code);
  library.header=readOddballzBallzHeader(read(egg+'animations/ODD.bhd'));
  library.animations=n=>[10,339,340].includes(n)?read(egg+'animations/ODD'+n+'.bdt'):animations(n);
 }
 return {scene,random};
}

// The stage-contents fixture reads the toys' frame rectangles without their pictures (the stage is not drawn
// here), and a photo draws a toy that overlaps the creature, one it holds, or the Pop Box (11b8:5607, camera.js).
// For the capture alone the frames those draws read are lent flat pixels inside the first colour ramp, and
// they are taken back afterwards: a frame with pixels is recoloured by the Flavorizer (food-filmstrip.js).
function withToyPictures(w,capture){
 const lent=[];
 const lend=frame=>{if(frame&&!frame.pixels){frame.pixels=new Uint8Array(frame.stride*frame.height).fill(15);lent.push(frame);}};
 for(const owner of [...w.list,...(w.secondarySprites??[])]){
  const player=owner?.player;
  if(!player?.strip?.frames)continue;
  lend(player.strip.frames[player.current]);
  if(owner.type===37)lend(player.strip.frames[owner.headFrame]);
 }
 try{return capture();}finally{for(const frame of lent)delete frame.pixels;}
}

// One opening of the playpen (one "visit"): a new world on the given local
// date with the profiles the storage holds. clock.ms is the page's
// performance.now(), mocked by the caller and restarted here.
// timeRate: how many milliseconds of the wall clock pass per millisecond of
// stage time (0: the wall clock stands at date, as in the other stage tests).
export async function openNaturalVisit({subject,crateMode,seed,date,indexedDB,clock,soundLog,timeRate=0}){
 const {code,directory}=subject;
 if(!transformResolvers.has(code))transformResolvers.set(code,loadStockOddballzTransformResolver({[code]:directory}));
 playpenTile??=openStockOddballzPictures().then(pictures=>pictures.filmstrip('common/base','PLAY').frames[0]);
 const resolveTransformation=await transformResolvers.get(code),tile=await playpenTile;
 const crate=naturalCrate(code,crateMode);
 const {scene,random}=creatureScene(subject,crate,seed),{strip,resources,platform}=readOddballzStageContentsFixture();
 addTransformerFilmstrips(resources);
 const brainDefaults=readSweepBrainDefaults();
 const bank=readOddballzSpeciesBrain(readSweepBrainFile(directory,code,'RDB'),brainDefaults);
 if(!bank)throw Error(code+'.rdb did not decode');
 const catSoundTables=new Map(),eggWaves=new Map();
 for(const row of crate){
  const sound=eggSound(row),lower=row.code.toLowerCase();
  catSoundTables.set('\\ptzfiles\\odd\\'+lower+'\\'+lower+'_snd.txt',sound.table);
  eggWaves.set(row.code,sound.waves);
 }
 clock.ms=0;
 const mixer=createSilentMixer(()=>clock.ms);
 const waves={table:resources.shelf.defaultSounds,bytes:shelfSounds(resources.shelf.defaultSounds),eggWaves,popBoxSongs:popBoxSongs()};
 const storage=await openOddballzStorage({indexedDB});
 const profiles=await storage.readCreatureProfiles();
 const pending=[],failures=[];
 const track=promise=>{pending.push(Promise.resolve(promise).catch(error=>{failures.push(error);}));return promise;};
 const eggTips=present(subject.egg+'/odd/text/'+code+'.stb')?new Map([[code,read(subject.egg+'/odd/text/'+code+'.stb')]]):null;
 Object.assign(scene,{colours:{index:id=>id},resolveTransformation,tile,shelf:strip,stageContents:resources,
  measureTextHeight:platform.measureTextHeight,catSoundTables,brainDefaults,
  eggBrainTables:new Map([[code,{RDB:bank}]]),
  creatureProfiles:profiles,cameraAvailable:true,helpAvailable:true,eggInfoAvailable:true,
  rememberCreatureDefaults:defaults=>storage.rememberCreatureDefaults(defaults),
  writeCreatureProfile:delta=>track(storage.writeCreatureProfile(delta)),
  writeToyOptions:(changes,guard)=>track(storage.writeToyOptions(changes,guard||undefined).then(()=>true,()=>false)),
  createShelfSound:rng=>{
   const sound=createOddballzShelfSound(waves,mixer,rng);
   observeSoundPlatform(sound.soundContext.platform,soundLog);
   return sound;
  }});
 if(popBoxSongs().size)scene.popBoxTunes=[...popBoxSongs().keys()];
 if(eggTips)scene.eggTipTables=eggTips;
 const w=createOddballzWorld(scene,{width:1280,height:757},random,
  {readLocalTime:timeRate?()=>new Date(date.getTime()+clock.ms*timeRate):()=>date}),pointer=createOddballzPointer();
 const visit={w,pointer,bank,mixer,storage,profiles,subject,egg:scene.eggs[0],commands:[],photos:0,photoErrors:[],
  step(){
   clock.ms+=ODDBALLZ_UPDATE_MS;
   mixer.advance();
   updateOddballzWorld(w,pointer);
   // 1150:4b86: the draw pass publishes the Shelf layout the next update reads.
   w.publishShelfContents();
   // The page's command word (shell +4): the page answers it and clears it.
   const command=w.shell.field4;
   if(command){
    visit.commands.push(command);w.shell.field4=0;
    if(command===7){
     try{if(withToyPictures(w,()=>captureOddballzPhoto(w)))visit.photos++;}
     catch(error){visit.photoErrors.push(error);}
    }
   }
  },
  // What a closing page does (app.js bindOddballzCreatureProfiles, pagehide).
  async close(){
   w.checkpointActiveCreature();w.checkpointEggTray();w.checkpointShelfPosition();
   await Promise.all(pending);
   storage.close();
   return failures;
  },
  settled:()=>Promise.all(pending).then(()=>failures)};
 return visit;
}
// Row 0x81 is the tray the crate opens on; a downloaded egg can be on tray two.
export async function createNaturalOrigin(subject){
 const origin=memoryOrigin(),storage=await openOddballzStorage({indexedDB:origin.indexedDB});
 await storage.writeToyOptions(new Map([[0x81,subject.tray-1]]));
 storage.close();
 return origin;
}
export const naturalDate=offset=>{const date=stockPlaypenClock();date.setDate(date.getDate()+offset);return date;};

function observeSoundPlatform(platform,log){
 if(!log)return;
 const load=platform.loadSample,open=platform.openFile;
 platform.loadSample=(path,row,mode)=>{
  const status=load(path,row,mode);
  if(status===0)log.loaded++;else log.miss(path,'load status '+status);
  return status;
 };
 platform.openFile=(path,mode,size)=>{
  const handle=open(path,mode,size);
  if(handle===-1)log.miss(path,'open failed');
  return handle;
 };
}

// ---- The hand ---------------------------------------------------------------
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const middle=r=>({x:(r.left+r.right)>>1,y:(r.top+r.bottom)>>1});
const within=(r,x,y,pad=0)=>x>=r.left-pad&&x<=r.right+pad&&y>=r.top-pad&&y<=r.bottom+pad;
const empty=r=>r.left===0&&r.right===0&&r.top===0&&r.bottom===0;
export const NATURAL_TOYS=new Map([[16,'Transformer'],[17,'Seismo-Ball'],[18,'Gravitron'],[19,'Atomic Ball'],[20,'Pop Box'],
 [21,'Robo Pogo'],[22,'Sno-Blaster'],[23,'Flavorizer'],[24,'Liqui-Food'],[25,'Locopop']]);
const OWNERS=new Map([[1,'Shelf'],[5,'hand'],[8,'creature'],[9,'Grub 9'],[10,'Grub 10'],[11,'Grub 11'],[12,'eye 12'],[13,'eye 13'],
 [14,'egg'],[15,'Grubz Hole'],[26,'Switch'],[27,'Transformer shot'],[29,'Snow'],[30,'TextTips'],...NATURAL_TOYS]);
export const ownerName=type=>OWNERS.get(type)??'type '+type;
// publishOddballzShelfContents: the Shelf slot of each toy type.
const SHELF_SLOT=new Map([[16,0],[17,1],[18,2],[19,3],[20,4],[21,5],[22,6],[24,7],[25,8],[15,9],[26,10],[23,11]]);

function* wait(updates){for(let i=0;i<updates;i++)yield;}
function* glide(pointer,x,y,steps){
 const fromX=pointer.x,fromY=pointer.y;
 for(let i=1;i<=steps;i++){pointer.moveTo(fromX+(x-fromX)*i/steps,fromY+(y-fromY)*i/steps);yield;}
}
// Fast left-right motion: 10e0:052f counts a "shake" when the direction of
// the hand changes after runs shorter than four samples, ten times in twenty.
function* shake(pointer,updates,still=()=>true){
 const x=pointer.x,y=pointer.y;
 for(let i=0;i<updates&&still();i++){pointer.moveTo(x+(i&1?8:-8),y);yield;}
 pointer.moveTo(x,y);
}
const body=w=>w.cat.being.rect;
// A floor point beside the creature, outside the Shelf's toy area (a release
// there would put a toy away) and outside the funnel's reach.
function besideCreature(w,side,dx=110,dy=30){
 const {stage}=w,c=middle(body(w)),shelf=w.shelf.rect;
 let x=clamp(c.x+side*dx,40,stage.width-40);
 const y=clamp(c.y+dy,40,stage.height-40);
 if(within(shelf,x,y,30)||oddballzNearFunnel(shelf,x,y))x=clamp(shelf.left-90,40,stage.width-40);
 return {x,y};
}
// The first point near the given part of the body that is on a ball petting
// accepts (Cat +45c, 1160:19c8).
function strokePoint(w,part=0){
 const being=w.cat.being,r=being.rect,c=middle(r),rect={...r};
 const cy=part===0?c.y:part<0?r.top+((r.bottom-r.top)>>2):r.bottom-((r.bottom-r.top)>>2);
 for(const dy of [0,-12,12,-24,24])for(const dx of [0,-15,15,-30,30]){
  const ball=oddballzCreatureHitBall(being,{x:c.x+dx,y:cy+dy},0,0,rect);
  if(ball>=0&&ball<0x43&&ball!==0x41&&ball!==0x42)return {x:c.x+dx,y:cy+dy,dx,dy:cy+dy-c.y,ball};
 }
 return null;
}
function quietSpot(w){
 const {width,height}=w.stage;
 const spots=[[60,60],[width>>1,60],[60,height>>1],[60,height-60],[width>>1,height-60],[width-60,60]];
 for(const [x,y] of spots){
  if(!w.list.some(owner=>owner.shown&&within(owner.type===8?owner.being.rect:owner.rect,x,y,30)))return {x,y};
 }
 return null;
}
function toyPlace(w,toy){
 if(toy.holder===w.shelf)return 'on the shelf';
 if(toy.holder===null)return toy.field5f?'held by the creature':toy.shown?'on the floor':'hidden';
 return toy.holder===w.cat||toy.holder==='cat'?'inside the creature':'put away';
}
const pressPoint=toy=>middle(empty(toy.clampRect)?toy.rect:toy.clampRect);
const out=w=>w.cat.shown&&!w.cat.inEgg&&oddballzCatOut(w.cat);
// Keeps a held toy's own middle on a moving point: the grip offset is
// corrected against the live toy each update.
function* carry(v,toy,target,updates){
 const {w,pointer}=v;
 for(let i=0;i<updates&&toy.held;i++){
  const point=target();
  pointer.moveTo(clamp(pointer.x+clamp(point.x-toy.middle.x,-30,30),10,w.stage.width-10),
   clamp(pointer.y+clamp(point.y-toy.middle.y,-30,30),10,w.stage.height-10));
  yield;
 }
}

// Each action is a generator: one pointer step per stage update. It returns a
// short outcome that the report tallies. A press that takes nothing is an
// outcome, not an error: the stage decides what the hand gets.
const actions={
 *idle(v,arg,timing){
  const spot=quietSpot(v.w);
  if(spot)v.pointer.moveTo(spot.x,spot.y);
  yield* wait(timing.idle);
  return 'waited';
 },
 // Take a toy out (from the Shelf or the floor), carry it to the creature,
 // shake it, keep it there a moment and let go. The Transformer and the
 // Sno-Blaster fire when they are let go; the Flavorizer drips while held
 // over the creature.
 // One time in four (the player's own roll) the toy is thrown instead: let go
 // while the hand still moves fast toward the creature. Every toy has its own
 // "dropped fast" event (speed over 50, e.g. lollipop.js 92, atomic-ball.js 103).
 *toy(v,type,timing,side,roll){
  const {w,pointer}=v,toy=w.resolveSprite(type);
  if(toy?.type!==type)return 'no owner on this stage';
  if(!out(w))return 'creature not out';
  const from=toyPlace(w,toy);
  if(from!=='on the shelf'&&from!=='on the floor')return 'toy '+from;
  if(from==='on the shelf'&&!w.shelf.field7f73)return 'shelf closed';
  const at=pressPoint(toy);
  pointer.moveTo(at.x,at.y);yield;yield;
  pointer.leftDown();yield;
  if(!toy.held){pointer.leftUp();yield;return 'press '+from+' took nothing';}
  const to=besideCreature(w,side);
  yield* glide(pointer,to.x,to.y,timing.glide);
  yield* shake(pointer,timing.shake,()=>toy.held);
  if(type===23)yield* carry(v,toy,()=>{const c=middle(body(w));return {x:c.x,y:c.y-16};},timing.drip);
  else yield* wait(timing.hold);
  if(!toy.held){pointer.leftUp();yield;return 'left the hand while held';}
  if(type===23){const away=besideCreature(w,side);yield* glide(pointer,away.x,away.y,timing.glide);}
  if(roll===0){
   const toward=middle(body(w)).x<pointer.x?-1:1,fling=()=>pointer.moveTo(clamp(pointer.x+toward*timing.fling,10,w.stage.width-10),pointer.y);
   fling();yield;fling();yield;
   fling();pointer.leftUp();yield;
   yield* wait(timing.afterDrop);
   return 'taken '+from+' and thrown';
  }
  pointer.leftUp();yield;
  yield* wait(timing.afterDrop);
  return 'taken '+from+' and let go';
 },
 // Pick a loose toy up from the floor and put it back in its place.
 *putBack(v,type,timing){
  const {w,pointer}=v,toy=w.resolveSprite(type);
  if(toy?.type!==type)return 'no owner on this stage';
  const place=toyPlace(w,toy);
  if(place==='on the shelf')return 'already home';
  if(place!=='on the floor')return 'toy '+place;
  if(!w.shelf.field7f73)return 'shelf closed';
  const at=pressPoint(toy);
  pointer.moveTo(at.x,at.y);yield;yield;
  pointer.leftDown();yield;
  if(!toy.held){pointer.leftUp();yield;return 'press on the floor took nothing';}
  const home=middle(w.shelf.contents.toyBounds);
  yield* glide(pointer,home.x,home.y,timing.glide);
  yield;
  pointer.leftUp();yield;
  return toy.holder===w.shelf?'put back':'let go over the shelf, not stored';
 },
 // Pull a Grub out of the Grubz Hole and dangle it over the creature.
 *grub(v,arg,timing,side){
  const {w,pointer}=v,jar=w.resolveSprite(15);
  if(!out(w))return 'creature not out';
  if(jar?.type!==15||jar.holder!==w.shelf||!w.shelf.field7f73)return 'Grubz Hole not on the open shelf';
  pointer.moveTo(jar.middle.x,jar.middle.y);yield;yield;yield;
  pointer.leftDown();yield;
  const grub=w.foodOwners.find(food=>food.held);
  if(!grub){pointer.leftUp();yield;return 'no Grub came out';}
  const r=body(w),c=middle(r);
  yield* glide(pointer,clamp(c.x+side*40,20,w.stage.width-20),clamp(r.top-20,20,w.stage.height-20),timing.glide);
  let held=0;
  while(held<timing.grubOffer&&grub.held){held++;yield;}
  const taken=!grub.held;
  pointer.leftUp();yield;
  return taken?'Grub left the hand by itself':'Grub dangled, then dropped';
 },
 // The Slime Tube: hold the hand over its bars (that opens them, 1150:1e8a),
 // then take the Liqui-Food out and leave it by the creature.
 *tube(v,arg,timing,side){
  const {w,pointer}=v,tube=w.resolveSprite(24);
  if(tube?.type!==24)return 'no owner on this stage';
  if(!out(w))return 'creature not out';
  if(tube.holder!==w.shelf)return 'Liqui-Food not home';
  if(!w.shelf.field7f73)return 'shelf closed';
  const at=middle(w.shelf.contents.slots[7]);
  pointer.moveTo(at.x,at.y);
  let open=0;
  for(let i=0;i<timing.tubeHover;i++){yield;if(w.shell.field43c)open++;}
  if(!open)return 'hand over the bars, they stayed shut';
  pointer.leftDown();yield;
  if(!tube.held){pointer.leftUp();yield;return 'bars opened, press took nothing';}
  const to=besideCreature(w,side,70,10);
  yield* glide(pointer,to.x,to.y,timing.glide);
  yield* wait(timing.hold);
  pointer.leftUp();yield;
  yield* wait(timing.afterDrop);
  return 'bars opened, Liqui-Food taken and let go';
 },
 // A hungry creature swatting the closed Tube (1170:05c0): the hand over the
 // bars is the exit the player has. Stays until the swatting stops.
 *offerTube(v,arg,timing){
  const {w,pointer}=v,tube=w.resolveSprite(24);
  if(tube?.type!==24||tube.holder!==w.shelf||!w.shelf.field7f73)return 'Liqui-Food not home';
  const at=middle(w.shelf.contents.slots[7]);
  pointer.moveTo(at.x,at.y);
  const begging=()=>w.cat.gs.state===15&&w.cat.targetType===24;
  let held=0;
  while(held<timing.tubeOffer&&begging()){held++;yield;}
  v.tubeOffers.push({updates:held,ended:!begging(),global:w.cat.gs.state,local:w.cat.sm.state,update:w.updates});
  yield* wait(timing.hold);
  return begging()?'swatting went on under the hand':'swatting ended under the hand';
 },
 // Change the Flavorizer's colour, drip it on the creature and on the Tube,
 // and put it back.
 *flavor(v,arg,timing,side){
  const {w,pointer}=v,dropper=w.resolveSprite(23),tube=w.resolveSprite(24);
  if(dropper?.type!==23)return 'no owner on this stage';
  if(!out(w))return 'creature not out';
  if(dropper.holder!==w.shelf||!w.shelf.field7f73)return 'Flavorizer not on the open shelf';
  const arrow=middle(w.shelf.contents.buttons[side>0?8:7]),before=w.shell.field404;
  pointer.moveTo(arrow.x,arrow.y);yield;yield;
  pointer.leftDown();yield;pointer.leftUp();yield;yield;
  const changed=w.shell.field404!==before;
  const at=pressPoint(dropper);
  pointer.moveTo(at.x,at.y);yield;yield;
  pointer.leftDown();yield;
  if(!dropper.held){pointer.leftUp();yield;return 'press on the Flavorizer took nothing';}
  yield* carry(v,dropper,()=>{const c=middle(body(w));return {x:c.x,y:c.y-16};},timing.drip+timing.glide);
  if(dropper.held&&tube?.type===24&&tube.holder===w.shelf)
   yield* carry(v,dropper,()=>{const c=middle(w.shelf.contents.slots[7]);return {x:c.x,y:c.y-16};},timing.drip);
  if(!dropper.held){pointer.leftUp();yield;return 'left the hand while held';}
  const home=middle(w.shelf.contents.toyBounds);
  yield* glide(pointer,home.x,home.y,timing.glide);
  yield;
  pointer.leftUp();yield;
  return (changed?'colour changed, ':'colour kept, ')+(dropper.holder===w.shelf?'dripped and put back':'dripped, not stored');
 },
 // Hold the left button on the body and rub slowly from side to side.
 *stroke(v,arg,timing){
  const {w,pointer}=v,{cat}=w;
  if(!out(w))return 'creature not out';
  const spot=strokePoint(w);
  if(!spot)return 'no pettable ball found';
  const point=i=>{
   const c=middle(body(w)),phase=i%(2*timing.strokeRun);
   const offset=(phase<timing.strokeRun?phase:2*timing.strokeRun-phase)-(timing.strokeRun>>1);
   return {x:c.x+spot.dx+offset*timing.strokeStep,y:c.y+spot.dy};
  };
  let p=point(0),petting=0;
  pointer.moveTo(p.x,p.y);yield;
  pointer.leftDown();
  for(let i=0;i<timing.stroke;i++){
   p=point(i);pointer.moveTo(p.x,p.y);yield;
   if(cat.gs.state===6)petting++;
  }
  pointer.leftUp();yield;
  return petting?'petting was entered':'stroked, no petting';
 },
 // Short quick rubs on three parts of the body.
 *tickle(v,arg,timing){
  const {w,pointer}=v,{cat}=w;
  if(!out(w))return 'creature not out';
  let touched=0,petting=0;
  for(const part of [-1,0,1]){
   const spot=strokePoint(w,part);
   if(!spot)continue;
   touched++;
   pointer.moveTo(spot.x,spot.y);yield;
   pointer.leftDown();
   for(let i=0;i<timing.tickle;i++){
    const c=middle(body(w));
    pointer.moveTo(c.x+spot.dx+(i&1?5:-5),c.y+spot.dy);yield;
    if(cat.gs.state===6)petting++;
   }
   pointer.leftUp();yield;yield;yield;
  }
  return !touched?'no pettable ball found':petting?'tickled, petting was entered':'tickled, no petting';
 },
 // Wave the empty hand quickly beside the creature.
 *wave(v,arg,timing,side){
  const {w,pointer}=v;
  if(!out(w))return 'creature not out';
  const to=besideCreature(w,side,90,-20);
  yield* glide(pointer,to.x,to.y,timing.glide);
  yield* shake(pointer,timing.shake);
  return 'waved';
 },
 // The call: a left double click on empty floor (10c0:28a9, event 15).
 *call(v){
  const {w,pointer}=v;
  const spot=quietSpot(w);
  if(!spot)return 'no empty spot for the double click';
  pointer.moveTo(spot.x,spot.y);yield;yield;
  pointer.leftDoubleClick();yield;
  return 'called';
 },
 // Lift the creature with the right button, carry it, shake it, put it down.
 *pickup(v,arg,timing,side){
  const {w,pointer}=v,{cat}=w;
  if(!out(w))return 'creature not out';
  const lifted=yield* lift(v);
  if(!lifted)return 'right press did not lift it';
  const c=middle(body(w));
  const to=besideCreature(w,side,170,-90);
  yield* glide(pointer,to.x,clamp(Math.min(to.y,c.y-60),80,w.stage.height-80),timing.glide);
  yield* shake(pointer,timing.shake,()=>cat.held);
  if(!cat.held){pointer.rightUp();yield;return 'left the hand while carried';}
  pointer.rightUp();yield;
  yield* wait(timing.afterDrop);
  return 'lifted, shaken and put down';
 },
 // Carry the creature to the funnel, let go, and when the egg is back in the
 // crate take it out again.
 *funnel(v,arg,timing){
  const {w,pointer}=v,{cat}=w;
  if(!out(w))return 'creature not out';
  if(!(w.shelf.field7f73&&w.shelf.field7f77))return 'crate closed';
  const lifted=yield* lift(v);
  if(!lifted)return 'right press did not lift it';
  for(let i=0;i<timing.funnelCarry&&cat.held&&!w.crate.funnel;i++){
   const shelf=w.shelf.rect,m=cat.being.middle,target={x:oddballzFunnelX(shelf),y:shelf.top-70};
   pointer.moveTo(clamp(pointer.x+clamp(target.x-m.x,-25,25),10,w.stage.width-10),clamp(pointer.y+clamp(target.y-m.y,-25,25),10,w.stage.height-10));
   yield;
  }
  if(!cat.held){pointer.rightUp();yield;return 'left the hand while carried';}
  if(!w.crate.funnel){pointer.rightUp();yield;return 'funnel did not open';}
  yield;yield;
  pointer.rightUp();yield;
  for(let i=0;i<timing.funnelFall&&!(cat.inEgg&&!w.crate.out.length);i++)yield;
  if(!(cat.inEgg&&!w.crate.out.length))return 'let go at the funnel, did not return to the crate';
  v.returns++;
  yield* wait(timing.away);
  const again=yield* takeEggOut(v,timing);
  return 'returned through the funnel; '+again;
 },
 // The Switch: lights off, a while in the dark, lights on.
 *lights(v,arg,timing){
  const {w,pointer}=v,light=w.resolveSprite(26);
  if(light?.type!==26||light.holder!==w.shelf||!w.shelf.field7f73)return 'Switch not on the open shelf';
  const press=function*(){
   const at=middle(w.shelf.contents.slots[10]);
   pointer.moveTo(at.x,at.y);yield;yield;
   pointer.leftDown();yield;pointer.leftUp();yield;
  };
  const before=w.lightsOn;
  yield* press();
  if(w.lightsOn===before)return 'press did not switch';
  const spot=quietSpot(w);
  if(spot)pointer.moveTo(spot.x,spot.y);
  yield* wait(timing.dark);
  yield* press();
  return w.lightsOn===before?(before?'off, then on again':'on, then off again'):'second press did not switch';
 },
 // The Shelf's other buttons (shelf-contents.js, 1150:142b..): Egg Info (1),
 // Help (0), and the crate's tab (9) shut and open again. The page answers the
 // first two with its own windows; here their command words are only counted.
 *shelfButtons(v,arg,timing){
  const {w}=v,{shelf}=w;
  if(!shelf.field7f73)return 'shelf closed';
  const commands=v.commands.length;
  yield* pressButton(v,1);
  yield* pressButton(v,0);
  const open=shelf.field7f77;
  yield* pressButton(v,9);
  const changed=shelf.field7f77!==open;
  yield* wait(timing.hold);
  if(changed)yield* pressButton(v,9);
  return (v.commands.length-commands)+' page commands; crate tab '+(!changed?'did not answer':shelf.field7f77===open?'shut and opened':'not restored');
 },
 // The Shelf's camera button.
 *photo(v){
  const {w,pointer}=v;
  if(!w.crate.out.length)return 'no egg out';
  const at=middle(w.shelf.contents.buttons[4]),before=v.photos,errors=v.photoErrors.length;
  pointer.moveTo(at.x,at.y);yield;yield;
  pointer.leftDown();yield;pointer.leftUp();yield;yield;
  return v.photoErrors.length>errors?'capture threw':v.photos>before?'photo taken':'button did not answer';
 },
 // Take back what the creature is holding.
 *snatch(v,arg,timing,side){
  const {w,pointer}=v,type=w.cat.attachedType;
  if(!type)return 'creature holds nothing';
  const toy=w.resolveSprite(type);
  if(toy?.type!==type)return 'held object has no owner';
  const at=middle(toy.rect);
  pointer.moveTo(at.x,at.y);yield;
  pointer.leftDown();yield;
  if(!toy.held){pointer.leftUp();yield;return 'press on the held '+ownerName(type)+' took nothing';}
  const to=besideCreature(w,side,200,-40);
  yield* glide(pointer,to.x,to.y,timing.glide);
  pointer.leftUp();yield;
  return ownerName(type)+' taken from the creature';
 },
 // The creature went into its egg on the floor: leave it alone.
 *waitForEgg(v,arg,timing){
  const spot=quietSpot(v.w);
  if(spot)v.pointer.moveTo(spot.x,spot.y);
  for(let i=0;i<timing.idle&&v.w.cat.inEgg;i++)yield;
  return v.w.cat.inEgg?'still in its egg on the floor':'came out by itself';
 },
 *takeEggOut(v,arg,timing){return yield* takeEggOut(v,timing);},
 // Something else holds the hand's claim: let both buttons go.
 *letGo(v){
  v.pointer.leftUp();v.pointer.rightUp();yield;yield;yield;
  return v.w.held?'hand still claimed':'hand freed';
 },
};
function* pressButton(v,button){
 const at=middle(v.w.shelf.contents.buttons[button]);
 v.pointer.moveTo(at.x,at.y);yield;yield;
 v.pointer.leftDown();yield;v.pointer.leftUp();yield;yield;
}
function* lift(v){
 const {w,pointer}=v,{cat}=w,at=middle(oddballzCreaturePickupRect(cat.being));
 pointer.moveTo(at.x,at.y);yield;
 pointer.rightDown();yield;
 if(cat.held)return true;
 pointer.rightUp();yield;
 return false;
}
// The egg is in the crate: turn to its tray if needed, press its slot, carry
// the egg to the floor and wait for the hatch.
function* takeEggOut(v,timing){
 const {w,pointer,egg}=v,{cat}=w;
 if(w.crate.out.length)return 'egg not in the crate';
 // A crate left shut by its tab is opened first.
 if(w.shelf.field7f73&&!w.shelf.field7f77)yield* pressButton(v,9);
 if(!(w.shelf.field7f73&&w.shelf.field7f77))return 'crate closed';
 for(let turn=0;turn<3&&w.crate.tray!==egg.tray;turn++){
  const arrow=middle(w.shelf.contents.buttons[11]);
  pointer.moveTo(arrow.x,arrow.y);yield;yield;
  pointer.leftDown();yield;pointer.leftUp();yield;yield;
 }
 if(w.crate.tray!==egg.tray)return 'tray did not turn to the egg';
 const at=middle(oddballzCrateRects(w.crate,w.place).slots[egg.slot-1]);
 pointer.moveTo(at.x,at.y);yield;yield;
 pointer.leftDown();yield;
 if(!w.egg.held){pointer.leftUp();yield;return 'press on the crate slot took no egg';}
 if(w.egg.code!==egg.code){pointer.leftUp();yield;return 'press took another egg ('+w.egg.code+')';}
 yield* glide(pointer,timing.hatchSpot.x,timing.hatchSpot.y,timing.glide);
 yield;yield;
 pointer.leftUp();yield;
 for(let i=0;i<timing.hatchWait&&cat.inEgg;i++)yield;
 if(cat.inEgg)return 'egg taken out, not hatched in '+timing.hatchWait+' updates';
 v.hatches++;
 return 'egg taken out and hatched';
}

// The player: a fixed cycle of actions with pauses, rotated and paced by the
// seed through its own small generator (never the stage's stream). Three
// things it does out of turn, as a person would: it takes the egg out when the
// creature is in the crate, it offers the Tube to a creature that has swatted
// the closed bars for a while, and now and then it takes back what the
// creature is holding.
export function createNaturalPlayer({seed,cycle,timing}){
 let state=(Math.imul(seed,2654435761)^0x5bd1e995)>>>0;
 const draw=()=>{state=(Math.imul(state,1103515245)+12345)>>>0;return state>>>16;};
 let position=draw()%cycle.length,side=1,running=null,nextAt=1,lastSnatch=-Infinity,lastOffer=-Infinity,quiet=false;
 const tallies=new Map(),log=[];
 function finish(update,outcome){
  const key=running.name+(running.arg===undefined?'':' '+(NATURAL_TOYS.get(running.arg)??running.arg));
  if(!tallies.has(key))tallies.set(key,new Map());
  const rows=tallies.get(key);rows.set(outcome,(rows.get(outcome)??0)+1);
  log.push('u'+running.started+'-'+update+' '+key+': '+outcome);
  if(log.length>timing.keptActions)log.shift();
  running=null;nextAt=update+1+timing.gapLeast+draw()%timing.gapSpread;
 }
 return {
  tallies,log,
  // A new visit has a new pointer: whatever was running is over.
  // In a quiet visit the player takes the egg out and then only watches.
  newVisit(watching=false){running=null;nextAt=1;lastSnatch=-Infinity;lastOffer=-Infinity;quiet=watching;},
  act(v,update,observed){
   const {w}=v;
   if(!running){
    if(update<nextAt)return;
    let name,arg;
    if(w.held||v.pointer.left||v.pointer.right)name='letGo';
    else if(w.cat.inEgg)name=w.crate.out.length?'waitForEgg':'takeEggOut';
    else if(quiet)name='idle';
    else if(observed.tubeLoop>=timing.tubeOfferAfter&&update-lastOffer>timing.tubeOfferAfter){name='offerTube';lastOffer=update;}
    else if(observed.holding>=timing.snatchAfter&&update-lastSnatch>timing.snatchEvery){name='snatch';lastSnatch=update;}
    else{[name,arg]=cycle[position++%cycle.length];}
    side=-side;
    running={name,arg,started:update,steps:0,script:actions[name](v,arg,timing,side,draw()%4)};
   }
   const {done,value}=running.script.next();
   running.steps++;
   if(done)finish(update,value);
   else if(running.steps>timing.actionMost){
    v.pointer.leftUp();v.pointer.rightUp();
    finish(update,'stopped after '+timing.actionMost+' updates');
   }
  },
  position:()=>running?'"'+running.name+(running.arg===undefined?'':' '+running.arg)+'" started at update '+running.started+', pointer step '+running.steps:
   'between actions; last: '+(log.at(-1)??'none')
 };
}
export const NATURAL_ACTIONS=Object.keys(actions);

// ---- Observers and invariants -----------------------------------------------
const bump=(map,key,by=1)=>map.set(key,(map.get(key)??0)+by);
const sameWords=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
const integer=Number.isInteger;

// What one creature's sessions gathered. One of these lives across all seeds
// and visits of a creature; newVisit() attaches it to a fresh world.
export function createNaturalRecord(names,limits){
 return {names,limits,
  globals:new Map(),locals:new Map(),events:new Map(),choices:new Map(),stored:new Map(),pairs:new Map(),
  targets:new Map(),attached:new Map(),commands:new Map(),
  sounds:new Map(),soundStatus:new Map(),soundMisses:new Map(),soundLoaded:0,soundStarted:0,
  stays:{global:new Map(),local:new Map()},episodes:new Map(),tubeLoops:[],tubeOffers:[],
  violations:new Map(),checks:{saves:0,loads:0,sameDayLoads:0,checkpoints:0,storageReads:0},
  extent:{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity},
  updates:0,out:0,inEgg:0,dark:0,queueOverflows:0,hatches:0,returns:0,photos:0,ageSteps:[],
  flag(kind,detail,where){
   const row=this.violations.get(kind);
   if(row)row.count++;
   else this.violations.set(kind,{count:1,detail,where});
  }};
}

const DEEP_SCAN_EVERY=8;
// Attaches the record to one world. after(update) runs after every stage
// update and returns what the player may react to.
export function observeNaturalVisit(record,v,label){
 const {w}=v,{cat,brain}=w,{names,limits}=record;
 const where=update=>label+' update '+update+' ('+cat.gs.state+' '+(names.global[cat.gs.state]??'?')+' / '+cat.sm.state+' '+
  (names.local[cat.sm.state]??'?')+', target '+cat.targetType+', attached '+cat.attachedType+', packet '+cat.responsePacket.slice(0,3).join('/')+')';
 let current=0;
 const flag=(kind,detail)=>record.flag(kind,detail,where(current));

 // The Brain's two selectors and its pair recorder.
 const choose=brain.chooseEvent,take=brain.takePending,recordEvent=brain.recordEvent;
 brain.chooseEvent=index=>{
  const packet=choose.call(brain,index);
  if(packet[2]>=0)bump(record.choices,packet[1]+'>'+packet[2]);
  return packet;
 };
 brain.takePending=()=>{
  const packet=take.call(brain);
  if(packet[1]===-2)bump(record.choices,'g>'+packet[2]);
  return packet;
 };
 if(typeof recordEvent==='function')brain.recordEvent=(event,detail)=>{
  bump(record.pairs,event+':'+detail);
  return recordEvent.call(brain,event,detail);
 };

 // Sound owners: every request, and what the admission (1018:1580) answered.
 const watched=new Set();
 for(const owner of [...w.list,...w.secondarySprites,...(w.foodOwners??[])]){
  const sound=owner?.sound;
  if(!sound||typeof sound.admit!=='function'||watched.has(sound))continue;
  watched.add(sound);
  const admit=sound.admit,who=ownerName(owner.type);
  sound.admit=(request,shell)=>{
   let what;
   if(request.filenameFlag)what='file '+String(request.filename).split('\\').pop();
   else{
    const id=request.id;
    if(sound.table===null)what='(no table) '+id;
    else if(!integer(id)||id<0||id>=sound.nameCount){
     what='row '+id+' outside the table';
     flag('sound request outside the owner\'s table',who+' asked for row '+id+' of a table of '+sound.nameCount+' names');
    }else what=id+' '+stemOf(sound.table.names[id]);
   }
   bump(record.sounds,who+' '+what);
   const before=v.mixer.admitting;
   v.mixer.admitting=owner;
   let status;
   try{status=admit(request,shell);}finally{v.mixer.admitting=before;}
   bump(record.soundStatus,status);
   return status;
  };
 }

 // Save and load: what 1913 saved is what 1a22 reads back.
 const brainCopy=()=>({events:brain.events.slice(),responses:brain.responses.slice(),groups:brain.groups.slice()});
 const brainSame=(a,b)=>['events','responses','groups'].every(bank=>a[bank].length===b[bank].length&&sameWords(a[bank],b[bank]));
 const save=w.saveSelectedCreature,load=w.loadCreature;
 w.saveSelectedCreature=()=>{
  const selected=w.shell.eggTray!==-1&&w.shell.eggSlot!==-1&&!!cat.sliders;
  // 1913 saves the tables the Brain holds now (1120:0d4a), then the sliders.
  const before=selected&&cat.code?{code:cat.code,tray:w.shell.eggTray,slot:w.shell.eggSlot,brain:brainCopy(),
   sliders:cat.sliders.map(slider=>slider.value),date:w.shell.openingDate.join('/')}:null;
  const result=save();
  if(before){record.saved=before;record.checks.saves++;}
  return result;
 };
 w.loadCreature=code=>{
  const result=load(code);
  record.checks.loads++;
  const last=record.saved;
  if(last&&last.code===code&&last.tray===w.shell.eggTray&&last.slot===w.shell.eggSlot){
   // 1a22 compares the profile's date rows with the date this opening captured.
   const sameDay=last.date===w.shell.openingDate.join('/');
   if(!brainSame(last.brain,brain))flag('load: the Brain tables differ from the saved ones',code+' loaded after a save');
   const age=cat.sliders[14].value;
   if(sameDay){
    record.checks.sameDayLoads++;
    // 1a22 restores rows 6..17, then sets Energy-side sliders 9, 1 and 4.
    const differ=[0,2,3,5,6,7,8,10,11].filter(i=>cat.sliders[i].value!==last.sliders[i]);
    if(differ.length)flag('load: sliders differ from the saved ones on the same day',
     differ.map(i=>'slider '+i+' saved '+last.sliders[i]+' loaded '+cat.sliders[i].value).join(', '));
    if(age!==last.sliders[14])flag('load: age differs from the saved one on the same day','saved '+last.sliders[14]+' loaded '+age);
   }else{
    // A new date adds 6 to a nonzero age (1a22, bank[14].add(6)).
    const expected=last.sliders[14]>0?Math.min(100,last.sliders[14]+6):0;
    record.ageSteps.push(last.sliders[14]+'>'+age);
    if(age!==expected)flag('load: age on a new day is not the saved age plus six','saved '+last.sliders[14]+' loaded '+age+' expected '+expected);
   }
  }
  return result;
 };
 // What the storage holds must be what the last visit saved.
 if(record.saved){
  record.checks.storageReads++;
  const last=record.saved,rows=v.profiles.integers,stored=v.profiles.learned.get(last.code);
  const differ=[];
  for(let i=0;i<15;i++){
   const value=rows.get(last.tray+'/'+last.slot+'/'+(i+6));
   if(value!==last.sliders[i])differ.push('row '+(i+6)+' saved '+last.sliders[i]+' stored '+value);
  }
  if(differ.length)record.flag('storage: slider rows differ from the last save',differ.join(', '),label+' at opening');
  if(!stored||!brainSame(last.brain,stored))record.flag('storage: the learned Brain differs from the last save',last.code,label+' at opening');
 }

 const machines=[['global',cat.gs],['local',cat.sm]];
 const histories={global:Int16Array.from(cat.gs.history),local:Int16Array.from(cat.sm.history)};
 const stay={global:0,local:0};
 let episode={key:'',length:0,start:0},tube=null,holding=0,stuckHand=0,catOff=0,tug=0,storedId=cat.field9273;
 const lost=new Map(),transitions=[],shelved=new Map();
 const loose=owner=>owner.shown&&owner.holder===null&&!owner.held&&!owner.heldRight&&!owner.field5f;
 const closeEpisode=()=>{
  if(!episode.length)return;
  const best=record.episodes.get(episode.key);
  if(!best||best.length<episode.length)record.episodes.set(episode.key,{length:episode.length,where:label+' from update '+episode.start});
 };
 const closeTube=(update,how)=>{
  if(!tube)return;
  record.tubeLoops.push({label,from:tube.start,updates:update-tube.start,swats:tube.swats,handOver:tube.handOver,swatOpen:tube.swatOpen,how});
  tube=null;
 };

 function after(update){
  current=update;record.updates++;
  const global=cat.gs.state,local=cat.sm.state,isOut=out(w);
  // -- Coverage.
  bump(record.globals,global);bump(record.locals,local);
  const heard=cat.heard??[];
  for(const entry of heard){
   if(entry[0]==='event')bump(record.events,entry[1]);else record.queueOverflows++;
  }
  heard.length=0;
  if(w.trace.length>4096)w.trace.length=0;
  if(cat.field9273!==storedId){storedId=cat.field9273;if(storedId>=0)bump(record.stored,storedId);}
  if(cat.inEgg)record.inEgg++;else if(isOut)record.out++;
  if(!w.lightsOn)record.dark++;
  if(isOut&&cat.targetType){
   const key=cat.targetType;
   if(!record.targets.has(key))record.targets.set(key,new Map());
   bump(record.targets.get(key),global);
  }
  if(cat.attachedType)bump(record.attached,cat.attachedType+' in '+global+'/'+local);

  // -- State validity and dwell.
  if(!integer(global)||global<1||global>=names.global.length)flag('global state outside the table','global '+global);
  if(!integer(local)||local<1||local>=names.local.length)flag('local state outside the table','local '+local);
  for(const [kind,machine] of machines){
   if(sameWords(histories[kind],machine.history))stay[kind]++;
   else{
    histories[kind].set(machine.history);stay[kind]=1;
    transitions.push('update '+update+': '+kind+' -> '+machine.state+' '+(names[kind][machine.state]??'?'));
    if(transitions.length>limits.keptTransitions)transitions.shift();
   }
   // A creature in the hand, in its egg or frozen is waiting for the player.
   if(!isOut||cat.held)stay[kind]=0;
   const best=record.stays[kind].get(machine.state);
   if(stay[kind]&&(!best||best.length<stay[kind]))record.stays[kind].set(machine.state,{length:stay[kind],where:label+' until update '+update});
   const exempt=kind==='local'?limits.localStayExempt:limits.globalStayExempt,most=kind==='local'?limits.localStay:limits.globalStay;
   if(stay[kind]===most+1&&!exempt.has(machine.state))
    flag(kind+' state '+machine.state+' '+(names[kind][machine.state]??'?')+' held longer than '+most+' updates without a state change','still there');
  }
  // An episode: the same global state on the same target, re-entries included.
  const key=isOut&&!cat.held?global+' '+(names.global[global]??'?')+' on '+ownerName(cat.targetType):'';
  if(key!==episode.key){closeEpisode();episode={key,length:0,start:update};}
  if(key)episode.length++;
  if(key&&episode.length===limits.episode+1&&!limits.episodeExempt.has(global)&&!(global===15&&cat.targetType===24))
   flag('one activity longer than '+limits.episode+' updates: '+key,'still going');

  // -- The closed Slime Tube: 1170:05c0 strikes the Shelf while the bars are shut.
  const tubeOwner=w.resolveSprite(24);
  const begging=isOut&&global===15&&cat.targetType===24&&tubeOwner?.type===24&&tubeOwner.holder===w.shelf;
  if(begging){
   tube??={start:update,swats:0,handOver:0,swatOpen:0,lastLocal:0};
   if(local===54&&tube.lastLocal!==54)tube.swats++;
   tube.lastLocal=local;
   if(w.shell.field43c)tube.handOver++;
   // The open bars are read only at a strike (1170:06cc: with them open the Shelf does not block and one strike in
   // two knocks the Tube loose). The walk to the Tube (10f0:05e6) does not read them and has its own end, 20
   // strides without contact, so only the updates of the swat itself (locals 54 and 55) are counted here.
   if(w.shell.field43c&&(local===54||local===55)){
    tube.swatOpen++;
    if(tube.swatOpen===limits.tubeUnderHand+1)flag('the Tube swat went on for more than '+limits.tubeUnderHand+' updates of swatting with the bars open','hand over the bars');
   }
  }else if(tube)closeTube(update,'to '+global+' '+(names.global[global]??'?')+'/'+local+' '+(names.local[local]??'?')+
   (cat.targetType===24?'':', target '+cat.targetType)+', packet '+cat.responsePacket.slice(0,3).join('/'));

  // -- Numbers: rectangles and state words are integers, nothing is NaN.
  const r=cat.being?.rect;
  if(!r)flag('the creature has no body rectangle','');
  else{
   for(const [name,value] of [['left',r.left],['top',r.top],['right',r.right],['bottom',r.bottom],['middle x',cat.middle.x],['middle y',cat.middle.y],['z',cat.z],
    ['target type',cat.targetType],['attached type',cat.attachedType]])
    if(!integer(value))flag('creature '+name+' is not an integer',String(value));
   if(r.right<r.left||r.bottom<r.top)flag('creature rectangle is inverted',JSON.stringify(r));
   if(isOut&&!cat.held){
    const c=middle(r),e=record.extent,{width,height}=w.stage,m=limits.offstageMargin;
    e.left=Math.min(e.left,c.x);e.right=Math.max(e.right,c.x);e.top=Math.min(e.top,c.y);e.bottom=Math.max(e.bottom,c.y);
    if(c.x<-m||c.x>width+m||c.y<-m||c.y>height+m)flag('creature centre more than '+m+' px outside the stage','('+c.x+', '+c.y+')');
    const offstage=r.right<=0||r.bottom<=0||r.left>=width||r.top>=height;
    catOff=offstage?catOff+1:0;
    if(catOff===limits.lostUpdates+1)flag('creature wholly off the stage for more than '+limits.lostUpdates+' updates',JSON.stringify(r));
   }else catOff=0;
  }
  if(cat.sliders)for(let i=0;i<15;i++){
   const value=cat.sliders[i].value;
   if(!integer(value)||value<0||value>100)flag('slider '+i+' outside 0..100',String(value));
  }
  for(const owner of w.list){
   if(owner.type===8)continue;
   const o=owner.rect,m=owner.middle,who=ownerName(owner.type);
   if(!o||!m)continue;
   if(!integer(o.left)||!integer(o.top)||!integer(o.right)||!integer(o.bottom)||!integer(m.x)||!integer(m.y))
    flag(who+' rectangle or middle is not an integer',JSON.stringify(o)+' '+JSON.stringify(m));
   if((typeof owner.speed==='number'&&!Number.isFinite(owner.speed))||(typeof owner.angle==='number'&&!Number.isFinite(owner.angle)))
    flag(who+' speed or angle is not finite',owner.speed+' '+owner.angle);
   // A loose toy the player cannot reach any more.
   if(limits.loseable.has(owner.type)&&loose(owner)&&owner.offStage){
    const count=(lost.get(owner)??0)+1;lost.set(owner,count);
    if(count===limits.lostUpdates+1)flag(who+' loose and wholly off the stage for more than '+limits.lostUpdates+' updates',JSON.stringify(o));
   }else lost.delete(owner);
  }
  if(update%DEEP_SCAN_EVERY===0){
   for(const [name,value] of Object.entries(cat)){
    if(typeof value==='number'){if(Number.isNaN(value))flag('creature field is NaN',name);}
    else if(ArrayBuffer.isView(value)||Array.isArray(value)){
     for(let i=0;i<value.length;i++)if(typeof value[i]==='number'&&Number.isNaN(value[i])){flag('creature field is NaN',name+'['+i+']');break;}
    }
   }
   for(const value of cat.timedEmotions)if(!integer(value)){flag('timed emotion word is not an integer',String(value));break;}
  }

  // -- Held and attached objects.
  const everyone=[...w.list,...w.secondarySprites];
  const inHand=everyone.filter(owner=>owner.held);
  let tugging=false;
  if(inHand.length>1)flag('two objects in the hand at once',inHand.map(owner=>ownerName(owner.type)).join(' and '));
  for(const owner of inHand){
   if(!w.held)flag('an object is held while the hand\'s claim is clear',ownerName(owner.type));
   if(owner.type!==8&&owner.holder!==null)flag('an object is in the hand and put away at once',ownerName(owner.type));
   // 1130:0ed6 lets the hand take any toy but the Pop Box out of the creature's
   // grip (only type 0x14 asks +4c), and 10c0:38da keeps the hand on a Locopop
   // the creature suckles (local 43). The grip must then let go by itself.
   if(owner.type!==8&&owner.field5f&&!(owner.type===25&&cat.sm.state===43)){
    if(owner.type===20)flag('the Pop Box is in the hand and attached to the creature at once','');
    tug++;record.tugMost=Math.max(record.tugMost??0,tug);tugging=true;
    if(tug===limits.tugOfWar+1)flag('an object stays in the hand and attached to the creature for more than '+limits.tugOfWar+' updates',ownerName(owner.type));
   }
  }
  if(!tugging)tug=0;
  if(cat.attachedType){
   const target=w.resolveSprite(cat.attachedType);
   if(target?.type!==cat.attachedType)flag('the creature holds a type with no owner','type '+cat.attachedType);
   else{
    if(!target.field5f)flag('the creature\'s held object is not marked attached',ownerName(target.type));
    if(target.holder!==null&&(target.holder===w.shelf||target.holder?.type===3))flag('the creature\'s held object is put away',ownerName(target.type));
   }
   holding=cat.attachedType>=16&&cat.attachedType<=25&&!w.held?holding+1:0;
  }else holding=0;
  for(const owner of everyone){
   if(!owner.field5f||owner.type===8)continue;
   const attached=cat.attachedType?w.resolveSprite(cat.attachedType):null;
   if(owner!==attached&&!(attached?.field61&&w.resolveSprite(attached.field61)===owner))
    flag('an object is marked attached while the creature holds something else or nothing',ownerName(owner.type)+', creature holds '+cat.attachedType);
  }
  // -- Sounds that outlive their toy. A toy put back on the Shelf ends its sound through Physical +1c4
  // (1130:1ffb: 1018:1f02 stops the device's samples, 1f44 empties the queue): a Pop Box tune (admitted with 100
  // repeats) or any other looped sample of a shelved toy must be gone a few updates later.
  for(const toy of w.list)if(toy.type>=16&&toy.type<=25)shelved.set(toy,toy.holder===w.shelf?(shelved.get(toy)??0)+1:0);
  for(const row of v.mixer.sounding()){
   const since=row.owner?shelved.get(row.owner)??0:0;
   // A sound a toy starts while it is on the Shelf (first seen there) is its own business.
   if(row.seen===undefined){row.seen=true;if(since>1)row.reported=true;}
   if(row.reported||!since)continue;
   const tune=songBytes().has(row.sample.bytes);
   if(since>(tune?limits.tuneAfterShelf:limits.loopAfterShelf)&&(tune||row.sample.field34>0)){
    row.reported=true;
    flag(tune?'a Pop Box tune still plays after the box is back on the Shelf':'a looped sound of a toy still plays after the toy is back on the Shelf',
     ownerName(row.owner.type)+', '+since+' updates on the Shelf, '+row.sample.field34+' repeats asked');
   }
  }
  // The hand's claim (DS:82a8) with nothing behind it: nothing can be taken again.
  // The flavor picker claims the hand while its popup is open (1150:6a0f).
  const claimed=inHand.length||cat.held||cat.field7e53||w.shelf.pressedButton!=null||w.flavorPicker?.field7f7b||v.pointer.left||v.pointer.right;
  stuckHand=w.held&&!claimed?stuckHand+1:0;
  if(stuckHand===limits.stuckHand+1)flag('the hand\'s claim stays set with nothing held and both buttons up','for more than '+limits.stuckHand+' updates');

  return {tubeLoop:tube?update-tube.start:0,holding};
 }
 return {
  after,transitions,
  finish(update){
   closeEpisode();closeTube(update,'visit ended');
   for(const [id,count] of v.commands.reduce((map,id)=>bump(map,id),new Map()))bump(record.commands,id,count);
   record.hatches+=v.hatches;record.returns+=v.returns;record.photos+=v.photos;record.tubeOffers.push(...v.tubeOffers.map(row=>({label,...row})));
   record.soundStarted+=v.mixer.started;
   for(const error of v.photoErrors)record.flag('the photo capture threw',error.message+' ('+(String(error.stack).split('\n')[1]??'').trim()+')',label);
  },
  // The page's hidden-tab checkpoint (app.js suspend): it must write what is
  // live and leave play untouched.
  checkpoint(update){
   current=update;
   if(!out(w)||cat.code!==v.egg.code)return;
   const random=w.random.state,live=brainCopy(),write=w.scene.writeCreatureProfile;
   let delta=null;
   w.scene.writeCreatureProfile=value=>{delta=value;return write(value);};
   try{w.checkpointActiveCreature({continuing:true});}
   finally{w.scene.writeCreatureProfile=write;}
   record.checks.checkpoints++;
   if(w.random.state!==random)flag('the hidden-page checkpoint drew from the stage\'s random stream','');
   if(!brainSame(live,brain))flag('the hidden-page checkpoint changed the Brain','');
   if(!delta){flag('the hidden-page checkpoint of a creature that is out wrote nothing','');return;}
   const rows=new Map(delta.values);
   const differ=[];
   for(let i=0;i<15;i++)if(rows.get(i+6)!==cat.sliders[i].value)differ.push('row '+(i+6)+' wrote '+rows.get(i+6)+' live '+cat.sliders[i].value);
   if(differ.length)flag('the hidden-page checkpoint wrote slider rows that are not the live values',differ.join(', '));
   if(!delta.brain||!brainSame(live,delta.brain))flag('the hidden-page checkpoint wrote Brain tables that are not the live ones',String(delta.code));
  }
 };
}
export function createSoundLog(record){
 return {
  get loaded(){return record.soundLoaded;},set loaded(value){record.soundLoaded=value;},
  miss(path,why){bump(record.soundMisses,path+' ('+why+')');}
 };
}

// ---- One session: several visits of one creature with one seed ------------
// Returns {digest, failure}. failure is null or a description of the throw
// that ended the session (a port stop or any other exception).
export async function runNaturalSession({subject,seed,plan,record,clock,crateMode,cycle,timing,label}){
 const origin=await createNaturalOrigin(subject);
 // A new origin has no profile: the last session's save is not this one's.
 record.saved=null;
 const player=createNaturalPlayer({seed,cycle,timing}),soundLog=createSoundLog(record);
 let digest=0;
 const lines=[];
 for(let n=0;n<plan.visits.length;n++){
  const visitLabel=label+' visit '+(n+1)+' (day +'+plan.visits[n]+')';
  let v,observer,update=0,phase='opening the playpen';
  try{
   // A quiet visit (plan.quiet lists visit numbers from 0): the hand only watches and the wall clock runs
   // plan.quietTimeRate times faster, so the calendar pass (10e0:1306, every 281 updates) meets the egg's
   // [Sleeping Times] and the hour events.
   const quiet=plan.quiet?.includes(n)??false;
   v=await openNaturalVisit({subject,crateMode,seed:seed+7919*n,date:naturalDate(plan.visits[n]),indexedDB:origin.indexedDB,clock,soundLog,
    timeRate:quiet?plan.quietTimeRate:0});
   Object.assign(v,{hatches:0,returns:0,tubeOffers:[]});
   observer=observeNaturalVisit(record,v,visitLabel);
   player.newVisit(quiet);
   const {w}=v,{cat}=w;
   let observed={tubeLoop:0,holding:0};
   for(update=1;update<=plan.updates;update++){
    phase='scripted hand';
    player.act(v,update,observed);
    phase='stage update';
    v.step();
    phase='checks after the update';
    observed=observer.after(update);
    if(update%plan.checkpointEvery===0){phase='hidden-page checkpoint';observer.checkpoint(update);}
    digest=(Math.imul(digest,31)+w.random.state+cat.gs.state*131+cat.sm.state)|0;
   }
   phase='closing the playpen';
   v.pointer.leftUp();v.pointer.rightUp();
   for(let i=0;i<3;i++)v.step();
   observer.finish(plan.updates);
   const failures=await v.close();
   for(const error of failures)record.flag('a profile write was rejected',error?.message??String(error),visitLabel);
   const r=cat.being.rect;
   lines.push('visit '+(n+1)+' day +'+plan.visits[n]+': random '+w.random.state+', '+cat.gs.state+'/'+cat.sm.state+', target '+cat.targetType+
    ', rectangle '+r.left+','+r.top+','+r.right+','+r.bottom+', in egg '+cat.inEgg+', age '+(cat.sliders?.[14].value??'?')+', OddLove partner '+cat.hasOddLovePartner);
  }catch(error){
   const stop=/not ported|Unsupported|outside the ported|is not ported|requires/i.test(String(error?.message));
   const cat=v?.w.cat;
   try{observer?.finish(update);}catch{}
   return {digest,lines,tallies:player.tallies,failure:[
    visitLabel+', update '+update+' of '+plan.updates+', during the '+phase+': '+(stop?'PORT STOP: ':'exception: ')+error?.message,
    String(error?.stack??'').split('\n').slice(1,8).join('\n'),
    'hand: '+player.position(),
    cat?'creature: global '+cat.gs.state+' '+(record.names.global[cat.gs.state]??'?')+', local '+cat.sm.state+' '+(record.names.local[cat.sm.state]??'?')+
     ', target '+cat.targetType+', attached '+cat.attachedType+', packet '+cat.responsePacket.slice(0,3).join('/')+', in egg '+cat.inEgg+', held '+cat.held:'no world',
    'last state changes: '+(observer?.transitions.join('; ')??'none'),
    'last actions: '+player.log.slice(-6).join('; '),
   ].join('\n')};
  }
 }
 return {digest,lines,failure:null,tallies:player.tallies};
}

// ---- Tables and report ------------------------------------------------------
const word=(bytes,at)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt16(at,true);
// What the egg's own table authors: per event the responses of its row
// (1098:03db stops at the first negative ID), and the group rows' responses.
export function readNaturalTable(directory,code){
 const bank=readOddballzSpeciesBrain(readSweepBrainFile(directory,code,'RDB'),readSweepBrainDefaults());
 const events=new Map(),responses=new Set(),groups=new Set();
 for(let event=0;event<198;event++){
  const ids=[];
  for(let slot=0;slot<3;slot++){
   const id=word(bank.events,event*20+2+slot*6);
   if(id<0)break;
   ids.push(id);
  }
  if(ids.length&&!(ids.length===1&&ids[0]===181)){events.set(event,ids);for(const id of ids)responses.add(id);}
 }
 for(let row=0;row<25;row++){
  const id=word(bank.groups,row*24),event=word(bank.groups,row*24+4);
  if(id>=0&&event>=0){groups.add(id);responses.add(id);}
 }
 return {events,responses,groups};
}
const numeric=map=>[...map].sort((a,b)=>a[0]-b[0]);
const list=values=>values.length?values.join(', '):'none';
export function naturalReport(record,table){
 const {names}=record,lines=[];
 const text=(kind,id)=>id+' '+(names[kind][id]??'?');
 for(const [kind,map] of [['global',record.globals],['local',record.locals]]){
  const missing=[];
  for(let id=1;id<names[kind].length;id++)if(!map.has(id))missing.push(text(kind,id));
  lines.push(kind+' states reached '+map.size+' of '+(names[kind].length-1)+' (updates in each): '+numeric(map).map(([id,count])=>text(kind,id)+' x'+count).join(', '));
  lines.push(kind+' states never reached: '+list(missing));
 }
 const chosen=new Map();
 for(const [key,count] of record.choices){const id=Number(key.split('>')[1]);bump(chosen,id,count);}
 lines.push('events queued, '+record.events.size+' kinds: '+numeric(record.events).map(([id,count])=>id+' x'+count).join(', ')+
  (record.queueOverflows?'; the ten-slot queue was full '+record.queueOverflows+' times':''));
 lines.push('events with an authored row that were never queued ('+[...table.events.keys()].filter(id=>!record.events.has(id)).length+' of '+table.events.size+'): '+
  list([...table.events.keys()].filter(id=>!record.events.has(id))));
 lines.push('responses chosen by the Brain, '+chosen.size+': '+numeric(chosen).map(([id,count])=>id+' x'+count).join(', '));
 lines.push('responses the table authors that were never chosen ('+[...table.responses].filter(id=>!chosen.has(id)).length+' of '+table.responses.size+'): '+
  list([...table.responses].filter(id=>!chosen.has(id)).sort((a,b)=>a-b)));
 lines.push('responses that became the stored packet (+9273): '+numeric(record.stored).map(([id,count])=>id+' x'+count).join(', '));
 lines.push('creature\'s target while out (owner: global states): '+numeric(record.targets).map(([type,globals])=>
  ownerName(type)+': '+numeric(globals).map(([id,count])=>id+' x'+count).join(' ')).join('; '));
 const held=new Map();
 for(const [key,count] of record.attached)bump(held,Number(key.split(' ')[0]),count);
 lines.push('objects the creature held (updates): '+(numeric(held).map(([type,count])=>ownerName(type)+' x'+count).join(', ')||'none')+
  '; shelf toys never its target: '+list([...NATURAL_TOYS].filter(([type])=>!record.targets.has(type)).map(([,name])=>name))+
  '; never held: '+list([...NATURAL_TOYS].filter(([type])=>!held.has(type)).map(([,name])=>name)));
 const top=(map,count,label)=>[...map].sort((a,b)=>b[1].length-a[1].length).slice(0,count).map(([key,row])=>label(key)+' '+row.length+' ('+row.where+')').join('; ');
 lines.push('longest time in one local state without a change: '+top(record.stays.local,8,id=>text('local',id)));
 lines.push('longest time in one global state without a change: '+top(record.stays.global,5,id=>text('global',id)));
 lines.push('longest single activity (global state on one target): '+top(record.episodes,6,key=>key));
 lines.push('closed-Tube swatting (global 15 on the shelved Liqui-Food), '+record.tubeLoops.length+' times: '+
  (record.tubeLoops.slice().sort((a,b)=>b.updates-a.updates).slice(0,6).map(row=>row.updates+' updates, '+row.swats+' swats, bars open '+row.handOver+' ('+row.swatOpen+' of them swatting), ended '+row.how+' ['+row.label+' from '+row.from+']').join('; ')||'none')+
  '; offers by the hand: '+(record.tubeOffers.map(row=>row.updates+' updates '+(row.ended?'ended in '+row.global+'/'+row.local:'did not end')).join(', ')||'none'));
 lines.push('sound: '+record.sounds.size+' kinds of request, admission answers '+numeric(record.soundStatus).map(([status,count])=>status+' x'+count).join(', ')+
  ', samples loaded '+record.soundLoaded+', started '+record.soundStarted);
 const absent=[],unserved=[];
 for(const [key,count] of record.soundMisses)(treeHasWave(stemOf(key.split(' (')[0]))?unserved:absent).push(key+' x'+count);
 lines.push('sound files no module of the tree holds: '+list(absent.sort()));
 lines.push('sound files the tree holds that this fixture did not serve: '+list(unserved.sort()));
 lines.push('creature: '+record.updates+' updates, out '+record.out+', in its egg '+record.inEgg+', lights off '+record.dark+
  '; centre x '+record.extent.left+'..'+record.extent.right+', y '+record.extent.top+'..'+record.extent.bottom+
  '; hatches by the hand '+record.hatches+', funnel returns '+record.returns+', photos '+record.photos+
  '; page commands '+(numeric(record.commands).map(([id,count])=>id+' x'+count).join(', ')||'none'));
 lines.push('longest time one object was in the hand and in the grip of the creature at once: '+(record.tugMost??0)+' updates');
 lines.push('save and load: saves '+record.checks.saves+', loads '+record.checks.loads+' ('+record.checks.sameDayLoads+' on the day of the save), hidden-page checkpoints '+
  record.checks.checkpoints+', storage read back '+record.checks.storageReads+' times; age across days (saved>loaded): '+list(record.ageSteps));
 return lines;
}
export function naturalTallyLines(tallies){
 return [...tallies].sort((a,b)=>a[0].localeCompare(b[0])).map(([action,outcomes])=>
  action+': '+[...outcomes].sort((a,b)=>b[1]-a[1]).map(([outcome,count])=>outcome+' x'+count).join('; '));
}
export function naturalViolationLines(record){
 return [...record.violations].map(([kind,row])=>kind+' x'+row.count+': '+row.detail+' [first: '+row.where+']');
}
// Plain data of one creature's record, for a report file.
export function naturalRecordData(record,table){
 const plain=map=>Object.fromEntries(map);
 return {updates:record.updates,out:record.out,inEgg:record.inEgg,dark:record.dark,
  globals:plain(record.globals),locals:plain(record.locals),events:plain(record.events),choices:plain(record.choices),stored:plain(record.stored),
  pairs:plain(record.pairs),targets:Object.fromEntries([...record.targets].map(([type,globals])=>[type,plain(globals)])),attached:plain(record.attached),
  commands:plain(record.commands),sounds:plain(record.sounds),soundStatus:plain(record.soundStatus),soundMisses:plain(record.soundMisses),
  soundLoaded:record.soundLoaded,soundStarted:record.soundStarted,
  stays:{global:plain(record.stays.global),local:plain(record.stays.local)},episodes:plain(record.episodes),
  tubeLoops:record.tubeLoops,tubeOffers:record.tubeOffers,violations:plain(record.violations),checks:record.checks,extent:record.extent,
  hatches:record.hatches,returns:record.returns,photos:record.photos,ageSteps:record.ageSteps,queueOverflows:record.queueOverflows,
  table:{events:Object.fromEntries(table.events),responses:[...table.responses].sort((a,b)=>a-b),groups:[...table.groups].sort((a,b)=>a-b)}};
}
