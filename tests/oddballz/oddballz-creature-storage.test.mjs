import test from 'node:test';
import assert from 'node:assert/strict';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {bindOddballzCreatureProfiles,bindOddballzGeneralOptions} from '../../web/oddballz/app.js';
import {createOddballzWorld,resizeOddballzWorld} from '../../web/oddballz/world.js';
import {selectOddballzShelfPaint} from '../../web/oddballz/shelf-contents.js';
import {restoreOddballzBackground} from '../../web/oddballz/background-options.js';
import {createHash} from 'node:crypto';

test('desktop starts with an empty tray and checkpoints learned eggs into the editable Oddballz profile file',async t=>{
 const brain={events:new Uint8Array([11,35]),responses:new Uint8Array([2]),groups:new Uint8Array([1])};
 let file=null,revision=null,puts=0;
 t.mock.method(globalThis,'fetch',async(url,{method='GET',headers,body})=>{
  assert.equal(url,'/__desktop/resources/profiles/Oddballz.json');assert.equal(headers['X-Reframed-Resources'],'1');
  if(method==='PUT'){
   assert.equal(revision?headers['If-Match']:headers['If-None-Match'],revision??'*');
   file=body.slice();revision='"'+createHash('sha256').update(file).digest('hex')+'"';puts++;
   return new Response(null,{status:204});
  }
  return file?new Response(file,{headers:{etag:revision}}):new Response(null,{status:404});
 });
 const open=()=>openOddballzStorage({indexedDB:{open(){assert.fail('Desktop opened a browser save database');}},desktop:true});
 const first=await open();
 assert.equal((await first.readCreatureProfiles()).learned.size,0);assert.equal(puts,0);
 await first.together(()=>Promise.all([
  first.writeCreatureProfile({tray:1,slot:0,values:[[20,8]],code:'WA',brain}),
  first.writeToyOptions(new Map([[129,2]]))
 ]));
 first.close();
 const document=JSON.parse(new TextDecoder().decode(file));
 assert.equal(document.format,'oddballz-saved-rows');assert.equal(puts,1);
 assert.deepEqual(document.rows.find(row=>row.id==='slider/1/0').values,[[20,8]]);
 document.rows.find(row=>row.id==='slider/1/0').values=[[20,9]];
 file=new TextEncoder().encode(JSON.stringify(document));revision='"'+createHash('sha256').update(file).digest('hex')+'"';
 const next=await open(),current=await next.readCreatureProfiles();next.close();
 assert.deepEqual(current.learned.get('WA'),brain);assert.equal(current.integers.get('1/0/20'),9);assert.equal(current.toyOptions.get(129),2);assert.equal(puts,1);
 file=null;revision=null;
 const deleted=await open();assert.equal((await deleted.readCreatureProfiles()).learned.size,0);deleted.close();
});

for(const saved of [true,false])test('an older playpen checkpoint preserves a newer coat and learned rows '+(saved?'on a saved egg':'on a first hatch'),async()=>{
 const {indexedDB}=memoryOrigin(),open=()=>openOddballzStorage({indexedDB});
 const base={tray:1,slot:6,code:'WA',paintStem:'WA',values:[[20,1],[55,30],[56,11],[57,126]],
  paint:'76\r\n\r\n168 1\r\n\r\n',brain:{events:new Uint8Array(40),responses:new Uint8Array(4),groups:new Uint8Array(24)}};
 const peer=await open(),old=await open();
 if(saved)await peer.writeCreatureProfile(base);
 for(const connection of [old,peer]){
  await connection.readCreatureProfiles();
  connection.rememberCreatureDefaults(base);
 }
 const newer=structuredClone(base);
 newer.paint='76\r\n\r\n171 1\r\n\r\n';newer.brain.events[4]=35;
 newer.values=[[20,7],[55,1],[56,12],[57,126]];
 await peer.writeCreatureProfile(newer);
 const oldVisit=structuredClone(base);
 oldVisit.brain.events[24]=55;
 await old.writeCreatureProfile(oldVisit);
 await old.writeCreatureProfile(oldVisit); // A hidden-tab checkpoint followed by pagehide.
 old.close();peer.close();
 const reopened=await open();
 try{
  const p=await reopened.readCreatureProfiles();
  assert.equal(p.paint.get('WA'),newer.paint);
  assert.deepEqual([20,55,56,57].map(id=>p.integers.get('1/6/'+id)),[7,1,12,126]);
  assert.deepEqual([4,24].map(offset=>p.learned.get('WA').events[offset]),[35,55]);
 }finally{reopened.close();}
});

test('a recovered species Brain replaces a rejected learned file and preserves later peer training',async()=>{
 const {indexedDB}=memoryOrigin(),open=()=>openOddballzStorage({indexedDB});
 const base={code:'WA',values:[],brain:{events:new Uint8Array(40),responses:new Uint8Array(4),groups:new Uint8Array(24)}};
 const seed=await open(),first=await open(),second=await open();
 try{
  const bad=structuredClone(base);
  bad.brain.events[2]=77;
  bad.brain.responses=Array.from(bad.brain.responses);
  await seed.writeCreatureProfile(bad);
  for(const connection of [first,second]){
   await connection.readCreatureProfiles();
   // 1120:02ab rejects the entire saved Brain. The normal world supplies
   // the freshly loaded edition's three banks before gameplay changes them.
   connection.rememberCreatureDefaults(base);
  }
  const trained=structuredClone(base);trained.brain.events[2]=34;
  await first.writeCreatureProfile(trained);
  const reopened=await open();
  try{assert.deepEqual((await reopened.readCreatureProfiles()).learned.get('WA'),trained.brain);}
  finally{reopened.close();}
  const later=structuredClone(base);later.brain.events[22]=65;
  await second.writeCreatureProfile(later);
  await first.writeCreatureProfile(trained); // Repeated departure checkpoint.
  trained.brain.events[22]=65;
  assert.deepEqual((await seed.readCreatureProfiles()).learned.get('WA'),trained.brain);
 }finally{seed.close();first.close();second.close();}
});

test('two active playpens preserve separate coat edits across ordinary checkpoints and recall',async()=>{
 const {indexedDB}=memoryOrigin(),open=()=>openOddballzStorage({indexedDB});
 const first=await open(),second=await open();
 const coat=(lid,colours,textures)=>[String(lid),'',...colours,'',...textures,'',''].join('\r\n');
 const base={paintStem:'WA',values:[],paint:coat(80,['80 0','81 0','82 0'],['5 hair.bmp 1'])};
 try{
  for(const store of [first,second]){
   await store.readCreatureProfiles();
   store.rememberCreatureDefaults({...base,paintBallIds:[0,1,5]});
  }
  await first.writeCreatureProfile({...base,paint:coat(90,['90 1','81 0','82 0'],['0 spots.bmp 0','5 hair.bmp 1'])});
  await second.writeCreatureProfile({...base,paint:coat(80,['80 0','81 0','92 1'],[])});
  let recalled=await open();
  try{assert.equal((await recalled.readCreatureProfiles()).paint.get('WA'),coat(90,['90 1','81 0','92 1'],['0 spots.bmp 0']));}
  finally{recalled.close();}
  // Repainting the same added ball can deliberately restore its original texture.
  await first.writeCreatureProfile({...base,paint:coat(90,['90 1','81 0','93 1'],['0 spots.bmp 0','5 hair.bmp 1'])});
  recalled=await open();
  try{assert.equal((await recalled.readCreatureProfiles()).paint.get('WA'),coat(90,['90 1','81 0','93 1'],['0 spots.bmp 0','5 hair.bmp 1']));}
  finally{recalled.close();}
 }finally{first.close();second.close();}
});

