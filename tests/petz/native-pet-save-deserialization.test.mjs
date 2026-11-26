import {createNativePetzInfoWriting} from '../../web/petz/native-petz-info-writing.js';
import {livedInPetBytes,LIVED_IN_PET_REQUIRED} from './native-lived-in-pet-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {LEGACY_NAMES} from './test-pets.js';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {copyNativeLoadInfoBytes} from '../../web/petz/native-breed-load-info.js';
import nodeTest from 'node:test';
import assert from 'node:assert/strict';
// A test that reaches the original program (installOriginalBitmapPlatform) without PETZ_GAME_DIR is skipped with this sentence.
const NEEDS_GAME='Set PETZ_GAME_DIR for original evidence';
const test=(name,...rest)=>{const run=rest.pop();return nodeTest(name,...rest,async context=>{try{await run(context);}catch(error){if(error?.message!==NEEDS_GAME&&error?.message!==LIVED_IN_PET_REQUIRED)throw error;context.skip(error.message);}});};
import fs from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
// The saved pet these tests read is the test male cat after it has lived with the female cat (an event history
// record, an association table: native-lived-in-pet-fixture.js), also written to a file of its name for the tests
// that open it by path. A test that needs it is skipped where it cannot be made (LIVED_IN_PET_REQUIRED).
const LIVED=await livedInPetBytes(),NAME=BUILT_PETS.maleCat.name,FILE=NAME+'.pet',PET_ID=LIVED?LIVED[0]|LIVED[1]<<8:null;
const LIVED_PATH=LIVED?join(fs.mkdtempSync(join(tmpdir(),'lived-in-')),FILE):null;if(LIVED)fs.writeFileSync(LIVED_PATH,LIVED);
const original=()=>{if(!LIVED)throw Error(LIVED_IN_PET_REQUIRED);return LIVED.slice();};
// The Petz II pet of the conversion tests is named by the role petzII (tests/petz/test-pets.js).
const PETZ2=LEGACY_NAMES.petzII;
function bodyEnd(bytes=original()){const position=Buffer.from(bytes).indexOf(Buffer.from('PFMAGICPETZIII\0'));assert.ok(position>0x330,'saved bitmap marker exists');return position;}
function setup(bytes=original(),constructInfo=true){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[];
 const world={...heap.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a598:null,global66a59c:0,getShell(){calls.push('shell');return{field278:2};},nextUnixTime(){calls.push('time');return Math.floor(Date.now()/1000);},nextMilliseconds:()=>performance.now()>>>0};
 const info=constructInfo?constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world):null,header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(bytes);
 Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
 const mismatch=new Uint8Array([9]),missing=new Uint8Array([9]),api=createNativePetSaveDeserialization(world);
 return{heap,world,calls,info,header,input,mismatch,missing,api,read:only=>api.read(input,header,info,only,mismatch,missing)};
}
function view(h,x,o,n=4){const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);}
test('original header-only validation computes native checksum and leaves body unread',()=>{
 const f=setup();assert.equal(f.read(true),true);assert.equal(f.input.position,0x330);assert.deepEqual(f.calls,['shell','shell']);assert.deepEqual([...f.mismatch,...f.missing],[0,0]);assert.equal(view(f.heap,f.header,0x31c,2).getUint16(0,true),0);assert.equal(f.world.global66aa28,0xacb0003);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('species rejection happens after header checksum and short circuits second shell read',()=>{
 const f=setup();f.world.getShell=()=>{f.calls.push('shell');return{field278:1};};assert.equal(f.read(false),false);assert.deepEqual(f.calls,['shell']);assert.equal(f.mismatch[0],1);assert.equal(f.input.position,0x330);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('corrupted header rejects before body owners or clocks are touched',()=>{
 const bytes=original();bytes[0x31c]^=1;const f=setup(bytes),before=f.heap.diagnostics().heapAllocations;
 assert.equal(f.read(false),false);assert.equal(f.input.position,0x330);assert.deepEqual(f.calls,['shell','shell']);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('body checksum failure retains restored native owners, samples time, and never reads the thumbnail',()=>{
 const bytes=original();bytes[0x330+0x48]^=1;const f=setup(bytes);
 assert.equal(f.read(false),false);assert.equal(f.input.position,bodyEnd());assert.equal(f.calls.at(-1),'time');assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.info.field5bb88.field4,3);assert.deepEqual(f.input.copyRemaining(),bytes.subarray(bodyEnd()));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('history shift follows nested live vector owners and wraps signed timestamps',()=>{
 const f=setup(),h=f.heap,history=f.world.allocateNativePetConstruction(12),rows=f.world.allocateNativePetConstruction(4),row=f.world.allocateNativePetConstruction(20),times=f.world.allocateNativePetConstruction(8);
 h.writePointer(history,0,rows);view(h,history,4).setInt32(0,1,true);h.writePointer(rows,0,row);h.writePointer(row,8,times);view(h,row,12).setInt32(0,2,true);view(h,times,0).setInt32(0,0x7ffffffe,true);view(h,times,4).setInt32(0,-7,true);
 f.api.shiftHistory(history,5);assert.equal(view(h,times,0).getInt32(0,true),-2147483645);assert.equal(view(h,times,4).getInt32(0,true),-2);
});

test('valid body shifts elapsed history before thumbnail allocation and retains that prefix on native allocation failure',()=>{
 const f=setup(),h=f.heap,alloc=f.world.allocateNativePetConstruction,signal=Object.assign(Error('allocation failure'),{nativeCode:1});let before;
 f.world.nextUnixTime=()=>{if(f.input.position===bodyEnd()){const history=h.readPointer(f.info,0x5bb78),row=h.readPointer(h.readPointer(history,0),0),data=h.readPointer(row,8);before={data,value:view(h,data,0).getInt32(0,true)};return view(h,f.info,0x48).getInt32(0,true)+3*86400;}return Math.floor(Date.now()/1000);};
 f.world.allocateNativePetConstruction=n=>{if(n===8&&f.input.position===(bodyEnd()+15))throw signal;return alloc(n);};
 assert.throws(()=>f.read(false),error=>error===signal);assert.ok(before);assert.equal(view(h,before.data,0).getInt32(0,true),(before.value+2*86400)|0);assert.equal(f.input.position,(bodyEnd()+15));assert.equal(h.readPointer(f.info,0x1404),null);assert.equal(h.stackDiagnostics().frames,0);
});
import {createHash} from 'node:crypto';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createNativePaletteGlobals,createNativePaletteState,NATIVE_PALETTE_SOURCE} from '../../web/petz/native-palette-state.js';
function installOriginalBitmapPlatform(f){
 const platformBaseline=f.heap.diagnostics().heapAllocations;
 const h=f.heap,surface=createBrowserSurfacePlatform(h),window={},context={canvas:{width:160,height:160},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){throw Error('save loading must not publish a frame');}};
 surface.bindWindow(window,context);surface.setDesktopWindow(window);Object.assign(f.world,surface.hostServices,createNativePaletteGlobals());
 installBrowserPalettePlatform(f.world,createBrowserPalettePlatform({surface,systemColors:Array.from({length:20},(_,i)=>i*0x0a0a0a)}));
 const executable=fs.readFileSync((process.env.PETZ_GAME_DIR??(()=>{throw Error(NEEDS_GAME);})())+'/Petz 5.exe'),palette=executable.subarray(8233768,8233768+1630);assert.equal(createHash('sha256').update(palette).digest('hex'),NATIVE_PALETTE_SOURCE.bitmapSha256);
 const globals={field298:0,field38:new Uint8Array([46,0])};f.world.getShlGlobals=()=>globals;f.world.getNativeApplicationPaletteSource=(path,mode)=>{assert.equal(path,NATIVE_PALETTE_SOURCE.bitmap);assert.equal(mode,'rb');return new Uint8Array(palette);};createNativePaletteState(f.world,f.world).ensurePalette();
 const arrow={id:32512},wait={id:32514};let cursor=arrow;f.world.loadCursorA=(instance,id)=>{assert.equal(instance,null);assert.equal(id,32514);return wait;};f.world.setCursor=next=>{assert.ok(next===arrow||next===wait);const old=cursor;cursor=next;return old;};
 f.retainedPlatformAllocations=h.diagnostics().heapAllocations-platformBaseline;
 return{surface,arrow,cursor:()=>cursor};
}
test('complete lived-in cat deserialize validates both checksums and owns its actual DIB and bitmap pixels',()=>{
 const bytes=original(),f=setup(bytes),h=f.heap,{surface,arrow,cursor}=installOriginalBitmapPlatform(f);
 const platform=installReadOnlyFilePlatform(f),modified=new Uint8Array(4),path=LIVED_PATH;assert.equal(createNativePetSaveFileLoading(f.world).load(path,f.header,f.info,modified,false),true);assert.deepEqual(platform.events,['open','stat','close']);assert.equal(platform.opened.size,0);assert.equal(h.bytes(f.info,4,1)[0],0);const stat=fs.statSync(path);assert.equal(new DataView(modified.buffer).getInt32(0,true),Math.max(Math.floor(stat.mtimeMs/1000),Math.floor(stat.ctimeMs/1000)));assert.deepEqual(new Uint8Array(fs.readFileSync(path)),bytes);assert.equal(cursor(),arrow);
 const bitmap=h.readPointer(f.info,0x1404),dib=h.readPointer(bitmap,4),gdi=h.readPointer(bitmap,0);assert.ok(bitmap&&dib&&gdi);const retained=f.world.globalLock(dib);assert.deepEqual(retained,bytes.subarray((bodyEnd()+19)));f.world.globalUnlock(dib);
 const header=new DataView(bytes.buffer,bytes.byteOffset+(bodyEnd()+19)),width=header.getInt32(4,true),height=Math.abs(header.getInt32(8,true)),pixels=surface.bitmapPixels(gdi);assert.equal(pixels.length,((width*3+3)&~3)*height);assert.ok(pixels.some(v=>v!==0));assert.equal(h.stackDiagnostics().frames,0);assert.equal(h.diagnostics().globalAllocations,1);assert.equal(surface.diagnostics().ownedBitmaps,1);
 const registry=createNativePetRegistry(f.world,h.registerStaticStorage(new Uint8Array(0x1c)));registry.bind();registry.constructDescriptors();registry.constructInfos();copyNativeLoadInfoBytes(registry.appendDescriptor(),f.header,0x430);registry.assignInfo(registry.appendInfo(),f.info);assert.equal(f.world.global66aa04,1);assert.equal(f.world.global66aa14,1);assert.equal(registry.infoRows()[0].fieldc,f.info);assert.equal(f.info.field1408.field4,registry.infoRows()[0]);assert.equal(registry.descriptorRows()[0].field0,new DataView(bytes.buffer,bytes.byteOffset).getInt16(0,true));registry.destroyInfos();registry.destroyDescriptors();assert.equal(f.info.field1408.field4,f.info.field1408);
 retireRestoredInfo(f,f.info,surface);
});
import {createNativePetSaveFileLoading} from '../../web/petz/native-pet-save-file-loading.js';
function installReadOnlyFilePlatform(f,mapPath=x=>x){
 const events=[],opened=new Set();f.world.getNativeModulePathBuffer=()=>new Uint8Array(1024);f.world.getNativePetSaveFileOpenProtection=()=>420;
 f.world.constructNativePetSaveFileInput=(path,mode,protection,virtualBase)=>{assert.deepEqual([mode,protection,virtualBase],[0xa1,420,1]);const name=Buffer.from(path.subarray(0,path.indexOf(0))).toString('latin1'),fd=fs.openSync(mapPath(name),'r');opened.add(fd);events.push('open');const input=createNativePetSaveInput(new Uint8Array(fs.readFileSync(fd)));return new Proxy(input,{get(target,name){if(name==='fileDescriptor')return fd;return target[name];}});};
 f.world.destroyNativePetSaveFileInput=input=>{assert.ok(opened.delete(input.fileDescriptor));fs.closeSync(input.fileDescriptor);events.push('close');};
 f.world.nativePetSaveFstat=(fd,out)=>{assert.ok(opened.has(fd));const stat=fs.fstatSync(fd),d=new DataView(out.buffer,out.byteOffset,out.byteLength);d.setInt32(28,Math.floor(stat.mtimeMs/1000),true);d.setInt32(32,Math.floor(stat.ctimeMs/1000),true);events.push('stat');return 0;};
 return{events,opened};
}
test('file wrapper header-only read closes the real read-only handle without fstat or clearing info flag4',()=>{
 const f=setup();f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});const p=installReadOnlyFilePlatform(f);f.heap.bytes(f.info,4,1)[0]=1;const stamp=new Uint8Array(4).fill(0xa5);assert.equal(createNativePetSaveFileLoading(f.world).load(LIVED_PATH,f.header,f.info,stamp,true),true);assert.deepEqual(p.events,['open','close']);assert.deepEqual([...stamp],[165,165,165,165]);assert.equal(f.heap.bytes(f.info,4,1)[0],1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('file-open failure reports native code6 and destroys the failed stream without reading',()=>{
 const f=setup(),events=[],input={fileDescriptor:-1};f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});f.world.getNativeModulePathBuffer=()=>new Uint8Array(1024);f.world.getNativePetSaveFileOpenProtection=()=>420;f.world.constructNativePetSaveFileInput=()=>input;f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.reportNativePetSaveFileError=(...args)=>events.push(args);f.world.destroyNativePetSaveFileInput=x=>{assert.equal(x,input);events.push('destroy');};assert.equal(createNativePetSaveFileLoading(f.world).load('missing.pet',f.header,f.info,null,false),false);assert.deepEqual(events,[[6,'missing.pet',0x1597,0x1598,0x84a50000,1],'destroy']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
import {createNativePetRegistryLoading} from '../../web/petz/native-pet-registry-loading.js';
function originalRegistryScan(){
 const originalBytes=original(),f=setup(originalBytes,false),h=f.heap,{surface}=installOriginalBitmapPlatform(f),namespace='C:\\CatSnapshot',directory=namespace+'\\Adopted Petz\\';
 const shl={field38:Uint8Array.from(namespace+'\0',x=>x.charCodeAt(0)),field278:2,flag364:0};f.world.getShlGlobals=()=>shl;f.world.getShell=()=>shl;
 const file=installReadOnlyFilePlatform(f,name=>{assert.equal(name,directory+FILE);return LIVED_PATH;});
 let cwd=namespace;const text=x=>typeof x==='string'?x:String.fromCharCode(...x.subarray(0,x.indexOf(0))),write=(out,value)=>out.set(Uint8Array.from(value+'\0',x=>x.charCodeAt(0))),search={};let searchLive=false;
 f.world.getCurrentDirectoryA=(n,out)=>{write(out,cwd);return cwd.length;};f.world.setCurrentDirectoryA=path=>{const value=text(path);assert.ok(value===namespace||value===directory);cwd=value;return 1;};
 f.world.findFirstFileA=(pattern,out)=>{assert.equal(text(pattern),'*.pet');assert.equal(cwd,directory);assert.equal(searchLive,false);searchLive=true;out.fill(0);write(out.subarray(44),FILE);return search;};f.world.findNextFileA=handle=>{assert.equal(handle,search);return 0;};f.world.findClose=handle=>{assert.equal(handle,search);assert.equal(searchLive,true);searchLive=false;return 1;};
 const registry=createNativePetRegistry(f.world,h.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();
 return{originalBytes,f,h,surface,namespace,file,registry,text,cwd:()=>cwd,searchLive:()=>searchLive};
}
test('actual source scanner loads the selected lived-in cat through a read-only file namespace and owns its roster rows',()=>{
 const {originalBytes,f,h,surface,namespace,file,registry,text,cwd,searchLive}=originalRegistryScan();
 createNativePetRegistryLoading(f.world,registry).load();
 assert.equal(cwd(),namespace);assert.equal(searchLive(),false);assert.deepEqual(file.events,['open','stat','close']);assert.equal(file.opened.size,0);assert.deepEqual([f.world.global66aa04,f.world.global66aa08,f.world.global66aa14,f.world.global66aa18],[1,1,1,1]);
 const descriptor=registry.descriptorRows()[0],info=registry.infoRows()[0].fieldc;assert.equal(descriptor.field0,PET_ID);assert.equal(text(descriptor.field2),NAME);assert.equal(text(info.field5bbb4.field8),NAME);assert.equal(info.field1408.field4,registry.infoRows()[0]);assert.ok(info.field5bb88.field4===3);assert.ok(h.readPointer(info,0x1404));assert.equal(h.stackDiagnostics().frames,0);assert.deepEqual(original(),originalBytes);
 registry.destroyInfos();registry.destroyDescriptors();assert.equal(info.field1408.field4,info.field1408);retireRestoredInfo(f,info,surface);
});


test('scanner native failure retires its linked automatic reference and temporary owners without deleting restored info',()=>{
 const {f,h,surface,registry,file,cwd,namespace}=originalRegistryScan(),signal=Object.assign(Error('registry reference append fault'),{nativeCode:1});let info;
 const assign=registry.assignInfo;
 const failingRegistry={...registry,assignInfo(reference,target){info=target;return assign(reference,target);},appendInfo(){throw signal;}};
 assert.throws(()=>createNativePetRegistryLoading(f.world,failingRegistry).load(),error=>error===signal);
 assert.ok(info);assert.equal(info.field1408.field4,info.field1408);assert.equal(info.field1408.field8,info.field1408);assert.equal(registry.descriptors.field4,1);assert.equal(registry.infos.field4,0);
 assert.equal(h.stackDiagnostics().frames,0);assert.equal(file.opened.size,0);assert.deepEqual(file.events,['open','stat','close']);assert.equal(cwd(),namespace);
 const bitmap=h.readPointer(info,0x1404);assert.ok(bitmap);assert.equal(surface.diagnostics().ownedBitmaps,1);
 registry.destroyInfos();registry.destroyDescriptors();retireRestoredInfo(f,info,surface);
});

function retireRestoredInfo(f,info,surface){
 const h=f.heap,before=h.diagnostics().heapAllocations;
 assert.ok(before>1500);
 assert.ok(h.readPointer(info,0x5bb78), 'original restored history is owned');
 assert.ok(info.field5bb88.field4>0, 'original genome retains restored records');
 createNativePetzInfoDestruction(f.world).invoke(info,info.field0,0,1);
 assert.equal(h.diagnostics().heapAllocations,1+f.retainedPlatformAllocations,'only caller header and persistent palette allocations remain');
 assert.equal(h.diagnostics().globalAllocations,0);
 assert.equal(surface.diagnostics().ownedBitmaps,0);
 assert.equal(h.stackDiagnostics().frames,0);
}
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';

test('native save snapshots registered pets and synchronizes the last matching WORD identity before framing',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);f.world.getNativeNullSprite=()=>null;f.world.nextRandom=()=>0;f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;
 const pets=[0,1].map(()=>{const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0=NATIVE_PET_CONSTRUCTION_VTABLES.root;actor.execution.field3694=PET_ID;return actor;});assert.equal(f.read(false),true);f.world.global66a85c=f.world.allocateNativePetConstruction(8);pets.forEach((actor,i)=>f.heap.writePointer(f.world.global66a85c,i*4,actor));f.world.global66a860=2;
 const calls=[];f.world.invokeNativePetSaveCoordinatorVirtual=(actor,table,slot,force)=>{calls.push([actor,table,slot,force]);f.info.field48=456;};const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,1),pending=iterator.next();assert.equal(pending.done,false);assert.deepEqual(calls,[[pets[1],pets[1].execution.field0,0x910,0]]);assert.equal(f.info.field48,456);assert.deepEqual(iterator.next(true),{value:true,done:true});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);for(const actor of pets)f.world.freeNativePetConstruction(actor);f.world.freeNativePetConstruction(f.world.global66a85c);retireRestoredInfo(f,f.info,surface);
});

test('native filename coordinator waits for committed bytes and initializes only a missing QPC seed',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);f.info.field9bc=0;let sampled=0;f.world.queryPerformanceCounter=out=>{assert.equal(out.length,8);new DataView(out.buffer,out.byteOffset,8).setBigUint64(0,0x1122334487654321n,true);sampled++;return false;};
 const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),pending=iterator.next();assert.equal(pending.done,false);assert.equal(pending.value.relativePath,'\\Adopted Petz\\'+FILE);assert.equal(pending.value.name,NAME);assert.ok(pending.value.bytes.length>0x330);assert.equal(f.info.field9bc>>>0,0x87654321);assert.equal(sampled,1);assert.equal(f.heap.stackDiagnostics().frames,frames+1);
 assert.deepEqual(iterator.next(true),{value:true,done:true});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);
});

