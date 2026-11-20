import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzEggInfo} from '../../web/oddballz/egg-info.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {readOddballzPalette,oddballzColourLookup,oddballzColourKey} from '../../web/oddballz/art.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';
import {idbModel} from '../shared/mod-music-idb-model.mjs';

const tree=new URL('../../resources/oddballz/',import.meta.url),read=path=>readFileSync(new URL(path,tree));
const available=existsSync(new URL('index.json',tree));
function card(world,code){
 const intro={description:'',defaultNotes:''};
 const entry={...intro,code,name:code,tray:1,slot:1,collected:true};
 return createOddballzEggInfo(world,{entries:[entry],collection:intro,welcome:intro,strings:new Map(),trayCount:2},null,code).page;
}

// WA and JE (including JE's separate animation bank) have independent per-frame
// reference draws in oddballz-egg-sources.test.mjs. Each other egg is selectable alone.
const roster={DI:'DYNAROO',AE:'MODVARK',AN:'ZOTT',QP:'QUADRPUS',HK:'HONKER',LP:'LIPS',
 GZ:'GRINNZ',NV:'NORVIL',SM:'SNOWBO',DA:'102',PF:'SKORCH'};
for(const [code,dir] of Object.entries(roster))test('retail portraitDisplay draws the adult '+code+' from '+dir,{skip:!available},async()=>{
 const folder='eggs/'+dir+'/odd';
 const model=readOddballzLnzModel(read(folder+'/lnz/'+code+'.lnz'),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz')));
 const rgb=readOddballzPalette(read('common/base/text/PAL.out')),colours=oddballzColourLookup(rgb);
 const entries=JSON.parse(read(folder+'/module.json')).entries,images=new Map(),art=await openStockOddballzPictures();
 const source={parents:{primary:model},textures(slot){
  const stem=model.textureList[slot].name.split('\\').pop().split('.')[0].toUpperCase();
  if(!images.has(stem)){
   const bitmap=entries.some(row=>row.type==='BMP'&&row.name===stem)?art.moduleBitmap(folder,stem):art.bitmap('art/textures/'+stem+'.BMP');
   images.set(stem,readOddballzTexture(bitmap,rgb,colours));
  }
  return images.get(stem);
 }};
 const scene={rgb,colours,creatures:new Map([[code,source]]),drawing:{tables:createOddballzSpanTables()}};
 const individual=existsSync(new URL(folder+'/animations/ODD.bhd',tree));
 const bank=(individual?folder:'common/base')+'/animations/ODD';
 Object.assign(individual?source:scene,{header:readOddballzBallzHeader(read(bank+'.bhd')),animations:n=>read(bank+n+'.bdt')});
 const world={scene,random:createOddballzRandom(518),whiskerPhase:0,lightsOn:true};
 const display=await card(world,code).portraitDisplay();
 const count=model.getInfo?.count??0;
 if(count===0){assert.equal(display,null);return;}
 assert.deepEqual([display.width,display.height,display.frames.length],[177,175,count]);
 assert.equal(display.palette,rgb);
 const bg=colours.lookup[oddballzColourKey(0xd4,0xd0,0xc8)];
 let moves=false;
 const first=display.frames[0];
 for(const frame of display.frames){
  assert.deepEqual([frame.width,frame.height,frame.pixels.length],[180,175,180*175]);
  let left=display.width,right=-1,top=display.height,bottom=-1;
  for(let y=0;y<display.height;y++)for(let x=0;x<display.width;x++){
   const p=y*frame.width+x;
   if(frame.pixels[p]!==first.pixels[p])moves=true;
   if(frame.pixels[p]===bg)continue;
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  assert.ok(right>left&&bottom>top,'adult silhouette occupies visible rows and columns');
 }
 if(count>1)assert.ok(moves,'animation changes visible palette indices');
});


test('an uncollected Jester card paints the retail preview without registering its downloadable egg and reopens its complete portrait cache',{skip:!available},async t=>{
 const storage=idbModel(),previous=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:storage.indexedDB});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'indexedDB',previous);else delete globalThis.indexedDB;});
 const model=readOddballzLnzModel(read('common/base/lnz/JE.lnz'),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz')));
 assert.deepEqual([model.getInfo.first,model.getInfo.count],[2416,20]);
 const rgb=readOddballzPalette(read('common/base/text/PAL.out')),colours=oddballzColourLookup(rgb);
 const pictures=await openStockOddballzPictures(),textures=new Map();
 for(const texture of model.textureList){
  if(!texture.name)continue;
  const stem=texture.name.split('\\').at(-1).split('.')[0].toUpperCase();
  if(!textures.has(stem))textures.set(stem,readOddballzTexture(pictures.moduleBitmap('common/base',stem),rgb,colours));
 }
 const source={model,textures(slot){
  const stem=model.textureList[slot].name.split('\\').at(-1).split('.')[0].toUpperCase();
  return textures.get(stem);
 }};
 const scene={rgb,colours,drawing:{tables:createOddballzSpanTables()},creatures:new Map(),
  header:readOddballzBallzHeader(read('common/base/animations/ODD.bhd')),
  animations(n){assert.equal(n,97);return read('common/base/animations/ODD97.bdt');}};
 const world={scene,random:createOddballzRandom(97),lightsOn:true,whiskerPhase:0};
 const intro={defaultNotes:'',description:''};let reads=0;
 const entry={...intro,code:'JE',portraitStem:'JE',name:'Jester',collected:false,tray:1,slot:5,
  async loadPortraitSource(owner){assert.equal(owner,scene);reads++;return source;}};
 const book=createOddballzEggInfo(world,{entries:[entry],collection:intro,welcome:intro,
  strings:new Map([[7150,'Not collected']]),trayCount:2},null,'JE');
 assert.deepEqual([book.page.name,book.page.nameEditable,scene.creatures.size,reads],['Not collected',false,0,0]);
 const display=await book.page.portraitDisplay();
 assert.equal(display.frames.length,20);
 assert.ok(new Set(display.frames[0].pixels).size>4);
 assert.deepEqual([reads,scene.creatures.size,book.page.name], [1,0,'Not collected']);
 assert.deepEqual([...storage.rows.keys()],['JE']);
 const expected=structuredClone(display);
 display.frames[0].pixels.fill(0); // The IDB transaction owns a copy.
 const reopened=createOddballzEggInfo({scene:{creatures:new Map()},lightsOn:false,whiskerPhase:7,random:createOddballzRandom(42)},
  {entries:[{...entry,loadPortraitSource(){assert.fail('cached JE must not load its model or animation bank');}}],
   collection:intro,welcome:intro,strings:new Map([[7150,'Not collected']]),trayCount:2},null,'JE');
 const restored=await reopened.page.portraitDisplay();
 assert.deepEqual(restored.palette,expected.palette);
 assert.deepEqual([restored.width,restored.height,restored.frames.length],[177,175,20]);
 for(const [i,frame] of restored.frames.entries()){
  assert.deepEqual([frame.width,frame.height,frame.pixels.length],[180,175,31500]);
  assert.deepEqual(frame.pixels,expected.frames[i].pixels,`retail Jester frame ${i}`);
 }
 assert.equal(storage.trace.filter(([operation])=>operation==='put').length,1);
});

test('portraitDisplay returns no frames when the adult Get Info count is zero',async()=>{
 const world={scene:{creatures:new Map([['XX',{parents:{primary:{getInfo:{first:0,count:0}}}}]])}};
 assert.equal(await card(world,'XX').portraitDisplay(),null);
});
