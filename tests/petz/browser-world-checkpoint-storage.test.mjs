import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createBrowserSettingsBackupStore,exportBrowserPlayerBackup,restoreBrowserPlayerBackup} from '../../web/petz/browser-player-backup.js';

const namespace='petz-native.application.v1',checkpointKey=namespace+':world-checkpoint.v1';
const ansi=s=>new TextEncoder().encode(s+'\0');
function durable(){
 const values=new Map(),writes=[];
 let failure=null;
 return{
  values,writes,get length(){return values.size;},key:i=>[...values.keys()][i]??null,
  getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k),fail:e=>{failure=e;},
  setItem(key,value){
   if(key===checkpointKey&&failure)throw failure;
   const text=String(value);
   writes.push([key,text]);values.set(key,text);
  },
 };
}
function native(storage){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),registry=createBrowserOptionPlatform({storage,namespace}),files=createBrowserOptionFilePlatform({storage,namespace:namespace+'-files',keysDirectory:'C:\\Petz\\Resource\\Keys'}),shell={field38:'C:\\Petz',flag2c:1,field30:1},path=new Uint8Array(260);
 const world={...heap.hostServices,...registry.hostServices,...files.hostServices,getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>path,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeHostSaveStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const reader=createNativeOptionStorage(world),writer=createNativeOptionWriting(world);world.global6658d0=reader.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const write=(key,bytes)=>writer.write(world.global6658d0,key,bytes,bytes.length,3),read=(key,size)=>{const bytes=new Uint8Array(size);return reader.read(world.global6658d0,key,bytes,size,3,0)?bytes:null;};
 const saveCase=n=>{const size=new Uint8Array(4);new DataView(size.buffer).setInt32(0,n,true);write('Case ListSize',size);const names=new Uint8Array(n*260);for(let i=0;i<n;i++)names.set(ansi(`\\Resource\\Toyz\\Stored ${i}.toy`),i*260);write('Case NameInfo',names);};
 const readCase=()=>{const size=read('Case ListSize',4);assert.ok(size);const n=new DataView(size.buffer).getInt32(0,true),names=read('Case NameInfo',n*260);assert.ok(names,'matching native large-option payload is readable');return Array.from({length:n},(_,i)=>{const b=names.subarray(i*260,(i+1)*260);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});};
 return{heap,world,registry,files,write,read,saveCase,readCase};
}
const fresh=store=>native(createBrowserOptionCheckpoint({storage:store,namespace}).storage);

