import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatInventory} from '../../web/petz/browser-cheat-inventory.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {registerNativeSceneAreaTables} from '../../web/petz/native-scene-area-tables.js';
const ansi=s=>new TextEncoder().encode(s+'\0');
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const namespace='cheat-test';
function durable(){const values=new Map();return{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};}
function setup(storage=durable()){
 const checkpoint=createBrowserOptionCheckpoint({storage,namespace}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field278:0,flag2c4:0,field38:'C:\\Petz',flag2c:1,field30:1},loads=[];
 const registry=createBrowserOptionPlatform({storage:checkpoint.storage,namespace}),files=createBrowserOptionFilePlatform({storage:checkpoint.storage,namespace:namespace+'-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const world={...heap.hostServices,...registry.hostServices,...files.hostServices,nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n),getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>new Uint8Array(260),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),loadNativeCaseFilmstripDownload:(type,path,selector)=>{assert.equal(type,3);const strip={path:text(path),selector};loads.push(strip);return strip;},castNativeCaseFilmstripDownload:value=>value};
 world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));world.global66ab54=actor;
 const names=[...NATIVE_CASE_DEFAULT_TOYS[0],'\\Resource\\Toyz\\Blue Dog Brush.toy','\\Resource\\Toyz\\White Pillow.toy','\\Resource\\Toyz\\Not Implemented.toy','\\Resource\\Toyz\\Flowers.toy','\\Resource\\Toyz\\Sponge.toy','\\Resource\\Toyz\\Towel.toy'];
 world.global66a348=world.allocateNativePetConstruction(names.length*0x430);world.global66a34c=names.length;const ctor=createNativeBreedLoadInfo(world),rows=nativeLoadInfoRows(world.global66a348);
 names.forEach((name,i)=>{const row=ctor.construct(rows[i],100+i);row.field314=2;row.field308=0;row.field202.set(ansi(name));});
 rows[10].field308=1;rows[11].field314=1;rows[12].field0=15000;
 const frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);actor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:frame}]}};
 createNativeCaseOptions(world).load(actor);checkpoint.commit();
 world.nextRandom=()=>{throw Error('Unlock must not use RNG');};const api=createBrowserCheatInventory(world);return{storage,checkpoint,heap,world,actor,rows,loads,api};
}
function persisted(f){const read=createNativeOptionStorage(f.world),size=new Uint8Array(4);assert.equal(read.read(f.world.global6658d0,'Case ListSize',size,4,3,0),true);const count=new DataView(size.buffer).getInt32(0,true),names=new Uint8Array(count*260);assert.equal(read.read(f.world.global6658d0,'Case NameInfo',names,names.length,3,0),true);return Array.from({length:count},(_,i)=>text(names.subarray(i*260,(i+1)*260)));}
test('unlocks implemented eligible primary toys through real Case rows, icons and native large-option persistence',()=>{
 const f=setup(),s=f.actor.execution,old=f.api.snapshot();assert.deepEqual(old.toys,{available:7,total:9});const before=f.loads.length,ids=s.field43a0;
 const result=f.checkpoint.transaction(()=>{const r=f.api.apply({action:'unlock-toys'});f.checkpoint.commit();return r;});
 assert.deepEqual(result.toys,{available:9,total:9});assert.match(result.message,/Added 2/);assert.equal(s.field3dcc,9);assert.equal(s.field3dd8,9);assert.equal(f.loads.length,before+2);assert.equal(s.field43a0,ids,'unlocking a catalog row is not admission/removal of a live toy');
 assert.equal(f.loads.at(-1).path,'\\Resource\\Toyz\\White Pillow.toy');assert.equal(f.heap.readPointer(s.field3dd4,8*4),f.loads.at(-1));assert.equal(f.heap.stackDiagnostics().frames,0);
 const names=persisted(f);assert.equal(names.length,9);assert.equal(names.filter(n=>n.endsWith('Blue Dog Brush.toy')).length,1);assert.ok(!names.some(n=>/Not Implemented|Flowers|Sponge|Towel/.test(n)));
 const reloaded=setup(f.storage);assert.deepEqual(reloaded.api.snapshot().toys,{available:9,total:9});assert.equal(reloaded.actor.execution.field3dcc,9);assert.equal(reloaded.heap.stackDiagnostics().frames,0);
});
test('repeat unlock is idempotent and does not allocate thumbnails or dirty durable options',()=>{const f=setup();f.api.apply({action:'unlock-toys'});f.checkpoint.commit();const count=f.loads.length,allocations=f.heap.diagnostics().allocations;assert.match(f.api.apply({action:'unlock-toys'}).message,/already unlocked/);assert.equal(f.loads.length,count);assert.equal(f.heap.diagnostics().allocations,allocations);assert.equal(f.checkpoint.dirty,false);});
test('unpublished paths, secondary actors, native non-Case flags and high IDs never become unlock candidates',()=>{const f=setup();f.rows[7].field202.fill(0);f.rows[7].field202.set(ansi('\\Resource\\Toyz\\Unpublished Candidate.toy'));assert.deepEqual(f.api.snapshot().toys,{available:7,total:8});f.api.apply({action:'unlock-toys'});assert.equal(f.actor.execution.field3dcc,8);});
// The Hermit Crab has no Case picture and the Case refuses it (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md), so Unlock never lists it.
test('the Hermit Crab is never an unlock candidate',()=>{const f=setup();f.rows[7].field202.fill(0);f.rows[7].field202.set(ansi('\\Resource\\Toyz\\Hermit Crab.toy'));assert.deepEqual(f.api.snapshot().toys,{available:7,total:8});f.api.apply({action:'unlock-toys'});assert.equal(f.actor.execution.field3dcc,8);assert.ok(!persisted(f).some(n=>n.endsWith('Hermit Crab.toy')));});
test('rooms count only installed visible canonical travel Areas and do not change hidden flags or catalogs',()=>{const f=setup(),names=['Beach','Hidden room','Internal room','Absent room','Home room','Unknown class'],root=Object.freeze({});registerNativeSceneAreaTables('test-travel',{root,download:Object.freeze({}),banner:Object.freeze({})});
 f.world.global66a578=f.world.allocateNativePetConstruction(names.length*0x430);f.world.global66a57c=names.length;const rows=nativeLoadInfoRows(f.world.global66a578),ctor=createNativeBreedLoadInfo(f.world),backing=f.world.allocateNativePetConstruction(names.length*16),refs=nativeOberonSceneReferences(backing),areas=[];
 names.forEach((name,i)=>{ctor.construct(rows[i],200+i);rows[i].field102.set(ansi(name));rows[i].field314=i===2?0x60:i===4?0:0x40;const area={field0:i===5?{...root}:root,field32a:ansi(name),field53c:i===1?4:0};areas.push(area);refs[i].fieldc=i===3?null:area;});f.world.global66a810={field34:backing,field38:names.length};
 assert.deepEqual(f.api.snapshot().rooms,{available:1,total:1});const before=areas.map(a=>a.field53c),result=f.api.apply({action:'unlock-rooms'});assert.match(result.message,/already available/);assert.deepEqual(areas.map(a=>a.field53c),before);assert.equal(f.checkpoint.dirty,false);
});
// What it says is a sentence of the catalog (browser-cheat-options.js): the English one and its record.
test('the Case results, its reason and its refusal carry the record of their catalog sentence',()=>{
 const f=setup(),added=f.api.apply({action:'unlock-toys'});
 assert.equal(added.message,'Added 2 supported toys to the Case.');assert.deepEqual(added.said,{message:{key:'cheats.result.toysAdded',values:{count:2}}});
 assert.deepEqual(f.api.apply({action:'unlock-toys'}).said,{message:{key:'cheats.result.toysUnlocked',values:{}}});
 assert.deepEqual(f.api.apply({action:'unlock-rooms'}).said,{message:{key:'cheats.result.roomsAvailable',values:{}}});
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
