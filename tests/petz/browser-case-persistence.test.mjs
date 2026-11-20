import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';

const extra=String.raw`\Resource\Toyz\Red Cat Food Bowl.toy`;
const defaults=[...NATIVE_CASE_DEFAULT_TOYS[0]];
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function storage(){const values=new Map();return{values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};}
// New heap, Case, settings owner, module path buffer and browser adapters for
// every launch. Only persisted Web Storage strings survive. Filmstrip download
// is isolated: this test concerns actual native catalog/option paths, not SPRs.
function launch(store,paths=defaults,idBase=100){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),registry=createBrowserOptionPlatform({storage:store,namespace:'petz-native.application.v1'}),files=createBrowserOptionFilePlatform({storage:store,namespace:'petz-native.application.v1-files',keysDirectory:'C:\\Petz\\Resource\\Keys'}),shell={field38:'C:\\Petz',field278:0,flag2c4:0},pathBuffer=new Uint8Array(260),loads=[];
 const world={...heap.hostServices,...registry.hostServices,...files.hostServices,nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getShlGlobals:()=>shell,getNativeModulePathBuffer:()=>pathBuffer,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n).fill(0xa5),loadNativeCaseFilmstripDownload:(type,path,selector)=>{assert.equal(type,3);const film={path:text(path),selector};loads.push(film);return film;},castNativeCaseFilmstripDownload:x=>x,invokeNativeCaseHostChildVirtual:(actor,table,slot)=>slot===0x20?1:0};
 world.global6658d0=world.allocateNativePetConstruction(0x3000);createNativeOptionStorage(world).initialize(world.global6658d0);
 world.global66a348=world.allocateNativePetConstruction(paths.length*0x430);world.global66a34c=paths.length;
 const loadInfo=createNativeBreedLoadInfo(world),catalog=nativeLoadInfoRows(world.global66a348);
 paths.forEach((path,i)=>{const row=loadInfo.construct(catalog[i],idBase+i);row.field314=2;row.field308=i;row.field202.set([...path].map(c=>c.charCodeAt(0)));});
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);
 actor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:frame}]}};
 createNativeCaseOptions(world).load(actor);
 const rows=()=>nativeLoadInfoRows(actor.execution.field3dc8).slice(0,actor.execution.field3dcc),names=()=>rows().map(r=>text(r.field202));
 const saved=()=>{const options=createNativeOptionStorage(world),count=new Uint8Array(4);assert.equal(options.read(world.global6658d0,'Case ListSize',count,4,3,0),true);const n=new DataView(count.buffer).getInt32(0,true),bytes=new Uint8Array(n*260);assert.equal(options.read(world.global6658d0,'Case NameInfo',bytes,bytes.length,3,0),true);return Array.from({length:n},(_,i)=>text(bytes.subarray(i*260,(i+1)*260)));};
 const balanced=()=>{assert.equal(registry.diagnostics().openKeys,0);assert.equal(files.diagnostics().openFiles,0);assert.equal(heap.stackDiagnostics().frames,0);};
 const remember=path=>{const toy=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c6c),'alpo');toy.execution.field0={address:0x1234};const raw=heap.bytes(toy,0x3694,0x430),view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);view.setUint16(0,300,true);view.setInt32(0x314,2,true);raw.set([...path].map(c=>c.charCodeAt(0)),0x202);assert.equal(createNativeCaseHostAdd(world).add(actor.execution.field3430,toy,0),1);world.freeNativePetConstruction(heap.owner(toy));};
 return{heap,world,actor,rows,names,saved,remember,balanced,loads};
}

test('Case admission crosses the registry-to-LKV threshold and survives abrupt fresh-owner reload with changed catalog IDs/order',()=>{
 const store=storage(),first=launch(store);assert.deepEqual(first.names(),defaults);assert.deepEqual(first.saved(),defaults);
 assert.equal([...store.values.keys()].some(k=>k.includes(':lkv:')),false,'seven names use the native 1820-byte registry value');
 first.remember(extra);assert.deepEqual(first.names(),[...defaults,extra]);assert.deepEqual(first.saved(),[...defaults,extra]);first.balanced();
 const key=[...store.values.keys()].find(k=>k.endsWith('case nameinfo.lkv'));assert.ok(key);assert.equal(JSON.parse(store.values.get(key)).length,2080);
 // No native Close/destructor: equivalent persisted input to an abrupt reload.
 const reordered=[extra,...defaults.slice().reverse()],second=launch(store,reordered,700);
 assert.deepEqual(second.names(),reordered,'display rows follow the current catalog order');assert.deepEqual(second.saved(),[...defaults,extra]);
 assert.deepEqual(second.rows().map(r=>r.field0),reordered.map((_,i)=>700+i),'current LoadInfo IDs are selected by saved filenames');
 assert.equal(second.actor.execution.field43a0,0,'session return-history IDs are not the saved catalog');second.balanced();
});

test('a temporarily unavailable catalog module keeps its saved filename and returns when the module is restored',()=>{
 const store=storage(),first=launch(store);first.remember(extra);first.balanced();
 const missing=launch(store,defaults,800);assert.deepEqual(missing.names(),defaults);assert.deepEqual(missing.saved(),[...defaults,extra]);missing.balanced();
 const restored=launch(store,[...defaults,extra],900);assert.deepEqual(restored.names(),[...defaults,extra]);assert.deepEqual(restored.saved(),[...defaults,extra]);restored.balanced();
});
