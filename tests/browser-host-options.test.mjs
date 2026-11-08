import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserHostSettings,BROWSER_HOST_OPTIONS_KEY,BROWSER_HOST_ROOMS} from '../web/browser-host-options.js';
const store=()=>{const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};};
test('legacy migration preserves disabled hosts and never overrides per-room choices',()=>{
 const storage=store(),a=createBrowserHostSettings({storage});assert.ok(BROWSER_HOST_ROOMS.filter(r=>r.hasHosts).every(r=>a.get(r.key)==='original'));
 assert.equal(a.migrateLegacy(true),true);assert.ok(Object.entries(a.snapshot()).filter(([key])=>key!=='disableAll').every(([,v])=>v==='none'));
 a.set('wildWest','all');assert.equal(a.migrateLegacy(false),false);assert.equal(createBrowserHostSettings({storage}).get('wildWest'),'all');
 const b=createBrowserHostSettings({storage:store()});b.migrateLegacy(false);assert.ok(BROWSER_HOST_ROOMS.filter(r=>r.hasHosts).every(r=>b.get(r.key)==='original'));
});
test('page and worker instances read independent room choices and isolated snapshots',()=>{
 const storage=store(),a=createBrowserHostSettings({storage}),b=createBrowserHostSettings({storage});let notices=0;const off=a.subscribe(()=>notices++);
 for(const mode of ['none','original','all'])a.set('kitchen',mode);
 assert.equal(b.get('kitchen'),'original','independent runtime cache changes only through apply');b.apply(a.snapshot());assert.equal(b.get('kitchen'),'all');assert.equal(b.get('southSeas'),'original');assert.equal(notices,3);off();a.set('southSeas','none');assert.equal(notices,3);
 const snapshot=a.snapshot();snapshot.kitchen='none';assert.equal(a.get('kitchen'),'all');assert.equal(Object.keys(snapshot).length,16);
});
test('malformed storage, invalid inputs and failed writes cannot partially change policy',()=>{
 const storage=store();storage.setItem(BROWSER_HOST_OPTIONS_KEY,'broken');const a=createBrowserHostSettings({storage});a.migrateLegacy(true);const before=a.snapshot();
 assert.throws(()=>a.set('__proto__','all'));assert.throws(()=>a.set('southSeas','typo'));assert.throws(()=>a.set('southSeas','modded'));assert.throws(()=>a.apply({...before,kitchen:'bad'}));assert.deepEqual(a.snapshot(),before);
 storage.setItem=()=>{throw Error('quota');};assert.throws(()=>a.set('southSeas','all'),/quota/);assert.deepEqual(a.snapshot(),before);
});


test('reserved modded mode is not selectable or revived from stored configuration',()=>{
 const storage=store();storage.setItem(BROWSER_HOST_OPTIONS_KEY,JSON.stringify({version:1,rooms:{southSeas:'modded',wildWest:'all'}}));const settings=createBrowserHostSettings({storage});assert.equal(settings.get('southSeas'),'original');assert.equal(settings.get('wildWest'),'all');assert.throws(()=>settings.set('southSeas','modded'));
});


test('runtime get performs no storage reads after construction or migration',()=>{
 const storage=store();let reads=0;const read=storage.getItem;storage.getItem=k=>{reads++;return read(k);};const settings=createBrowserHostSettings({storage});settings.migrateLegacy(false);const before=reads;for(let i=0;i<1000;i++)assert.equal(settings.get('wildWest'),'original');assert.equal(reads,before);
});

test('startup migration retains legacy policy in memory when storage is unavailable',()=>{
 for(const disabled of [false,true]){
  const settings=createBrowserHostSettings({storage:{getItem(){throw Error('security');},setItem(){throw Error('quota');}}});
  assert.equal(settings.migrateLegacy(disabled),true);assert.ok(BROWSER_HOST_ROOMS.filter(r=>r.hasHosts).every(r=>settings.get(r.key)===(disabled?'none':'original')));
  assert.equal(settings.migrateLegacy(!disabled),false);assert.throws(()=>settings.set('wildWest','all'),/quota/);assert.equal(settings.get('wildWest'),disabled?'none':'original');
 }
});


test('visible Hosts rooms exclude exactly the five indoor/internal rows while preserving all runtime keys',()=>{
 assert.deepEqual(BROWSER_HOST_ROOMS.map(r=>r.key),['backYard','beach','southSeas','arabia','asianTemple','fantasyCastle','circus','wildWest','snowScene','hauntedMansion']);
 const settings=createBrowserHostSettings();for(const key of ['adoptionCenter','familyRoom','nursery','kitchen','salon']){settings.set(key,'none');assert.equal(settings.get(key),'none');}assert.equal(Object.keys(settings.snapshot()).length,16);
});

test('empty visible room modes normalize across old storage, apply and reload',()=>{
 const storage=store();storage.setItem(BROWSER_HOST_OPTIONS_KEY,JSON.stringify({version:1,rooms:{beach:'all',asianTemple:'original',fantasyCastle:'all',hauntedMansion:'original',familyRoom:'all'}}));const settings=createBrowserHostSettings({storage});
 for(const key of ['beach','asianTemple','fantasyCastle','hauntedMansion']){assert.equal(settings.get(key),'none');settings.set(key,'all');assert.equal(settings.snapshot()[key],'none');}
 assert.equal(settings.get('familyRoom'),'all');assert.equal(createBrowserHostSettings({storage}).get('beach'),'none');
});

test('global disable preserves room choices, survives reload and restores effective modes',()=>{
 const storage=store(),s=createBrowserHostSettings({storage});assert.equal(s.snapshot().disableAll,false);s.set('wildWest','all');const original=s.snapshot();s.apply({...original,disableAll:true});assert.equal(s.get('wildWest'),'none');assert.equal(s.snapshot().wildWest,'all');assert.equal(s.snapshot().beach,'none');const loaded=createBrowserHostSettings({storage});assert.equal(loaded.snapshot().disableAll,true);assert.equal(loaded.get('wildWest'),'none');loaded.apply({...loaded.snapshot(),disableAll:false});assert.equal(loaded.get('wildWest'),'all');assert.equal(loaded.get('southSeas'),'original');assert.equal(loaded.get('beach'),'none');assert.throws(()=>loaded.apply({...loaded.snapshot(),disableAll:'yes'}));
});
test('old stored room preferences default global disable off and failed override write stays atomic',()=>{
 const storage=store();storage.setItem(BROWSER_HOST_OPTIONS_KEY,JSON.stringify({version:1,rooms:{wildWest:'all'}}));const s=createBrowserHostSettings({storage});assert.equal(s.snapshot().disableAll,false);assert.equal(s.get('wildWest'),'all');storage.setItem=()=>{throw Error('quota');};assert.throws(()=>s.apply({...s.snapshot(),disableAll:true}),/quota/);assert.equal(s.snapshot().disableAll,false);assert.equal(s.get('wildWest'),'all');
});
