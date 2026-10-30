import {createNativeFamilyRoomToyInitialization} from '../web/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomPictureFrame} from '../web/native-family-room-picture-frame.js';
import {createNativeWildWestPoster} from '../web/native-wild-west-poster.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../web/native-wild-west-area-construction.js';
import {createNativeSnowSceneProps} from '../web/native-snow-scene-props.js';
import {createNativeCircusProps} from '../web/native-circus-props.js';
import {createNativeCircusPump} from '../web/native-circus-pump.js';
import {createNativeCircusWagonShelves} from '../web/native-circus-wagon-shelves.js';
import {NATIVE_CIRCUS_MODULE_SHA256} from '../web/native-circus-area-construction.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../web/native-snow-scene-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserWorldCheckpoint} from '../web/browser-world-checkpoint.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../web/native-area-construction.js';
import {createNativeOberonStorage} from '../web/native-oberon-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
import {createNativeSharedWorldRouting} from '../web/native-shared-world-routing.js';
import {createNativeOptionStorage} from '../web/native-option-storage.js';
import {createNativeOptionWriting} from '../web/native-option-writing.js';
import {createBrowserOptionPlatform} from '../web/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../web/browser-option-file-platform.js';
import {NATIVE_SPECIAL_AREA_TABLES} from '../web/native-special-area-construction.js';
import {createBrowserOptionCheckpoint} from '../web/browser-option-checkpoint.js';

const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture({checkpoint=false,buttonDown}={}){
 const stored=new Map(),durable={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},journal=checkpoint?createBrowserOptionCheckpoint({storage:durable,namespace:'checkpoint'}):null,storage=journal?.storage??durable,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),files=createBrowserOptionFilePlatform({storage,namespace:'checkpoint-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const shell={flag2c:1,flag2d:1,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0},ssv={flag10:0},path=new Uint8Array(260);
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:ssv}),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeModulePathBuffer:()=>path,nextRandom:()=>0};
 createNativeSharedWorldRouting(world,heap).install();
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338=null;
 const room=name=>{const a=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4));a.field0=NATIVE_AREA_TABLES.root;a.flag8=1;a.flag109=0;a.field9.set(ansi(name));a.field110=null;a.field114=0;return a;};
 const area=room('Family Room'),unvisited=room('Unvisited');unvisited.flag8=0;manager.field34=[{fieldc:area},{fieldc:unvisited},{fieldc:area}];manager.field38=3;manager.field4.fieldc=area;manager.field14.fieldc=area;
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Blue Dog Brush.toy');
 function actor(id){const a=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=a.execution;s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\Blue Dog Brush.toy'));s.field3696.fill(0);s.field3696.set(ansi('Brush'));s.field399c=0;s.field3694=id;s.field39a8=0;s.flag366a=1;[s.field140,s.field144,s.field148,s.field14c]=[id,22,id+30,44];const h=s.field3430;h.flag8=1;h.flag109=0;h.field9.fill(0);h.field9.set(ansi('Brush '+id));h.field110=null;h.field114=0;return a;}
 const parent=actor(100),nested=actor(101),extra=actor(102),last=actor(103);
 function children(host,actors){const p=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(p,i*4,a));host.field110=p;host.field114=actors.length;}
 children(area,[parent,extra,last]);children(parent.execution.field3430,[nested]);
 const actors=[parent,nested,extra,last];world.global66a85c=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));world.global66a860=actors.length;
 const writer=createNativeOptionWriting(world),write=(name,bytes)=>writer.write(world.global6658d0,name,bytes,bytes.length,3);
 write("Host Family Room's OnceOnly",Uint8Array.of(2,0,0,0));write("Host Unvisited's ListSize",Uint8Array.of(7,0,0,0));write("Window 100's Open",Uint8Array.of(1));
 const read=(name,n)=>{const b=new Uint8Array(n);return options.read(world.global6658d0,name,b,n,3,0)?b:null;};
 return{stored,durable,journal,heap,world,shell,ssv,manager,area,unvisited,parent,nested,extra,last,read,write,platform,files,api:createBrowserWorldCheckpoint(world,buttonDown?{buttonDown}:undefined)};
}

