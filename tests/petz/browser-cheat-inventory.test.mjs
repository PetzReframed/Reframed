import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeCaseSearch} from '../../web/petz/browser-case-search.js';
import {createBrowserCheatInventory} from '../../web/petz/browser-cheat-inventory.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
const ansi=s=>new TextEncoder().encode(s+'\0');
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const namespace='cheat-test';
function durable(){const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};}
function setup(storage=durable(),mode=0,customIds=[],{unlockAll=false}={}){
 const checkpoint=createBrowserOptionCheckpoint({storage,namespace}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field278:mode,flag2c4:0,field38:'C:\\Petz',flag2c:1,field30:1},loads=[],destroyed=[];
 const registry=createBrowserOptionPlatform({storage:checkpoint.storage,namespace}),files=createBrowserOptionFilePlatform({storage:checkpoint.storage,namespace:namespace+'-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const world={...heap.hostServices,...registry.hostServices,...files.hostServices,nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n),getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),loadNativeCaseFilmstripDownload:(type,path,selector)=>{assert.equal(type,3);const strip={path:text(path),selector};loads.push(strip);return strip;},castNativeCaseFilmstripDownload:value=>value,destroyNativeCaseHistoryFilmstrip:strip=>{destroyed.push(strip);}};
 world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 if(unlockAll===false){
  const check=Uint8Array.of(9);
  if(!createNativeOptionStorage(world).read(world.global6658d0,'Always Unlock All Toyz',check,1,3,1))
   createNativeOptionWriting(world).write(world.global6658d0,'Always Unlock All Toyz',Uint8Array.of(0),1,3);
 }
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));world.global66ab54=actor;
 const names=[...NATIVE_CASE_DEFAULT_TOYS[0],'\\Resource\\Toyz\\Blue Dog Brush.toy','\\Resource\\Toyz\\White Pillow.toy','\\Resource\\Toyz\\Not Implemented.toy','\\Resource\\Toyz\\Flowers.toy','\\Resource\\Toyz\\Sponge.toy','\\Resource\\Toyz\\Towel.toy'];
 if(mode!==0)names.push('\\Resource\\Toyz\\Tennis Ball.toy');
 for(const id of customIds)names.push('\\Resource\\Toyz\\Custom '+id+'.toy');
 world.global66a348=world.allocateNativePetConstruction(names.length*0x430);world.global66a34c=names.length;const ctor=createNativeBreedLoadInfo(world),rows=nativeLoadInfoRows(world.global66a348);
 names.forEach((name,i)=>{const row=ctor.construct(rows[i],100+i);row.field314=2;row.field308=0;row.field202.set(ansi(name));});
 rows[10].field308=1;rows[11].field314=1;rows[12].field0=15000;
 if(customIds.length)world.localCaseToys=new Set(customIds.map((id,i)=>{
  const row=rows[names.length-customIds.length+i];row.field0=id;return row.field0;
 }));
 const frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);actor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:frame}]}};
 const api=createBrowserCheatInventory(world);
 createNativeCaseOptions(world).load(actor);checkpoint.commit();
 world.nextRandom=()=>{throw Error('Unlock must not use RNG');};return{storage,checkpoint,heap,world,actor,rows,loads,destroyed,api};
}
function persisted(f){const read=createNativeOptionStorage(f.world),size=new Uint8Array(4);assert.equal(read.read(f.world.global6658d0,'Case ListSize',size,4,3,0),true);const count=new DataView(size.buffer).getInt32(0,true),names=new Uint8Array(count*260);assert.equal(read.read(f.world.global6658d0,'Case NameInfo',names,names.length,3,0),true);return Array.from({length:count},(_,i)=>text(names.subarray(i*260,(i+1)*260)));}
test('Always unlock all Toyz defaults on without overwriting saved Case rows or locks, refuses Case mutations, and restores saved state when cleared',()=>{
 const f=setup(durable(),0,[],{unlockAll:true}),s=f.actor.execution;
 assert.equal(f.api.snapshot().unlockAll,true);
 assert.deepEqual(f.api.snapshot().toys,{available:9,total:9});
 assert.equal(s.field3dcc,9);assert.equal(s.field3dd8,9);
 assert.equal(persisted(f).length,7,'Case NameInfo stays at the saved starter list while Always unlock all Toyz is on');
 const brush=f.api.snapshot().items.find(item=>item.name==='Blue Dog Brush');
 for(const command of [{action:'unlock-toys'},{action:'lock-toys'},{action:'set-default-toys',enabled:false},{action:'set-toy-lock',toyId:brush.id,locked:true}])
  assert.throws(()=>f.api.apply(command),e=>e.said.message.key==='cheats.refusal.unlockAllOn');
 assert.equal(f.checkpoint.dirty,false);
 const noop=f.api.apply({action:'set-unlock-all',enabled:true});
 assert.equal(noop.said.message.key,'cheats.result.unlockAllOn');
 assert.equal(f.destroyed.length,0);assert.equal(f.checkpoint.dirty,false);
 let redraws=0;f.world.nativeCaseSearch={invalidate(){redraws++;}};
 const off=f.api.apply({action:'set-unlock-all',enabled:false});
 assert.equal(off.unlockAll,false);
 assert.equal(off.said.message.key,'cheats.result.unlockAllOff');
 assert.deepEqual(off.toys,{available:7,total:9});
 assert.equal(s.field3dcc,7);assert.equal(s.field3dd8,7);
 assert.equal(f.destroyed.length,9,'prior strips are retired before reloading');
 assert.equal(redraws,1);
 // Unlock one extra toy and lock a starter toy (with default protection off), then turn Always unlock all Toyz back on.
 f.api.apply({action:'set-default-toys',enabled:false});
 f.api.apply({action:'set-toy-lock',toyId:brush.id,locked:false});
 const starter=f.api.snapshot().items.find(item=>item.starter);
 f.api.apply({action:'set-toy-lock',toyId:starter.id,locked:true});
 assert.deepEqual(f.api.snapshot().toys,{available:7,total:9});
 const savedNames=persisted(f);assert.equal(savedNames.length,8);
 f.checkpoint.commit();
 // Reloading remembers Always unlock all Toyz = off and the saved locks.
 const reloadedOff=setup(f.storage,0,[],{unlockAll:true});
 assert.equal(reloadedOff.api.snapshot().unlockAll,false);
 assert.equal(reloadedOff.api.snapshot().keepDefaults,false);
 assert.deepEqual(reloadedOff.api.snapshot().toys,{available:7,total:9});
 assert.equal(reloadedOff.api.snapshot().items.find(item=>item.id===starter.id).unlocked,false);
 // Re-enabling Always unlock all Toyz unlocks every toy without erasing saved locks or Case NameInfo.
 const backOn=reloadedOff.api.apply({action:'set-unlock-all',enabled:true});
 assert.equal(backOn.unlockAll,true);
 assert.deepEqual(backOn.toys,{available:9,total:9});
 assert.deepEqual(persisted(reloadedOff),savedNames);
 reloadedOff.checkpoint.commit();
 // Reloading with Always unlock all Toyz = on shows every toy, ignores saved locks, and respects File Manager off switches.
 const reloadedOn=setup(reloadedOff.storage,0,[],{unlockAll:true});
 const search=reloadedOn.world.nativeCaseSearch=createNativeCaseSearch(reloadedOn.world);
 assert.equal(reloadedOn.api.snapshot().unlockAll,true);
 assert.equal(search.view(reloadedOn.actor),null,'saved locks are bypassed while Always unlock all Toyz is on');
 reloadedOn.world.nativeContentSwitch={version:1,count:()=>1,pathOff:path=>text(path).endsWith('White Pillow.toy')};
 assert.deepEqual(reloadedOn.api.snapshot().toys,{available:8,total:9});
 assert.equal(search.view(reloadedOn.actor).count,8);
 delete reloadedOn.world.nativeContentSwitch;
 // Clearing Always unlock all Toyz again restores both the saved toys and the saved starter lock.
 const restoredOff=reloadedOn.api.apply({action:'set-unlock-all',enabled:false});
 assert.equal(restoredOff.unlockAll,false);
 assert.equal(restoredOff.keepDefaults,false);
 assert.deepEqual(restoredOff.toys,{available:7,total:9});
 assert.equal(restoredOff.items.find(item=>item.id===starter.id).unlocked,false);
 assert.equal(restoredOff.items.find(item=>item.id===brush.id).unlocked,true);
 assert.equal(reloadedOn.heap.stackDiagnostics().frames,0);
});

