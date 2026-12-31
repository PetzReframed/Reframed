import test from 'node:test';
import assert from 'node:assert/strict';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
function fixture(){
 const values=new Map([['petz-native.application.v1:80000002:OPTIONS','registry'],['petz-native.application.v1-files:lkv:room.lkv','room'],['petz-native.application.v1:sound-output','sound'],['petz-port.frame-rate','40'],['petz-port.fps-overlay','true'],['petz-port.voice-feedback','false'],['petz-port.background-mute','true'],['petz-port.weather-fast','false'],['petz-port.neglect-offline','true'],['petz-port.neglect-put-away','true'],['unrelated','keep'],['petz-native.application.v10:OPTIONS','keep']]);
 return {values,storage:{get length(){return values.size;},key:i=>[...values.keys()][i],removeItem:key=>values.delete(key)}};
}
test('room/settings reset removes the autosave preference and the Jukebox Loop choice after successful Close',async()=>{
 const f=fixture();f.values.set('petz-port.pet-autosave','{"enabled":false,"intervalSeconds":300}');f.values.set('petz-port.jukebox-loop','false');f.values.set('petz-port.rehome-share','true');f.values.set('petz-port.adoption-room','Back Yard');
 assert.equal(await resetBrowserGame({...f,close:async()=>true,reload(){}}),true);assert.equal(f.values.has('petz-port.pet-autosave'),false);assert.equal(f.values.has('petz-port.jukebox-loop'),false);assert.equal(f.values.has('petz-port.rehome-share'),false);assert.equal(f.values.has('petz-port.adoption-room'),false);assert.equal(f.values.get('unrelated'),'keep');
});
// Online Options' report switch and server go with Rehome's: sending is on again, to the default server.
test('room/settings reset removes the report switch and server with the Rehome choices',async()=>{
 const f=fixture();for(const [key,value]of [['petz-port.rehome-enabled','false'],['petz-port.rehome-server','https://pool.example'],['petz-port.reports-enabled','false'],['petz-port.reports-server','https://reports.example']])f.values.set(key,value);
 assert.equal(await resetBrowserGame({...f,close:async()=>true,reload(){}}),true);
 for(const key of ['petz-port.rehome-enabled','petz-port.rehome-server','petz-port.reports-enabled','petz-port.reports-server'])assert.equal(f.values.has(key),false,key);
 assert.equal(f.values.get('unrelated'),'keep');
});
test('room/settings reset removes custom key bindings only after a successful Close',async()=>{
 const f=fixture();f.values.set('petz-port.keybinds','custom');let reloaded=false;
 assert.equal(await resetBrowserGame({...f,close:async()=>false,reload(){reloaded=true;}}),false);assert.equal(f.values.get('petz-port.keybinds'),'custom');assert.equal(reloaded,false);
 assert.equal(await resetBrowserGame({...f,close:async()=>true,reload(){reloaded=true;}}),true);assert.equal(f.values.has('petz-port.keybinds'),false);assert.equal(reloaded,true);assert.equal(f.values.get('unrelated'),'keep');
});
test('reset waits for successful native close, including teardown writes, and removes only game settings',async()=>{
 const f=fixture();let finish,reloaded=0;const closing=new Promise(resolve=>finish=resolve);
 const result=resetBrowserGame({...f,close:()=>closing,reload:()=>reloaded++});
 assert.equal(f.values.size,12);assert.equal(reloaded,0);
 f.values.set('petz-native.application.v1-files:lkv:late.lkv','close saved this');finish(true);
 assert.equal(await result,true);assert.equal(reloaded,1);assert.deepEqual([...f.values],[['unrelated','keep'],['petz-native.application.v10:OPTIONS','keep']]);
});
test('cancelled or failed native close preserves settings and never reloads',async()=>{
 for(const failed of [false,true]){
  const f=fixture(),before=[...f.values];const result=resetBrowserGame({...f,close:async()=>{if(failed)throw Error('save failed');return false;},reload:()=>assert.fail('unexpected reload')});
  if(failed)await assert.rejects(result,/save failed/);else assert.equal(await result,false);
  assert.deepEqual([...f.values],before);
 }
});
for(const offlineDefault of [undefined,false])test('reset rooms keeps care time and restores offline protection to '+(offlineDefault??true),async()=>{
 const f=fixture(),key='petz-native.application.v1:neglect-timing',record={version:1,checkpoint:1000,offline:!(offlineDefault??true),pets:{pet:{spans:[[100,500]]}}};
 f.values.set(key,JSON.stringify(record));f.storage.getItem=k=>f.values.get(k)??null;f.storage.setItem=(k,v)=>f.values.set(k,v);
 assert.equal(await resetBrowserGame({...f,offlineDefault,close:async()=>true,reload(){}}),true);
 assert.deepEqual(JSON.parse(f.values.get(key)),{...record,offline:offlineDefault??true});assert.equal(f.values.has('petz-port.neglect-offline'),false);assert.equal(f.values.has('petz-port.neglect-put-away'),false);
});
test('only confirmed all-pets reset clears saved portrait masks',async()=>{
 for(const [scope,confirmed,expected] of [['rooms',true,0],['all',false,0],['all',true,1]]){
  let cleared=0;
  const indexedDB={open(name){
   const request={transaction:{abort(){queueMicrotask(()=>request.onerror());}}};
   if(name==='petz-portrait-coverage'){
    request.result={close(){},transaction(store,mode){
     assert.deepEqual([store,mode],['masks','readwrite']);
     const tx={objectStore:()=>({clear(){cleared++;queueMicrotask(()=>tx.oncomplete());}})};return tx;
    }};
    queueMicrotask(()=>request.onsuccess());
   }else queueMicrotask(()=>request.onupgradeneeded({oldVersion:0}));
   return request;
  }};
  assert.equal(await resetBrowserGame({...fixture(),scope,indexedDB,cacheStorage:null,close:async()=>confirmed,reload(){}}),confirmed);
  assert.equal(cleared,expected);
 }
});
test('reset all removes timing records along with pets',async()=>{
 const f=fixture(),key='petz-native.application.v1:neglect-timing';f.values.set(key,'care');
 const indexedDB={open(){const request={transaction:{abort(){queueMicrotask(()=>request.onerror());}}};queueMicrotask(()=>request.onupgradeneeded({oldVersion:0}));return request;}};
 assert.equal(await resetBrowserGame({...f,scope:'all',indexedDB,close:async()=>true,reload(){}}),true);assert.equal(f.values.has(key),false);
});