test('checkpoint saves real Area and nested actor Hosts in native registry/LKV format without destroying or moving objects',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations,parentRect=[f.parent.execution.field140,f.parent.execution.field144,f.parent.execution.field148,f.parent.execution.field14c];
 assert.equal(f.read("Host Family Room's AlpoInfo",0x81c),null,'OnceOnly alone cannot restore room contents');
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:4});
 assert.equal(new DataView(f.read("Host Family Room's ListSize",4).buffer).getInt32(0,true),3);
 const rows=f.read("Host Family Room's AlpoInfo",3*0x2b4);assert.ok(rows);assert.ok([...f.stored.keys()].some(k=>k.includes(':lkv:')));
 assert.deepEqual([0,1,2].map(i=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true)),[100,102,103]);
 assert.equal(new DataView(f.read("Host Brush 100's AlpoInfo",0x2b4).buffer).getUint16(0x20c,true),101);
 assert.equal(f.area.field114,3);assert.equal(f.parent.execution.field3430.field114,1);assert.equal(f.heap.readPointer(f.parent.execution.field3430.field110,0),f.nested);
 assert.deepEqual([f.parent.execution.field140,f.parent.execution.field144,f.parent.execution.field148,f.parent.execution.field14c],parentRect);
 assert.deepEqual(f.read("Host Unvisited's ListSize",4),Uint8Array.of(7,0,0,0));assert.deepEqual(f.read("Window 100's Open",1),Uint8Array.of(1));
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);assert.equal(f.files.diagnostics().openFiles,0);
});

test('button drag, held pointer and pending scene change defer before any writes; hover does not',()=>{
 for(const state of['left','right','held','actor-held','transition','not-ready','screen-saver']){const f=fixture();if(state==='left')f.shell.flag2da=1;if(state==='right')f.shell.flag2d0=1;if(state==='held')f.world.global66a088.fieldc=f.parent;if(state==='actor-held'){f.world.global66a338=f.extra;f.parent.execution.field3c38=f.extra;}if(state==='transition')f.manager.field14.fieldc=f.unvisited;if(state==='not-ready')f.shell.flag2c=0;if(state==='screen-saver')f.ssv.flag10=1;const before=[...f.stored];assert.equal(f.api.capture().captured,false,state);assert.deepEqual([...f.stored],before,state);}
 const f=fixture();f.world.global66a098.fieldc=f.parent;f.manager.field14.fieldc=null;assert.equal(f.api.capture().captured,true,'hover and absent pending transition allow capture');
});

