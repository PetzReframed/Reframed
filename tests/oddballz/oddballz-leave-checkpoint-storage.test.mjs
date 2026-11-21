// The creature's checkpoint made while the page leaves (web/oddballz/storage.js writeCreatureProfile, immediate; asked
// for by app.js bindOddballzCreatureProfiles in its pagehide and hidden-page handlers). A page that is being torn
// down runs no later task: a request's success handler never fires. The model below is IndexedDB as such a page
// meets it: requests issued before the page goes are still carried out in order, their handlers are not called after
// it, and a transaction is kept only when the page was alive at its end or had asked for it to commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {openOddballzStorage} from '../../web/oddballz/storage.js';

function leavingOrigin(){
 const databases=new Map();let gone=false;
 const later=work=>queueMicrotask(work);
 function connection(record){
  return{createObjectStore(name,{keyPath}){record.stores.set(name,{keyPath,rows:new Map()});},close(){},
   transaction(name,mode='readonly'){
    const {keyPath,rows}=record.stores.get(name),staged=new Map(),queue=[];let committing=false,finished=false;
    const seen=key=>structuredClone(staged.has(key)?staged.get(key):rows.get(key));
    const ask=work=>{
     if(finished||committing)throw Object.assign(Error('The transaction is not active.'),{name:'TransactionInactiveError'});
     const request={};queue.push(()=>{request.result=work();if(!gone)request.onsuccess?.();});return request;
    };
    const tx={error:null,commit(){committing=true;},
     objectStore:()=>({
      get:key=>ask(()=>seen(key)),
      getAll:()=>ask(()=>[...new Set([...rows.keys(),...staged.keys()])].map(seen)),
      put(value){if(mode!=='readwrite')throw Error('read-only');const copy=structuredClone(value);return ask(()=>{staged.set(copy[keyPath],copy);return copy[keyPath];});},
     })};
    const step=()=>{
     const next=queue.shift();
     if(next){next();later(step);return;}
     finished=true;
     // A page that went before its transaction ended keeps it only if it had asked for the commit.
     if(gone&&!committing)return;
     for(const [key,value] of staged)rows.set(key,value);
     if(!gone)tx.oncomplete?.();
    };
    later(step);
    return tx;
   }};
 }
 return{
  indexedDB:{open(name){
   const request={};
   later(()=>{
    const fresh=!databases.has(name);if(fresh)databases.set(name,{stores:new Map()});
    request.result=connection(databases.get(name));
    if(fresh)request.onupgradeneeded?.({});
    request.onsuccess?.();
   });
   return request;
  }},
  leave(){gone=true;},arrive(){gone=false;},
  row(id){for(const {stores} of databases.values())for(const {rows} of stores.values())if(rows.has(id))return new Map(rows.get(id).values);return null;},
  record(id){for(const {stores} of databases.values())for(const {rows} of stores.values())if(rows.has(id))return structuredClone(rows.get(id));return null;},
 };
}
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
const day18=[[55,18],[56,11],[57,126]],day19=[[55,19],[56,11],[57,126]];

// A second visit one date later: the slot holds age 1 from the first; the hatch writes the date at once
// (10c0:1a22) and the age it gave, 7, is saved by the checkpoint only (1913).
async function secondVisit(origin){
 const first=await openOddballzStorage({indexedDB:origin.indexedDB});
 await first.readCreatureProfiles();
 await first.writeCreatureProfile({tray:1,slot:6,values:[[6,40],[20,1],...day18]});
 first.close();
 const page=await openOddballzStorage({indexedDB:origin.indexedDB});
 await page.readCreatureProfiles();
 await page.writeCreatureProfile({tray:1,slot:6,values:day19});
 assert.deepEqual([origin.row('slider/1/6').get(20),origin.row('slider/1/6').get(55)],[1,19]);
 return page;
}
const checkpoint={tray:1,slot:6,values:[[6,44],[20,7],...day19]};

test('the checkpoint of a leaving page reaches storage without any request handler running',async()=>{
 const origin=leavingOrigin(),page=await secondVisit(origin);
 page.writeCreatureProfile(checkpoint,{immediate:true}).catch(()=>{});
 origin.leave();page.close();
 await settle();
 const row=origin.row('slider/1/6');
 assert.deepEqual([row.get(20),row.get(6),row.get(55),row.get(56),row.get(57)],[7,44,19,11,126],'the age and the sliders of the visit are stored');
 // The next visit reads them.
 origin.arrive();
 const next=await openOddballzStorage({indexedDB:origin.indexedDB}),{integers}=await next.readCreatureProfiles();
 assert.deepEqual([integers.get('1/6/20'),integers.get('1/6/55')],[7,19]);
});

