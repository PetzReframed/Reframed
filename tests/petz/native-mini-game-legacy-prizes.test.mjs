import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeMiniGameView,NATIVE_MINI_GAME_TABLES} from '../../web/petz/native-mini-game-base.js';
import {initializeNativeMiniGamePrizeNames,NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES} from '../../web/petz/native-mini-game-initialization.js';
import {NATIVE_MINI_GAME_PRIZE_DATA} from '../../web/petz/native-mini-game-prize-data.js';
import {createNativeMiniGamePrize} from '../../web/petz/native-mini-game-prize.js';
import {createNativeMiniGameSmoke} from '../../web/petz/native-mini-game-smoke.js';
import {createNativeMiniGameSound} from '../../web/petz/native-mini-game-sound.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {createOriginalMrBonezFixture} from './native-mini-game-mr-bonez-original-fixture.mjs';
import {createOriginalMrKnightFixture} from './native-mini-game-mr-knight-original-fixture.mjs';
import {createOriginalObstacleCourseFixture} from './native-mini-game-obstacle-course-original-fixture.mjs';
import {createOriginalPrairieDogFixture} from './native-mini-game-prairie-dog-original-fixture.mjs';
import {createOriginalScarabCrunchFixture} from './native-mini-game-scarab-crunch-original-fixture.mjs';

// Port addition: the standalone legacy toys are extra MiniGame prize rows.
const text=(heap,p)=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
const list=(heap,raw)=>{const out=[];for(let i=0;;i++){const name=text(heap,heap.readPointer(raw,i*4));if(name.length<=1)return out;out.push(name);}};
const TABLES={1:'0x657d30',0:'0x657e08',2:'0x657ee4'};// Shell +278: 1 Dogz, 0 Catz, otherwise Petz (both)
const original=key=>NATIVE_MINI_GAME_PRIZE_DATA[key].slice(0,-1).map(r=>r[1]);

// The imported legacy toys are the tree's tracked record of its legacy downloads (resources/petz/index.json, as tests/petz/legacy_downloads.py reads it).
test('legacy prize names are the imported legacy toys except the Easter Basket child, each a real toy module',{skip:existsSync('resources/petz/index.json')?false:'the built asset directory (python -m tools.petz.assets build) is missing'},()=>{
 const imported=JSON.parse(readFileSync('resources/petz/index.json','utf8')).modules.filter(r=>r.origin==='legacy download').map(r=>r.install).filter(d=>d.endsWith('.toy')).map(d=>d.split('/').pop().slice(0,-4)).sort();
 assert.equal(imported.length,12);
 assert.deepEqual(NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES,imported.filter(n=>n!=='Easter Egg'));
 for(const name of NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES){
  assert.ok(JSON.parse(readFileSync('resources/petz/index.json','utf8')).modules.some(r=>r.install===`Resource/Toyz/${name}.toy`),name);
  assert.equal(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.filter(r=>r.container===`Toyz/${name}.toy`).length,1,name);
 }
});

test('all three borrowed tables keep the original rows, then the legacy rows, then the original empty terminator',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(NATIVE_MINI_GAME_PRIZE_DATA).map(([k,r])=>[k,r.length])),{'0x657d30':54,'0x657e08':55,'0x657ee4':58});
 for(const rows of Object.values(NATIVE_MINI_GAME_PRIZE_DATA))assert.ok(!rows.some(r=>NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.includes(r[1])||r[1]==='Easter Egg'));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),empty=heap.registerStaticStorage(new Uint8Array(1)),world={global658824:empty};initializeNativeMiniGamePrizeNames(world,heap);
 const legacy=[];
 for(const key of Object.values(TABLES)){
  const raw=world['global'+key.slice(2)],names=list(heap,raw),n=original(key).length;
  assert.deepEqual(names,[...original(key),...NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES]);
  assert.equal(heap.readPointer(raw,names.length*4),empty);assert.equal(heap.bytes(raw).length,(names.length+1)*4);
  legacy.push(NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.map((_,i)=>heap.readPointer(raw,(n+i)*4)));
  // Original shared string owners are unchanged: Art Deco Clock is one string in every table.
  assert.equal(heap.readPointer(raw,0),heap.readPointer(world.global657d30,0));
 }
 // One string owner per legacy name, shared by the three tables like the original shared names.
 assert.deepEqual(legacy[1],legacy[0]);assert.deepEqual(legacy[2],legacy[0]);
 assert.equal(new Set(legacy[0]).size,NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.length);
});