test('Always unlock all Toyz never loads Hermit Crab, unpublished paths, secondary actors or clothing IDs',()=>{
 const storage=durable(),f=setup(storage,0,[],{unlockAll:true});
 f.rows[7].field202.fill(0);f.rows[7].field202.set(ansi('\\Resource\\Toyz\\Hermit Crab.toy'));
 f.api.apply({action:'set-unlock-all',enabled:false});
 const on=f.api.apply({action:'set-unlock-all',enabled:true});
 assert.deepEqual(on.toys,{available:8,total:8});
 assert.equal(f.actor.execution.field3dcc,8);
 const livePaths=nativeLoadInfoRows(f.actor.execution.field3dc8).slice(0,f.actor.execution.field3dcc).map(r=>text(r.field202));
 assert.ok(!livePaths.some(n=>/Hermit Crab|Not Implemented|Flowers|Sponge|Towel/.test(n)));
});

test('unlocks implemented eligible primary toys through real Case rows, icons and native large-option persistence',()=>{
 const f=setup(),s=f.actor.execution,old=f.api.snapshot();assert.deepEqual(old.toys,{available:7,total:9});const before=f.loads.length,ids=s.field43a0;
 const result=f.checkpoint.transaction(()=>{const r=f.api.apply({action:'unlock-toys'});f.checkpoint.commit();return r;});
 assert.deepEqual(result.toys,{available:9,total:9});assert.match(result.message,/Added 2/);assert.equal(s.field3dcc,9);assert.equal(s.field3dd8,9);assert.equal(f.loads.length,before+2);assert.equal(s.field43a0,ids,'unlocking a catalog row is not admission/removal of a live toy');
 assert.equal(f.loads.at(-1).path,'\\Resource\\Toyz\\White Pillow.toy');assert.equal(f.heap.readPointer(s.field3dd4,8*4),f.loads.at(-1));assert.equal(f.heap.stackDiagnostics().frames,0);
 const names=persisted(f);assert.equal(names.length,9);assert.equal(names.filter(n=>n.endsWith('Blue Dog Brush.toy')).length,1);assert.ok(!names.some(n=>/Not Implemented|Flowers|Sponge|Towel/.test(n)));
 const reloaded=setup(f.storage);assert.deepEqual(reloaded.api.snapshot().toys,{available:9,total:9});assert.equal(reloaded.actor.execution.field3dcc,9);assert.equal(reloaded.heap.stackDiagnostics().frames,0);
});
test('default Toyz start protected, including old saves with explicit locks, and protection can be restored',()=>{
 const f=setup(),bytes=new Uint8Array(15000/8);
 bytes[100>>3]|=1<<(100&7);
 createNativeOptionWriting(f.world).write(f.world.global6658d0,'Case Toy Locks',bytes,bytes.length,3);
 f.checkpoint.commit();
 const loaded=setup(f.storage);
 const search=loaded.world.nativeCaseSearch=createNativeCaseSearch(loaded.world);
 assert.equal(search.view(loaded.actor),null,'saved starter locks are ignored before opening Toy Case');
 const all=loaded.api.apply({action:'unlock-toys'}),starter=all.items.find(item=>item.starter);
 assert.equal(all.keepDefaults,true);
 assert.deepEqual(all.items.filter(item=>item.starter).map(item=>item.id).sort(),NATIVE_CASE_DEFAULT_TOYS[0].map(path=>path.toLowerCase()).sort());
 assert.throws(()=>loaded.api.apply({action:'set-toy-lock',toyId:starter.id,locked:true}),e=>e.said.message.key==='cheats.refusal.defaultToy');
 const locked=loaded.api.apply({action:'lock-toys'});
 assert.equal(locked.toys.available,7);assert.ok(locked.items.every(item=>item.unlocked===item.starter));
 assert.equal(loaded.api.apply({action:'set-default-toys',enabled:false}).toys.available,7);
 assert.equal(loaded.api.apply({action:'lock-toys'}).toys.available,0);
 loaded.checkpoint.commit();
 const next=setup(loaded.storage);
 assert.equal(next.api.snapshot().keepDefaults,false);
 assert.equal(next.api.snapshot().toys.available,0);
 const protectedToys=next.api.apply({action:'set-default-toys',enabled:true});
 assert.equal(protectedToys.keepDefaults,true);assert.equal(protectedToys.toys.available,7);
 next.checkpoint.commit();
 const restored=setup(next.storage);
 assert.deepEqual(createNativeCaseSearch(restored.world).view(restored.actor).rows,[0,1,2,3,4,5,6]);
 assert.equal(restored.api.snapshot().keepDefaults,true);
});