test('preflight rejects a forged registered actor table before saving any room',()=>{
 const f=fixture(),before=[...f.stored];f.last.execution.field0={...f.last.execution.field0};assert.throws(()=>f.api.capture(),/registered embedded Host owner/);assert.deepEqual([...f.stored],before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('raw registered Circus owners checkpoint through their canonical Host casts without losing native identity',()=>{
 const f=fixture(),module={container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256},props=createNativeCircusProps(f.world),raws=[];
 for(const [kind,size]of[['prop',0x3c6c],['art',0x3c7c],['pump',0x3c84],['wagon',0x3cac]]){
  const raw=f.world.allocateNativePetConstruction(size),actor=kind==='pump'?createNativeCircusPump(f.world).construct(raw,module):kind==='wagon'?createNativeCircusWagonShelves(f.world).construct(raw,module):props.construct(kind,raw,module),host=actor.execution.field3430;
  assert.equal(raw.execution,actor.execution);assert.notEqual(raw,actor);assert.equal(f.world.castNativeHost(raw,host,'AlpoSprite'),actor);
  host.flag8=1;host.flag109=0;host.field9.fill(0);host.field9.set(ansi('Circus '+kind));host.field110=null;host.field114=0;raws.push(raw);f.write(`Host Circus ${kind}'s ListSize`,Uint8Array.of(7,0,0,0));
 }
 const all=[f.parent,f.nested,f.extra,f.last,...raws],registry=f.world.allocateNativePetConstruction(all.length*4);all.forEach((a,i)=>f.heap.writePointer(registry,i*4,a));f.world.global66a85c=registry;f.world.global66a860=all.length;
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:8});
 for(const kind of['prop','art','pump','wagon'])assert.equal(f.read(`Host Circus ${kind}'s ListSize`,4),null,'native empty HostSave removes stale size');
 assert.equal(f.heap.stackDiagnostics().frames,0);
 const before=[...f.stored],cast=f.world.castNativeHost;f.world.castNativeHost=(a,h,t)=>h===raws[0].execution.field3430?f.parent:cast(a,h,t);
 assert.throws(()=>f.api.capture(),/canonical registered actor Host/);assert.deepEqual([...f.stored],before);
});

test('native snapshot failures propagate for the caller to abort its transaction',()=>{
 const f=fixture(),error=Object.assign(Error('snapshot failure'),{nativeCode:5});f.world.invokeNativeHostSaveVirtual=()=>{throw error;};assert.throws(()=>f.api.capture(),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('canonical registered ScreenSaver and Transitory Areas save through inherited Host without widening RTTI',()=>{
 const f=fixture();
 for(const[kind,size,table]of[['screenSaver',0xb34,NATIVE_SPECIAL_AREA_TABLES.screenSaver],['transitory',0xb08,NATIVE_SPECIAL_AREA_TABLES.transitory]]){
  const area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(size),kind);area.field0=table;area.flag8=1;area.flag109=0;area.field9.set(ansi(kind));area.field110=null;area.field114=0;f.manager.field34.push({fieldc:area});f.manager.field38++;
 }
 assert.deepEqual(f.api.capture(),{captured:true,areas:3,actors:4});
 const before=[...f.stored],last=f.manager.field34.at(-1).fieldc,clone={...last.field0};Object.defineProperty(last,'field0',{get:()=>clone});assert.throws(()=>f.api.capture(),/unknown Host RTTI/);assert.deepEqual([...f.stored],before);
});

test('refresh during a held-object interval sees the previous complete room and Case generation',()=>{
 const f=fixture({checkpoint:true});
 function caseRows(n){const count=new Uint8Array(4);new DataView(count.buffer).setInt32(0,n,true);f.write('Case ListSize',count);const names=new Uint8Array(n*260);for(let i=0;i<n;i++)names.set(ansi('\\Resource\\Toyz\\Toy '+i+'.toy'),i*260);f.write('Case NameInfo',names);}
 const checkpoint=()=>f.journal.transaction(()=>{const result=f.api.capture();if(result.captured)f.journal.commit();return result;});
 const fresh=()=>{const store=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,key='checkpoint:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',record=JSON.parse(store.getItem(key)),value=name=>record.values.find(r=>r.name===name.toUpperCase()),bytes=name=>{const row=value(name);if(row.type!==1)return Uint8Array.from(row.bytes);const path=String.fromCharCode(...row.bytes.slice(0,-1)).toLowerCase();return Uint8Array.from(JSON.parse(store.getItem('checkpoint-files:lkv:'+path)));};return{count:new DataView(bytes('Case ListSize').buffer).getInt32(0,true),names:bytes('Case NameInfo'),room:bytes("Host Family Room's AlpoInfo")};};
 caseRows(7);assert.equal(checkpoint().captured,true);const before=fresh(),generation=f.stored.get('checkpoint:world-checkpoint.v1');
 // Model the transient interval after native input has attached a held actor:
 // all changes are in the working heap/options, never in the durable profile.
 f.world.global66a088.fieldc=f.parent;f.parent.execution.field140=999;f.heap.writePointer(f.area.field110,0,null);caseRows(8);
 assert.deepEqual(checkpoint(),{captured:false,reason:'pointer-capture'});assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);assert.deepEqual(fresh(),before);
 f.world.global66a088.fieldc=null;f.heap.writePointer(f.area.field110,0,f.parent);assert.equal(checkpoint().captured,true);
 const after=fresh();assert.equal(after.count,8);assert.equal(after.names.length,2080);assert.equal(new DataView(after.room.buffer).getInt32(0x210,true),999);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('legacy OnceOnly with missing content keys is indistinguishable from a legitimately empty native save',()=>{
 const f=fixture(),before=[...f.stored];f.area.field114=0;f.parent.execution.field3430.field114=0;
 assert.equal(f.api.capture().captured,true);assert.deepEqual([...f.stored],before,'native empty HostSave deletes absent content keys and leaves OnceOnly unchanged');
});

test('unchanged native HostSave LKV truncate-and-rewrite performs no second durable publication',()=>{
 const f=fixture({checkpoint:true}),writes=[],truncated=[],set=f.durable.setItem,open=f.world.fopen;
 f.durable.setItem=(key,value)=>{writes.push(key);return set(key,value);};
 f.world.fopen=(path,mode)=>{const file=open(path,mode);if(mode==='wb'){const key='checkpoint-files:lkv:'+path.toLowerCase();truncated.push(key);assert.equal(f.journal.storage.getItem(key),'[]','real native large-option fopen truncates its staged LKV');}return file;};
 assert.equal(f.api.capture().captured,true);assert.equal(f.journal.commit(),true);assert.deepEqual(writes,['checkpoint:world-checkpoint.v1']);assert.equal(truncated.length,1);
 const generation=f.stored.get('checkpoint:world-checkpoint.v1'),before=f.heap.diagnostics().heapAllocations;
 writes.length=0;truncated.length=0;
 assert.equal(f.api.capture().captured,true);assert.equal(truncated.length,1);assert.equal(f.journal.dirty,true,'native temporary truncation marks working storage dirty');
 assert.equal(f.journal.commit(),false,'identical final bytes suppress publication');assert.deepEqual(writes,[]);assert.equal(f.journal.dirty,false);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);
 f.parent.execution.field140++;assert.equal(f.api.capture().captured,true);assert.equal(f.journal.commit(),true);assert.deepEqual(writes,['checkpoint:world-checkpoint.v1']);assert.notEqual(f.stored.get('checkpoint:world-checkpoint.v1'),generation);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.files.diagnostics().openFiles,0);
});

test('saveable SnowLites are excluded by native ToyMatch without changing their live flags or room rows',()=>{
 const f=fixture({checkpoint:true});assert.equal(f.api.capture().captured,true);f.journal.commit();
 const expected=f.read("Host Family Room's AlpoInfo",3*0x2b4),generation=f.stored.get('checkpoint:world-checkpoint.v1');
 const module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256};
 const lights=createNativeSnowSceneProps(f.world).construct('lights',f.world.allocateNativePetConstruction(0x3c74),module),s=lights.execution;
 assert.equal(s.flag366a,1,'original Lights constructor preserves inherited saveability');
 const members=[f.parent,f.extra,f.last,lights],storage=f.world.allocateNativePetConstruction(members.length*4);
 members.forEach((a,i)=>f.heap.writePointer(storage,i*4,a));const old=f.area.field110;f.area.field110=storage;f.area.field114=members.length;f.world.freeNativePetConstruction(old);
 const registry=[f.parent,f.nested,f.extra,f.last,lights],p=f.world.allocateNativePetConstruction(registry.length*4);
 registry.forEach((a,i)=>f.heap.writePointer(p,i*4,a));const previous=f.world.global66a85c;f.world.global66a85c=p;f.world.global66a860=registry.length;f.world.freeNativePetConstruction(previous);
 const before=f.heap.diagnostics();assert.equal(f.api.capture().captured,true);
 assert.deepEqual(f.read("Host Family Room's AlpoInfo",3*0x2b4),expected);assert.deepEqual(f.read("Host Family Room's ListSize",4),Uint8Array.of(3,0,0,0));
 assert.equal(f.journal.commit(),false,'temporary non-Toy actor adds no durable inventory rows');assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);
 assert.equal(s.flag366a,1);assert.equal(f.area.field114,4);assert.equal(f.heap.readPointer(f.area.field110,12),lights);
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

function wildWestFixture(){const f=fixture({checkpoint:true}),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xcb0),'wildWest');area.field0=nativeWildWestAreaTables({container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256}).root;area.flag8=1;area.flag109=0;area.field9.set(ansi('Family Room'));area.field110=f.area.field110;area.field114=f.area.field114;area.fieldc90=f.parent;area.fieldc98=f.extra;area.fieldc9c=f.last;f.parent.execution.field3b64=area;f.extra.execution.field3b64=area;f.last.execution.field3b64=area;f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;return{...f,area};}