test('shared transformation stems with different paintable ball IDs retain whole-coat saves',async()=>{
 const {indexedDB}=memoryOrigin(),open=()=>openOddballzStorage({indexedDB});
 const first=await open(),second=await open();
 const base={paintStem:'COW',values:[],paint:'80\r\n\r\n80 0\r\n81 0\r\n\r\n\r\n'};
 try{
  for(const [store,id] of [[first,5],[second,6]]){
   await store.readCreatureProfiles();
   store.rememberCreatureDefaults({...base,paintBallIds:[0,id]});
  }
  await first.writeCreatureProfile({...base,paint:base.paint.replace('81 0','91 1')});
  const next=base.paint.replace('80 0','90 1');
  await second.writeCreatureProfile({...base,paint:next});
  const reopened=await open();
  try{assert.equal((await reopened.readCreatureProfiles()).paint.get('COW'),next);}
  finally{reopened.close();}
 }finally{first.close();second.close();}
});

test('unchanged creature checkpoints preserve another tab’s learning and visit without rewriting either record',async()=>{
 const puts=[],{indexedDB}=memoryOrigin({onPut:(_db,_store,key)=>puts.push(key)});
 const open=()=>openOddballzStorage({indexedDB});
 const local=await open(),other=await open();
 const original={tray:1,slot:6,code:'WA',values:[[20,1],[55,30],[56,11],[57,126]],
  brain:{events:new Uint8Array(40),responses:new Uint8Array(4),groups:new Uint8Array(24)}};
 try{
  local.rememberCreatureDefaults(original);
  await local.writeCreatureProfile(original);
  assert.deepEqual(puts.sort(),['brain/WA','slider/1/6'],'a first hatch must create both records');
  await other.readCreatureProfiles();
  const trained=structuredClone(original);
  trained.brain.events[2]=5;trained.values=[[20,7],[55,1],[56,12],[57,126]];
  await other.writeCreatureProfile(trained);
  puts.length=0;
  await local.writeCreatureProfile(original);
  assert.deepEqual(puts,[],'a repeated checkpoint should leave the stored rows alone');
  const edited=structuredClone(original);edited.brain.events[22]=9;
  await local.writeCreatureProfile(edited);
  assert.deepEqual(puts,['brain/WA']);
  puts.length=0;
  await local.writeCreatureProfile({...edited,values:[[6,77]]});
  assert.deepEqual(puts,['slider/1/6']);
  const actual=await local.readCreatureProfiles(),learned=actual.learned.get('WA');
  assert.deepEqual([learned.events[2],learned.events[22]],[5,9]);
  assert.deepEqual([20,55,56,57,6].map(id=>actual.integers.get('1/6/'+id)),[7,1,12,126,77]);
 }finally{local.close();other.close();}
});

test('queued egg checkpoints can intentionally revert a coat and commit one complete visit date before close',async()=>{
 const {indexedDB}=memoryOrigin(),open=()=>openOddballzStorage({indexedDB});
 const local=await open(),peer=await open();
 const initial={tray:1,slot:6,paintStem:'WA',paint:'original',values:[[55,15],[56,10],[57,126]]};
 await local.writeCreatureProfile(initial);
 await local.readCreatureProfiles();await peer.readCreatureProfiles();
 await peer.writeCreatureProfile({...initial,paint:'peer',values:[[55,16],[56,11],[57,126]]});
 const changed=local.writeCreatureProfile({...initial,paint:'new local coat',values:[[55,17],[56,10],[57,126]]});
 const reverted=local.writeCreatureProfile({...initial,values:[]});
 local.close();await Promise.all([changed,reverted]);peer.close();
 const reopened=await open();
 try{
  const p=await reopened.readCreatureProfiles();
  assert.equal(p.paint.get('WA'),'original');
  assert.deepEqual([55,56,57].map(id=>p.integers.get('1/6/'+id)),[17,10,126]);
 }finally{reopened.close();}
});

test('a live partial egg date import adopts the committed peer date and preserves unrelated edits',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB}),peer=await openOddballzStorage({indexedDB});
 const slot={tray:1,slot:6},scene={};
 await store.importEggProfile({...slot,values:[[55,31],[56,3],[57,124],[20,4]]});
 const retire=await bindOddballzCreatureProfiles(scene,{openStorage:async()=>store,onFailure:assert.fail});
 try{
  const live=scene.creatureProfiles.integers;
  live.set('1/6/20',37);
  await peer.importEggProfile({...slot,values:[[55,1],[56,5],[57,126]]});
  await scene.importEggProfile({...slot,values:[[56,4]]});
  assert.deepEqual([55,56,57,20].map(id=>live.get('1/6/'+id)),[1,4,126,37]);
  // A later unchanged local date checkpoint must preserve another peer edit.
  await peer.importEggProfile({...slot,values:[[55,2]]});
  await scene.writeCreatureProfile({...slot,values:[55,56,57,20].map(id=>[id,live.get('1/6/'+id)])});
  const saved=(await peer.readCreatureProfiles()).integers;
  assert.deepEqual([55,56,57,20].map(id=>saved.get('1/6/'+id)),[2,4,126,37]);
 }finally{retire();peer.close();}
});

test('importing an egg profile commits its name and slider rows together and preserves the other visit records',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 await store.writeCreatureProfile({tray:1,slot:6,values:[[20,2],[55,15]],code:'WA',brain:{events:Uint8Array.of(35)},paintStem:'WA',paint:'coat'});
 await store.writeCreatureProfile({tray:2,slot:6,values:[[20,3]]});
 await store.writeEggInfo({tray:1,slot:6,name:'Original',notesKey:'egg/WA',notes:'Keep these'});
 const scene={},retire=await bindOddballzCreatureProfiles(scene,{openStorage:async()=>store,onFailure:assert.fail});
 const live=scene.creatureProfiles;
 try{
  await assert.rejects(scene.importEggProfile({tray:1,slot:6,name:'Bad',values:[[20,NaN]]}),TypeError);
  assert.equal(live.eggNames.get('1/6'),'Original');assert.equal(live.integers.get('1/6/20'),2);
  const imported=scene.importEggProfile({tray:1,slot:6,name:'Recalled',values:new Map([[20,8]])});
  assert.equal(live.integers.get('1/6/20'),2);assert.equal(live.eggNames.get('1/6'),'Original');
  await imported;
  assert.equal(live.integers.get('1/6/20'),8);assert.equal(live.eggNames.get('1/6'),'Recalled');
  await scene.importEggProfile({tray:1,slot:6,values:[[7,54]]});
 }finally{retire();}
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const p=await reopened.readCreatureProfiles();
  assert.deepEqual(['1/6/20','1/6/7','1/6/55','2/6/20'].map(key=>p.integers.get(key)),[8,54,15,3]);
  assert.equal(p.eggNames.get('1/6'),'Recalled');assert.equal(p.eggNotes.get('egg/WA'),'Keep these');
  assert.equal(p.paint.get('WA'),'coat');assert.deepEqual(p.learned.get('WA').events,Uint8Array.of(35));
 }finally{reopened.close();}
});

