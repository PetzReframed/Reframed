import {createNativePetzInfoDestruction} from '../web/native-petz-info-destruction.js';
import {createNativePetRegistry} from '../web/native-pet-registry.js';
import {copyNativeLoadInfoBytes} from '../web/native-breed-load-info.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {constructNativePetzInfo} from '../web/native-petz-info-construction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../web/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../web/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../web/native-lnz-save-stream-platform.js';
import {createNativePetSaveDeserialization} from '../web/native-pet-save-deserialization.js';
const original=()=>new Uint8Array(fs.readFileSync((process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Adopted Petz/Pouncer.pet'));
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
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../web/browser-palette-platform.js';
import {createNativePaletteGlobals,createNativePaletteState,NATIVE_PALETTE_SOURCE} from '../web/native-palette-state.js';
function installOriginalBitmapPlatform(f){
 const platformBaseline=f.heap.diagnostics().heapAllocations;
 const h=f.heap,surface=createBrowserSurfacePlatform(h),window={},context={canvas:{width:160,height:160},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){throw Error('save loading must not publish a frame');}};
 surface.bindWindow(window,context);surface.setDesktopWindow(window);Object.assign(f.world,surface.hostServices,createNativePaletteGlobals());
 installBrowserPalettePlatform(f.world,createBrowserPalettePlatform({surface,systemColors:Array.from({length:20},(_,i)=>i*0x0a0a0a)}));
 const executable=fs.readFileSync((process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Petz 5.exe'),palette=executable.subarray(8233768,8233768+1630);assert.equal(createHash('sha256').update(palette).digest('hex'),NATIVE_PALETTE_SOURCE.bitmapSha256);
 const globals={field298:0,field38:new Uint8Array([46,0])};f.world.getShlGlobals=()=>globals;f.world.getNativeApplicationPaletteSource=(path,mode)=>{assert.equal(path,NATIVE_PALETTE_SOURCE.bitmap);assert.equal(mode,'rb');return new Uint8Array(palette);};createNativePaletteState(f.world,f.world).ensurePalette();
 const arrow={id:32512},wait={id:32514};let cursor=arrow;f.world.loadCursorA=(instance,id)=>{assert.equal(instance,null);assert.equal(id,32514);return wait;};f.world.setCursor=next=>{assert.ok(next===arrow||next===wait);const old=cursor;cursor=next;return old;};
 f.retainedPlatformAllocations=h.diagnostics().heapAllocations-platformBaseline;
 return{surface,arrow,cursor:()=>cursor};
}
test('complete original Pouncer deserialize validates both checksums and owns its actual DIB and bitmap pixels',()=>{
 const bytes=original(),f=setup(bytes),h=f.heap,{surface,arrow,cursor}=installOriginalBitmapPlatform(f);
 const platform=installReadOnlyFilePlatform(f),modified=new Uint8Array(4),path=(process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Adopted Petz/Pouncer.pet';assert.equal(createNativePetSaveFileLoading(f.world).load(path,f.header,f.info,modified,false),true);assert.deepEqual(platform.events,['open','stat','close']);assert.equal(platform.opened.size,0);assert.equal(h.bytes(f.info,4,1)[0],0);const stat=fs.statSync(path);assert.equal(new DataView(modified.buffer).getInt32(0,true),Math.max(Math.floor(stat.mtimeMs/1000),Math.floor(stat.ctimeMs/1000)));assert.deepEqual(new Uint8Array(fs.readFileSync(path)),bytes);assert.equal(cursor(),arrow);
 const bitmap=h.readPointer(f.info,0x1404),dib=h.readPointer(bitmap,4),gdi=h.readPointer(bitmap,0);assert.ok(bitmap&&dib&&gdi);const retained=f.world.globalLock(dib);assert.deepEqual(retained,bytes.subarray((bodyEnd()+19)));f.world.globalUnlock(dib);
 const header=new DataView(bytes.buffer,bytes.byteOffset+(bodyEnd()+19)),width=header.getInt32(4,true),height=Math.abs(header.getInt32(8,true)),pixels=surface.bitmapPixels(gdi);assert.equal(pixels.length,((width*3+3)&~3)*height);assert.ok(pixels.some(v=>v!==0));assert.equal(h.stackDiagnostics().frames,0);assert.equal(h.diagnostics().globalAllocations,1);assert.equal(surface.diagnostics().ownedBitmaps,1);
 const registry=createNativePetRegistry(f.world,h.registerStaticStorage(new Uint8Array(0x1c)));registry.bind();registry.constructDescriptors();registry.constructInfos();copyNativeLoadInfoBytes(registry.appendDescriptor(),f.header,0x430);registry.assignInfo(registry.appendInfo(),f.info);assert.equal(f.world.global66aa04,1);assert.equal(f.world.global66aa14,1);assert.equal(registry.infoRows()[0].fieldc,f.info);assert.equal(f.info.field1408.field4,registry.infoRows()[0]);assert.equal(registry.descriptorRows()[0].field0,new DataView(bytes.buffer,bytes.byteOffset).getInt16(0,true));registry.destroyInfos();registry.destroyDescriptors();assert.equal(f.info.field1408.field4,f.info.field1408);
 retireRestoredInfo(f,f.info,surface);
});
import {createNativePetSaveFileLoading} from '../web/native-pet-save-file-loading.js';
function installReadOnlyFilePlatform(f,mapPath=x=>x){
 const events=[],opened=new Set();f.world.getNativeModulePathBuffer=()=>new Uint8Array(1024);f.world.getNativePetSaveFileOpenProtection=()=>420;
 f.world.constructNativePetSaveFileInput=(path,mode,protection,virtualBase)=>{assert.deepEqual([mode,protection,virtualBase],[0xa1,420,1]);const name=Buffer.from(path.subarray(0,path.indexOf(0))).toString('latin1'),fd=fs.openSync(mapPath(name),'r');opened.add(fd);events.push('open');const input=createNativePetSaveInput(new Uint8Array(fs.readFileSync(fd)));return new Proxy(input,{get(target,name){if(name==='fileDescriptor')return fd;return target[name];}});};
 f.world.destroyNativePetSaveFileInput=input=>{assert.ok(opened.delete(input.fileDescriptor));fs.closeSync(input.fileDescriptor);events.push('close');};
 f.world.nativePetSaveFstat=(fd,out)=>{assert.ok(opened.has(fd));const stat=fs.fstatSync(fd),d=new DataView(out.buffer,out.byteOffset,out.byteLength);d.setInt32(28,Math.floor(stat.mtimeMs/1000),true);d.setInt32(32,Math.floor(stat.ctimeMs/1000),true);events.push('stat');return 0;};
 return{events,opened};
}
test('file wrapper header-only read closes the real read-only handle without fstat or clearing info flag4',()=>{
 const f=setup();f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});const p=installReadOnlyFilePlatform(f);f.heap.bytes(f.info,4,1)[0]=1;const stamp=new Uint8Array(4).fill(0xa5);assert.equal(createNativePetSaveFileLoading(f.world).load((process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Adopted Petz/Pouncer.pet',f.header,f.info,stamp,true),true);assert.deepEqual(p.events,['open','close']);assert.deepEqual([...stamp],[165,165,165,165]);assert.equal(f.heap.bytes(f.info,4,1)[0],1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('file-open failure reports native code6 and destroys the failed stream without reading',()=>{
 const f=setup(),events=[],input={fileDescriptor:-1};f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});f.world.getNativeModulePathBuffer=()=>new Uint8Array(1024);f.world.getNativePetSaveFileOpenProtection=()=>420;f.world.constructNativePetSaveFileInput=()=>input;f.world.getNativeApplicationGlobals=()=>({flag10:0});f.world.reportNativePetSaveFileError=(...args)=>events.push(args);f.world.destroyNativePetSaveFileInput=x=>{assert.equal(x,input);events.push('destroy');};assert.equal(createNativePetSaveFileLoading(f.world).load('missing.pet',f.header,f.info,null,false),false);assert.deepEqual(events,[[6,'missing.pet',0x1597,0x1598,0x84a50000,1],'destroy']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
import {createNativePetRegistryLoading} from '../web/native-pet-registry-loading.js';
function originalRegistryScan(){
 const originalBytes=original(),f=setup(originalBytes,false),h=f.heap,{surface}=installOriginalBitmapPlatform(f),namespace='C:\\PouncerSnapshot',directory=namespace+'\\Adopted Petz\\';
 const shl={field38:Uint8Array.from(namespace+'\0',x=>x.charCodeAt(0)),field278:2,flag364:0};f.world.getShlGlobals=()=>shl;f.world.getShell=()=>shl;
 const file=installReadOnlyFilePlatform(f,name=>{assert.equal(name,directory+'Pouncer.pet');return(process.env.PETZ_GAME_DIR??'D:/Others/Petz 5')+'/Adopted Petz/Pouncer.pet';});
 let cwd=namespace;const text=x=>typeof x==='string'?x:String.fromCharCode(...x.subarray(0,x.indexOf(0))),write=(out,value)=>out.set(Uint8Array.from(value+'\0',x=>x.charCodeAt(0))),search={};let searchLive=false;
 f.world.getCurrentDirectoryA=(n,out)=>{write(out,cwd);return cwd.length;};f.world.setCurrentDirectoryA=path=>{const value=text(path);assert.ok(value===namespace||value===directory);cwd=value;return 1;};
 f.world.findFirstFileA=(pattern,out)=>{assert.equal(text(pattern),'*.pet');assert.equal(cwd,directory);assert.equal(searchLive,false);searchLive=true;out.fill(0);write(out.subarray(44),'Pouncer.pet');return search;};f.world.findNextFileA=handle=>{assert.equal(handle,search);return 0;};f.world.findClose=handle=>{assert.equal(handle,search);assert.equal(searchLive,true);searchLive=false;return 1;};
 const registry=createNativePetRegistry(f.world,h.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();
 return{originalBytes,f,h,surface,namespace,file,registry,text,cwd:()=>cwd,searchLive:()=>searchLive};
}
test('actual source scanner loads selected original Pouncer through a read-only file namespace and owns its roster rows',()=>{
 const {originalBytes,f,h,surface,namespace,file,registry,text,cwd,searchLive}=originalRegistryScan();
 createNativePetRegistryLoading(f.world,registry).load();
 assert.equal(cwd(),namespace);assert.equal(searchLive(),false);assert.deepEqual(file.events,['open','stat','close']);assert.equal(file.opened.size,0);assert.deepEqual([f.world.global66aa04,f.world.global66aa08,f.world.global66aa14,f.world.global66aa18],[1,1,1,1]);
 const descriptor=registry.descriptorRows()[0],info=registry.infoRows()[0].fieldc;assert.equal(descriptor.field0,3004);assert.equal(text(descriptor.field2),'Pouncer');assert.equal(text(info.field5bbb4.field8),'Pouncer');assert.equal(info.field1408.field4,registry.infoRows()[0]);assert.ok(info.field5bb88.field4===3);assert.ok(h.readPointer(info,0x1404));assert.equal(h.stackDiagnostics().frames,0);assert.deepEqual(original(),originalBytes);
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
import {createNativePetSaveFraming} from '../web/native-pet-save-framing.js';
import {createNativePetSaveCoordinator} from '../web/native-pet-save-coordinator.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../web/native-pet-construction.js';

test('native save snapshots registered pets and synchronizes the last matching WORD identity before framing',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);f.world.getNativeNullSprite=()=>null;f.world.nextRandom=()=>0;f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;
 const pets=[0,1].map(()=>{const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0=NATIVE_PET_CONSTRUCTION_VTABLES.root;actor.execution.field3694=3004;return actor;});assert.equal(f.read(false),true);f.world.global66a85c=f.world.allocateNativePetConstruction(8);pets.forEach((actor,i)=>f.heap.writePointer(f.world.global66a85c,i*4,actor));f.world.global66a860=2;
 const calls=[];f.world.invokeNativePetSaveCoordinatorVirtual=(actor,table,slot,force)=>{calls.push([actor,table,slot,force]);f.info.field48=456;};const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,1),pending=iterator.next();assert.equal(pending.done,false);assert.deepEqual(calls,[[pets[1],pets[1].execution.field0,0x910,0]]);assert.equal(f.info.field48,456);assert.deepEqual(iterator.next(true),{value:true,done:true});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);for(const actor of pets)f.world.freeNativePetConstruction(actor);f.world.freeNativePetConstruction(f.world.global66a85c);retireRestoredInfo(f,f.info,surface);
});

test('native filename coordinator waits for committed bytes and initializes only a missing QPC seed',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);f.info.field9bc=0;let sampled=0;f.world.queryPerformanceCounter=out=>{assert.equal(out.length,8);new DataView(out.buffer,out.byteOffset,8).setBigUint64(0,0x1122334487654321n,true);sampled++;return false;};
 const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),pending=iterator.next();assert.equal(pending.done,false);assert.equal(pending.value.relativePath,'\\Adopted Petz\\Pouncer.pet');assert.equal(pending.value.name,'Pouncer');assert.ok(pending.value.bytes.length>0x330);assert.equal(f.info.field9bc>>>0,0x87654321);assert.equal(sampled,1);assert.equal(f.heap.stackDiagnostics().frames,frames+1);
 assert.deepEqual(iterator.next(true),{value:true,done:true});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);
});

test('native save retry reframes live owners and preserves original filename while suppressing later prompts',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;f.world.global6587d0=0;let prompts=0;f.world.showNativePetSaveFailure401380=(id,name,...args)=>{assert.equal(id,0x33);assert.deepEqual(args,[0x15a0,0x1589,0x15,1]);assert.equal(name[0],80);prompts++;f.info.field48=456;return 4;};
 const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),first=iterator.next().value,second=iterator.next(false).value;assert.equal(prompts,1);assert.equal(second.relativePath,first.relativePath);assert.notDeepEqual(second.bytes,first.bytes);f.world.global6587d0=1;assert.deepEqual(iterator.next(false),{value:false,done:true});assert.equal(prompts,1);assert.deepEqual(f.heap.diagnostics(),before);retireRestoredInfo(f,f.info,surface);
});

