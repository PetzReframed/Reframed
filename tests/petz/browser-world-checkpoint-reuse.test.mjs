import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserWorldCheckpoint} from '../../web/petz/browser-world-checkpoint.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';

// Port addition (checkpoint cost): a reusing checkpoint skips the Host::Save of
// a Host whose save inputs are unchanged while option storage is provably what
// its last accepted capture left. Each test compares against a checkpoint that
// saves every Host (no reuse) over an identically built world.
const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture({reuse=true}={}){
 const stored=new Map(),durable={writes:0,fail:false,getItem:k=>stored.get(k)??null,setItem(k,v){if(this.fail)throw Error('quota');this.writes++;stored.set(k,String(v));},removeItem:k=>stored.delete(k)};
 const journal=createBrowserOptionCheckpoint({storage:durable,namespace:'reuse'}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={flag2c:1,flag2d:0,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0},path=new Uint8Array(260);
 const world={...heap.hostServices,...createBrowserOptionPlatform({storage:journal.storage,namespace:'reuse'}).hostServices,...createBrowserOptionFilePlatform({storage:journal.storage,namespace:'reuse-files',keysDirectory:'C:\\Petz\\Resource\\Keys'}).hostServices,
  getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeModulePathBuffer:()=>path,nextRandom:()=>0};
 createNativeSharedWorldRouting(world,heap).install();
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;world.global66a088={fieldc:null};world.global66a338=null;
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4));area.field0=NATIVE_AREA_TABLES.root;area.flag8=1;area.flag109=0;area.field9.set(ansi('Family Room'));
 manager.field34=[{fieldc:area}];manager.field38=1;manager.field4.fieldc=area;manager.field14.fieldc=area;
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Blue Dog Brush.toy');
 const toy=id=>{const a=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=a.execution;s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\Blue Dog Brush.toy'));s.field3696.fill(0);s.field3696.set(ansi('Brush'));s.field399c=0;s.field3694=id;s.field39a8=0;s.flag366a=1;[s.field140,s.field144,s.field148,s.field14c]=[id,22,id+30,44];const h=s.field3430;h.flag8=1;h.flag109=0;h.field9.fill(0);h.field9.set(ansi('Brush '+id));h.field110=null;h.field114=0;return a;};
 const children=(host,list)=>{const p=world.allocateNativePetConstruction(list.length*4);list.forEach((a,i)=>heap.writePointer(p,i*4,a));host.field110=p;host.field114=list.length;};
 const toys=[100,101,102,103].map(toy);children(area,toys.slice(0,3));children(toys[0].execution.field3430,[toys[3]]);
 world.global66a85c=world.allocateNativePetConstruction(16);toys.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));world.global66a860=4;
 const api=createBrowserWorldCheckpoint(world,{buttonDown:()=>false,reuse});
 // The application protocol (browser-native-application.js checkpointWorld).
 const capture=()=>{const unchangedStorage=!journal.dirty,result=journal.transaction(()=>{const r=api.capture({unchangedStorage});if(r.captured)journal.commit();return r;});if(result.captured)api.accept();return result;};
 const read=(name,n)=>{const b=new Uint8Array(n);return options.read(world.global6658d0,name,b,n,3,0)?b:null;};
 const write=(name,bytes)=>createNativeOptionWriting(world).write(world.global6658d0,name,bytes,bytes.length,3);
 return{stored,durable,journal,heap,world,shell,area,toys,api,capture,read,write,children};
}
const generation=f=>f.stored.get('reuse:world-checkpoint.v1');

test('an unchanged capture saves no Host again and publishes nothing; a moved toy re-saves only its own room',()=>{
 const f=fixture(),full=fixture({reuse:false});
 assert.deepEqual(f.capture(),{captured:true,areas:1,actors:4});full.capture();assert.equal(f.api.reused,0);assert.equal(generation(f),generation(full));
 const writes=f.durable.writes;assert.deepEqual(f.capture(),{captured:true,areas:1,actors:4});assert.equal(f.api.reused,5);assert.equal(f.durable.writes,writes);
 for(const x of [f,full])x.toys[1].execution.field140=7;
 f.capture();full.capture();assert.equal(f.api.reused,4,'only the Family Room Host contains the moved Brush');assert.equal(generation(f),generation(full));
 assert.equal(new DataView(f.read("Host Family Room's AlpoInfo",3*0x2b4).buffer).getInt32(0x2b4+0x210,true),7);
});