test('checkpoint filters exact Wild West temporary owners while exported finds and unrelated same-class toys remain saveable',()=>{
 const f=wildWestFixture(),flags=[f.parent,f.extra,f.last].map(a=>a.execution.flag366a),parents=[f.parent,f.extra,f.last].map(a=>a.execution.field3b64),before=f.heap.diagnostics();
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:4});assert.equal(f.read("Host Family Room's ListSize",4)[0],1);assert.equal(new DataView(f.read("Host Family Room's AlpoInfo",0x2b4).buffer).getUint16(0x20c,true),103,'unrelated class-identical toy and c9c survive');
 assert.deepEqual([f.parent,f.extra,f.last].map(a=>a.execution.flag366a),flags);assert.deepEqual([f.parent,f.extra,f.last].map(a=>a.execution.field3b64),parents);assert.equal(f.area.field114,3);assert.equal(f.area.fieldc90,f.parent);assert.equal(f.area.fieldc98,f.extra);assert.deepEqual(f.heap.diagnostics(),before);
 f.parent.execution.field3b64=f.unvisited;assert.equal(f.api.capture().captured,true);assert.equal(f.read("Host Family Room's ListSize",4)[0],2);const rows=f.read("Host Family Room's AlpoInfo",2*0x2b4);assert.deepEqual([0,1].map(i=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true)),[100,103],'exported slot owner remains eligible even while source c90 retains it');
});

