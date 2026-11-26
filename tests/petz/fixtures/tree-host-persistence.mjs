import assert from 'node:assert/strict';
import {authoredNativeFilmstrip} from '../authored-native-filmstrip.js';

const retailGameFile = process.env.PETZ_VERIFY_RETAIL === '1'
 ? (await import('../game-files.mjs')).gameFile
 : null;
const authoredTreeFilms = new Map([
 ['XMAS_T1', authoredNativeFilmstrip('RestingA', {frames: [{left: 0, top: 0, width: 32, height: 54}]})],
 // The first shelf's placement adds five to the AwayA group index.
 ['XMAS_T1_AWAY', authoredNativeFilmstrip('AwayA', {frames: Array.from({length: 6}, (_, index) => ({
  left: 0, top: 0, width: 9 + index, height: 23 + index,
 }))})],
]);

let retailTreeFilms;
function treeFilms(module) {
 if (!retailGameFile) return authoredTreeFilms;
 if (!retailTreeFilms) {
  const source = retailGameFile('Resource/Toyz/Xmas Tree.toy');
  retailTreeFilms = new Map(module.resources.filter(resource => resource.type === 'SPR').map(resource => [
   resource.name, new Uint8Array(source.buffer, source.byteOffset + resource.offset, resource.size),
  ]));
 }
 return retailTreeFilms;
}
const {createNativeRuntimeMemory}=await import('../../../web/shared/native-runtime-memory.js');
const {createNativeOberonStorage}=await import('../../../web/petz/native-oberon-construction.js');
const {nativeFamilyRoomToyTables}=await import('../../../web/petz/native-family-room-toy-construction.js');
const {createNativeFamilyRoomToyConstruction}=await import('../../../web/petz/native-family-room-toy-construction.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../../web/petz/native-family-room-toy-resource-inventory.js');
const {createNativeXmasDecoration}=await import('../../../web/petz/native-xmas-decoration.js');
const {createNativeToyUpdateVirtuals}=await import('../../../web/petz/native-toy-update-virtuals.js');
const {createNativeXmasTree}=await import('../../../web/petz/native-xmas-tree.js');
const {createNativeSharedWorldRouting}=await import('../../../web/petz/native-shared-world-routing.js');
const {createBrowserWorldCheckpoint}=await import('../../../web/petz/browser-world-checkpoint.js');
const {createBrowserOptionCheckpoint}=await import('../../../web/petz/browser-option-checkpoint.js');
const {createBrowserOptionFilePlatform}=await import('../../../web/petz/browser-option-file-platform.js');
const {createBrowserOptionPlatform}=await import('../../../web/petz/browser-option-platform.js');
const {createNativeOptionStorage}=await import('../../../web/petz/native-option-storage.js');
const {createNativeApplicationSplashCrt}=await import('../../../web/petz/native-application-splash-crt.js');
const ansi=s=>new TextEncoder().encode(s+'\0');
export function fixture(){
 const saved=new Map(),durable={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v)),removeItem:k=>saved.delete(k)},journal=createBrowserOptionCheckpoint({storage:durable,namespace:'xmas'}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage:journal.storage,namespace:'xmas'}),shell={flag2c:1,flag2d:0,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0};
 const files=createBrowserOptionFilePlatform({storage:journal.storage,namespace:'xmas-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getNativeModulePathBuffer:()=>new Uint8Array(260),...createNativeApplicationSplashCrt().hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeHostLoadStackBytes:n=>new Uint8Array(n),getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n)};
 createNativeSharedWorldRouting(world,heap).install();const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[];manager.field38=0;manager.field4.fieldc=null;manager.field14.fieldc=null;world.global66a088={fieldc:null};world.global66a338=null;
 const module=inventory.find(m=>m.container==='Toyz/Xmas Tree.toy'),make=()=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3d84),module),actor=make(),s=actor.execution;s.flag366a=1;s.field39a8=0;s.field3430.flag8=0;s.flag3c75=1;heap.bytes(actor,0x3c76,5).set(ansi('null'));
 world.global66a85c=world.allocateNativePetConstruction(4);heap.writePointer(world.global66a85c,0,actor);world.global66a860=1;
 const setRows=(n,color)=>{world.freeNativePetConstruction(s.field3c68);s.field3c68=world.allocateNativePetConstruction(n*24);s.field3c6c=n;s.field3c70=n;const bytes=heap.bytes(s.field3c68),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);bytes.fill(0);for(let i=0;i<n;i++){d.setUint16(i*24,1,true);d.setUint16(i*24+2,300+i,true);d.setInt32(i*24+4,color,true);d.setInt32(i*24+8,4,true);d.setInt32(i*24+16,i,true);d.setInt32(i*24+20,-i,true);}};
 setRows(2,1);const api=createBrowserWorldCheckpoint(world),capture=()=>journal.transaction(()=>{const result=api.capture();if(result.captured)journal.commit();return result;});

 const read=key=>{const bytes=new Uint8Array(4);return options.read(world.global6658d0,key,bytes,4,3,0)?new DataView(bytes.buffer).getInt32(0,true):null;};
 return{saved,durable,journal,heap,world,platform,shell,actor,s,module,make,capture,read,setRows};
}