test('native save retry reframes live owners and preserves original filename while suppressing later prompts',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;f.world.global6587d0=0;let prompts=0;f.world.showNativePetSaveFailure401380=(id,name,...args)=>{assert.equal(id,0x33);assert.deepEqual(args,[0x15a0,0x1589,0x15,1]);assert.equal(name[0],NAME.charCodeAt(0));prompts++;f.info.field48=456;return 4;};
 const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),first=iterator.next().value,second=iterator.next(false).value;assert.equal(prompts,1);assert.equal(second.relativePath,first.relativePath);assert.notDeepEqual(second.bytes,first.bytes);f.world.global6587d0=1;assert.deepEqual(iterator.next(false),{value:false,done:true});assert.equal(prompts,1);assert.deepEqual(f.heap.diagnostics(),before);retireRestoredInfo(f,f.info,surface);
});

test('native write exception retires coordinator vector while a host boundary retains its prefix',()=>{
 for(const native of[true,false]){const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),error=native?{nativeCode:7}:Error('platform boundary');iterator.next();assert.throws(()=>iterator.throw(error),e=>e===error);if(native){assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);}else assert.equal(f.heap.stackDiagnostics().frames,frames+1);}
});

test('save coordinator yields genuine retry request and preserves ANSI filename bytes',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;f.world.global6587d0=0;f.heap.bytes(f.header,2,1)[0]=0x80;
 const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),write=iterator.next().value;assert.equal(write.kind,'write');assert.equal(write.name,'€'+NAME.slice(1));assert.equal(write.relativePath,'\\Adopted Petz\\€'+NAME.slice(1)+'.pet');assert.equal(write.bytes[2],0x80);
 const dialog=iterator.next(false);assert.equal(dialog.done,false);assert.equal(dialog.value.kind,'retry-dialog');assert.equal(dialog.value.functionAddress,0x401380);assert.equal(dialog.value.args[1][0],0x80);assert.deepEqual([dialog.value.args[0],...dialog.value.args.slice(2)],[0x33,0x15a0,0x1589,0x15,1]);
 f.heap.bytes(f.header,2,1)[0]=NAME.charCodeAt(0);assert.equal(dialog.value.args[1][0],0x80);assert.deepEqual(iterator.next(2),{value:false,done:true});assert.deepEqual(f.heap.diagnostics(),before);retireRestoredInfo(f,f.info,surface);
});
test('native memory framing reloads original owners with valid checksums and preserved thumbnail without changing source',()=>{const source=original(),f=setup(source),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const picture=f.heap.readPointer(f.info,0x1404),headerBefore=f.heap.bytes(f.header).slice(),frame=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(frame.success,true);assert.equal(f.heap.readPointer(f.info,0x1404),picture);assert.deepEqual(f.heap.bytes(f.header),headerBefore);assert.notEqual(frame.bytes.buffer,source.buffer);const g=setup(frame.bytes),other=installOriginalBitmapPlatform(g);assert.equal(g.read(false),true);assert.equal(g.info.field5bb88.field4,f.info.field5bb88.field4);const savedDib=f.heap.readPointer(picture,4),loadedDib=g.heap.readPointer(g.heap.readPointer(g.info,0x1404),4);assert.deepEqual(g.world.globalLock(loadedDib),f.world.globalLock(savedDib));g.world.globalUnlock(loadedDib);f.world.globalUnlock(savedDib);assert.deepEqual(g.heap.bytes(g.info,0x5bc44,64),f.heap.bytes(f.info,0x5bc44,64));assert.equal(g.input.position,frame.bytes.length);assert.deepEqual(original(),source);retireRestoredInfo(g,g.info,other.surface);retireRestoredInfo(f,f.info,surface);});
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';