test('failed filtered checkpoint rolls back storage and leaves native eligibility, ownership and dispatch unchanged',()=>{
 const f=wildWestFixture();f.journal.transaction(()=>{f.api.capture();f.journal.commit();});const generation=f.stored.get('checkpoint:world-checkpoint.v1'),bytes=f.read("Host Family Room's AlpoInfo",0x2b4).slice(),error={nativeCode:19};
 const original=f.world.invokeNativeHostSaveVirtual;f.world.invokeNativeHostSaveVirtual=(a,t,slot,...args)=>{assert.equal(a,f.last);assert.equal(t,a.execution.field0);if(slot===0x178)return a.execution.flag366a;throw error;};const installed=f.world.invokeNativeHostSaveVirtual;
 assert.throws(()=>f.journal.transaction(()=>{f.api.capture();f.journal.commit();}),e=>e===error);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);assert.deepEqual(f.read("Host Family Room's AlpoInfo",0x2b4),bytes);assert.equal(f.world.invokeNativeHostSaveVirtual,installed);assert.equal(f.parent.execution.flag366a,1);assert.equal(f.extra.execution.flag366a,1);assert.equal(f.area.fieldc90,f.parent);assert.equal(f.area.fieldc98,f.extra);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 if(original===undefined)delete f.world.invokeNativeHostSaveVirtual;else f.world.invokeNativeHostSaveVirtual=original;assert.equal(f.api.capture().captured,true);assert.equal(f.journal.commit(),false);
});