for(const commit of [true,false])test('a delayed older visit preserves the '+(commit?'committed':'rejected')+' egg profile import on retry',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 const scene={},doc=new EventTarget(),errors=[];let rejectVisit,finishImport,lastWrite,attempts=0;
 const retire=await bindOddballzCreatureProfiles(scene,{doc,checkpoint:()=>{},onFailure:key=>errors.push(key),
  openStorage:async()=>({...store,writeCreatureProfile(delta){
   if(++attempts===1)return new Promise((_,reject)=>{rejectVisit=reject;});
   return lastWrite=store.writeCreatureProfile(delta);
  },importEggProfile(delta){
   return new Promise((resolve,reject)=>{finishImport=()=>commit?resolve(store.importEggProfile(delta)):reject(Error('import aborted'));});
  }})});
 try{
  const visit=scene.writeCreatureProfile({tray:1,slot:6,values:[[20,7],[55,12]]});
  const importing=scene.importEggProfile({tray:1,slot:6,values:[[20,8]],name:'Imported'});
  rejectVisit(Error('older save aborted'));await visit;
  const hide=()=>{doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));};
  hide();assert.equal(attempts,1);finishImport();
  if(commit)await importing;else await assert.rejects(importing,/import aborted/);
  hide();await lastWrite;
  const saved=await store.readCreatureProfiles();
  assert.equal(saved.integers.get('1/6/55'),12);assert.equal(saved.integers.get('1/6/20'),commit?8:7);
  assert.equal(saved.eggNames?.get('1/6'),commit?'Imported':undefined);
  assert.deepEqual(errors,['oddballz.profileSaveFailed']);
 }finally{retire();}
});

for(const late of [false,true])test('resuming a cached playpen retries a checkpoint aborted '+(late?'after':'before')+' pageshow',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 const win=new EventTarget(),doc=new EventTarget(),scene={},first=Promise.withResolvers(),errors=[];
 const brain={events:Uint8Array.of(40),responses:Uint8Array.of(2),groups:Uint8Array.of(3)};
 const delta={tray:1,slot:8,values:[[20,7]],code:'AE',brain,paintStem:'AE',paint:'saved coat'};
 let checks=0,calls=0,checkpointWrite,retry;
 const retire=await bindOddballzCreatureProfiles(scene,{win,doc,
  openStorage:async()=>({...store,writeCreatureProfile(change){
   if(++calls===1)return first.promise;
   return retry=store.writeCreatureProfile(change);
  }}),onFailure:key=>errors.push(key),checkpoint:options=>{
   assert.deepEqual(options,{continuing:true});checks++;checkpointWrite=scene.writeCreatureProfile(delta);
  }});
 try{
  doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));
  assert.deepEqual([checks,calls],[1,1]);
  if(!late){first.reject(Error('transaction aborted'));await checkpointWrite;}
  win.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
  doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));
  if(late){assert.equal(calls,1);first.reject(Error('transaction aborted'));await checkpointWrite;}
  assert.deepEqual([checks,calls,errors],[1,2,['oddballz.profileSaveFailed']]);
  await retry;
  const other=await openOddballzStorage({indexedDB});
  try{
   const p=await other.readCreatureProfiles();
   assert.deepEqual([p.integers.get('1/8/20'),p.learned.get('AE'),p.paint.get('AE')],[7,brain,'saved coat']);
  }finally{other.close();}
 }finally{retire();}
});

test('a second cached-page resume preserves imported egg age and newer learning while retrying the remaining coat',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 const win=new EventTarget(),doc=new EventTarget(),scene={},writes=[],errors=[];
 const retry=Promise.withResolvers(),permitImport=Promise.withResolvers(),reported=Promise.withResolvers();
 const learned=value=>({events:Uint8Array.of(value),responses:Uint8Array.of(2),groups:Uint8Array.of(3)});
 const visit={tray:1,slot:8,values:[[20,7],[55,18]],code:'AE',brain:learned(30),paintStem:'AE',paint:'kept coat'};
 let remainder,checks=0;
 const retire=await bindOddballzCreatureProfiles(scene,{win,doc,checkpoint:()=>{checks++;},
  onFailure(key){errors.push(key);if(errors.length===2)reported.resolve();},
  openStorage:async()=>({...store,writeCreatureProfile(delta){
   writes.push(delta);
   if(writes.length===1)return Promise.reject(Error('visit aborted'));
   if(writes.length===2)return retry.promise;
   return remainder=store.writeCreatureProfile(delta);
  },async importEggProfile(delta){await permitImport.promise;return store.importEggProfile(delta);}})});
 const page=(name)=>win.dispatchEvent(Object.assign(new Event(name),{persisted:true}));
 try{
  // A completed funnel visit has no active Cat to snapshot during later page hides.
  page('pagehide');
  await scene.writeCreatureProfile(visit);
  page('pageshow');assert.equal(writes.length,2);
  const importing=scene.importEggProfile({tray:1,slot:8,values:[[20,22]],name:'Imported Modvark'});
  await scene.writeCreatureProfile({tray:1,slot:8,values:[],code:'AE',brain:learned(45)});
  page('pagehide');page('pageshow');assert.deepEqual([checks,writes.length],[2,3]);
  retry.reject(Error('resume retry aborted'));await reported.promise;
  assert.deepEqual(errors,['oddballz.profileSaveFailed','oddballz.profileSaveFailed']);
  assert.equal(writes.length,3,'the pending import owns the age until it settles');
  permitImport.resolve();await importing;
  assert.equal(writes.length,4,'resume retries the unclaimed fields after the import settles');
  assert.deepEqual(writes[3].values,[[55,18]]);assert.equal(writes[3].brain,undefined);
  await remainder;
  const fresh=await openOddballzStorage({indexedDB});
  try{
   const p=await fresh.readCreatureProfiles();
   assert.deepEqual([p.eggNames.get('1/8'),p.integers.get('1/8/20'),p.integers.get('1/8/55'),
    p.learned.get('AE'),p.paint.get('AE')],['Imported Modvark',22,18,learned(45),'kept coat']);
  }finally{fresh.close();}
 }finally{retire();}
});