test('native Case count and LKV filenames become visible together in one authoritative write',()=>{
 const store=durable(),cp=createBrowserOptionCheckpoint({storage:store,namespace}),f=native(cp.storage);
 f.saveCase(7);assert.equal(cp.commit(),true);assert.equal(fresh(store).readCase().length,7);store.writes.length=0;
 f.saveCase(8);assert.equal(cp.dirty,true);assert.equal(f.readCase().length,8);assert.equal(fresh(store).readCase().length,7,'reload cannot see staged count or truncated LKV');assert.equal(store.writes.length,0);
 assert.equal(cp.commit(),true);assert.deepEqual(store.writes.map(([k])=>k),[checkpointKey]);assert.equal(fresh(store).readCase().length,8);assert.equal(cp.dirty,false);assert.equal(cp.commit(),false);
 assert.equal(f.files.diagnostics().openFiles,0);assert.equal(f.registry.diagnostics().openKeys,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('quota failure at publication rolls back the registry/LKV pair and a later retry succeeds',()=>{
 const store=durable(),cp=createBrowserOptionCheckpoint({storage:store,namespace}),f=native(cp.storage);f.saveCase(8);cp.commit();const committed=store.getItem(checkpointKey),failure=Object.assign(Error('quota'),{name:'QuotaExceededError'});store.fail(failure);
 assert.throws(()=>cp.transaction(()=>{f.saveCase(9);cp.commit();}),e=>e===failure);
 assert.equal(store.getItem(checkpointKey),committed);assert.equal(fresh(store).readCase().length,8);assert.equal(f.readCase().length,8,'working storage rolls back too');assert.equal(cp.dirty,false);
 store.fail(null);cp.transaction(()=>{f.saveCase(9);cp.commit();});assert.equal(fresh(store).readCase().length,9);
});

function hostFixture(f){
 const {heap,world}=f,raw=world.allocateNativePetConstruction(0x120),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0x110);const host=v.record(0,0x120,{bytes:[8,0x109]});Object.defineProperty(host,'flag8',{get:()=>host.field8,set:x=>host.field8=x});Object.defineProperty(host,'flag109',{get:()=>host.field109});v.embed(host,'field9',heap.bytes(raw,9,256));host.field9.fill(0);host.field9.set(ansi('Room'));host.flag8=1;host.field109=0;
 const actors=Array.from({length:3},(_,i)=>({execution:{field0:{address:i+1},field3896:ansi(`toy${i}.toy`),field3696:ansi('Toy'),field399c:0,field3694:300+i,field39a8:0}})),slots=world.allocateNativePetConstruction(12);actors.forEach((a,i)=>heap.writePointer(slots,i*4,a));host.field110=slots;host.field114=1;
 world.invokeNativeSceneCandidateActorVirtual=()=>0;world.invokeUnknownNativeGoalTargetTypes=()=>1;
 world.invokeNativeHostSaveVirtual=(_a,_t,slot,i)=>slot===0x178?1:slot===0x28?{field0:11,field4:22,field8:33,fieldc:44}:i*7;
 return{host,save:()=>createNativeHostObjectSaving(world).save(host,1)};
}

test('failure during a later native HostSave rolls back an earlier completed HostSave and its new LKV file',()=>{
 const store=durable(),cp=createBrowserOptionCheckpoint({storage:store,namespace}),f=native(cp.storage),h=hostFixture(f);h.save();cp.commit();const committed=store.getItem(checkpointKey),baseline=f.heap.diagnostics().heapAllocations;
 const error=Object.assign(Error('later child snapshot'),{nativeCode:19}),invoke=f.world.invokeNativeHostSaveVirtual;
 assert.throws(()=>cp.transaction(()=>{
  h.host.field114=3;h.save();assert.equal(new DataView(f.read("Host Room's ListSize",4).buffer).getInt32(0,true),3);assert.ok(f.read("Host Room's AlpoInfo",3*0x2b4));
  f.world.invokeNativeHostSaveVirtual=(a,t,slot,...args)=>{if(slot===0x18c)throw error;return invoke(a,t,slot,...args);};h.save();cp.commit();
 }),e=>e===error);
 assert.equal(store.getItem(checkpointKey),committed);const after=fresh(store);assert.equal(new DataView(after.read("Host Room's ListSize",4).buffer).getInt32(0,true),1);assert.ok(after.read("Host Room's AlpoInfo",0x2b4));assert.equal(cp.dirty,false);assert.equal(f.heap.diagnostics().heapAllocations,baseline);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.files.diagnostics().openFiles,0);
});

test('legacy native pairs migrate without modifying originals; checkpointed reads survive stale legacy overwrites',()=>{
 const store=durable(),legacy=native(store);legacy.saveCase(8);const original=new Map(store.values),cp=createBrowserOptionCheckpoint({storage:store,namespace}),f=native(cp.storage);assert.equal(f.readCase().length,8);
 f.write('Host Room\'s OnceOnly',Uint8Array.of(1,0,0,0));cp.commit();for(const[k,v]of original)assert.equal(store.getItem(k),v,'legacy keys are retained unchanged');
 legacy.saveCase(9);assert.equal(fresh(store).readCase().length,8,'read legacy registry and LKV entries are frozen in the authoritative generation');
 const untouched=namespace+'-files:directory:c:\\other';store.setItem(untouched,'legacy');const next=createBrowserOptionCheckpoint({storage:store,namespace});assert.equal(next.storage.getItem(untouched),'legacy','untouched legacy keys remain readable');
 const sound=namespace+':sound-output';next.storage.setItem(sound,'{"volume":42}');assert.equal(store.getItem(sound),'{"volume":42}');assert.equal(next.dirty,false,'sound preferences remain outside the world transaction');
});

test('committed tombstones prevent removed legacy options from returning on reload',()=>{
 const store=durable(),legacy=native(store);legacy.saveCase(8);const registryKey=[...store.values.keys()].find(k=>k.startsWith(namespace+':80000002:')),cp=createBrowserOptionCheckpoint({storage:store,namespace});
 cp.storage.removeItem(registryKey);assert.notEqual(store.getItem(registryKey),null);cp.commit();const next=createBrowserOptionCheckpoint({storage:store,namespace});assert.equal(next.storage.getItem(registryKey),null);assert.equal(fresh(store).read('Case ListSize',4),null);
});

test('authored Case settings backup restores the committed native checkpoint and its tombstones',async()=>{
 const original=durable(),checkpoint=createBrowserOptionCheckpoint({storage:original,namespace});
 const current=native(checkpoint.storage),legacy=native(original);
 const retired=namespace+'-files:lkv:c:\\petz\\resource\\keys\\retired.lkv';
 original.setItem(retired,'[3,1,4]');
 checkpoint.storage.removeItem(retired);
 current.saveCase(8);
 assert.equal(checkpoint.commit(),true);
 const committed=original.getItem(checkpointKey),names=current.readCase();
 assert.equal(names.length,8);
 legacy.saveCase(10);
 current.saveCase(9);
 assert.equal(current.readCase().length,9);

 const empty={async loadFiles(){return[];},async restoreFiles(rows){assert.deepEqual(rows,[]);return{imported:0,duplicates:0,kept:0,total:0};}};
 const stores={pets:empty,playscenes:empty,photos:empty};
 const {file}=await exportBrowserPlayerBackup({...stores,settings:createBrowserSettingsBackupStore(original)});
 const destination=durable();
 native(destination).saveCase(11);
 destination.setItem('other.site.preference','kept');
 await restoreBrowserPlayerBackup({...stores,file,settings:createBrowserSettingsBackupStore(destination)});

 assert.equal(destination.getItem(checkpointKey),committed);
 assert.deepEqual(fresh(destination).readCase(),names,'the native reader sees the committed Case list and matching LKV bytes');
 assert.equal(native(destination).readCase().length,10,'the stale legacy keys still accompany the checkpoint');
 assert.equal(destination.getItem(retired),'[3,1,4]');
 assert.equal(createBrowserOptionCheckpoint({storage:destination,namespace}).storage.getItem(retired),null);
 assert.equal(destination.getItem('other.site.preference'),'kept');
});