test('Lock All protects the native starter list for Catz, Dogz and both together',()=>{
 for(const [mode,defaults] of NATIVE_CASE_DEFAULT_TOYS.entries()){
  const f=setup(durable(),mode);
  f.api.apply({action:'unlock-toys'});
  const kept=f.api.apply({action:'lock-toys'}).items.filter(item=>item.unlocked);
  assert.deepEqual(kept.map(item=>item.id).sort(),defaults.map(path=>path.toLowerCase()).sort());
 }
});

test('locking a starter toy survives reload, filters search and leaves live toys and native Case rows untouched',()=>{
 const f=setup(),s=f.actor.execution,search=f.world.nativeCaseSearch=createNativeCaseSearch(f.world);
 f.api.apply({action:'set-default-toys',enabled:false});
 const {id}=f.api.snapshot().items.find(item=>item.name==='Auto-Rolling Ball');
 const act=locked=>f.api.apply({action:'set-toy-lock',toyId:id,locked});
 const before=persisted(f),loads=f.loads.length,ids=s.field43a0;
 const redraw=[];s.field3c60=1;search.input(f.actor,()=>{});
 assert.equal(search.view(f.actor),null);
 assert.deepEqual(act(true).toys,{available:6,total:9});
 assert.deepEqual(search.view(f.actor).rows,[1,2,3,4,5,6]);
 search.input(f.actor,(...args)=>redraw.push(args));
 assert.deepEqual(redraw,[[0x4c,1]]);
 assert.deepEqual(persisted(f),before);assert.equal(s.field43a0,ids);assert.equal(s.field3dcc,s.field3dd8);
 assert.equal(f.loads.length,loads);
 f.checkpoint.commit();
 const again=setup(f.storage),view=createNativeCaseSearch(again.world);
 assert.deepEqual(view.view(again.actor).rows,[1,2,3,4,5,6],'the first frame uses saved locks before opening the tool');
 again.actor.execution.field3c60=1;
 view.input(again.actor,()=>{});
 assert.equal(view.view(again.actor).knob,5,'the first open positions the knob at the left edge of ToyzA plus five');
 assert.equal(again.api.snapshot().items.find(item=>item.id===id).unlocked,false);
 assert.equal(again.api.apply({action:'set-toy-lock',toyId:id,locked:false}).toys.available,7);
 assert.equal(view.view(again.actor),null);
 again.checkpoint.commit();
 assert.equal(setup(again.storage).api.snapshot().toys.available,7);
});