test('a completed egg visit retries its failed age, paint and training save on departure with no active creature',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 const win=new EventTarget(),scene={},errors=[];
 const brain={events:Uint8Array.of(35),responses:Uint8Array.of(255),groups:Uint8Array.of(1)};
 const paint='80\r\n\r\n82 1\r\n\r\n',delta={tray:1,slot:6,values:[[20,7]],code:'WA',brain,paintStem:'WA',paint};
 let attempts=0,pending,checkpoints=0;
 await bindOddballzCreatureProfiles(scene,{win,openStorage:async()=>({...store,
  writeCreatureProfile(change){
   if(++attempts===1)throw new DOMException('Storage temporarily full','QuotaExceededError');
   return pending=store.writeCreatureProfile(change);
  }}),onFailure:(key,error)=>errors.push([key,error.name]),
  // After the funnel finishes, checkpointActiveCreature has no active file.
  checkpoint:()=>{checkpoints++;}});
 await scene.writeCreatureProfile(delta);
 assert.deepEqual(errors,[['oddballz.profileSaveFailed','QuotaExceededError']]);
 assert.equal((await store.readCreatureProfiles()).learned.has('WA'),false);
 win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));
 await pending;
 const reopened=await openOddballzStorage({indexedDB});
 try{
  const profiles=await reopened.readCreatureProfiles();
  assert.equal(checkpoints,1);
  assert.equal(profiles.integers.get('1/6/20'),7);
  assert.deepEqual(profiles.learned.get('WA'),brain);
  assert.deepEqual(profiles.paint.get('WA'),paint);
 }finally{reopened.close();}
});

test('a late failed visit retries only rows still missing after newer egg saves',async()=>{
 const {indexedDB}=memoryOrigin(),store=await openOddballzStorage({indexedDB});
 const scene={},doc=new EventTarget(),writes=[],errors=[];
 let rejectReturn,pending;
 const retire=await bindOddballzCreatureProfiles(scene,{doc,openStorage:async()=>({...store,
  writeCreatureProfile(delta){
   writes.push(delta);
   if(writes.length===1)return new Promise((_,reject)=>{rejectReturn=reject;});
   return pending=store.writeCreatureProfile(delta);
  }}),onFailure:key=>errors.push(key),checkpoint:()=>{}});
 try{
  const base={tray:1,slot:6,code:'WA',paintStem:'WA'};
  const first=scene.writeCreatureProfile({...base,values:[[20,7],[55,4]],paint:'old coat',
   brain:{events:Uint8Array.of(10)},newEggSlots:[{tray:1,slot:2}]});
  await scene.writeCreatureProfile({...base,values:[[20,8]],paint:'new coat',brain:{events:Uint8Array.of(35)}});
  await scene.writeCreatureProfile({tray:1,slot:2,values:[[137,1]]});
  rejectReturn(Error('aborted'));await first;
  doc.visibilityState='hidden';doc.dispatchEvent(new Event('visibilitychange'));await pending;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(errors,['oddballz.profileSaveFailed']);assert.equal(writes.length,4);
  const profiles=await store.readCreatureProfiles();
  assert.deepEqual([profiles.integers.get('1/6/55'),profiles.integers.get('1/6/20'),profiles.integers.get('1/2/137')],[4,8,1]);
  assert.equal(profiles.paint.get('WA'),'new coat');assert.deepEqual(profiles.learned.get('WA').events,Uint8Array.of(35));
 }finally{retire();}
});

test('Shelf rectangle survives a normal resize and restores against the full Shelf dimensions in a fresh playpen',async()=>{
 const {indexedDB}=memoryOrigin(),frame={left:29,top:24,right:367,bottom:301,width:338,height:277};
 let db=await openOddballzStorage({indexedDB});
 async function open(width,height){
  const scene={shelf:{named:()=>frame},eggs:[],creatureProfiles:await db.readCreatureProfiles(),
   writeToyOptions:changes=>db.writeToyOptions(changes)};
  return createOddballzWorld(scene,{width,height},{next:()=>100});
 }
 const first=await open(640,480);assert.deepEqual(first.place,{x:282,y:163});
 resizeOddballzWorld(first,{width:500,height:360});assert.deepEqual(first.place,{x:162,y:163});
 await first.checkpointShelfPosition();db.close();db=await openOddballzStorage({indexedDB});
 try{
  assert.deepEqual((await open(640,480)).place,{x:162,y:163});
  assert.deepEqual((await open(375,300)).place,{x:37,y:23});
 }finally{db.close();}
});

for(const clamped of [false,true])test('closing an untouched playpen preserves a peer’s saved shelf and funnel position after '+(clamped?'a clamped startup':'a fresh startup'),async()=>{
 const {indexedDB}=memoryOrigin(),frame={left:29,top:24,right:367,bottom:301,width:338,height:277};
 async function visit(width,height){
  const win=new EventTarget(),scene={};let world,pending;
  const retire=await bindOddballzCreatureProfiles(scene,{win,openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail,
   checkpoint:()=>{pending=world.checkpointShelfPosition();}});
  Object.assign(scene,{shelf:{named:()=>frame},eggs:[]});
  world=createOddballzWorld(scene,{width,height},{next:()=>100});
  return {world,retire,async close(){win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));await pending;}};
 }
 if(clamped){
  const first=await visit(640,480);
  const original={...first.world.shelf.rect};
  first.world.shelf.publishShelfPosition({left:original.left-10,top:original.top});
  first.world.shelf.publishShelfPosition(original);
  await first.close();
  const db=await openOddballzStorage({indexedDB});
  try{assert.deepEqual((await db.readCreatureProfiles()).toyOptions.get(1),[original.left,original.top,original.right,original.bottom]);}
  finally{db.close();}
 }
 const active=await visit(640,480),untouched=clamped?await visit(375,300):await visit(640,480);
 assert.deepEqual(untouched.world.place,clamped?{x:37,y:23}:{x:282,y:163});
 // The live game keeps the shelf strip reachable when the viewport narrows.
 resizeOddballzWorld(active.world,{width:500,height:360});
 assert.deepEqual(active.world.place,{x:162,y:163});
 await active.close();await untouched.close();
 const next=await visit(640,480);
 try{assert.deepEqual(next.world.place,{x:162,y:163});}finally{next.retire();}
});