test('storage failure does not reload and hide an incomplete reset',async()=>{
 await assert.rejects(resetBrowserGame({storage:{length:1,key:()=> 'petz-port.frame-rate',removeItem(){throw Error('storage denied');}},close:async()=>true,reload:()=>assert.fail('unexpected reload')}),/storage denied/);
});

test('invalid reset scope cannot close the game or access storage',async()=>{
 await assert.rejects(resetBrowserGame({scope:'everything',close:()=>assert.fail('unexpected close'),storage:null,reload:()=>assert.fail('unexpected reload')}),/Choose what to reset/);
});


test('room/settings reset removes per-room host choices after successful Close',async()=>{
 const f=fixture();f.values.set('petz-port.host-options','saved room choices');await resetBrowserGame({...f,close:async()=>true,reload(){}});assert.equal(f.values.has('petz-port.host-options'),false);
});


test('both reset scopes remove room weather and lighting without removing unrelated browser keys',async()=>{
 for(const scope of ['rooms','all']){
  const f=fixture();for(const key of ['petz-port.scene-options','petz-port.cleanup-options','petz-port.room-weather','petz-port.room-lighting','petz-port.room-lighting-other'])f.values.set(key,'saved');
  const indexedDB={open(){const request={transaction:{abort(){queueMicrotask(()=>request.onerror());}}};queueMicrotask(()=>request.onupgradeneeded({oldVersion:0}));return request;}};
  await resetBrowserGame({...f,scope,indexedDB,close:async()=>true,reload(){}});
  assert.equal(f.values.has('petz-port.scene-options'),false);assert.equal(f.values.has('petz-port.cleanup-options'),false);assert.equal(f.values.has('petz-port.room-weather'),false);assert.equal(f.values.has('petz-port.room-lighting'),false);assert.equal(f.values.get('petz-port.room-lighting-other'),'saved');
 }
});