const {createNativeKitchenCabinet}=await import('../../../web/petz/native-kitchen-cabinet.js');
const {NATIVE_KITCHEN_MODULE_SHA256}=await import('../../../web/petz/native-kitchen-construction.js');
const {createNativeAlpoDestruction}=await import('../../../web/petz/native-alpo-destruction.js');
const {createNativeFamilyRoomToyDestruction}=await import('../../../web/petz/native-family-room-toy-destruction.js');
const {nativePersistentRetirement}=await import('../../../web/petz/native-persistent-retirement.js');
const {initializeNativeFilmstripCache,createNativeFilmstripLoading}=await import('../../../web/petz/native-filmstrip-loading.js');
const {createNativeAreaConstruction}=await import('../../../web/petz/native-area-construction.js');
const {createNativeSceneMembership}=await import('../../../web/petz/native-scene-membership.js');
const {createNativeActorRemoval}=await import('../../../web/petz/native-actor-removal.js');

export function prepareCabinet(f){
 const {world:w,heap:h,actor:a,s}=f,events=[],queue=[];const manager=w.global66a810;manager.field4c=w.global66a85c;manager.field50=w.global66a860;Object.defineProperties(w,{global66a85c:{get:()=>manager.field4c,set:v=>manager.field4c=v,configurable:true},global66a860:{get:()=>manager.field50,set:v=>manager.field50=v,configurable:true}});
 Object.assign(f.shell,{flag18:0,field518:{},field528:[],field52c:0,field51c:[],field520:0});
 w.getLastError=()=>0;
 const resources=treeFilms(f.module);
 Object.assign(w,{
  global663324:[{}],updateInitGasGuage(){},
  getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),
  getNativeFilmstripStackBytes:n=>new Uint8Array(n),
  findResource(_module,name){
   const bytes=resources.get(String(name).toUpperCase().replace(/^.*\\/,'').replace(/\.SPR$/,''));
   return bytes ? {bytes} : null;
  },
  sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},
 });
 initializeNativeFilmstripCache(w,h);
 const films=createNativeFilmstripLoading(w);
 for(const [field,name] of [['field3c24','XMAS_T1'],['field3c60','XMAS_T1_AWAY']]){
  const strip=films.construct(w.allocateNativePetConstruction(0x150),null);
  assert.ok(films.load(strip,name+'.spr'),`load the ${name} filmstrip`);
  s[field]=strip;
 }
 w.getNativeKitchenCabinetStackBytes=(_a,n)=>new Uint8Array(n);w.nextRandom=()=>0;w.global66a094=null;w.notifyNativeAlpoDestruction4cefd0=()=>{};
 const cabinetApi=createNativeKitchenCabinet(w),cab=cabinetApi.construct(w.allocateNativePetConstruction(0x3cd4),{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256}),c=cab.execution,host=c.field3430;
 host.flag8=1;host.flag109=1;host.flag10a=1;host.field9.set(ansi('Kitchen_Cabinet A 5000'));host.field114=1;host.field110=w.allocateNativePetConstruction(4);h.bytes(host.field110).fill(0);c.field3c98=1;c.field3c90=1;c.field3c94=0;c.field3ca8=w.allocateNativePetConstruction(16);new Int32Array(h.bytes(c.field3ca8).buffer,h.bytes(c.field3ca8).byteOffset,4).set([0,0,100,100]);c.field3cb4=w.allocateNativePetConstruction(8);s.field3670=-1;s.field3674=-1;s.field3694=140;s.flag3c74=0;s.flag3c75=0;s.field140=20;s.field144=20;s.field148=40;s.field14c=40;
 // Actual Cabinet MoveInside, film +2cc placement and Tree PutAway.

 w.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];w.notifyNativeSceneMembership=()=>{};w.notifyNativeActorSceneMembership=()=>{};const membership=createNativeSceneMembership(w);w.getNativeAreaConstructionScratch=()=>new Uint8Array(0x34);w.getScriptCallbackGlobals=()=>f.shell;f.shell.field4fc=0;const crib=createNativeAreaConstruction(w).construct(w.allocateNativePetConstruction(0xaf4),1);w.findNativeArea4ced30=()=>crib;w.moveNativeActorToArea=(_m,actor,target)=>{assert.equal(target,crib);membership.moveToArea(w.global66a810,actor,target,-1);assert.equal(actor.execution.field3b58.fieldc,crib);events.push('crib');};s.flag3b68=1;w.moveNativeAlpoToHost4cdf00=(_m,actor,target,index)=>{assert.equal(target,host);membership.moveToArea(w.global66a810,actor,target,index);assert.equal(actor.execution.field3b58.fieldc,host);events.push('admit');};
 assert.equal(cabinetApi.moveInside(host,a,null),1);assert.deepEqual(events,['admit']);assert.equal(s.flag3c74,1);assert.equal(s.flag3c75,1);assert.equal(s.field3c6c,2);for(let i=0;i<2;i++)assert.equal(h.readPointer(s.field3c68,i*24+12),null);
 if (!retailGameFile) {
  assert.equal(s.field3c60.field112,5);
  assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[40,67,54,95]);
 }

 // Supply actual source LoadInfo and include cabinet in the canonical registry.
 h.bytes(a,0x3696,256).fill(0);h.bytes(a,0x3696,256).set(ansi('Xmas Tree'));h.bytes(a,0x3896,260).fill(0);h.bytes(a,0x3896,260).set(ansi('\\Resource\\Toyz\\Xmas Tree.toy'));s.field399c=0;
 const registry=w.allocateNativePetConstruction(8);h.writePointer(registry,0,a);h.writePointer(registry,4,cab);w.freeNativePetConstruction(manager.field4c);manager.field4c=registry;manager.field50=2;
 delete w.saveNativeAlpoHost4c18d0;
 return {cab,host,crib,events,queue,membership};
}