for(const action of ['return','retry','move'])test('a failed shelf move followed by '+({
 return:'a return to its opening position preserves the peer position',retry:'a repeated pagehide checkpoint preserves the peer position',
 move:'a fresh shelf drag saves the new position'}[action]),async()=>{
 const {indexedDB}=memoryOrigin(),win=new EventTarget(),scene={eggs:[],shelf:{named:()=>({left:29,top:24,right:367,bottom:301,width:338,height:277})}};
 const store=await openOddballzStorage({indexedDB}),peer=await openOddballzStorage({indexedDB});
 let fail=true,pending,world;
 const errors=[];
 const retire=await bindOddballzCreatureProfiles(scene,{win,onFailure:key=>errors.push(key),checkpoint:()=>{pending=world.checkpointShelfPosition();},
  openStorage:async()=>({...store,writeToyOptions(changes,guard){
   if(fail){fail=false;throw Error('Injected storage failure');}
   return store.writeToyOptions(changes,guard);
  }})});
 try{
  world=createOddballzWorld(scene,{width:640,height:480},{next:()=>100});
  const start={...world.shelf.rect};
  world.shelf.publishShelfPosition({left:200,top:120});
  win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));await pending;
  assert.deepEqual(errors,['oddballz.profileSaveFailed']);
  const newer=[100,95,438,372];await peer.writeToyOptions(new Map([[1,newer]]));
  if(action==='return')world.shelf.publishShelfPosition(start);
  if(action==='move')world.shelf.publishShelfPosition({left:220,top:110});
  win.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:false}));await pending;
  assert.deepEqual((await peer.readCreatureProfiles()).toyOptions.get(1),action==='move'?[220,110,558,387]:newer);
 }finally{retire();peer.close();}
});

test('an overlapping shelf checkpoint can return to the opening position after its own earlier write commits',async()=>{
 const {indexedDB}=memoryOrigin(),scene={eggs:[],shelf:{named:()=>({left:29,top:24,right:367,bottom:301,width:338,height:277})}};
 const retire=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
 try{
  const w=createOddballzWorld(scene,{width:640,height:480},{next:()=>100}),start={...w.shelf.rect};
  w.shelf.publishShelfPosition({left:210,top:105});
  const moved=w.checkpointShelfPosition();
  w.shelf.publishShelfPosition(start);
  await Promise.all([moved,w.checkpointShelfPosition()]);
  const db=await openOddballzStorage({indexedDB});
  try{assert.deepEqual((await db.readCreatureProfiles()).toyOptions.get(1),[start.left,start.top,start.right,start.bottom]);}
  finally{db.close();}
 }finally{retire();}
});

test('Playpen Background restores the saved BMP filename after reopening and honors the explicit URL',async()=>{
 const {indexedDB}=memoryOrigin();let db=await openOddballzStorage({indexedDB});
 await db.writeToyOptions(new Map([[46,'EMERALD.BMP']]));db.close();db=await openOddballzStorage({indexedDB});
 const profiles=await db.readCreatureProfiles(),requests=[];
 function stage(){return {background:'PLAIN',backgroundNames:['AGAR','EMERALD','PLAIN','Logo'],tile:0,stageContents:{},creatureProfiles:profiles,
  loadBackground:async name=>{requests.push(name);return{tile:42};}};}
 const next=stage();await restoreOddballzBackground(next,null);assert.deepEqual([next.background,next.tile],['EMERALD',42]);
 const url=stage();url.background='AGAR';await restoreOddballzBackground(url,'AGAR');assert.equal(url.background,'AGAR');
 const older=stage();older.backgroundNames=['AGAR','PLAIN','Logo'];await restoreOddballzBackground(older,null);assert.equal(older.background,'PLAIN');
 assert.deepEqual(requests,['EMERALD']);db.close();
});

test('Playpen Background starts plain and restores an explicitly selected Logo across profile reopen',async()=>{
 const {indexedDB}=memoryOrigin();
 async function open(){
  const store=await openOddballzStorage({indexedDB}),creatureProfiles=await store.readCreatureProfiles();
  const scene={stageContents:{},backgroundNames:['PLAIN','Logo'],background:'PLAIN',tile:'grey',creatureProfiles,
   loadBackground:async name=>{assert.equal(name,'Logo');return {tile:'logo'};}};
  return {scene,store};
 }
 const fresh=await open();await restoreOddballzBackground(fresh.scene,null);
 assert.deepEqual([fresh.scene.background,fresh.scene.tile],['PLAIN','grey']);
 await fresh.store.writeToyOptions(new Map([[46,'']]));fresh.store.close();
 const next=await open();
 try{
  await restoreOddballzBackground(next.scene,'PLAIN');assert.equal(next.scene.background,'PLAIN');
  await restoreOddballzBackground(next.scene,null);assert.deepEqual([next.scene.background,next.scene.tile],['Logo','logo']);
 }finally{next.store.close();}
});

test('an unavailable saved Playpen Background keeps the plain grey stage and retries the same saved name',async()=>{
 const {indexedDB}=memoryOrigin(),db=await openOddballzStorage({indexedDB});
 try{
  await db.writeToyOptions(new Map([[46,'EMERALD.BMP']]));
  const profiles=await db.readCreatureProfiles(),tile={},error=Error('invalid picture checksum'),reported=[];
  const scene={stageContents:{},background:'PLAIN',backgroundNames:['EMERALD','PLAIN','Logo'],tile,creatureProfiles:profiles,
   loadBackground:async()=>{throw error;}};
  await restoreOddballzBackground(scene,null,(...args)=>reported.push(args));
  assert.deepEqual(reported,[['EMERALD',error]]);
  assert.equal(scene.tile,tile);assert.equal(scene.background,'PLAIN');assert.equal(scene.unavailableBackground,'EMERALD');
  assert.equal((await db.readCreatureProfiles()).toyOptions.get(46),'EMERALD.BMP');
  const next={...scene,loadBackground:async name=>({tile:name})};
  await restoreOddballzBackground(next,null);
  assert.deepEqual([next.background,next.tile,next.unavailableBackground],['EMERALD','EMERALD',null]);
 }finally{db.close();}
});