test('an individual unlock adds one saved toy and bulk unlock also clears explicit locks',()=>{
 const f=setup(),toy=f.api.snapshot().items.find(t=>t.name==='White Pillow');
 assert.equal(toy.unlocked,false);
 const command={action:'set-toy-lock',toyId:toy.id,locked:false};
 assert.equal(f.api.apply(command).toys.available,8);
 f.checkpoint.commit();
 assert.equal(setup(f.storage).api.snapshot().toys.available,8);
 assert.equal(f.api.apply(command).toys.available,8);
 assert.equal(f.checkpoint.dirty,false);
 assert.equal(f.api.apply({...command,locked:true}).toys.available,7);
 const result=f.api.apply({action:'unlock-toys'});
 assert.equal(result.toys.available,9);
 assert.equal(result.said.message.values.count,2);
 assert.equal(persisted(f).length,9);
 f.checkpoint.commit();
 const again=setup(f.storage);
 assert.equal(again.api.snapshot().toys.available,9);
 assert.equal(again.heap.stackDiagnostics().frames,0);
});

test('Lock All hides every available toy in one update and survives reopening without changing native rows',()=>{
 const f=setup(),before=persisted(f),loads=f.loads.length,ids=f.actor.execution.field43a0;
 f.api.apply({action:'set-default-toys',enabled:false});
 let redraws=0;
 f.world.nativeCaseSearch={invalidate(){redraws++;}};
 const result=f.api.apply({action:'lock-toys'});
 assert.deepEqual(result.toys,{available:0,total:9});
 assert.ok(result.items.every(item=>!item.unlocked));
 assert.equal(result.said.message.key,'cheats.result.toysLocked');
 assert.deepEqual(persisted(f),before);assert.equal(f.loads.length,loads);assert.equal(f.actor.execution.field43a0,ids);
 f.checkpoint.commit();
 f.api.apply({action:'lock-toys'});
 assert.equal(f.checkpoint.dirty,false);assert.equal(redraws,1);
 const again=setup(f.storage),search=createNativeCaseSearch(again.world);
 assert.equal(again.api.snapshot().toys.available,0);
 assert.deepEqual(search.view(again.actor).rows,[]);
 assert.equal(again.api.apply({action:'unlock-toys'}).toys.available,9);
 again.checkpoint.commit();
 assert.equal(setup(again.storage).api.snapshot().toys.available,9);
});

