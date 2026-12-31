// A stock playpen with one original egg, hatched by the pointer. This follows
// the stage built by oddballz-world-native-startup.test.mjs (original egg
// scene, stage contents, Transformer, shared Brain defaults) for any of the
// thirteen eggs, with the egg's own authored Brain table selected.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {stockPlaypenClock} from './oddballz-stock-clock-fixture.mjs';
import {addTransformerFilmstrips,readOddballzStageContentsFixture} from './oddballz-stage-contents-fixture.mjs';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {readOddballzFrameTable} from '../../web/oddballz/art.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {oddballzCrateRects} from '../../web/oddballz/egg.js';
import {createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';

export const sweepTree=new URL('../../resources/oddballz/',import.meta.url);
const read=path=>readFileSync(new URL(path,sweepTree));
export const sweepTreePresent=()=>existsSync(new URL('index.json',sweepTree));
export const sweepEggPresent=(directory,code)=>existsSync(new URL('eggs/'+directory+'/odx/text/'+code+'.rdb',sweepTree));

// The 5,276-byte default packet: 198 event rows, 179 response rows, 25 groups.
export function readSweepBrainDefaults(){
 const bytes=read('program/native/brain-defaults.bin');
 return {events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)};
}
// .rdb is the retail table (odx module), .sdb the Starter Kit table (odd module).
export function readSweepBrainFile(directory,code,edition){
 return read('eggs/'+directory+(edition==='RDB'?'/odx/text/'+code+'.rdb':'/odd/text/'+code+'.sdb'));
}

function eggScene(directory,code,seed){
 const strip=path=>{
  const frames=readOddballzFrameTable(read(path));
  return {frames,named:name=>frames.find(frame=>frame.name===name)};
 };
 const base='common/base/',egg='eggs/'+directory+'/odd/';
 const [name,tray,slot]=read(egg+'text/'+code+'.tag').toString('latin1').trim().split(/\s+/);
 const master=read(base+'lnz/MASTER.lnz'),model=file=>readOddballzLnzModel(read(egg+'lnz/'+file),readOddballzLnzModel(master));
 const adult=model(code+'.lnz'),young=model(code+'_SMALL.lnz'),random=createOddballzRandom(seed);
 const tables=createOddballzSpanTables(random);
 const cache=new Map(),animations=n=>{
  if(!cache.has(n)){
   const file=`animations/ODD${n}.bdt`;
   cache.set(n,read((existsSync(new URL(base+file,sweepTree))?base:'common/retail/')+file));
  }
  return cache.get(n);
 };
 // No stage drawing occurs in the sweep, so the coat texture is flat.
 const texture=new Uint8Array(128*64);
 const scene={shelf:strip(base+'filmstrips/SHLF.json'),funnel:strip(base+'filmstrips/FUNL.json'),
  eggs:[{code,tray:Number(tray),slot:Number(slot),filmstrip:strip(egg+'filmstrips/'+code+'.json')}],
  header:readOddballzBallzHeader(read(base+'animations/ODD.bhd')),animations,drawing:{tables},
  creatures:new Map([[code,{name,model:adult,parents:{primary:adult,secondary:young},
   scripts:read(egg+'scripts/'+code+'.json'),textures:()=>texture}]])};
 if(code==='JE'){
  const library=scene.creatures.get(code);
  library.header=readOddballzBallzHeader(read(egg+'animations/ODD.bhd'));
  library.animations=n=>[10,339,340].includes(n)?read(egg+'animations/ODD'+n+'.bdt'):animations(n);
 }
 return {scene,random};
}

const traySounds=new Map();
let trayFolders;
function traySound(code){
 trayFolders??=new Map(JSON.parse(read('index.json').toString('utf8')).creatures.map(row=>[row.code,row.egg]));
 if(!trayFolders.has(code))return null;
 if(!traySounds.has(code)){
  const root=trayFolders.get(code)+'/odd/';
  const table=read(root+'text/'+code+'_SND.txt'),rows=table.toString('latin1').split(/\r?\n/);
  const records=code==='GZ'?JSON.parse(read(root+'module.json').toString('utf8')).entries:null;
  const waves=new Map();
  for(const id of [176,177,214,215,216,217,218,219]){
   const stem=rows[id+1].split('\\').at(-1).trim().slice(0,-4);
   if(code==='GZ'&&stem==='GZ_LAFF5'&&!records.some(row=>row.name===stem&&row.type==='WAV'))continue;
   if(!waves.has(stem))waves.set(stem,read(root+'sounds/'+stem+'.wav'));
  }
  traySounds.set(code,{table,waves});
 }
 return traySounds.get(code);
}