test('General Options applies the On-screen Tips preference at once, Cancel puts it back, and a fresh world restores row 96 alongside Popup Help row 58',async()=>{
 const {indexedDB}=memoryOrigin(),db=await openOddballzStorage({indexedDB});
 const rect={left:0,top:0,right:30,bottom:15,width:30,height:15};
 async function world(store){
  const creatureProfiles=await store.readCreatureProfiles();
  return createOddballzWorld({shelf:{named:()=>rect},eggs:[],creatureProfiles},{width:640,height:480},{next:()=>100});
 }
 const w=await world(db),button=new EventTarget(),form=new EventTarget(),cancel=new EventTarget();
 // The check boxes as the page's inputs: a tick or untick is a change event (no OK: each change applies at once).
 const box=()=>Object.assign(new EventTarget(),{focus(){}}),change=(input,checked)=>{input.checked=checked;input.dispatchEvent(new Event('change'));};
 const tips=box(),grub=box(),popup=box(),feed=box(),dialog={querySelector:()=>form,show(){this.open=true;},close(){this.open=false;}};
 const nodes={'oddballz-general':button,'odd-general-dialog':dialog,'odd-general-tips':tips,'odd-general-cancel':cancel,
  'odd-general-grub':grub,'odd-general-grub-row':{hidden:true},'odd-general-feed':feed,'odd-general-feed-row':{hidden:true},
  'odd-general-popup':popup,'odd-general-popup-row':{hidden:true}};
 const doc={getElementById:key=>nodes[key]};
 assert.equal(bindOddballzGeneralOptions(doc,w),undefined);
 w.textTips={};w.foodOwners=[];w.retail=true;w.slimeFood={type:24};w.shelfPopup={type:31};const saves=[];
 w.scene.writeToyOptions=changes=>{const write=db.writeToyOptions(changes);saves.push(write);return write;};
 assert.equal(bindOddballzGeneralOptions(doc,w),dialog);
 button.dispatchEvent(new Event('click'));assert.equal(tips.checked,true);
 assert.equal(nodes['odd-general-grub-row'].hidden,false);assert.equal(grub.checked,false);
 assert.equal(popup.checked,true);
 change(tips,false);change(grub,true);change(popup,false);
 assert.deepEqual([w.shell.field442,w.shell.field436,w.shell.field440,saves.length],[0,1,0,3],'each change applies and is saved at once');
 cancel.dispatchEvent(new Event('click'));
 assert.deepEqual([w.shell.field442,w.shell.field436,w.shell.field440],[1,0,1],'Cancel puts back what the window opened with');
 assert.deepEqual([tips.checked,grub.checked,popup.checked,saves.length,dialog.open],[true,false,true,4,false]);await Promise.all(saves);
 button.dispatchEvent(new Event('click'));assert.equal(tips.checked,true);
 assert.equal(grub.checked,false);assert.equal(popup.checked,true);
 change(tips,false);change(grub,true);change(popup,false);change(feed,true);
 dialog.close(); // the caption's X: closes and keeps
 assert.deepEqual([w.shell.field442,w.shell.field436],[0,1]);assert.equal(dialog.open,false);await Promise.all(saves);db.close();
 const reopened=await openOddballzStorage({indexedDB});
 const restored=await world(reopened);assert.deepEqual([restored.shell.field442,restored.shell.field436,restored.shell.field43a],[0,1,1]);
 assert.equal(restored.scene.creatureProfiles.toyOptions.get(58),0);
 assert.equal(restored.shell.field440,0);reopened.close();
});

test('General Options preserves another playpen’s profile row when the player changes only the Grub Jar',async()=>{
 const {indexedDB}=memoryOrigin(),open=()=>openOddballzStorage({indexedDB});
 const rect={left:0,top:0,right:30,bottom:15,width:30,height:15};
 async function room(){
  const db=await open(),creatureProfiles=await db.readCreatureProfiles();
  let pending,fail=false;
  const writes=[];
  const scene={shelf:{named:()=>rect},eggs:[],creatureProfiles,writeToyOptions(changes){
   writes.push([...changes]);
   return pending=fail?Promise.resolve(false):db.writeToyOptions(changes);
  }};
  const world=createOddballzWorld(scene,{width:640,height:480},{next:()=>100});
  world.shelfSound={};world.foodOwners=[];
  const launch=new EventTarget(),form=new EventTarget(),grub=Object.assign(new EventTarget(),{focus(){}});
  const dialog=Object.assign(new EventTarget(),{querySelector:()=>form,show(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event('close'));}});
  const nodes={'oddballz-general':launch,'odd-general-dialog':dialog,'odd-general-cancel':new EventTarget(),
   'odd-general-tips-row':{},'odd-general-grub-row':{},'odd-general-grub':grub};
  bindOddballzGeneralOptions({getElementById:id=>nodes[id]},world);
  return {show(){launch.dispatchEvent(new Event('click'));},grub,db,world,writes,close:()=>db.close(),
   async change(checked,reject=false){fail=reject;grub.checked=checked;grub.dispatchEvent(new Event('change'));await pending;},
   async keep(){fail=false;dialog.close();await pending;}}; // the caption's X: closes and keeps
 }
 const first=await room(),second=await room();
 try{
  first.show();second.show();assert.equal(second.world.shell.field432,1);
  // Another playpen writes a row of the same profile meanwhile (row 43, an earlier build's Play Sound Effects).
  await first.db.writeToyOptions(new Map([[43,0]]));
  // The Grub Jar's row is saved with the change, and that save fails; the close that keeps makes it again.
  await second.change(true,true);await second.keep();
  second.show();assert.equal(second.grub.checked,true);await second.keep();
  assert.deepEqual(second.writes,[[[47,1]],[[47,1]]],'nothing more to save on the next close');
 }finally{first.close();second.close();}
 const fresh=await room();
 // The peer's row is still there; the world no longer reads it (the Shell word +432 stays set in the port).
 try{fresh.show();assert.deepEqual([fresh.world.scene.creatureProfiles.toyOptions.get(43),fresh.world.shell.field432,fresh.grub.checked],[0,1,true]);}
 finally{fresh.close();}
});

test('Egg Info reopens names by tray slot and notes by page across partial writes',async()=>{
 const {indexedDB}=memoryOrigin(),first=await openOddballzStorage({indexedDB});
 await first.writeCreatureProfile({tray:1,slot:6,values:[[20,8]]});
 const old=await first.readCreatureProfiles();
 assert.equal(old.eggNames,undefined);assert.equal(old.eggNotes,undefined);
 await first.writeEggInfo({tray:1,slot:6,name:'Wally',notesKey:'egg/WA',notes:'First walk'});
 await first.writeEggInfo({tray:2,slot:6,name:'Jester',notesKey:'egg/JE',notes:'Second tray'});
 await first.writeEggInfo({notesKey:'welcome',notes:'My notebook'});
 await first.writeEggInfo({notesKey:'collection',notes:'Found another egg'});
 await first.writeEggInfo({tray:1,slot:6,name:'Wally Two'});
 await first.writeEggInfo({notesKey:'egg/JE',notes:''});
 await assert.rejects(first.writeEggInfo({tray:1,slot:6,name:'partial',notes:45,notesKey:'egg/WA'}),TypeError);
 first.close();
 const second=await openOddballzStorage({indexedDB}),saved=await second.readCreatureProfiles();
 assert.deepEqual(saved.eggNames,new Map([['1/6','Wally Two'],['2/6','Jester']]));
 assert.deepEqual(saved.eggNotes,new Map([['egg/WA','First walk'],['egg/JE',''],['welcome','My notebook'],['collection','Found another egg']]));
 assert.equal(saved.integers.get('1/6/20'),8);
 await second.writeEggInfo({tray:2,slot:6,name:''});second.close();
 const third=await openOddballzStorage({indexedDB});
 assert.equal((await third.readCreatureProfiles()).eggNames.get('2/6'),'');
 third.close();
});