function legacyFile({breed='Boxer',bitmap=true,corrupt=false,trailing=false}={}){
 const originalBytes=original(),thumbnail=bitmap?originalBytes.subarray(bodyEnd(originalBytes)+15):new Uint8Array(),bytes=new Uint8Array(0x320+0x81c4+thumbnail.length+(trailing?4:0)),d=new DataView(bytes.buffer),write=(o,s)=>bytes.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),o);
 d.setInt16(0,3000,true);write(2,PETZ2);write(0x102,breed);d.setInt32(0x310,1,true);d.setInt32(0x314,0xc22,true);d.setInt32(0x318,0x4d3,true);
 d.setInt32(0x320+4,12,true);d.setInt32(0x320+0x44,1000,true);for(let i=0;i<56;i++)bytes[0x320+0x7cdc+i]=i+17;
 d.setUint16(0x31e,bytes.subarray(0x320,0x84e4).reduce((a,b)=>(a+b)&65535,0),true);d.setUint16(0x31c,bytes.subarray(0,0x320).reduce((a,b)=>(a+b)&65535,0),true);bytes.set(thumbnail,0x320+0x81c4);if(trailing)bytes.set([77,88,99,111],bytes.length-4);if(corrupt)bytes[0x320+4]^=1;return bytes;
}
function setupLegacy(options={}){
 const bytes=legacyFile(options),f=setup(bytes),platform=installOriginalBitmapPlatform(f),h=f.heap,random=new NativeRandom(123),events=[],write=(b,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));
 Object.assign(f.world,createBrowserUuidPlatform().hostServices);f.world.global6656b0=h.registerStaticStorage(new Uint8Array(16));f.world.nextRandom=()=>{events.push('rand');return random.next();};
 const shell=f.world.getShlGlobals();shell.field240=Uint8Array.from('Legacy Adopter\0',c=>c.charCodeAt(0));f.world.getShlGlobals=()=>shell;f.world.stricmp=(a,b)=>Buffer.from(a.subarray(0,a.indexOf(0))).toString('latin1').toLowerCase().localeCompare(Buffer.from(b.subarray(0,b.indexOf(0))).toString('latin1').toLowerCase());
 const catalog=h.registerStaticStorage(new Uint8Array(0x430));write(catalog.subarray(0x102),options.installed??'Bulldog');write(catalog.subarray(0x202),'\\Resource\\Dogz\\Bulldog.dog');write(catalog.subarray(0x330),'Bulldog');const d=new DataView(catalog.buffer);d.setInt32(0x308,1000,true);d.setInt32(0x30c,77,true);d.setInt32(0x314,0x101,true);f.world.global66a598=catalog;f.world.global66a59c=1;
 const read=f.world.readNativePetSaveStream;f.world.readNativePetSaveStream=(input,out,n)=>{events.push(['read',input.position,n]);read(input,out,n);};f.world.nextUnixTime=()=>{events.push('time');return 1000+3*86400;};
 const retire=()=>{createNativePetzInfoDestruction(f.world).invoke(f.info,f.info.field0,0,1);assert.equal(h.diagnostics().heapAllocations,1+f.retainedPlatformAllocations);assert.equal(h.diagnostics().globalAllocations,0);assert.equal(platform.surface.diagnostics().ownedBitmaps,0);assert.equal(h.stackDiagnostics().frames,0);};
 return{...f,...platform,events,bytes,catalog,random,retire};
}
const ansi=bytes=>Buffer.from(bytes.subarray(0,bytes.indexOf(0))).toString('latin1');
test('legacy whole file maps installed breed, creates native ancestry and pending appearance, and owns the original DIB without a15-byte marker',()=>{
 const f=setupLegacy(),before=f.bytes.slice();assert.equal(f.read(false),true);assert.equal(f.input.position,f.bytes.length);assert.equal(f.input.failed,false);assert.deepEqual([...f.mismatch,...f.missing],[0,0]);assert.equal(f.info.field8,12);
 assert.equal(ansi(f.header.subarray(0x102)),'Bulldog');assert.equal(ansi(f.header.subarray(0x202)),'\\Resource\\Dogz\\Bulldog.dog');assert.equal(view(f.heap,f.header,0x308).getInt32(0,true),1000);assert.equal(view(f.heap,f.header,0x30c).getInt32(0,true),77);assert.equal(view(f.heap,f.header,0x314).getInt32(0,true),0xd01);
 const ancestry=f.info.field5bbb4;assert.equal(ansi(ancestry.field8),PETZ2);assert.equal(ansi(ancestry.fieldc),'Bulldog');assert.equal(ansi(ancestry.field10),'Legacy Adopter');assert.equal(ancestry.flag30,1);assert.equal(ancestry.flag31,f.info.flag5bbb0);assert.deepEqual(ancestry.field1c,f.header.subarray(0x320,0x330));assert.ok(ancestry.field1c.some(v=>v!==0));
 assert.deepEqual(f.heap.bytes(f.info.field5bc84),f.bytes.subarray(0x320+0x7cdc,0x320+0x7d14));assert.equal(ansi(f.info.field5bbb8.field4),'Legacy Adopter');assert.equal(f.events.filter(x=>x==='time').length,208);assert.equal(f.events.filter(x=>x==='rand').length,2);
 const reads=f.events.filter(Array.isArray);assert.deepEqual(reads.slice(0,3),[['read',0,0x320],['read',0x320,0x81c4],['read',0x84e4,4]]);assert.ok(!reads.some(x=>x[2]===15));
 const bitmap=f.heap.readPointer(f.info,0x1404),dib=f.heap.readPointer(bitmap,4);assert.deepEqual(f.world.globalLock(dib),f.bytes.subarray(0x84e8));f.world.globalUnlock(dib);assert.deepEqual(f.bytes,before);f.retire();
});
test('legacy missing bitmap is accepted by the original outer branch after thumbnail cleanup',()=>{
 const f=setupLegacy({bitmap:false});assert.equal(f.read(false),true);assert.equal(f.input.failed,true);assert.equal(f.input.position,0x84e4);assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.ok(f.info.field5bc84);assert.ok(f.info.field5bbb4);assert.deepEqual(f.events.filter(Array.isArray).at(-1),['read',0x84e4,4]);f.retire();
});
test('legacy native load preserves all260 resource-path bytes and leaves trailing file bytes unread',()=>{
 const f=setupLegacy({trailing:true}),path='X'.repeat(259);f.catalog.fill(88,0x202,0x305);f.catalog[0x305]=0;assert.equal(f.read(false),true);assert.equal(ansi(f.header.subarray(0x202)),path);assert.equal(f.input.position,f.bytes.length-4);assert.deepEqual(f.input.copyRemaining(),Uint8Array.from([77,88,99,111]));f.retire();
});
test('legacy missing exact catalog breed and corrupt payload reject before ancestry/bitmap while retaining the reached prefix',()=>{
 for(const options of[{installed:'bulldog'},{corrupt:true}]){const f=setupLegacy(options);assert.equal(f.read(false),false);assert.equal(f.info.field5bbb4,null);assert.equal(f.info.field5bc84,null);assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.events.filter(x=>x==='rand').length,0);assert.equal(f.events.filter(x=>x==='time').length,options.corrupt?208:1);assert.equal(f.missing[0],options.corrupt?0:1);assert.equal(f.input.position,options.corrupt?0x84e4:0x320);assert.equal(ansi(f.header.subarray(0x102)),'Bulldog');f.retire();}
});
test('legacy native ancestry setter failure retains unpublished ancestry and completed converter owners',()=>{
 const f=setupLegacy({bitmap:false}),allocate=f.world.allocateNativePetConstruction,error={nativeCode:17};let ancestry;
 f.world.allocateNativePetConstruction=n=>{if(n===7)throw error;const raw=allocate(n);if(n===52)ancestry=raw;return raw;};assert.throws(()=>f.read(false),e=>e===error);assert.ok(ancestry);assert.equal(f.info.field5bbb4,null);assert.ok(f.info.field5bc84);assert.ok(f.info.field5bbb8);assert.deepEqual(f.heap.bytes(ancestry,28,16),f.header.subarray(0x320,0x330));assert.equal(f.input.position,0x84e4);assert.equal(f.heap.stackDiagnostics().frames,0);
 // Original state4 ended before SetName: the unpublished ancestry survives.
 f.world.freeNativePetConstruction(ancestry);f.retire();
});
test('memory framing preserves native Genome, learned attitudes, relationships and identity in independently restored owners',()=>{const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const now=f.info.field48;f.world.nextUnixTime=()=>now;const frame=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(frame.success,true);const g=setup(frame.bytes),other=installOriginalBitmapPlatform(g);g.world.nextUnixTime=()=>now;assert.equal(g.read(false),true);for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const first=f.heap.readPointer(f.info,offset),second=g.heap.readPointer(g.info,offset);assert.notEqual(first,second);const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(f.world)[method](first,a);createNativePetSaveWriting(g.world)[method](second,b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method+' '+offset.toString(16));}retireRestoredInfo(g,g.info,other.surface);retireRestoredInfo(f,f.info,surface);});
test('memory framing native serialization failure restores thumbnail and automatic storage',()=>{const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const picture=f.heap.readPointer(f.info,0x1404),before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,error={nativeCode:7};f.world.writeNativePetSaveStream=()=>{assert.equal(f.heap.readPointer(f.info,0x1404),null);throw error;};assert.throws(()=>createNativePetSaveFraming(f.world).frame(f.header,f.info),x=>x===error);assert.equal(f.heap.readPointer(f.info,0x1404),picture);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);});