test('native write exception retires coordinator vector while a host boundary retains its prefix',()=>{
 for(const native of[true,false]){const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),error=native?{nativeCode:7}:Error('platform boundary');iterator.next();assert.throws(()=>iterator.throw(error),e=>e===error);if(native){assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);}else assert.equal(f.heap.stackDiagnostics().frames,frames+1);}
});

test('save coordinator yields genuine retry request and preserves ANSI filename bytes',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;f.world.global6587d0=0;f.heap.bytes(f.header,2,1)[0]=0x80;
 const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),write=iterator.next().value;assert.equal(write.kind,'write');assert.equal(write.name,'€ouncer');assert.equal(write.relativePath,'\\Adopted Petz\\€ouncer.pet');assert.equal(write.bytes[2],0x80);
 const dialog=iterator.next(false);assert.equal(dialog.done,false);assert.equal(dialog.value.kind,'retry-dialog');assert.equal(dialog.value.functionAddress,0x401380);assert.equal(dialog.value.args[1][0],0x80);assert.deepEqual([dialog.value.args[0],...dialog.value.args.slice(2)],[0x33,0x15a0,0x1589,0x15,1]);
 f.heap.bytes(f.header,2,1)[0]=80;assert.equal(dialog.value.args[1][0],0x80);assert.deepEqual(iterator.next(2),{value:false,done:true});assert.deepEqual(f.heap.diagnostics(),before);retireRestoredInfo(f,f.info,surface);
});
test('native memory framing reloads original owners with valid checksums and preserved thumbnail without changing source',()=>{const source=original(),f=setup(source),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const picture=f.heap.readPointer(f.info,0x1404),headerBefore=f.heap.bytes(f.header).slice(),frame=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(frame.success,true);assert.equal(f.heap.readPointer(f.info,0x1404),picture);assert.deepEqual(f.heap.bytes(f.header),headerBefore);assert.notEqual(frame.bytes.buffer,source.buffer);const g=setup(frame.bytes),other=installOriginalBitmapPlatform(g);assert.equal(g.read(false),true);assert.equal(g.info.field5bb88.field4,f.info.field5bb88.field4);const savedDib=f.heap.readPointer(picture,4),loadedDib=g.heap.readPointer(g.heap.readPointer(g.info,0x1404),4);assert.deepEqual(g.world.globalLock(loadedDib),f.world.globalLock(savedDib));g.world.globalUnlock(loadedDib);f.world.globalUnlock(savedDib);assert.deepEqual(g.heap.bytes(g.info,0x5bc44,64),f.heap.bytes(f.info,0x5bc44,64));assert.equal(g.input.position,frame.bytes.length);assert.deepEqual(original(),source);retireRestoredInfo(g,g.info,other.surface);retireRestoredInfo(f,f.info,surface);});
import {createNativePetSaveOutput} from '../web/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../web/native-pet-save-writing.js';
test('memory framing preserves native Genome, learned attitudes, relationships and identity in independently restored owners',()=>{const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const now=f.info.field48;f.world.nextUnixTime=()=>now;const frame=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(frame.success,true);const g=setup(frame.bytes),other=installOriginalBitmapPlatform(g);g.world.nextUnixTime=()=>now;assert.equal(g.read(false),true);for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const first=f.heap.readPointer(f.info,offset),second=g.heap.readPointer(g.info,offset);assert.notEqual(first,second);const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(f.world)[method](first,a);createNativePetSaveWriting(g.world)[method](second,b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method+' '+offset.toString(16));}retireRestoredInfo(g,g.info,other.surface);retireRestoredInfo(f,f.info,surface);});
test('memory framing native serialization failure restores thumbnail and automatic storage',()=>{const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const picture=f.heap.readPointer(f.info,0x1404),before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,error={nativeCode:7};f.world.writeNativePetSaveStream=()=>{assert.equal(f.heap.readPointer(f.info,0x1404),null);throw error;};assert.throws(()=>createNativePetSaveFraming(f.world).frame(f.header,f.info),x=>x===error);assert.equal(f.heap.readPointer(f.info,0x1404),picture);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);});