function pictureFixture(kind){
 const f=fixture({checkpoint:true});f.world.getNativeWildWestPosterStackBytes=(_a,n)=>new Uint8Array(n);
 const actor=kind==='poster'?createNativeWildWestPoster(f.world).construct(f.world.allocateNativePetConstruction(0x402c),{container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256}):createNativeFamilyRoomPictureFrame(f.world).construct(f.world.allocateNativePetConstruction(0x402c),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[1]),s=actor.execution;
 s.field3694=-2;s.field3696.fill(0);s.field3696.set(ansi('Picture'));s.flag366a=1;s.field39a8=0;s.field3b64=f.area;
 const host=s.field3430;host.flag8=1;host.flag109=0;host.field9.fill(0);host.field9.set(ansi('Picture'));host.field110=null;host.field114=0;
 f.heap.writePointer(f.world.global66a85c,0,actor);f.world.global66a860=1;
 const filename=f.heap.bytes(actor,0x3c78,260),setPath=value=>{filename.fill(0);filename.set(ansi(value));};setPath('C:\\Petz\\Pictures\\first.bmp');
 const capture=()=>f.journal.transaction(()=>{f.api.capture();f.journal.commit();});
 const fresh=()=>{const storage=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),world={...heap.hostServices,...platform.hostServices},options=createNativeOptionStorage(world),owner=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000))),bytes=new Uint8Array(260),found=options.read(owner,"Picture -2's PictFile",bytes,260,1,0);assert.equal(platform.diagnostics().openKeys,0);return found?bytes.slice(0,bytes.indexOf(0)+1):null;};
 return{...f,actor,s,setPath,capture,fresh};
}

test('picture checkpoint survives abrupt refresh through native option reading without invoking destruction',()=>{
 for(const kind of ['frame','poster']){
  const f=pictureFixture(kind);f.shell.flag2d=0;const before=f.heap.diagnostics(),parent=f.s.field3b64,table=f.s.field0,flag=f.s.flag366a;
  assert.equal(f.fresh(),null);f.capture();assert.deepEqual(f.fresh(),ansi('C:\\Petz\\Pictures\\first.bmp'),kind);
  f.setPath('');f.capture();assert.deepEqual(f.fresh(),Uint8Array.of(0),'empty filename overwrites prior selection');
  assert.equal(f.s.field3b64,parent);assert.equal(f.s.field0,table);assert.equal(f.s.flag366a,flag);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('ordinary picture eligibility preserves native save flags while Wanted Poster filename always persists',()=>{
 for(const kind of ['frame','poster'])for(const mode of ['unsaveable','temporary']){
  const f=pictureFixture(kind);f.capture();const previous=f.fresh();
  if(mode==='unsaveable')f.s.flag366a=0;if(mode==='temporary')f.s.field39a8|=0x200;
  f.setPath('second.bmp');f.capture();assert.deepEqual(f.fresh(),kind==='poster'?ansi('second.bmp'):previous,kind+' '+mode);
 }
});

test('invalid picture bytes fail preflight and failed publication retains the previous complete picture and room generation',()=>{
 const f=pictureFixture('poster');f.capture();const before=f.stored.get('checkpoint:world-checkpoint.v1'),previous=f.fresh();
 f.heap.bytes(f.actor,0x3c78,260).fill(65);assert.throws(f.capture,/terminated picture/);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),before);
 f.setPath('second.bmp');f.s.field3696.fill(65);assert.throws(f.capture,/terminated picture/);f.s.field3696.fill(0);f.s.field3696.set(ansi('Picture'));
 const set=f.durable.setItem;f.durable.setItem=()=>{throw Error('quota');};assert.throws(f.capture,/quota/);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),before);assert.deepEqual(f.fresh(),previous);
 f.durable.setItem=set;f.capture();assert.deepEqual(f.fresh(),ansi('second.bmp'));assert.equal(f.heap.stackDiagnostics().frames,0);
});