// Version2 omits the child-count DWORD,64-byte appearance tail and final
//196-byte LnZ descriptor row. The native
// loader validates by reserializing the restored object with CURRENT StreamOut.
async function version2File(pregnant){
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);
 const h=f.heap,info=f.info;h.bytes(info,0x5bc44,64).fill(0);
 if(pregnant){
  const {createNativeGenomeCopy}=await import('../../web/petz/native-genome-copy.js'),{createNativeLnzObjectConstruction}=await import('../../web/petz/native-lnz-object-construction.js'),{createNativeLnzObjectCopy}=await import('../../web/petz/native-lnz-object-copy.js'),{createNativeAncestryCopy}=await import('../../web/petz/native-ancestry-copy.js');
  info.field5bb90=createNativeGenomeCopy(f.world).construct(f.world.allocateNativePetConstruction(24),info.field5bb88);
  const unborn=createNativeLnzObjectConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x5a764));createNativeLnzObjectCopy(f.world).assign(unborn,info.field1414);info.field5bba0=unborn;
  info.field5bb94=createNativeAncestryCopy(f.world).clone(info.field5bbb4);info.field5bb8c=1;
 }
 for(const owner of[info.field1414,...(pregnant?[info.field5bba0]:[])])h.bytes(owner.field5a760,0xd04,0xc4).fill(0);
 const normalized=createNativePetSaveOutput(),legacy=createNativePetSaveOutput(),write=f.world.writeNativePetSaveStream,put=f.world.putNativePetSaveCharacter,omitted=[];
 const ranges=[[0x5bb8c,4],[0x5bc44,40],[0x5bc6c,24]].map(([offset,size])=>({offset,size,bytes:h.bytes(info,offset,size)}));
 f.world.writeNativePetSaveStream=(out,bytes,size)=>{write(out,bytes,size);if(out!==normalized)return;const match=ranges.find(r=>r.bytes.buffer===bytes.buffer&&r.bytes.byteOffset===bytes.byteOffset&&r.size===size);if(match)omitted.push(match.offset);else write(legacy,bytes,size===0xdc8?0xd04:size);};
 f.world.putNativePetSaveCharacter=(out,byte)=>{put(out,byte);if(out===normalized)put(legacy,byte);};
 const picture=h.readPointer(info,0x1404);h.writePointer(info,0x1404,null);createNativePetzInfoWriting(f.world).write(info,normalized);h.writePointer(info,0x1404,picture);f.world.writeNativePetSaveStream=write;f.world.putNativePetSaveCharacter=put;
 assert.deepEqual(omitted,[0x5bb8c,0x5bc44,0x5bc6c]);assert.equal(normalized.copyBytes().length-legacy.copyBytes().length,68+196*(pregnant?2:1));
 assert.equal(normalized.checksum,(legacy.checksum+Number(pregnant))&65535);
 const header=h.bytes(f.header,0,0x330).slice(),d=new DataView(header.buffer);d.setUint32(0x318,0xacb0002,true);d.setUint16(0x31e,normalized.checksum,true);d.setUint16(0x31c,0,true);d.setUint16(0x31c,header.reduce((sum,b)=>(sum+b)&65535,0),true);
 const bytes=new Uint8Array(Buffer.concat([header,legacy.copyBytes(),original().subarray(bodyEnd())]));
 const result={bytes,bodyEnd:0x330+legacy.copyBytes().length,rawChecksum:legacy.checksum,normalizedChecksum:normalized.checksum,now:info.field48,guid:h.bytes(info.field5bbb4,0x1c,16).slice()};
 retireRestoredInfo(f,info,surface);return result;
}

