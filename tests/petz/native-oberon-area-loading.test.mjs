import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeOberonStorage,nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {createNativeBreedLoadInfo} from '../../web/petz/native-breed-load-info.js';
import {createNativeOberonAreaLoading} from '../../web/petz/native-oberon-area-loading.js';
const put=(b,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0))),str=b=>Buffer.from(b).toString().split('\0')[0];
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeOberonAreaLoadingStackBytes:n=>new Uint8Array(n).fill(0xcc),getShlGlobals:()=>({field378:0}),global66a57c:0,global66a368:0,global66a800:{field0:{address:0x5ac808}}},alloc=n=>world.allocateNativePetConstruction(n),manager=createNativeOberonStorage(heap,alloc(0x64));manager.field34=alloc(0);manager.field38=0;world.global66a810=manager;return{heap,world,alloc,manager,api:createNativeOberonAreaLoading(world)};}
function rows(f,names){const raw=f.alloc(names.length*16),refs=nativeOberonSceneReferences(raw);names.forEach((name,i)=>{const area=f.alloc(0x400);put(f.heap.bytes(area,0x32a,50),name);refs[i].fieldc=area;});f.manager.field34=raw;f.manager.field38=names.length;return refs;}
function catalog(f,names){const info=names.map(name=>{const row=createNativeBreedLoadInfo(f.world).construct(f.alloc(0x430));put(row.field102,name);put(row.field202,name+'.env');return row;});f.world.global66a578=info;f.world.global66a57c=info.length;return info;}
function files(f,names){const list=f.alloc(0x228),raw=f.alloc(names.length*0x208);f.heap.writePointer(list,4,raw);names.forEach((name,i)=>put(f.heap.bytes(raw,i*0x208,260),name));f.world.global66a360=list;f.world.global66a368=names.length;return list;}
test('catalog skips exact translated existing names and loads missing captured rows in original order',()=>{const f=fixture();rows(f,['Existing']);catalog(f,['Localized','Missing']);const calls=[];f.world.translateNativeOberonAreaName=(_shell,b)=>{if(str(b)==='Localized')put(b,'Existing');};f.world.loadNativeOberonArea463600=(type,path,selector)=>{calls.push([type,str(path),selector]);return {download:true};};f.world.castNativeOberonDownloadArea=d=>calls.push(d);f.api.load(f.manager);assert.deepEqual(calls,[[4,'Missing.env',0],{download:true}]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('catalog tail reads live count while the selected row remains captured across translation',()=>{const f=fixture(),original=catalog(f,['First','Second']),calls=[];f.world.global66a57c=1;f.world.translateNativeOberonAreaName=()=>{f.world.global66a578=[original[1],original[0]];f.world.global66a57c=2;};f.world.loadNativeOberonArea463600=(_t,p)=>{calls.push(str(p));return null;};f.world.castNativeOberonDownloadArea=x=>x;f.api.load(f.manager);assert.deepEqual(calls,['First.env','First.env']);});
test('FileList stem uses basename and first dot, and reloads captured strchr result before CString allocation',()=>{const f=fixture(),list=files(f,['Room.extra.env']),out={};let calls=0;f.world.findNativeOberonAreaCharacter=(b,c)=>{assert.equal(c,46);calls++;return 4;};f.api.filename(list,out,0);assert.equal(str(f.heap.bytes(out.field0)),'Room');assert.equal(calls,2);assert.equal(f.heap.bytes(out.field0).length,5);f.world.freeNativePetConstruction(out.field0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('file pass translates for matching but passes original owned stem to application and frees it',()=>{const f=fixture();files(f,['Source.env','Existing.env']);rows(f,['Existing']);const seen=[];f.world.translateNativeOberonAreaName=(_s,b)=>{if(str(b)==='Source')put(b,'Different');};f.world.invokeNativeOberonAreaApplicationVirtual=(a,t,slot,p)=>{assert.equal(a,f.world.global66a800);assert.equal(t,a.field0);assert.equal(slot,0x98);seen.push([p,str(f.heap.bytes(p))]);};f.api.load(f.manager);assert.equal(seen.length,1);assert.equal(seen[0][1],'Source');assert.throws(()=>f.heap.bytes(seen[0][0]),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native application failure frees owned stem; host failure preserves its completed allocation',()=>{for(const native of[true,false]){const f=fixture();files(f,['Area.env']);const error=Error('load');if(native)error.nativeCode=8;let owned;f.world.invokeNativeOberonAreaApplicationVirtual=(_a,_t,_s,p)=>{owned=p;throw error;};assert.throws(()=>f.api.load(f.manager),e=>e===error);if(native){assert.throws(()=>f.heap.bytes(owned),/freed/);assert.equal(f.heap.stackDiagnostics().frames,0);}else{assert.equal(str(f.heap.bytes(owned)),'Area');assert.equal(f.heap.stackDiagnostics().frames,1);}}});

test('second catalog load reads the filename from a previously tokenized raw descriptor pointer',()=>{
 const f=fixture(),raw=f.alloc(0x430),slot=f.alloc(4);
 f.heap.writePointer(slot,0,raw);
 const row=createNativeBreedLoadInfo(f.world).construct(raw);
 put(row.field102,'Missing');put(row.field202,'Missing.env');
 f.world.global66a578=raw;f.world.global66a57c=1;
 assert.equal(f.heap.readPointer(slot,0),raw);
 const paths=[];
 f.world.loadNativeOberonArea463600=(_type,path)=>{paths.push(str(path));return null;};
 f.world.castNativeOberonDownloadArea=value=>value;
 f.api.load(f.manager);
 assert.deepEqual(paths,['Missing.env']);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