test('reset all removes the kept Voice Commands Engine and its option; room/settings reset keeps both',async()=>{
 const indexedDB={open(){const request={transaction:{abort(){queueMicrotask(()=>request.onerror());}}};queueMicrotask(()=>request.onupgradeneeded({oldVersion:0}));return request;}};
 for(const [scope,gone]of [['all',true],['rooms',false]]){
  const f=fixture(),deleted=[];f.values.set('petz-port.voice','{"version":1,"enabled":true,"engine":"vosk"}');
  assert.equal(await resetBrowserGame({...f,scope,indexedDB,cacheStorage:{delete:async name=>{deleted.push(name);return true;}},close:async()=>true,reload(){}}),true);
  assert.deepEqual(deleted,gone?['petz-voice-engine-v1']:[]);assert.equal(f.values.has('petz-port.voice'),!gone);
 }
 // A browser without Cache Storage resets as before.
 const f=fixture();f.values.set('petz-port.file-manager-folders','folders');f.values.set('petz-port.pet-paint.v1','paint');
 assert.equal(await resetBrowserGame({...f,scope:'all',indexedDB,cacheStorage:null,close:async()=>true,reload(){}}),true);
 assert.equal(f.values.has('petz-port.file-manager-folders'),false);assert.equal(f.values.has('petz-port.pet-paint.v1'),false);
});
test('desktop reset retains custom scenes and imports, and refuses a concurrent pet edit',async()=>{
 const indexedDB={open(){const request={transaction:{abort(){queueMicrotask(()=>request.onerror());}}};
  queueMicrotask(()=>request.onupgradeneeded({oldVersion:0}));return request;}};
 const files=['petz','returned','runaway','invalid','missing-breedz','area','catz'].map(folder=>({folder,name:'Sam.pet',id:'a'.repeat(64)}));
 let conflict=true,reloads=0;
 const calls=[];
 const desktopFetch=async(url,options)=>{
  if(url==='/__desktop/resources')return Response.json({files});
  calls.push(url);
  if(url==='/__desktop/voice')return new Response(null,{status:204});
  assert.equal(options.method,'DELETE');
  assert.equal(options.headers['If-Match'],'"'+files[0].id+'"');
  return new Response(null,{status:conflict?412:204});
 };
 const run=scope=>resetBrowserGame({...fixture(),scope,indexedDB,desktopFetch,cacheStorage:null,close:async()=>true,reload:()=>reloads++});
 await run('rooms');assert.deepEqual(calls,[]);
 await assert.rejects(run('all'),/Sam.pet.*412/);assert.equal(reloads,1);
 calls.length=0;conflict=false;await run('all');
 assert.deepEqual(calls,[...files.slice(0,5).map(row=>'/__desktop/resources/'+row.folder+'/Sam.pet'),'/__desktop/voice']);
 assert.equal(reloads,2);
});

test('a settings reset clears sound overrides and keeps the file organization',async()=>{
 const f=fixture();
 f.values.set('petz-port.file-manager-folders','folders');
 f.values.set('petz-port.pet-sounds','assignments');
 f.values.set('petz-port.pet-paint.v1','paint');
 await resetBrowserGame({...f,close:async()=>true,reload(){}});
 assert.equal(f.values.has('petz-port.pet-sounds'),false);
 assert.equal(f.values.get('petz-port.file-manager-folders'),'folders');
 assert.equal(f.values.get('petz-port.pet-paint.v1'),'paint');
});