test('version2 old-layout files validate normalized native checksums, retain pregnancy and upgrade through current framing',async()=>{
 for(const pregnant of[false,true]){
  const source=original(),legacy=await version2File(pregnant),f=setup(legacy.bytes),{surface}=installOriginalBitmapPlatform(f);f.world.nextUnixTime=()=>legacy.now;
  assert.equal(f.read(false),true);assert.equal(f.world.global66aa28,0xacb0002);assert.equal(f.input.position,legacy.bytes.length);assert.equal(f.info.field5bb8c,Number(pregnant));assert.equal(Boolean(f.info.field5bb90),pregnant);assert.deepEqual(f.heap.bytes(f.info,0x5bc44,64),new Uint8Array(64));assert.deepEqual(f.heap.bytes(f.info.field5bbb4,0x1c,16),legacy.guid);
  if(pregnant){assert.ok(f.info.field5bba0);assert.ok(f.info.field5bb94);assert.equal(f.info.field5bc10,null);}
  const framed=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(framed.success,true);assert.equal(new DataView(framed.bytes.buffer,framed.bytes.byteOffset).getUint32(0x318,true),0xacb0003);
  const g=setup(framed.bytes),other=installOriginalBitmapPlatform(g);g.world.nextUnixTime=()=>legacy.now;assert.equal(g.read(false),true);assert.equal(g.input.position,framed.bytes.length);assert.equal(g.info.field5bb8c,Number(pregnant));assert.deepEqual(g.heap.bytes(g.info.field5bbb4,0x1c,16),legacy.guid);
  retireRestoredInfo(g,g.info,other.surface);retireRestoredInfo(f,f.info,surface);assert.deepEqual(original(),source);
 }
});