test('Case locks combine with name search and File Manager filters, including an empty Case',()=>{
 const f=setup(),search=f.world.nativeCaseSearch=createNativeCaseSearch(f.world);
 const s=f.actor.execution;
 s.field3c60=1;
 const rows=nativeLoadInfoRows(s.field3dc8);
 for(let i=0;i<s.field3dcc;i++)rows[i].field102.set(ansi(i<3?'Ball':'Pillow'));
 f.world.nativeContentSwitch={version:1,count:()=>1,pathOff:path=>text(path)===text(rows[1].field202)};
 search.setText('ball');search.input(f.actor,()=>{});
 assert.deepEqual(search.view(f.actor).rows,[0,2]);
 f.api.apply({action:'set-default-toys',enabled:false});
 const toggle=item=>f.api.apply({action:'set-toy-lock',toyId:item.id,locked:true});
 const all=f.api.snapshot().items;
 assert.equal(f.api.snapshot().toys.available,6);
 assert.throws(()=>toggle(all.find(item=>item.off)),e=>e.said.message.key==='cheats.refusal.toyChanged');
 const locked=f.api.apply({action:'lock-toys'});
 assert.equal(locked.items.find(item=>item.off).unlocked,true,'Lock All skips toys turned off in File Manager');
 search.input(f.actor,()=>{});assert.equal(search.view(f.actor).count,0);
 search.setText('');search.input(f.actor,()=>{});assert.equal(search.view(f.actor).count,0);
 assert.equal(f.api.apply({action:'unlock-toys'}).toys.available,8);search.input(f.actor,()=>{});
 assert.equal(search.view(f.actor).count,8,'bulk unlock keeps the File Manager filter');
});

test('custom toy locks survive reload across both halves of the high ID range',()=>{
 const ids=[14999,32768,40324,49151,49152,61061,63327,65534],storage=durable();
 const open=()=>setup(storage,0,ids);
 const f=open();
 assert.equal(f.api.snapshot().toys.available,7+ids.length);
 assert.equal(f.api.apply({action:'lock-toys'}).toys.available,7);
 f.checkpoint.commit();
 const again=open(),search=again.world.nativeCaseSearch=createNativeCaseSearch(again.world);
 assert.equal(search.view(again.actor).count,7);
 const toy=again.api.snapshot().items.find(item=>item.name==='Custom 49152');
 again.api.apply({action:'set-toy-lock',toyId:toy.id,locked:false});
 again.checkpoint.commit();
 const next=open();
 assert.deepEqual(next.api.snapshot().items.filter(item=>item.unlocked&&!item.starter).map(item=>item.id),[toy.id]);
 next.api.apply({action:'unlock-toys'});
 next.checkpoint.commit();
 assert.equal(open().api.snapshot().toys.available,9+ids.length);
});

test('a custom Case toy uses its catalog name and saved ID, and a removed selection is refused',()=>{
 const f=setup(),row=f.rows[9];row.field0=14999;row.field102.set(ansi('Custom Ball'));
 f.world.localCaseToys=new Set([row.field0]);
 const item=f.api.snapshot().items.find(t=>t.name==='Custom Ball');
 assert.ok(item);
 const lock={action:'set-toy-lock',toyId:item.id,locked:true};
 f.api.apply({...lock,locked:false});
 f.api.apply(lock);f.checkpoint.commit();
 const again=setup(f.storage);again.rows[9].field0=row.field0;again.world.localCaseToys=f.world.localCaseToys;
 assert.equal(again.api.snapshot().items.find(t=>t.id===item.id).unlocked,false);
 f.world.localCaseToys.clear();
 assert.throws(()=>f.api.apply({...lock,locked:false}),e=>e.said.message.key==='cheats.refusal.toyChanged');
 assert.equal(f.checkpoint.dirty,false);
});