// 1020:14fc looks a form up in the hatched egg's own module before the shared
// ones, so each egg gets a resolver over its own folder (the FUTUREn forms of
// the six downloaded eggs live only there).
const transformResolvers=new Map();
// 1110:0345 case ac (response 172) reads the playpen pattern at SpriteMgr
// +3a -> +42 without a test: 1060:0d48 has always built it from the tile.
let playpenTile;
// One stage update represents ODDBALLZ_UPDATE_MS; the caller owns that clock
// through beforeStep. Returns the hatched stage and the event that hatched it.
export async function hatchSweepCreature({directory,code,edition,seed,beforeStep}){
 const {scene,random,bank}=await sweepPlaypenScene({directory,code,edition,seed});
 const w=createOddballzWorld(scene,{width:1280,height:757},random,{readLocalTime:stockPlaypenClock}),pointer=createOddballzPointer();
 const step=()=>{beforeStep();updateOddballzWorld(w,pointer);};
 const {cat}=w,slot=oddballzCrateRects(w.crate,w.place).slots[scene.eggs[0].slot-1];
 // The original egg drop reports event 40, whose default row is response 101.
 let hatchEvent=null;
 const hatchStep=()=>{
  step();
  const chosen=w.brain.history.find(record=>record[2]===101);
  if(chosen)hatchEvent=chosen[1];
 };
 pointer.moveTo(Math.trunc((slot.left+slot.right)/2),Math.trunc((slot.top+slot.bottom)/2));
 hatchStep();hatchStep();pointer.leftDown();hatchStep();pointer.moveTo(500,360);hatchStep();hatchStep();pointer.leftUp();hatchStep();
 for(let i=0;i<500&&cat.inEgg;i++)hatchStep();
 assert.deepEqual([cat.code,cat.inEgg],[code,0],code+' did not hatch');
 for(let i=0;i<240&&cat.gs.state===28;i++)hatchStep();
 return {w,pointer,step,bank,hatchEvent};
}
// The scene of that playpen and its seeded stream, before a world is made of them (the world's own start is the
// caller's: oddballz-kept-playpen.test.mjs starts several worlds on one saved profile).
export async function sweepPlaypenScene({directory,code,edition,seed}){
 if(!transformResolvers.has(code))transformResolvers.set(code,loadStockOddballzTransformResolver({[code]:directory}));
 playpenTile??=openStockOddballzPictures().then(pictures=>pictures.filmstrip('common/base','PLAY').frames[0]);
 const resolveTransformation=await transformResolvers.get(code),tile=await playpenTile;
 const {scene,random}=eggScene(directory,code,seed),{strip,resources,platform}=readOddballzStageContentsFixture();
 const catSoundTables=new Map(),eggWaves=new Map(),stock=traySound(code);
 if(stock){
  const lower=code.toLowerCase();
  catSoundTables.set('\\ptzfiles\\odd\\'+lower+'\\'+lower+'_snd.txt',stock.table);
  eggWaves.set(code,stock.waves);
 }
 addTransformerFilmstrips(resources);
 const brainDefaults=readSweepBrainDefaults();
 const bank=readOddballzSpeciesBrain(readSweepBrainFile(directory,code,edition),brainDefaults);
 assert.ok(bank,code+' '+edition+' must decode');
 Object.assign(scene,{colours:{index:id=>id},resolveTransformation,tile,shelf:strip,stageContents:resources,
  measureTextHeight:platform.measureTextHeight,catSoundTables,brainDefaults,
  // 1118:0e83 selects the .RDB only when the slot has one. A slot with the
  // .SDB alone runs the Starter Kit table.
  eggBrainTables:new Map([[code,{[edition]:bank}]]),
  // Profile row 0x81 opens the crate on the egg's own tray (Grinnz is on tray two).
  creatureProfiles:{toyOptions:new Map([[0x81,scene.eggs[0].tray-1]])},
  createShelfSound:rng=>createOddballzShelfSound({table:resources.shelf.defaultSounds,bytes:new Map(),eggWaves},
   {running:false,playWave:()=>1},rng,()=>100)});
 return {scene,random,bank};
}
