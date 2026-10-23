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
 assert.equal(f.read(false),false);assert.equal(f.input.position,27398);assert.equal(f.calls.at(-1),'time');assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.info.field5bb88.field4,3);assert.deepEqual(f.input.copyRemaining(),bytes.subarray(27398));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('history shift follows nested live vector owners and wraps signed timestamps',()=>{
 const f=setup(),h=f.heap,history=f.world.allocateNativePetConstruction(12),rows=f.world.allocateNativePetConstruction(4),row=f.world.allocateNativePetConstruction(20),times=f.world.allocateNativePetConstruction(8);
 h.writePointer(history,0,rows);view(h,history,4).setInt32(0,1,true);h.writePointer(rows,0,row);h.writePointer(row,8,times);view(h,row,12).setInt32(0,2,true);view(h,times,0).setInt32(0,0x7ffffffe,true);view(h,times,4).setInt32(0,-7,true);
 f.api.shiftHistory(history,5);assert.equal(view(h,times,0).getInt32(0,true),-2147483645);assert.equal(view(h,times,4).getInt32(0,true),-2);
});

test('valid body shifts elapsed history before thumbnail allocation and retains that prefix on native allocation failure',()=>{
 const f=setup(),h=f.heap,alloc=f.world.allocateNativePetConstruction,signal=Object.assign(Error('allocation failure'),{nativeCode:1});let before;
 f.world.nextUnixTime=()=>{if(f.input.position===27398){const history=h.readPointer(f.info,0x5bb78),row=h.readPointer(h.readPointer(history,0),0),data=h.readPointer(row,8);before={data,value:view(h,data,0).getInt32(0,true)};return view(h,f.info,0x48).getInt32(0,true)+3*86400;}return Math.floor(Date.now()/1000);};
 f.world.allocateNativePetConstruction=n=>{if(n===8&&f.input.position===27413)throw signal;return alloc(n);};
 assert.throws(()=>f.read(false),error=>error===signal);assert.ok(before);assert.equal(view(h,before.data,0).getInt32(0,true),(before.value+2*86400)|0);assert.equal(f.input.position,27413);assert.equal(h.readPointer(f.info,0x1404),null);assert.equal(h.stackDiagnostics().frames,0);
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
 const bitmap=h.readPointer(f.info,0x1404),dib=h.readPointer(bitmap,4),gdi=h.readPointer(bitmap,0);assert.ok(bitmap&&dib&&gdi);const retained=f.world.globalLock(dib);assert.deepEqual(retained,bytes.subarray(27417));f.world.globalUnlock(dib);
 const header=new DataView(bytes.buffer,bytes.byteOffset+27417),width=header.getInt32(4,true),height=Math.abs(header.getInt32(8,true)),pixels=surface.bitmapPixels(gdi);assert.equal(pixels.length,((width*3+3)&~3)*height);assert.ok(pixels.some(v=>v!==0));assert.equal(h.stackDiagnostics().frames,0);assert.equal(h.diagnostics().globalAllocations,1);assert.equal(surface.diagnostics().ownedBitmaps,1);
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