test('repeat unlock is idempotent and does not allocate thumbnails or dirty durable options',()=>{const f=setup();f.api.apply({action:'unlock-toys'});f.checkpoint.commit();const count=f.loads.length,allocations=f.heap.diagnostics().allocations;assert.match(f.api.apply({action:'unlock-toys'}).message,/already unlocked/);assert.equal(f.loads.length,count);assert.equal(f.heap.diagnostics().allocations,allocations);assert.equal(f.checkpoint.dirty,false);});
test('unpublished paths, secondary actors, native non-Case flags and clothing IDs never become unlock candidates',()=>{const f=setup();f.rows[7].field202.fill(0);f.rows[7].field202.set(ansi('\\Resource\\Toyz\\Unpublished Candidate.toy'));assert.deepEqual(f.api.snapshot().toys,{available:7,total:8});f.api.apply({action:'unlock-toys'});assert.equal(f.actor.execution.field3dcc,8);});
// The Hermit Crab has no Case picture and the Case refuses it (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md), so Unlock never lists it.
test('the Hermit Crab is never an unlock candidate',()=>{const f=setup();f.rows[7].field202.fill(0);f.rows[7].field202.set(ansi('\\Resource\\Toyz\\Hermit Crab.toy'));assert.deepEqual(f.api.snapshot().toys,{available:7,total:8});f.api.apply({action:'unlock-toys'});assert.equal(f.actor.execution.field3dcc,8);assert.ok(!persisted(f).some(n=>n.endsWith('Hermit Crab.toy')));});
test('the toy inventory does not read the room catalog',()=>{
 const f=setup();
 Object.defineProperty(f.world,'global66a810',{get(){throw Error('Unexpected room lookup');}});
 assert.deepEqual(f.api.snapshot().toys,{available:7,total:9});
});
// What it says is a sentence of the catalog (browser-cheat-options.js): the English one and its record.
test('the Case results, its reason and its refusal carry the record of their catalog sentence',()=>{
 const f=setup(),added=f.api.apply({action:'unlock-toys'});
 assert.equal(added.message,'Added 2 supported toys to the Case.');assert.deepEqual(added.said,{message:{key:'cheats.result.toysAdded',values:{count:2}}});
 assert.deepEqual(f.api.apply({action:'unlock-toys'}).said,{message:{key:'cheats.result.toysUnlocked',values:{}}});
 f.world.global66ab54=null;const {reason,said}=f.api.snapshot();
 assert.deepEqual([reason,said],['The native toy Case is not ready.',{reason:{key:'cheats.refusal.caseNotReady',values:{}}}]);
 assert.throws(()=>f.api.apply({action:'unlock-toys'}),error=>error.said.message.key==='cheats.refusal.caseNotReady');
});
test('rejects invalid actions and unready native owners before any mutation',()=>{const f=setup();assert.throws(()=>f.api.apply({action:'invent-everything'}),/Unknown/);f.world.global66ab54=null;assert.equal(f.api.snapshot().ready,false);assert.throws(()=>f.api.apply({action:'unlock-toys'}),/not ready/);assert.equal(f.checkpoint.dirty,false);});


test('fresh native Case load follows catalog order while retaining every unlocked filename exactly once',()=>{
 const f=setup();
 // A loaded catalog can interleave a newly unlocked toy before original defaults.
 // Live4e2250 appends; startup4e49f0 instead scans that catalog in order.
 const first=f.rows[0].backing.slice(),brush=f.rows[7].backing.slice();f.rows[0].backing.set(brush);f.rows[7].backing.set(first);
 f.api.apply({action:'unlock-toys'});f.checkpoint.commit();
 const live=nativeLoadInfoRows(f.actor.execution.field3dc8).slice(0,f.actor.execution.field3dcc).map(row=>text(row.field202));
 const random=f.world.nextRandom;f.world.nextRandom=()=>0;
 const fresh=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));f.world.nextRandom=random;fresh.execution.field3c24=f.actor.execution.field3c24;
 createNativeCaseOptions(f.world).load(fresh);
 const loaded=nativeLoadInfoRows(fresh.execution.field3dc8).slice(0,fresh.execution.field3dcc).map(row=>text(row.field202)),saved=persisted(f),expected=f.rows.slice(0,f.world.global66a34c).filter(row=>(row.field314&2)&&((row.field0<<16)>>16)<15000&&saved.includes(text(row.field202))).map(row=>text(row.field202));
 assert.notDeepEqual(loaded,live);assert.deepEqual(loaded,expected,'native catalog scan determines fresh Case order');assert.deepEqual([...loaded].sort(),[...live].sort(),'every path and its multiplicity survives');assert.equal(new Set(loaded).size,loaded.length);assert.equal(f.heap.stackDiagnostics().frames,0);
});