test('a reload after unavailable IndexedDB restores the last saved background, name and First Time slots',async()=>{
 const {indexedDB}=memoryOrigin(),seed=await openOddballzStorage({indexedDB});
 await seed.writeToyOptions(new Map([[46,'EMERALD.BMP']]));
 await seed.writeCreatureProfile({tray:1,slot:6,values:[[99,0]]});
 await seed.writeEggInfo({tray:1,slot:6,name:'Wally'});
 seed.close();
 const stage=()=>({stageContents:{},background:'PLAIN',backgroundNames:['EMERALD','PLAIN','Logo'],
  tile:'plain tile',loadBackground:async name=>({tile:name+' tile'})});
 const unavailable=stage(),warnings=[];
 const closeUnavailable=await bindOddballzCreatureProfiles(unavailable,{
  openStorage:()=>openOddballzStorage({indexedDB:null}),onFailure:key=>warnings.push(key)});
 await restoreOddballzBackground(unavailable,null);
 assert.deepEqual(warnings,['oddballz.profilesUnavailable']);
 assert.equal(unavailable.background,'PLAIN');
 assert.equal(unavailable.writeCreatureProfile,undefined);assert.equal(unavailable.writeEggInfo,undefined);
 assert.equal(unavailable.writeToyOptions,undefined);
 closeUnavailable();
 const reopened=stage(),close=await bindOddballzCreatureProfiles(reopened,{
  openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
 await restoreOddballzBackground(reopened,null);
 assert.deepEqual([reopened.background,reopened.tile],['EMERALD','EMERALD tile']);
 assert.deepEqual(reopened.creatureProfiles.eggNames,new Map([['1/6','Wally']]));
 const rows=reopened.creatureProfiles.integers;
 assert.equal(rows.get('1/6/99'),0);
 assert.equal(rows.has('2/0/99'),false);
 close();
});

test('the playpen Egg Info writer restores an edit on next startup and reports a retired connection',async()=>{
 const {indexedDB}=memoryOrigin(),scene={};
 const bind=s=>bindOddballzCreatureProfiles(s,{openStorage:opts=>openOddballzStorage({...opts,indexedDB}),onFailure:assert.fail});
 const retire=await bind(scene);
 await scene.writeEggInfo({tray:2,slot:0,name:'Spots',notesKey:'egg/DA',notes:'New hatch'});
 retire();
 await assert.rejects(scene.writeEggInfo({notesKey:'collection',notes:'stale'}),/unavailable/);
 const reopened={},close=await bind(reopened);
 assert.equal(reopened.creatureProfiles.eggNames.get('2/0'),'Spots');
 assert.deepEqual(reopened.creatureProfiles.eggNotes,new Map([['egg/DA','New hatch']]));
 close();
});

test('brand new egg registration merges multiple installed slots without replacing saved age, paint or Brain',async()=>{
 const {indexedDB}=memoryOrigin();
 let store=await openOddballzStorage({indexedDB});
 await store.writeCreatureProfile({tray:1,slot:6,values:[[20,32],[137,1]],code:'WA',brain:{groups:[17]},
  paintStem:'WA',paint:'saved coat'}); // a coat is its paint file's text: a row of another shape is left unread (oddballz-load-hardening.test.mjs)
 await store.writeCreatureProfile({tray:2,slot:0,values:[[20,8],[137,1]]});
 await store.writeCreatureProfile({newEggSlots:[{tray:1,slot:6},{tray:1,slot:0}]});
 store.close();store=await openOddballzStorage({indexedDB});
 const {integers,paint,learned}=await store.readCreatureProfiles();
 assert.deepEqual([integers.get('1/6/20'),integers.get('1/6/137'),integers.get('1/0/137')],[32,0,0]);
 assert.deepEqual([integers.get('2/0/20'),integers.get('2/0/137')],[8,1]);
 assert.equal(paint.get('WA'),'saved coat');assert.deepEqual(learned.get('WA'),{groups:[17]});store.close();
});

test('Dropper selected paint reopens outside the egg profile and older bundles fall back if its pattern is unavailable',async()=>{
 const {indexedDB}=memoryOrigin(),stage={width:400,height:300};
 async function start(patterns){
  const scene={eggs:[],shelf:{named:()=>({left:0,top:0,right:16,bottom:16,width:16,height:16})},colours:{patterns}};
  const close=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
  return {w:createOddballzWorld(scene,stage,{next:()=>1}),close};
 }
 const pattern={width:1,height:1,stride:1,pixels:Uint8Array.of(183)};
 const first=await start([pattern]);assert.equal(first.w.shell.field404,7);
 await selectOddballzShelfPaint(first.w,16);first.close();
 const second=await start([pattern]);assert.equal(second.w.shell.field404,16);second.close();
 const older=await start([]);assert.equal(older.w.shell.field404,7);older.close();
 const restored=await start([pattern]);assert.equal(restored.w.shell.field404,16);
 await selectOddballzShelfPaint(restored.w,3);restored.close();
 const plain=await start([]);assert.equal(plain.w.shell.field404,3);
 assert.equal(plain.w.scene.creatureProfiles.integers.size,0);plain.close();
});

test('Flavorizer retry follows the latest choice when save completions arrive out of order',async()=>{
 const completions=[],values=[],events=[];
 const w={shell:{field404:7},shelf:{},cat:{field9223:4},event:id=>events.push(id),
  scene:{writeToyOptions(rows){values.push(rows.get(50));return new Promise(resolve=>completions.push(resolve));}}};
 const first=selectOddballzShelfPaint(w,2),second=selectOddballzShelfPaint(w,3);
 assert.deepEqual(values,[2,3]);
 await selectOddballzShelfPaint(w,3);
 assert.deepEqual(values,[2,3]);assert.deepEqual(events,[13,13]);
 completions[1](false);await second;completions[0](true);await first;
 const retry=selectOddballzShelfPaint(w,3),latest=selectOddballzShelfPaint(w,4);
 assert.deepEqual(values,[2,3,3,4]);
 completions[3](true);await latest;completions[2](false);await retry;
 await selectOddballzShelfPaint(w,4);
 assert.deepEqual(values,[2,3,3,4]);
});

test('Toy Options previews the live rows, cancels to the opening values and saves accepted changes across eggs',async()=>{
 const {indexedDB}=memoryOrigin();
 async function start(){
  const scene={eggs:[],shelf:{named:()=>({left:0,top:0,right:16,bottom:16,width:16,height:16})}};
  const close=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
  const world=createOddballzWorld(scene,{width:400,height:300},{next:()=>1});
  return {world,close,scene};
 }
 const first=await start(),editor=first.world.openToyOptions();
 const ids=[100,101,102,103,104,105,106,107,108],changed=[1,7,220,4,12,1,7,3,2],defaults=[0,4,350,2,4,0,2,1,0];
 // Song Length (107) left the dialog for the Pop Box's own panel (pop-box-jukebox.js): it is set through
 // world.writeToyOption, kept at once, and neither the dialog's Defaults nor its Cancel touches it.
 const length=ids.indexOf(107),lengthKept=(values,value)=>values.with(length,value);
 assert.equal(first.world.shell.roboPogoFollow,0);
 ids.forEach((id,i)=>{if(id!==107)editor.preview(id,changed[i]);});
 assert.deepEqual(first.scene.creatureProfiles.toyOptions,new Map());
 await first.world.writeToyOption(107,changed[length]);
 assert.deepEqual(first.scene.creatureProfiles.toyOptions,new Map([[107,changed[length]]]));
 assert.deepEqual(ids.map(editor.read),changed);
 assert.equal(first.world.profileInts.get(100),1);
 assert.equal(first.world.shell.magnetOnlyWhenHeld,true);
 assert.equal(first.world.shell.roboPogoFollow,2);
 await editor.accept();first.close();
 const second=await start(),reopened=second.world.openToyOptions();
 assert.deepEqual(ids.map(reopened.read),changed);
 reopened.defaults();assert.deepEqual(ids.map(reopened.read),lengthKept(defaults,changed[length]));
 await second.world.writeToyOption(107,2);
 reopened.cancel();assert.deepEqual(ids.map(reopened.read),lengthKept(changed,2));
 reopened.preview(102,101);
 const next=second.world.openToyOptions();
 assert.equal(next.read(102),220);
 next.preview(102,1000);assert.equal(next.read(102),500);
 next.preview(104,-1);assert.equal(next.read(104),1);
 next.defaults();await next.accept();second.close();
 const third=await start();
 assert.deepEqual(ids.map(third.world.openToyOptions().read),lengthKept(defaults,2));
 third.close();
});

test('Seismo-Ball Richter Scale survives reopening before any egg is selected and clamps profile WORDs on startup',async()=>{
 const {indexedDB}=memoryOrigin(),stage={width:320,height:240};
 const scene=()=>({eggs:[],shelf:{named:()=>({left:0,top:0,right:16,bottom:16,width:16,height:16})}});
 const start=s=>createOddballzWorld(s,stage,{next:()=>1});
 const bind=s=>bindOddballzCreatureProfiles(s,{openStorage:()=>openOddballzStorage({indexedDB}),onFailure:assert.fail});
 const first=scene(),close=await bind(first),w=start(first);assert.equal(w.shell.ballJumpStrength,4);
 const editor=w.openSeismoBallScale();editor.preview(3);assert.equal(w.shell.ballJumpStrength,3);assert.equal(w.openSeismoBallScale(),editor);
 await editor.accept(7);assert.equal(w.shell.ballJumpStrength,7);
 assert.equal(first.creatureProfiles.integers.size,0);close();
 const second=scene(),retire=await bind(second),reopened=start(second);
 assert.equal(reopened.shell.ballJumpStrength,7);
 const editing=reopened.openSeismoBallScale();editing.defaults();assert.equal(reopened.shell.ballJumpStrength,4);
 editing.preview(10);assert.equal(reopened.shell.ballJumpStrength,8);
 editing.cancel();assert.equal(reopened.shell.ballJumpStrength,7);assert.equal(second.creatureProfiles.toyOptions.get(101),7);
 retire();
 for(const [profile,expected] of [[65535,1],[9,8],[0,1]]){
  const s=scene();s.creatureProfiles={toyOptions:new Map([[101,profile]])};
  assert.equal(start(s).shell.ballJumpStrength,expected);
 }
});

test('egg tray profile row 129 defaults to the first tray for absent, invalid and removed tray indices',async()=>{
 const {indexedDB}=memoryOrigin(),stage={width:400,height:300};
 const db=await openOddballzStorage({indexedDB});
 for(const [saved,tray] of [[undefined,1],[1,2],[2,1],[-1,1],[65535,1],['1',1],[0.5,1]]){
  if(saved!==undefined)await db.writeToyOptions(new Map([[0x81,saved]]));
  const scene={eggs:[{tray:1,slot:1,code:'HK'}],creatureProfiles:await db.readCreatureProfiles(),
   shelf:{named:()=>({left:0,top:0,right:16,bottom:16,width:16,height:16})}};
  const w=createOddballzWorld(scene,stage,{next:()=>1});
  assert.equal(w.crate.tray,tray);
 }
 db.close();
});

test('v1 creature profiles merge selected sliders and restore independent egg learning and full-stem paint',async()=>{
 const {indexedDB}=memoryOrigin(),first=await openOddballzStorage({indexedDB});
 await first.writeVersion({milestone:6});
 assert.deepEqual(await first.readCreatureProfiles(),{integers:new Map(),learned:new Map(),paint:new Map(),toyOptions:new Map()});
 const brain={events:Uint8Array.of(1,2),responses:Uint8Array.of(3),groups:Uint8Array.of(4)};
 const wa={tray:0,slot:6,code:'WA',values:[[20,19],[55,25],[6,-9]],brain,paintStem:'WA',paint:'original paint'};
 await first.writeCreatureProfile(wa);
 await first.writeCreatureProfile({...wa,values:[[55,26]],brain:null,paintStem:'DOG2',paint:'transformed paint'});
 await first.writeCreatureProfile({...wa,tray:0,slot:0,code:'HK',values:[[20,7]],brain:null,paint:null});
 brain.events[0]=99;first.close();
 const second=await openOddballzStorage({indexedDB}),profiles=await second.readCreatureProfiles();
 assert.deepEqual(profiles.integers,new Map([['0/6/20',19],['0/6/55',26],['0/6/6',-9],['0/0/20',7]]));
 assert.deepEqual([...profiles.learned.keys()],['WA']);assert.deepEqual(profiles.learned.get('WA').events,Uint8Array.of(1,2));
 assert.deepEqual(profiles.paint,new Map([['WA','original paint'],['DOG2','transformed paint']]));
 assert.equal((await second.readVersion()).milestone,6);
 profiles.learned.get('WA').groups.fill(0);
 const again=await second.readCreatureProfiles();assert.deepEqual(again.learned.get('WA').groups,Uint8Array.of(4));
 second.close();
});

test('each creature save uses one transaction and skips uncontributed records',async()=>{
 const {indexedDB}=memoryOrigin(),modes=[];
 const spy={open(...args){
  const request=indexedDB.open(...args),wrapper={};
  request.onupgradeneeded=()=>{wrapper.result=request.result;wrapper.onupgradeneeded?.();};
  request.onsuccess=()=>{
   const db=request.result;
   wrapper.result={close:()=>db.close(),transaction(name,mode){modes.push(mode);return db.transaction(name,mode);}};
   wrapper.onsuccess();
  };
  return wrapper;
 }};
 const storage=await openOddballzStorage({indexedDB:spy});
 const delta={tray:1,slot:2,code:'LP',values:[[20,12]],brain:{events:new Uint8Array(1),responses:new Uint8Array(1),groups:new Uint8Array(1)},paintStem:'TURKEY',paint:'paint'};
 const saving=storage.writeCreatureProfile(delta);delta.values[0][1]=0;await saving;
 assert.deepEqual(modes,['readwrite']);
 await storage.writeCreatureProfile({...delta,tray:-1,slot:-1,code:null,brain:null,values:[],paintStem:'COW2',paint:''});
 await storage.writeCreatureProfile({...delta,paint:null,brain:null,values:[]});
 const saved=await storage.readCreatureProfiles();
 assert.deepEqual(saved.integers,new Map([['1/2/20',12]]));
 assert.deepEqual(saved.paint,new Map([['TURKEY','paint'],['COW2','']]));
 assert.deepEqual([...saved.learned.keys()],['LP']);
 storage.close();
});