// Clock495d00 persists this exact byte only during destruction in the EXE.
test('active mounted clock checkpoint retains native Physical option and all live owner bytes',()=>{
 const f=fixture({checkpoint:true}),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Cuckoo Clock.toy'),actor=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cac),module),s=actor.execution;
 s.field3696.fill(0);s.field3696.set(ansi('Clock'));s.field3694=-2;s.field39a8=0;s.flag366a=1;s.flag3669=0;s.field3430.flag8=0;
 const registry=f.world.allocateNativePetConstruction(20);for(let i=0;i<4;i++)f.heap.writePointer(registry,i*4,f.heap.readPointer(f.world.global66a85c,i*4));f.heap.writePointer(registry,16,actor);f.world.global66a85c=registry;f.world.global66a860=5;
 f.shell.flag2d=0;const key="Clock -2's Physical",before=f.heap.bytes(actor).slice();f.write(key,Uint8Array.of(1));f.journal.transaction(()=>{f.api.capture();f.journal.commit();});assert.deepEqual(f.read(key,1),Uint8Array.of(0));assert.deepEqual(f.heap.bytes(actor),before);
 s.flag3669=1;f.journal.transaction(()=>{f.api.capture();f.journal.commit();});assert.deepEqual(f.read(key,1),Uint8Array.of(1));
 const restored=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cac),module);restored.execution.field3696.fill(0);restored.execution.field3696.set(ansi('Clock'));restored.execution.field3694=-2;assert.equal(restored.execution.flag3669,0);f.world.getNativeClockPropertyStackBytes=(_a,n)=>new Uint8Array(n);createNativeFamilyRoomToyInitialization(f.world).clockProperties(restored,0,null);assert.equal(restored.execution.flag3669,1,'fresh native clock properties read the committed floor-state byte');
 for(const gate of['not-saveable','borrowed']){s.flag3669=0;s.flag366a=gate==='not-saveable'?0:1;s.field39a8=gate==='borrowed'?0x200:0;f.api.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(1),gate);}
 s.flag366a=1;s.field39a8=0;f.shell.flag2c=0;f.api.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(1),'disabled world does not overwrite the prior checkpoint');
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);
});


test('frame live checkpoint restores floor and wall Physical through the actual native property reader',()=>{
 const f=pictureFixture('frame'),key="Picture -2's Physical";f.shell.flag2d=0;f.write(key,Uint8Array.of(0));
 for(const physical of[1,0]){
  f.s.flag3669=physical;const before=f.heap.bytes(f.actor).slice();f.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(physical));assert.deepEqual(f.heap.bytes(f.actor),before);
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),storage=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),groups=[],world={...heap.hostServices,...platform.hostServices,getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n),selectNativePictureFrameSequence:(_film,group)=>groups.push(group),invokeNativePictureFrameVirtual:(_a,_t,slot)=>{assert.equal(slot,0x2ec);}},api=createNativeFamilyRoomPictureFrame(world);
  world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  const actor=api.construct(world.allocateNativePetConstruction(0x402c),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[1]);actor.execution.field3694=-2;actor.execution.field3696.fill(0);actor.execution.field3696.set(ansi('Picture'));api.initializeProperties(actor,0,null);
  assert.equal(actor.execution.flag3669,physical);assert.deepEqual(groups,physical?[]:['HangingA']);if(!physical)assert.equal(actor.execution.field3b6c,-50000);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(platform.diagnostics().openKeys,0);
 }
 for(const gate of['unsaveable','temporary']){f.s.flag3669=1;f.s.flag366a=gate==='unsaveable'?0:1;f.s.field39a8=gate==='temporary'?0x200:0;f.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(0));}
});
test('a native button flag left set after a popup release only blocks capture while that button is physically down',()=>{for(const[flag,id]of[['flag2da',1],['flag2d0',2]]){let held=false;const f=fixture({buttonDown:x=>x===id&&held});f.shell[flag]=1;assert.equal(f.api.capture().captured,true,flag);held=true;const before=[...f.stored];assert.deepEqual(f.api.capture(),{captured:false,reason:'pointer-capture'});assert.deepEqual([...f.stored],before);}});
