import {createBrowserWorldCheckpoint} from '../../web/petz/browser-world-checkpoint.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWildWestAreaConstruction,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {createNativeWildWestRoomContents} from '../../web/petz/native-wild-west-room-contents.js';
import {createNativeWildWestFinds} from '../../web/petz/native-wild-west-finds.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeDesertTortoise} from '../../web/petz/native-desert-tortoise.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
const ansi=s=>new TextEncoder().encode(s+'\0');
// Run with the process-only Wild West candidate loader. Resource/Alpo initialization
// is deliberately outside this serializer/loader ownership fixture.
test('active Host snapshot can restore temporary Wild West owners; native KillTemp distinguishes exact slot ownership from same-class player toys',{skip:!NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.some(x=>x.container==='Toyz/Arrowhead.toy')},()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)},platform=createBrowserOptionPlatform({storage,namespace:'west-checkpoint'}),files=createBrowserOptionFilePlatform({storage,namespace:'west-files',keysDirectory:'C:\\Petz\\Resource\\Keys'}),shell={flag2c:1,field30:1,field38:'C:\\Petz'},world={...heap.hostServices,...platform.hostServices,...files.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeWildWestContentsStackBytes:(_a,n)=>new Uint8Array(n),getNativeDesertTortoiseStackBytes:(_a,n)=>new Uint8Array(n),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeHostLoadStackBytes:n=>new Uint8Array(n),getNativeModulePathBuffer:()=>new Uint8Array(260),nextRandom:()=>0};
 createNativeSharedWorldRouting(world,heap).install();const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const module={container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256},area=createNativeWildWestAreaConstruction(world).construct(world.allocateNativePetConstruction(0xcb0),module);area.flag8=1;area.field9.fill(0);area.field9.set(ansi('Wild West'));
 const modules=new Map(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.map(x=>[x.container,x]));
 function make(name,id){const m=modules.get('Toyz/'+name+'.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(name==='Desert Tortoise'?0x3c94:0x3c74),m),s=actor.execution;s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\'+name+'.toy'));s.field3696.fill(0);s.field3696.set(ansi(name));s.field399c=0;s.field3694=id;[s.field140,s.field144,s.field148,s.field14c]=[100,200,130,240];s.field3b64=area;s.field3430.flag8=0;return actor;}
 const temp=make('Arrowhead',1000),player=make('Arrowhead',1001),tortoise=make('Desert Tortoise',1002);assert.equal(temp.execution.flag366a,1);assert.equal(tortoise.execution.flag366a,1);area.fieldc90=temp;area.fieldc98=tortoise;
 let children=[temp,player,tortoise];const vector=world.allocateNativePetConstruction(12);function publish(){heap.bytes(vector).fill(0);children.forEach((a,i)=>heap.writePointer(vector,4*i,a));area.field110=vector;area.field114=children.length;}publish();
 const read=(key,n)=>{const b=new Uint8Array(n);return options.read(world.global6658d0,"Host Wild West's "+key,b,n,3,0)?b:null;};
 createNativeHostObjectSaving(world).save(area,1);assert.equal(new DataView(read('ListSize',4).buffer).getInt32(0,true),3);const originalRows=read('AlpoInfo',3*0x2b4).slice(),restored=[];
 world.loadNativeHostToyDownload=(type,path,selector)=>{assert.equal(type,2);assert.equal(selector,0);const name=new TextDecoder().decode(path).split('\0')[0].split('\\').at(-1).replace('.toy','');return make(name,0);};world.ensureNativeHostLoadedAlpoId=()=>{};
 world.invokeNativeHostLoadToyVirtual=(a,t,slot,...args)=>{if(slot===0x2c){const r=args[0];[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]=[r.field0,r.field4,r.field8,r.fieldc];}else if(slot===0x190)a.execution['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];else{assert.equal(slot,0x2d8);assert.deepEqual(args,[0,area]);}};
 world.loadNativeHostNestedObjects=()=>{};world.invokeNativeHostLoadParentVirtual=(h,t,slot,a,flag)=>{assert.equal(h,area);assert.deepEqual([slot,flag],[0x14,0]);restored.push(a);};createNativeHostSavedObjects(world).load(area);assert.deepEqual(restored.map(a=>a.execution.field3694),[1000,1001,1002]);assert.deepEqual(read('AlpoInfo',3*0x2b4),originalRows);
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[{fieldc:area}];manager.field38=1;manager.field4.fieldc=area;manager.field14.fieldc=area;world.global66a088={fieldc:null};world.global66a338=null;world.global66a85c=vector;world.global66a860=3;
 const liveFlags=children.map(a=>a.execution.flag366a),liveChildren=children.slice();assert.equal(createBrowserWorldCheckpoint(world).capture().captured,true);assert.deepEqual(children,liveChildren);assert.deepEqual(children.map(a=>a.execution.flag366a),liveFlags);assert.equal(area.fieldc90,temp);assert.equal(area.fieldc98,tortoise);assert.equal(new DataView(read('ListSize',4).buffer).getInt32(0,true),1);assert.equal(new DataView(read('AlpoInfo',0x2b4).buffer).getUint16(0x20c,true),1001);restored.length=0;createNativeHostSavedObjects(world).load(area);assert.deepEqual(restored.map(a=>a.execution.field3694),[1001]);

 const removed=[];world.invokeNativeWildWestContentsActorVirtual=(a,t,slot,flag)=>{assert.equal(t,a.execution.field0);assert.equal(flag,1);removed.push([a,slot]);children=children.filter(x=>x!==a);publish();};createNativeWildWestRoomContents(world).killTemp(area);assert.deepEqual(removed,[[temp,0x6c],[tortoise,0]]);assert.deepEqual(children,[player]);assert.equal(area.fieldc90,null);assert.equal(area.fieldc98,null);
 createNativeHostObjectSaving(world).save(area,1);assert.equal(new DataView(read('ListSize',4).buffer).getInt32(0,true),1);assert.equal(new DataView(read('AlpoInfo',0x2b4).buffer).getUint16(0x20c,true),1001);
 // Exporting the original found owner changes native cleanup eligibility.
 area.fieldc90=temp;temp.execution.field3b64=null;removed.length=0;createNativeWildWestRoomContents(world).killTemp(area);assert.deepEqual(removed,[]);assert.equal(area.fieldc90,temp);
 // Case admission retires a found toy instead of retaining a live child.
 // A subsequent checkpoint must not resolve the room's retired raw pointer.
 world.getNativeWildWestFindStackBytes=(_a,n)=>new Uint8Array(n);
 createNativeWildWestFinds(world).destroy(temp,a=>world.freeNativePetConstruction(a));
 assert.equal(area.fieldc90,null);world.global66a860=children.length;
 assert.equal(createBrowserWorldCheckpoint(world).capture().captured,true);
 assert.equal(new DataView(read('ListSize',4).buffer).getInt32(0,true),1);
 assert.equal(new DataView(read('AlpoInfo',0x2b4).buffer).getUint16(0x20c,true),1001);
 // A departing temporary turtle can die independently of room KillTemp.
 // Its original room's raw slot must be cleared even after it has moved away,
 // before the next browser checkpoint or room cleanup dereferences that slot.
 const replacement=make('Desert Tortoise',1003);area.fieldc98=replacement;
 createNativeDesertTortoise(world).destroy(tortoise,nativeFamilyRoomToyTables(tortoise.execution.field0.module),()=>{});
 world.freeNativePetConstruction(tortoise);assert.equal(area.fieldc98,replacement,'destroying another turtle must not clear the room owner');
 replacement.execution.field3b64=null;
 createNativeDesertTortoise(world).destroy(replacement,nativeFamilyRoomToyTables(replacement.execution.field0.module),()=>{});
 world.freeNativePetConstruction(replacement);world.global66a860=children.length;
 assert.equal(createBrowserWorldCheckpoint(world).capture().captured,true,'checkpoint after turtle retirement retains live player toys');
 assert.equal(area.fieldc98,null);
 assert.equal(new DataView(read('ListSize',4).buffer).getInt32(0,true),1);
 assert.equal(new DataView(read('AlpoInfo',0x2b4).buffer).getUint16(0x20c,true),1001);
 createNativeWildWestRoomContents(world).killTemp(area);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(platform.diagnostics().openKeys,0);assert.equal(files.diagnostics().openFiles,0);
});