const {createNativeHostObjectSaving}=await import('../../../web/petz/native-host-object-saving.js');
const {createNativeHostSavedObjects}=await import('../../../web/petz/native-host-saved-objects.js');
const {readBlob,treeHostKey}=await import('../../../web/petz/native-tree-host-options.js');
export function savedHost(f,host){const name=String.fromCharCode(...host.field9).split('\0')[0],n=f.read(`Host ${name}'s ListSize`),raw=new Uint8Array((n??0)*692);if(n)assert.ok(createNativeOptionStorage(f.world).read(f.world.global6658d0,`Host ${name}'s AlpoInfo`,raw,raw.length,3,0));return{name,count:n??0,raw,payload:readBlob(f.world,treeHostKey(name))};}
export function saveHost(f,host,persist=1){createNativeHostObjectSaving(f.world).save(host,persist);return savedHost(f,host);}
export function checkpoint(f){if(!f.reuseCheckpoint){f.reuseCheckpoint=createBrowserWorldCheckpoint(f.world,{reuse:true});}return f.journal.transaction(()=>{const r=f.reuseCheckpoint.capture({unchangedStorage:true});assert.equal(r.captured,true);f.journal.commit();f.reuseCheckpoint.accept();return r;});}

export function loadSavedHost(f,host,{remap=0,onInitialize=()=>{},onNested=()=>{},onParent=()=>{}}={}){
 const w=f.world,actors=[],events=[],names=['loadNativeHostToyDownload','castNativeHostToyDownload','ensureNativeHostLoadedAlpoId','invokeNativeHostLoadToyVirtual','loadNativeHostNestedObjects','invokeNativeHostLoadParentVirtual'],old=names.map(n=>Object.getOwnPropertyDescriptor(w,n));
 Object.assign(w,{loadNativeHostToyDownload:()=>{const a=f.make();actors.push(a);return a;},castNativeHostToyDownload:a=>a,ensureNativeHostLoadedAlpoId:a=>{a.execution.field3694+=remap;},invokeNativeHostLoadToyVirtual:(a,t,slot,...args)=>{events.push(slot);if(slot===0x2c){const r=args[0];for(const[k,v]of[['field140',r.field0],['field144',r.field4],['field148',r.field8],['field14c',r.fieldc]])a.execution[k]=v;}else if(slot===0x190)a.execution['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];else{assert.equal(slot,0x2d8);onInitialize(a);}},loadNativeHostNestedObjects:h=>onNested(actors.at(-1),h),invokeNativeHostLoadParentVirtual:(_h,_t,slot,a)=>{assert.equal(slot,0x14);onParent(a);}});
 try{createNativeHostSavedObjects(w).load(host);return{actors,events};}finally{names.forEach((n,i)=>old[i]?Object.defineProperty(w,n,old[i]):delete w[n]);}
}