test('version2 rejects a raw-stream checksum when normalized pregnancy count changes the checksum',async()=>{
 const legacy=await version2File(true);assert.notEqual(legacy.rawChecksum,legacy.normalizedChecksum);
 const bytes=legacy.bytes.slice(),d=new DataView(bytes.buffer);d.setUint16(0x31e,legacy.rawChecksum,true);d.setUint16(0x31c,0,true);d.setUint16(0x31c,bytes.subarray(0,0x330).reduce((sum,b)=>(sum+b)&65535,0),true);
 const f=setup(bytes),{surface}=installOriginalBitmapPlatform(f);f.world.nextUnixTime=()=>legacy.now;assert.equal(f.read(false),false);assert.equal(f.input.position,legacy.bodyEnd);assert.equal(f.info.field5bb8c,1);assert.ok(f.info.field5bb90);assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.calls.at(-1),'shell');assert.equal(f.heap.stackDiagnostics().frames,0);retireRestoredInfo(f,f.info,surface);
});


async function missingBreedLoader({exists=true,screensaver=0,shutoff=1,open=true}={}){
 const f=setupLegacy({installed:'Unavailable'}),events=[],shell=f.world.getShlGlobals();shell.field38=Uint8Array.from('C:\\Snapshot\0',c=>c.charCodeAt(0));Object.assign(shell,{flag2b:0,field550:0,field540:{window:true},field518:{module:true}});
 const {nativePlainHeapRecord}=await import('../../web/petz/native-actor-storage.js'),{initializeNativeErrorMessageGlobals}=await import('../../web/petz/native-error-message.js');
 const options=nativePlainHeapRecord(f.heap,f.heap.registerStaticStorage(new Uint8Array(0x200)),0,0x200);options.flag10=1;f.heap.bytes(options,0x173,1)[0]=shutoff;
 const ssv={flag10:screensaver},input=Object.create(f.input);Object.defineProperty(input,'fileDescriptor',{value:open?7:-1});let closed=false,destroyed=false;
 Object.assign(f.world,{getNativeModulePathBuffer:()=>new Uint8Array(1024),getNativePetSaveFileOpenProtection:()=>420,getNativeApplicationGlobals:()=>options,getNativeShellGlobalStorage:()=>({global668a84:ssv}),getNativeRuntimeMemory:()=>f.heap,
  getNativeAdoptedFileMoveStackBytes:n=>new Uint8Array(n),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),
  constructNativePetSaveFileInput:(path,mode,protection,vb)=>{events.push(['open',ansi(path),mode,protection,vb]);return input;},
  closeNativePetSaveFileInput:owner=>{assert.equal(owner,input);assert.equal(closed,false);closed=true;events.push('close');},
  destroyNativePetSaveFileInput:owner=>{assert.equal(owner,input);assert.equal(destroyed,false);destroyed=true;closed=true;events.push('destroy');},
  createDirectoryA:(path,security)=>{assert.equal(closed,true);assert.equal(security,null);events.push(['directory',ansi(path)]);return 1;},
  statNativeFileMode:(path,out)=>{events.push(['stat',ansi(path)]);new DataView(out.buffer,out.byteOffset,out.byteLength).setUint16(6,0x8000,true);return exists?0:-1;},
  deleteNativePetFileTask:function*(path){events.push(['delete',ansi(path)]);return yield{kind:'file-delete',path:ansi(path)};},
  moveNativePetFileTask:function*(source,destination){events.push(['move',ansi(source),ansi(destination)]);return yield{kind:'file-move',source:ansi(source),destination:ansi(destination)};},
  loadStringA:(_module,id,out)=>{events.push(['string',id]);const value=id===0x15b2?'Missing breed: ':id===0x1623?'Please install the breed (%s).':id===0x1588?'Petz warning':'Petz error';out.set(Uint8Array.from(value+'\0',c=>c.charCodeAt(0)));return value.length;},
 });
 initializeNativeErrorMessageGlobals(f.world,f.heap);f.world.global6587d0=0;
 const api=createNativePetSaveFileLoading(f.world),args=['\\Adopted Petz\\'+PETZ2+'.pet',f.header,f.info,null,false];
 return{...f,events,shell,options,ssv,api,args,closed:()=>closed,destroyed:()=>destroyed};
}