function prizeFixture(names){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),picked=[];let random=0;
 const world={...heap.hostServices,nextRandom:()=>random,getNativeMiniGamePrizeStackBytes:(_a,n)=>new Uint8Array(n),getNativeMiniGameSmokeStackBytes:(_a,n)=>new Uint8Array(n),
  invokeNativeMiniGamePrizeVirtual:(_a,_t,slot,...args)=>{if(slot===0x20)picked.push(String.fromCharCode(...args[0].subarray(0,args[0].indexOf(0))));}}; //the delivered name: a borrowed table string, or GivePrize's own corrected one
 const actor=nativeMiniGameView(world.allocateNativePetConstruction(0x428c)),s=actor.execution,vector=world.allocateNativePetConstruction(names.length*4);s.field0=NATIVE_MINI_GAME_TABLES.root;
 names.forEach((n,i)=>heap.writePointer(vector,i*4,heap.registerStaticStorage(Uint8Array.from(n+'\0',c=>c.charCodeAt(0)))));
 s.field426c=vector;s.field4270=names.length;s.field3c64={field0:{}};s.field4278=createNativeMiniGameSmoke(world).construct(world.allocateNativePetConstruction(0x3c74));
 return{give:r=>{random=r;createNativeMiniGamePrize(world).give(actor);return picked.at(-1);},picked};
}

test('every raw CRT rand value picks (rand>>2)%n: each original and legacy row keeps the same 1/n share',()=>{
 for(const key of Object.values(TABLES)){
  const names=[...original(key),...NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES],n=names.length,f=prizeFixture(names),counts=new Map();
  for(let r=0;r<=32767;r++){const name=f.give(r);counts.set(name,(counts.get(name)??0)+1);}
  assert.equal(f.picked.length,32768);
  // 8192 quotients over n rows: the first 8192%n rows get one more quotient (four rand values each).
  // Bug fix (petz/world/bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md): the Dogz and Petz tables' "Yellow Flying Disc" row is delivered as the installed Yellow Flying Disk; the row keeps its draw.
  names.forEach((name,i)=>assert.equal(counts.get(name==='Yellow Flying Disc'?'Yellow Flying Disk':name),4*(Math.floor(8192/n)+(i<8192%n?1:0)),name));
  for(const name of NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES)assert.ok(counts.get(name)>=4*Math.floor(8192/n),name);
 }
});

const GAMES=[['Obstacle Course',createOriginalObstacleCourseFixture],['Mr Bonez',createOriginalMrBonezFixture],['Scarab Crunch',createOriginalScarabCrunchFixture],['Prairie Dog',createOriginalPrairieDogFixture],['Mr Knight',createOriginalMrKnightFixture]];
// Smallest NativeRandom seed whose first raw rand selects row index of an n-row vector.
const seedFor=(index,n)=>{for(let seed=1;;seed++)if((new NativeRandom(seed).next()>>2)%n===index)return seed;};
for(const [title,create]of GAMES)test(`${title}: real common Init in Dogz, Catz and Petz modes appends the legacy rows, and a seeded GivePrize gives each one`,()=>{
 const f=create(),start=f.start??f.createGame,given=[];let game=null;
 try{
  for(const mode of[1,0,2]){
   if(game)f.controllerApi.stop(f.controller);
   f.shell.field278=mode;game=start();const s=game.execution,key=TABLES[mode],n=original(key).length+NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.length;
   assert.equal(s.field4270,n);
   const vector=Array.from({length:n},(_,i)=>text(f.heap,f.heap.readPointer(s.field426c,i*4)));assert.deepEqual(vector,[...original(key),...NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES]);
   const world=f.world,saved={next:world.nextRandom,virtual:world.invokeNativeMiniGamePrizeVirtual,stack:world.getNativeMiniGamePrizeStackBytes};
   world.getNativeMiniGamePrizeStackBytes=(_a,b)=>new Uint8Array(b);
   NATIVE_MINI_GAME_LEGACY_PRIZE_NAMES.forEach((name,i)=>{
    const index=original(key).length+i,seed=seedFor(index,n),random=new NativeRandom(seed),events=[];
    world.nextRandom=()=>random.next();
    // Sound and smoke placement are recorded; the Area's InitFillToyz receives the selected borrowed name.
    world.invokeNativeMiniGamePrizeVirtual=(a,t,slot,...args)=>{events.push(slot);if(slot===0x20){assert.equal(a,s.field3c64);events.push(text(f.heap,args[0]),args[1],args[2].field0,args[2].field4);return null;}if(slot===0x2a4)return createNativeMiniGameSound(world).play(...args);};
    createNativeMiniGamePrize(world).give(game);
    assert.deepEqual(events,[0x2a4,0x20,name,0,500,550,0x38],name);assert.equal(s.field4278.execution.flag3c60,1);
    given.push([mode,name,seed]);
   });
   Object.assign(world,{nextRandom:saved.next,getNativeMiniGamePrizeStackBytes:saved.stack});if(saved.virtual===undefined)delete world.invokeNativeMiniGamePrizeVirtual;else world.invokeNativeMiniGamePrizeVirtual=saved.virtual;
   assert.equal(f.heap.stackDiagnostics().frames,0);
  }
 }finally{f.cleanup(game);}
 assert.equal(given.length,33);
});