test('the same checkpoint written through a read is lost when the page goes first (what the immediate write is for)',async()=>{
 const origin=leavingOrigin(),page=await secondVisit(origin);
 page.writeCreatureProfile(checkpoint).catch(()=>{});
 origin.leave();page.close();
 await settle();
 assert.equal(origin.row('slider/1/6').get(20),1);
});

test('a leaving checkpoint keeps the rows of the slot it did not change and writes a slot never stored',async()=>{
 const origin=leavingOrigin(),page=await secondVisit(origin);
 // Only the age changed since the rows were read: the other stored rows stay as they are.
 page.writeCreatureProfile({tray:1,slot:6,values:[[6,40],[20,7],...day19]},{immediate:true}).catch(()=>{});
 page.writeCreatureProfile({tray:2,slot:0,values:[[20,1],...day19]},{immediate:true}).catch(()=>{});
 origin.leave();page.close();
 await settle();
 assert.deepEqual([...origin.row('slider/1/6')].sort((a,b)=>a[0]-b[0]),[[6,40],[20,7],[55,19],[56,11],[57,126]]);
 assert.deepEqual([...origin.row('slider/2/0')].sort((a,b)=>a[0]-b[0]),[[20,1],[55,19],[56,11],[57,126]]);
});

test('a page that stays still merges through a read: another tab\'s newer row is kept',async()=>{
 const origin=leavingOrigin(),page=await secondVisit(origin);
 const peer=await openOddballzStorage({indexedDB:origin.indexedDB});
 await peer.readCreatureProfiles();
 await peer.writeCreatureProfile({tray:1,slot:6,values:[[7,63]]});
 await page.writeCreatureProfile(checkpoint);
 const row=origin.row('slider/1/6');
 assert.deepEqual([row.get(7),row.get(20),row.get(6)],[63,7,44]);
});

// The tray shown and the Shelf's place are checkpointed on leaving too (world.js checkpointEggTray and
// checkpointShelfPosition, through app.js scene.writeToyOptions): a first attempt carries no guard and is put by the
// call, so asking for the commit is all it needs.
test('a tray turn and a Shelf move made just before leaving reach storage',async()=>{
 const origin=leavingOrigin(),page=await openOddballzStorage({indexedDB:origin.indexedDB});
 await page.readCreatureProfiles();
 await page.writeToyOptions(new Map([[0x81,0],[1,[922,418,1260,735]]]));
 page.writeToyOptions(new Map([[0x81,2]]),undefined,{immediate:true}).catch(()=>{});
 page.writeToyOptions(new Map([[1,[100,95,438,412]]]),undefined,{immediate:true}).catch(()=>{});
 origin.leave();page.close();
 await settle();
 assert.equal(origin.record('toy/129').value,2);
 assert.deepEqual(origin.record('toy/1').value,[100,95,438,412]);
 origin.arrive();
 const next=await openOddballzStorage({indexedDB:origin.indexedDB}),{toyOptions}=await next.readCreatureProfiles();
 assert.deepEqual([toyOptions.get(129),toyOptions.get(1)],[2,[100,95,438,412]]);
});

test('the same tray turn without the commit is lost when the page goes first',async()=>{
 const origin=leavingOrigin(),page=await openOddballzStorage({indexedDB:origin.indexedDB});
 await page.readCreatureProfiles();
 await page.writeToyOptions(new Map([[0x81,0]]));
 page.writeToyOptions(new Map([[0x81,2]])).catch(()=>{});
 origin.leave();page.close();
 await settle();
 assert.equal(origin.record('toy/129').value,0);
});

test('a guarded Shelf write still reads first: on a page that stays it yields to another tab, immediate or not',async()=>{
 const origin=leavingOrigin(),page=await openOddballzStorage({indexedDB:origin.indexedDB});
 await page.readCreatureProfiles();
 const peer=await openOddballzStorage({indexedDB:origin.indexedDB});
 await peer.writeToyOptions(new Map([[1,[10,20,348,337]]]));
 await page.writeToyOptions(new Map([[1,[922,418,1260,735]]]),{key:1,expected:undefined},{immediate:true});
 assert.deepEqual(origin.record('toy/1').value,[10,20,348,337]);
});