test('missing-breed loader retains its closed stream and exact native path buffers through durable delete, move and warning',async()=>{
 for(const result of[0,1]){
  const f=await missingBreedLoader(),task=f.api.loadTask(...f.args);assert.deepEqual(task.next().value,{kind:'file-delete',path:'C:\\Snapshot\\Petz Missing Breedz\\'+PETZ2+'.pet'});assert.equal(f.closed(),true);assert.equal(f.destroyed(),false);assert.equal(f.heap.stackDiagnostics().frames,1);
  assert.deepEqual(task.next(result).value,{kind:'file-move',source:'C:\\Snapshot\\Adopted Petz\\'+PETZ2+'.pet',destination:'C:\\Snapshot\\Petz Missing Breedz\\'+PETZ2+'.pet'});
  const dialog=task.next(result);assert.equal(dialog.done,false);assert.equal(dialog.value.kind,'dialog');assert.equal(dialog.value.id,0xb0);assert.equal(f.world.global6696c0,0x44);assert.equal(f.shell.field550,1);assert.equal(f.destroyed(),false);assert.equal(f.heap.stackDiagnostics().frames,1);
  assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.destroyed(),true);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='open').length,1);assert.deepEqual(f.events.filter(x=>typeof x==='string'),['close','destroy']);f.retire();
 }
});

