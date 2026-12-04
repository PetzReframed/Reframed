import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserHostSettings,BROWSER_HOST_OPTIONS_KEY,BROWSER_HOST_ROOMS,BROWSER_HOST_VISITS_KEY,BROWSER_HOST_MOST} from '../../web/petz/browser-host-options.js';
const store=()=>{const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};};
test('legacy migration preserves disabled hosts and never overrides per-room choices',()=>{
 const storage=store(),a=createBrowserHostSettings({storage});assert.ok(BROWSER_HOST_ROOMS.filter(r=>r.hasHosts).every(r=>a.get(r.key)==='original'));
 assert.equal(a.migrateLegacy(true),true);assert.ok(Object.entries(a.snapshot()).filter(([,v])=>typeof v==='string').every(([,v])=>v==='none'));
 a.set('wildWest','all');assert.equal(a.migrateLegacy(false),false);assert.equal(createBrowserHostSettings({storage}).get('wildWest'),'all');
 const b=createBrowserHostSettings({storage:store()});b.migrateLegacy(false);assert.ok(BROWSER_HOST_ROOMS.filter(r=>r.hasHosts).every(r=>b.get(r.key)==='original'));
});
test('page and worker instances read independent room choices and isolated snapshots',()=>{
 const storage=store(),a=createBrowserHostSettings({storage}),b=createBrowserHostSettings({storage});let notices=0;const off=a.subscribe(()=>notices++);
 for(const mode of ['none','original','all'])a.set('kitchen',mode);
 assert.equal(b.get('kitchen'),'original','independent runtime cache changes only through apply');b.apply(a.snapshot());assert.equal(b.get('kitchen'),'all');assert.equal(b.get('southSeas'),'original');assert.equal(notices,3);off();a.set('southSeas','none');assert.equal(notices,3);
 const snapshot=a.snapshot();snapshot.kitchen='none';snapshot.chosen.mostAtOnce=2;assert.equal(a.get('kitchen'),'all');assert.equal(a.snapshot().chosen.mostAtOnce,null);assert.equal(Object.keys(snapshot).length,19,'fifteen rooms, Disable all hosts, the two visit settings and their chosen state');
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
 const settings=createBrowserHostSettings();for(const key of ['adoptionCenter','familyRoom','nursery','kitchen','salon']){settings.set(key,'none');assert.equal(settings.get(key),'none');}assert.equal(Object.keys(settings.snapshot()).length,19);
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
// Most hosts at once and Hosts visit even with many pets out (moved here from Cheat Options > Rooms > Hosts).
const visits=s=>{const {mostAtOnce,withManyPets,chosen}=s.snapshot();return{mostAtOnce,withManyPets,chosen};},none={mostAtOnce:null,withManyPets:null};
test('the two visit settings follow the deployment defaults until chosen; a choice is kept with the room choices',()=>{
 const storage=store(),s=createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:2,withManyPets:true}});
 assert.deepEqual(visits(s),{mostAtOnce:2,withManyPets:true,chosen:none},'the deployment defaults, not chosen');
 s.set('wildWest','all');const first=JSON.parse(storage.getItem(BROWSER_HOST_OPTIONS_KEY));assert.deepEqual([first.rooms.wildWest,first.disableAll,first.mostAtOnce,first.withManyPets],['all',false,null,null],'a room choice stores no visit choice');
 assert.deepEqual(visits(createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:1}})),{mostAtOnce:1,withManyPets:false,chosen:none},'not chosen: a changed default applies');
 const notices=[];s.subscribe(value=>notices.push([value.mostAtOnce,value.withManyPets]));s.apply({...s.snapshot(),mostAtOnce:1});
 assert.deepEqual(visits(s),{mostAtOnce:1,withManyPets:true,chosen:{mostAtOnce:1,withManyPets:null}});assert.deepEqual(notices,[[1,true]],'listeners see the change');
 const stored=JSON.parse(storage.getItem(BROWSER_HOST_OPTIONS_KEY));assert.deepEqual([stored.rooms.wildWest,stored.mostAtOnce,stored.withManyPets],['all',1,null]);
 const later=createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:2,withManyPets:false}});assert.deepEqual([visits(later).mostAtOnce,visits(later).withManyPets,later.get('wildWest')],[1,false,'all'],'the choice over the default; many pets out still follows its default');
 for(const [key,value]of [['mostAtOnce',0],['mostAtOnce',3],['mostAtOnce',1.5],['mostAtOnce','2'],['mostAtOnce',null],['withManyPets','yes'],['withManyPets',1],['withManyPets',null]])assert.throws(()=>later.apply({...later.snapshot(),[key]:value}),TypeError,key+' '+value);
 assert.deepEqual(visits(later).chosen,{mostAtOnce:1,withManyPets:null},'a refused value changes nothing');
 for(const defaultVisits of [{mostAtOnce:7,withManyPets:'yes'},{mostAtOnce:'2'},null,undefined]){const d=visits(createBrowserHostSettings({defaultVisits}));assert.deepEqual([d.mostAtOnce,d.withManyPets],[1,false],'invalid or no defaults give the original');}
 assert.equal(BROWSER_HOST_MOST,2);
});
test('a value equal to what applies keeps "not chosen", so the opening snapshot puts back exactly what was stored',()=>{
 const storage=store(),s=createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:1,withManyPets:false}});s.set('arabia','all');const opening=s.snapshot(),text=storage.getItem(BROWSER_HOST_OPTIONS_KEY);
 s.apply({...opening,mostAtOnce:2,withManyPets:true});assert.deepEqual(visits(s).chosen,{mostAtOnce:2,withManyPets:true});
 s.apply({...opening,mostAtOnce:1});assert.deepEqual(visits(s),{mostAtOnce:1,withManyPets:false,chosen:none},'set back with the opening state: not chosen');
 s.apply({...opening,withManyPets:true});s.apply(opening);assert.deepEqual(s.snapshot(),opening);assert.equal(storage.getItem(BROWSER_HOST_OPTIONS_KEY),text,'the opening record exactly');
 assert.deepEqual(visits(createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:2,withManyPets:true}})),{mostAtOnce:2,withManyPets:true,chosen:none});
 // Without a chosen state in the request the current one is the base: a chosen value stays chosen at the same value.
 s.apply({...opening,mostAtOnce:2});const {chosen,...current}=s.snapshot();s.apply(current);assert.deepEqual(visits(s).chosen,{mostAtOnce:2,withManyPets:null});
 s.apply({...current,mostAtOnce:1});assert.deepEqual(visits(s).chosen,{mostAtOnce:1,withManyPets:null},'a change is a choice, also to the default');
});
test('a choice made in Cheat Options before carries over until Hosts Options keeps its own',()=>{
 const storage=store();storage.setItem(BROWSER_HOST_VISITS_KEY,JSON.stringify({version:1,mostAtOnce:2,withManyPets:false}));
 const s=createBrowserHostSettings({storage,defaultVisits:{mostAtOnce:1,withManyPets:true}});assert.deepEqual(visits(s),{mostAtOnce:2,withManyPets:false,chosen:{mostAtOnce:2,withManyPets:false}},'both, over the defaults');
 s.set('wildWest','all');const record=JSON.parse(storage.getItem(BROWSER_HOST_OPTIONS_KEY));assert.deepEqual([record.mostAtOnce,record.withManyPets],[2,false],'kept with the next Hosts Options write');
 const old=store();old.setItem(BROWSER_HOST_OPTIONS_KEY,JSON.stringify({version:1,rooms:{wildWest:'all'},disableAll:true}));old.setItem(BROWSER_HOST_VISITS_KEY,JSON.stringify({version:1,mostAtOnce:2,withManyPets:true}));
 const t=createBrowserHostSettings({storage:old});assert.deepEqual([t.get('wildWest'),t.snapshot().disableAll,t.snapshot().mostAtOnce,t.snapshot().withManyPets],['none',true,2,true],'room choices stored before the move keep theirs too');
 t.apply({...t.snapshot(),mostAtOnce:1,withManyPets:false,chosen:none});assert.deepEqual(visits(createBrowserHostSettings({storage:old})).chosen,none,'once Hosts Options keeps its own (even not chosen) the old one is not read again');
 for(const text of ['{',JSON.stringify({version:2,mostAtOnce:2,withManyPets:true}),JSON.stringify({version:1,mostAtOnce:3,withManyPets:true}),JSON.stringify({version:1,mostAtOnce:2})]){const bad=store();bad.setItem(BROWSER_HOST_VISITS_KEY,text);assert.deepEqual(visits(createBrowserHostSettings({storage:bad})).chosen,none,text);}
});
test('the most at once is the game\'s (native-room-host-list.js, which the page module does not import)',async()=>{
 const {NATIVE_ROOM_HOST_MOST}=await import('../../web/petz/native-room-host-list.js');assert.equal(BROWSER_HOST_MOST,NATIVE_ROOM_HOST_MOST);
});

test('Hosts Options follows the active room set', async()=>{
 const {browserHostRooms}=await import('../../web/petz/browser-host-options.js');
 for(const name of ['Asian Temple','Haunted Mansion','Fantasy Castle']){
  assert.ok(browserHostRooms(false).some(room=>room.label===name),name);
  assert.ok(browserHostRooms(true).every(room=>room.label!==name),name);
 }
 assert.ok(browserHostRooms(true).some(room=>room.label==='Back Yard'));
});
