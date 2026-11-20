import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzEggInfo} from '../../web/oddballz/egg-info.js';
import {cachedOddballzPortrait} from '../../web/oddballz/storage.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';

function display(ink){
 return {width:177,height:175,palette:new Uint8Array(768).fill(ink),
  frames:[ink,ink+1].map(colour=>({width:180,height:175,pixels:new Uint8Array(180*175).fill(colour)}))};
}

test('Egg Info portrait cache survives a new book and separates advertised and installed stems',async()=>{
 const {indexedDB}=idbModel(),portrait=display(17);
 await cachedOddballzPortrait('JE',()=>portrait,undefined,indexedDB);
 const installed=display(43);
 await cachedOddballzPortrait('JESTER',()=>installed,undefined,indexedDB);
 const original=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 Object.defineProperty(globalThis,'indexedDB',{value:indexedDB,configurable:true});
 try{
  for(const collected of [true,false]){
   const intro={description:'',defaultNotes:''};
   const entry={...intro,name:'Jester',code:'JE',tray:1,slot:5,collected,portraitStem:collected?'JESTER':'JE',
    loadPortraitSource:()=>assert.fail('a complete cache precedes model and material loading')};
   const world={scene:{creatures:new Map([['JE',{}]])},lightsOn:false};
   const book=createOddballzEggInfo(world,{entries:[entry],welcome:intro,collection:intro,strings:new Map(),trayCount:2},null,'JE');
   assert.deepEqual(await book.page.portraitDisplay(),collected?installed:portrait);
  }
 }finally{if(original)Object.defineProperty(globalThis,'indexedDB',original);else delete globalThis.indexedDB;}
});

test('Egg Info portrait cache replaces incomplete sets atomically and tolerates cancelled and failed writes',async()=>{
 const {indexedDB,rows,abortNextPut}=idbModel();
 const load=(fn,signal)=>cachedOddballzPortrait('WALRET',fn,signal,indexedDB);
 const old=display(9),fresh=display(33);
 rows.set('WALRET',{count:3,display:old});
 const stop=new AbortController();
 assert.equal(await load(()=>{stop.abort();return fresh;},stop.signal),null);
 assert.equal(rows.get('WALRET').count,3);
 abortNextPut('WALRET');
 assert.deepEqual(await load(()=>fresh),fresh);
 assert.equal(rows.get('WALRET').count,3);
 let started,finish;
 const waiting=new Promise(resolve=>{started=resolve;});
 const slow=load(()=>new Promise(resolve=>{finish=resolve;started();}));
 await waiting;
 assert.deepEqual(await load(()=>fresh),fresh);
 finish(old);
 assert.deepEqual(await slow,fresh,'a delayed generator reuses the first complete published set');
 assert.deepEqual(rows.get('WALRET'),{count:2,display:fresh});
 rows.get('WALRET').display.frames[0].pixels=new Uint8Array(2);
 assert.deepEqual(await load(()=>old),old,'a truncated numbered bitmap invalidates the whole set');
});