test('missing-breed loader preserves shutoff/screensaver gates and reloads screensaver after the move',async()=>{
 for(const suppress of['shutoff','screensaver']){
  const f=await missingBreedLoader({exists:false,shutoff:suppress==='shutoff'?0:1}),task=f.api.loadTask(...f.args);assert.equal(task.next().value.kind,'file-move');if(suppress==='screensaver')f.ssv.flag10=1;
  assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]==='delete'),false);assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]==='string'),false);assert.equal(f.destroyed(),true);f.retire();
 }
});

test('missing-breed suspended native failure closes the stream owner once and unwinds its automatic frame',async()=>{
 const f=await missingBreedLoader(),task=f.api.loadTask(...f.args),error={nativeCode:7};assert.equal(task.next().value.kind,'file-delete');assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.destroyed(),true);assert.deepEqual(f.events.filter(x=>typeof x==='string'),['close','destroy']);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});

test('file-open diagnostic uses SSv suppression and yields the existing native ErrorMessage before destroying input',async()=>{
 const f=await missingBreedLoader({open:false}),task=f.api.loadTask(...f.args),first=task.next();assert.equal(first.value.kind,'message-box');assert.equal(f.world.global6696c0,6);assert.equal(f.destroyed(),false);assert.equal(f.heap.stackDiagnostics().frames,3);assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.destroyed(),true);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
 const g=await missingBreedLoader({open:false,screensaver:1});assert.equal(g.api.load(...g.args),false);assert.equal(g.events.some(x=>Array.isArray(x)&&x[0]==='string'),false);g.retire();
});

test('synchronous quarantine boundary exposes one resumable loader without reopening or repeating delete',async()=>{
 const {claimNativeTaskContinuation}=await import('../../web/petz/native-runtime-continuation.js'),f=await missingBreedLoader({shutoff:0});let request;
 assert.throws(()=>f.api.load(...f.args),e=>{request=e.continuation;return Boolean(request);});const task=claimNativeTaskContinuation(request);assert.equal(task.next().value.kind,'file-delete');assert.equal(task.next(1).value.kind,'file-move');assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='open').length,1);assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='delete').length,1);f.retire();
});