test('every Host input change re-saves exactly as a full checkpoint does',()=>{
 const changes=[
  x=>{x.toys[2].execution.flag366a=0;},x=>{x.toys[2].execution.field39a8=0x200;},x=>{x.toys[0].execution.flag1c8=1;},
  x=>{x.toys[1].execution.field3ac4=-9;},x=>{x.toys[1].execution.field3b54=33;},x=>{x.toys[1].execution.field3694=7;},x=>{x.toys[1].execution.field399c=2;},
  x=>{const s=x.toys[1].execution;s.field3696.fill(0);s.field3696.set(ansi('Comb'));},x=>{const s=x.toys[1].execution;s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\Comb.toy'));},
  x=>{x.children(x.area,[x.toys[2],x.toys[0],x.toys[1]]);},x=>{x.children(x.area,x.toys.slice(0,2));},x=>{x.children(x.toys[0].execution.field3430,[]);},
  x=>{x.area.field9.fill(0);x.area.field9.set(ansi('Kitchen'));},
 ];
 for(const [i,change] of changes.entries()){
  const f=fixture(),full=fixture({reuse:false});f.capture();full.capture();change(f);change(full);f.capture();full.capture();
  assert.equal(generation(f),generation(full),`change ${i}`);assert.ok(f.api.reused<5,`change ${i} re-saves its Host`);
 }
});

test('an option write since the last accepted capture disables reuse even when another commit cleaned the journal',()=>{
 const f=fixture(),full=fixture({reuse:false});f.capture();full.capture();
 for(const x of [f,full]){x.write("Host Family Room's ListSize",Uint8Array.of(9,0,0,0));x.write('Case NameInfo',ansi('\\Resource\\Toyz\\Ball.toy'));x.journal.commit();}
 assert.equal(f.journal.dirty,false);f.capture();full.capture();assert.equal(f.api.reused,0);assert.equal(generation(f),generation(full));
 assert.equal(new DataView(f.read("Host Family Room's ListSize",4).buffer).getInt32(0,true),3);
 f.capture();assert.equal(f.api.reused,5,'the next unchanged capture reuses again');
});

test('a failed publication is not accepted: the next capture saves every Host',()=>{
 const f=fixture();f.capture();f.toys[1].execution.field140=9;f.durable.fail=true;assert.throws(()=>f.capture(),/quota/);f.durable.fail=false;
 f.capture();assert.equal(f.api.reused,0);assert.equal(new DataView(f.read("Host Family Room's AlpoInfo",3*0x2b4).buffer).getInt32(0x2b4+0x210,true),9);
});

test('Hosts that can write the same registry value or .lkv file are always saved',()=>{
 const f=fixture(),full=fixture({reuse:false});
 for(const x of [f,full]){const h=x.toys[1].execution.field3430;h.field9.fill(0);h.field9.set(ansi('brush 100'));} // case-only duplicate of Brush 100
 f.capture();full.capture();f.capture();assert.equal(f.api.reused,3);
 for(const x of [f,full]){const h=x.toys[2].execution.field3430;h.field9.fill(0);h.field9.set(ansi('Brush: 100'));} // the same .lkv file name
 f.capture();full.capture();assert.equal(generation(f),generation(full));f.capture();assert.equal(f.api.reused,2);
});

test('host-supplied save virtuals, unclean journals and non-reusing checkpoints save every Host',()=>{
 const f=fixture();f.capture();assert.equal(f.api.capture({unchangedStorage:false}).captured,true);assert.equal(f.api.reused,0);
 const g=fixture();g.capture();g.world.invokeNativeHostSaveVirtual=(a,t,slot)=>slot===0x178?a.execution.flag366a:slot===0x28?{field0:1,field4:2,field8:3,fieldc:4}:0;g.capture();assert.equal(g.api.reused,0);
 const services=['regCreateKeyExA','regSetValueExA','regDeleteValueA','createDirectoryA','fopen','fclose'],plain=fixture({reuse:false}),before=services.map(n=>plain.world[n]);
 plain.capture();plain.capture();assert.equal(plain.api.reused,0);assert.deepEqual(services.map(n=>plain.world[n]),before,'no services are wrapped without reuse');
 const replaced=fixture();replaced.capture();replaced.world.regSetValueExA=replaced.world.regSetValueExA.bind(replaced.world);replaced.capture();assert.equal(replaced.api.reused,0,'a replaced counted service disables reuse');
});
