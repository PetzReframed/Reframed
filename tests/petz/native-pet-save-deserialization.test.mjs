import {createNativePetzInfoWriting} from '../../web/petz/native-petz-info-writing.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {createNativeAncestryParentAdoption} from '../../web/petz/native-ancestry-parent-adoption.js';
import {LEGACY_NAMES,TEST_PETS} from './test-pets.js';
import {authoredCurrentSave,authoredThumbnail,installAuthoredBitmapPlatform,installBitmapPlatform,
 retireSaveInfo,setupAuthoredSave,setupNativeSave} from './native-authored-save-fixture.mjs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {nativeLoadInfoStorage,copyNativeLoadInfoBytes} from '../../web/petz/native-breed-load-info.js';
import nodeTest from 'node:test';
import assert from 'node:assert/strict';
const NEEDS_GAME='Set PETZ_GAME_DIR for original evidence';
// Only the comparison cases need the simulated household and installed resources.
const compareOriginal=process.env.PETZ_VERIFY_RETAIL==='1'||!!process.env.PETZ_GAME_DIR;
const test=(name,run)=>compareOriginal&&nodeTest(name,async context=>{
 try{
  const prerequisite=await loadOriginal();
  if(prerequisite){context.skip(prerequisite);return;}
  await run(context);
 }catch(error){if(error?.message!==NEEDS_GAME)throw error;context.skip(error.message);}
});
import fs from 'node:fs';
import {createNativePetSaveInput} from '../../web/petz/native-pet-save-input.js';
// The saved pet these tests read is the test male cat after it has lived with the female cat (an event history
// record, an association table: native-lived-in-pet-fixture.js). Build it only when a comparison runs.
const NAME=TEST_PETS.maleCat.name,FILE=NAME+'.pet';
let originalLoad,lived,livedDirectory,livedPath,petId;
function loadOriginal(){
 return originalLoad??=import('./native-lived-in-pet-fixture.js').then(async ({livedInPetBytes,LIVED_IN_PET_REQUIRED})=>{
  try{lived=await livedInPetBytes();}
  catch(error){if(error?.message!==LIVED_IN_PET_REQUIRED)throw error;return LIVED_IN_PET_REQUIRED;}
  if(!lived)return LIVED_IN_PET_REQUIRED;
  petId=new DataView(lived.buffer,lived.byteOffset,lived.byteLength).getInt16(0,true);
  livedDirectory=fs.mkdtempSync(join(tmpdir(),'lived-in-'));
  livedPath=join(livedDirectory,FILE);
  fs.writeFileSync(livedPath,lived);
 });
}
nodeTest.after(()=>{
 if(livedPath&&fs.existsSync(livedPath))fs.unlinkSync(livedPath);
 if(livedDirectory)fs.rmdirSync(livedDirectory);
});
const original=()=>lived.slice();
// The Petz II pet of the conversion tests is named by the role petzII (tests/petz/test-pets.js).
const PETZ2=LEGACY_NAMES.petzII;
function bodyEnd(bytes=original()){const position=Buffer.from(bytes).indexOf(Buffer.from('PFMAGICPETZIII\0'));assert.ok(position>0x330,'saved bitmap marker exists');return position;}
const setup=(bytes=original(),constructInfo=true)=>setupNativeSave(bytes,constructInfo);
function view(h,x,o,n=4){const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);}
nodeTest('imported bunnies and pigs use the mounted breed path for the Case after checksum validation',()=>{
 for(const [pet,originalPath,mounted,on] of [
  [TEST_PETS.doe,'\\Resource\\Catz\\Bunny.cat','\\Resource\\Bunnyz\\Bunny.bunny',{bunny:true}],
  [TEST_PETS.sow,'\\Resource\\Dogz\\Pig.dog','\\Resource\\Pigz\\Pig.pig',{pig:true}],
 ]){
  const bytes=authoredCurrentSave(pet,{breed:pet.breed,definitionPath:originalPath,flags:9}),before=bytes.slice();
  for(const only of [true,false]){
   const f=setupAuthoredSave(bytes),{world,heap}=f;
   world.nativePigsBunniesPaths=on;
   world.nativePigsBunnies=false; // A live switch does not remount the files.
   assert.equal(f.read(only),true);
   const row=nativeLoadInfoStorage(f.header);
   world.global66a598=world.allocateNativePetConstruction(0x430);
   world.global66a59c=1;
   nativeLoadInfoStorage(world.global66a598).field202.set(new TextEncoder().encode(mounted+'\0'));
   assert.ok(createNativeDownloadRegistry(world,heap).findPath(0,row.field202,row.field308));
   world.freeNativePetConstruction(world.global66a598);
   if(!only){
    const saved=createNativePetSaveFraming(world).frame(f.header,f.info);
    assert.equal(saved.success,true);
    const next=setupAuthoredSave(saved.bytes);
    next.world.nativePigsBunnies=false;
    assert.equal(next.read(false),true);
    assert.equal(Buffer.from(nativeLoadInfoStorage(next.header).field202).toString().split('\0')[0],originalPath);
    next.retire();
   }
   f.retire();
  }
  assert.deepEqual(bytes,before);
  const bad=bytes.slice();bad[0x31c]^=1;
  const invalid=setupAuthoredSave(bad);invalid.world.nativePigsBunnies=on;
  assert.equal(invalid.read(true),false);
  assert.equal(Buffer.from(nativeLoadInfoStorage(invalid.header).field202).toString().split('\0')[0],originalPath);
  invalid.retire();
 }
});
nodeTest('a custom breed with Bunny in its name keeps its own saved path',()=>{
 const definitionPath='\\Resource\\Catz\\Custom Bunny.cat';
 const f=setupAuthoredSave(authoredCurrentSave(TEST_PETS.femaleCat,{breed:'Custom Bunny',definitionPath}));
 f.world.nativePigsBunnies=true;
 assert.equal(f.read(false),true);
 assert.equal(Buffer.from(nativeLoadInfoStorage(f.header).field202).toString().split('\0')[0],definitionPath);
 f.retire();
});
for(const [register,prefix,save] of [[test,'original',original],[nodeTest,'authored current save',authoredCurrentSave]]){
register(prefix+' header-only validation computes native checksum and leaves body unread',()=>{
 const f=setup(save());assert.equal(f.read(true),true);assert.equal(f.input.position,0x330);assert.deepEqual(f.calls,['shell','shell']);assert.deepEqual([...f.mismatch,...f.missing],[0,0]);assert.equal(view(f.heap,f.header,0x31c,2).getUint16(0,true),0);assert.equal(f.world.global66aa28,0xacb0003);assert.equal(f.heap.stackDiagnostics().frames,0);
});
register(prefix+' species rejection happens after header checksum and short circuits second shell read',()=>{
 const f=setup(save());f.world.getShell=()=>{f.calls.push('shell');return{field278:1};};assert.equal(f.read(false),false);assert.deepEqual(f.calls,['shell']);assert.equal(f.mismatch[0],1);assert.equal(f.input.position,0x330);assert.equal(f.heap.stackDiagnostics().frames,0);
});
register(prefix+' corrupted header rejects before body owners or clocks are touched',()=>{
 const bytes=save();bytes[0x31c]^=1;const f=setup(bytes),before=f.heap.diagnostics().heapAllocations;
 assert.equal(f.read(false),false);assert.equal(f.input.position,0x330);assert.deepEqual(f.calls,['shell','shell']);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
}
test('body checksum failure retains restored native owners, samples time, and never reads the thumbnail',()=>{
 const bytes=original();bytes[0x330+0x48]^=1;const f=setup(bytes);
 assert.equal(f.read(false),false);assert.equal(f.input.position,bodyEnd());assert.equal(f.calls.at(-1),'time');assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.info.field5bb88.field4,3);assert.deepEqual(f.input.copyRemaining(),bytes.subarray(bodyEnd()));assert.equal(f.heap.stackDiagnostics().frames,0);
});
nodeTest('authored current save rejects a damaged body before adjusting history or loading the thumbnail',()=>{
 const time=1699999900, history=[{tag:0x504c4159,time,value:35}];
 const bytes=authoredCurrentSave(TEST_PETS.femaleCat,{history});
 const thumbnailStart=bodyEnd(bytes);
 bytes[0x330+0x48]^=1;
 const f=setupAuthoredSave(bytes);
 let clockReads=0;
 f.world.nextUnixTime=()=>{clockReads++;return 1700000000+3*86400;};
 assert.equal(f.read(false),false);
 assert.ok(clockReads>0);
 assert.equal(f.input.position,thumbnailStart);
 assert.deepEqual(f.input.copyRemaining(),bytes.subarray(thumbnailStart));
 assert.equal(f.heap.readPointer(f.info,0x1404),null);
 const rows=f.heap.readPointer(f.info.field5bb78,0);
 const row=f.heap.readPointer(rows,0);
 const timestamps=f.heap.readPointer(row,8);
 assert.equal(view(f.heap,timestamps,0).getInt32(0,true),time);
 f.retire();
});
nodeTest('authored current save history shift follows nested live vector owners and wraps signed timestamps',()=>{
 const f=setupNativeSave(new Uint8Array()),h=f.heap,history=f.world.allocateNativePetConstruction(12),rows=f.world.allocateNativePetConstruction(4),row=f.world.allocateNativePetConstruction(20),times=f.world.allocateNativePetConstruction(8);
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
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createNativePaletteState,NATIVE_PALETTE_SOURCE} from '../../web/petz/native-palette-state.js';
function installOriginalBitmapPlatform(f){
 const platformBaseline=f.heap.diagnostics().heapAllocations,platform=installBitmapPlatform(f);
 installBrowserPalettePlatform(f.world,createBrowserPalettePlatform({surface:platform.surface,systemColors:Array.from({length:20},(_,i)=>i*0x0a0a0a)}));
 const executable=fs.readFileSync((process.env.PETZ_GAME_DIR??(()=>{throw Error(NEEDS_GAME);})())+'/Petz 5.exe'),palette=executable.subarray(8233768,8233768+1630);assert.equal(createHash('sha256').update(palette).digest('hex'),NATIVE_PALETTE_SOURCE.bitmapSha256);
 const globals={field298:0,field38:new Uint8Array([46,0])};f.world.getShlGlobals=()=>globals;f.world.getNativeApplicationPaletteSource=(path,mode)=>{assert.equal(path,NATIVE_PALETTE_SOURCE.bitmap);assert.equal(mode,'rb');return new Uint8Array(palette);};createNativePaletteState(f.world,f.world).ensurePalette();
 f.retainedPlatformAllocations=f.heap.diagnostics().heapAllocations-platformBaseline;
 return platform;
}
test('complete lived-in cat deserialize validates both checksums and owns its actual DIB and bitmap pixels',()=>{
 const bytes=original(),f=setup(bytes),h=f.heap,{surface,arrow,cursor}=installOriginalBitmapPlatform(f);
 const platform=installReadOnlyFilePlatform(f),modified=new Uint8Array(4),path=livedPath;assert.equal(createNativePetSaveFileLoading(f.world).load(path,f.header,f.info,modified,false),true);assert.deepEqual(platform.events,['open','stat','close']);assert.equal(platform.opened.size,0);assert.equal(h.bytes(f.info,4,1)[0],0);const stat=fs.statSync(path);assert.equal(new DataView(modified.buffer).getInt32(0,true),Math.max(Math.floor(stat.mtimeMs/1000),Math.floor(stat.ctimeMs/1000)));assert.deepEqual(new Uint8Array(fs.readFileSync(path)),bytes);assert.equal(cursor(),arrow);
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
 const f=setup();f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});const p=installReadOnlyFilePlatform(f);f.heap.bytes(f.info,4,1)[0]=1;const stamp=new Uint8Array(4).fill(0xa5);assert.equal(createNativePetSaveFileLoading(f.world).load(livedPath,f.header,f.info,stamp,true),true);assert.deepEqual(p.events,['open','close']);assert.deepEqual([...stamp],[165,165,165,165]);assert.equal(f.heap.bytes(f.info,4,1)[0],1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
nodeTest('authored current save opens a header-only file without reading the body or sampling its timestamp',()=>{
 const directory=fs.mkdtempSync(join(tmpdir(),'authored-header-'));
 const path=join(directory,'Header.pet');
 try{
  fs.writeFileSync(path,authoredCurrentSave().subarray(0,0x330));
  const f=setupNativeSave(new Uint8Array());
  f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});
  const handles=installReadOnlyFilePlatform(f,name=>{
   assert.equal(name,'.\\Header.pet');
   return path;
  });
  const stamp=new Uint8Array(4).fill(0xa5);
  f.heap.bytes(f.info,4,1)[0]=1;
  assert.equal(createNativePetSaveFileLoading(f.world).load('Header.pet',f.header,f.info,stamp,true),true);
  assert.deepEqual(handles.events,['open','close']);
  assert.equal(handles.opened.size,0);
  assert.deepEqual([...stamp],[165,165,165,165]);
  assert.equal(f.heap.bytes(f.info,4,1)[0],1);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }finally{
  if(fs.existsSync(path))fs.unlinkSync(path);
  fs.rmdirSync(directory);
 }
});
for (const [scenario, statFails] of [
 ['loads from a read-only file and releases the thumbnail on retirement', false],
 ['retains the loaded pet and returns the timestamp sentinel when fstat fails', true],
]) nodeTest('authored current save '+scenario,()=>{
 const directory=fs.mkdtempSync(join(tmpdir(),'authored-pet-'));
 const path=join(directory,'Fixture.pet');
 try{
  const bytes=authoredCurrentSave();
  fs.writeFileSync(path,bytes);
  const f=setupAuthoredSave(new Uint8Array());
  f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});
  const handles=installReadOnlyFilePlatform(f,name=>{
   assert.equal(name,'.\\Fixture.pet');
   return path;
  });
  if(statFails) f.world.nativePetSaveFstat=fd=>{
   assert.ok(handles.opened.has(fd));
   handles.events.push('stat');
   return -1;
  };
  const stamp=new Uint8Array(4);
  f.heap.bytes(f.info,4,1)[0]=1;
  assert.equal(createNativePetSaveFileLoading(f.world).load('Fixture.pet',f.header,f.info,stamp,false),true);
  assert.deepEqual(handles.events,['open','stat','close']);
  assert.equal(handles.opened.size,0);
  const stat=fs.statSync(path);
  const expectedStamp=statFails?0x7fffffff:Math.floor(Math.max(stat.mtimeMs,stat.ctimeMs)/1000);
  assert.equal(new DataView(stamp.buffer).getInt32(0,true),expectedStamp);
  assert.equal(f.heap.bytes(f.info,4,1)[0],0);
  assert.ok(f.heap.readPointer(f.info,0x1404));
  assert.deepEqual(new Uint8Array(fs.readFileSync(path)),bytes);
  f.retire();
 }finally{
  if(fs.existsSync(path))fs.unlinkSync(path);
  fs.rmdirSync(directory);
 }
});
nodeTest('authored current save file-open failure reports native code6 and destroys the failed stream without reading',()=>{
 const f=setupNativeSave(new Uint8Array()),events=[],input={fileDescriptor:-1};f.world.getShlGlobals=()=>({field38:new Uint8Array([46,0])});f.world.getNativeModulePathBuffer=()=>new Uint8Array(1024);f.world.getNativePetSaveFileOpenProtection=()=>420;f.world.constructNativePetSaveFileInput=()=>input;f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});f.world.reportNativePetSaveFileError=(...args)=>events.push(args);f.world.destroyNativePetSaveFileInput=x=>{assert.equal(x,input);events.push('destroy');};assert.equal(createNativePetSaveFileLoading(f.world).load('missing.pet',f.header,f.info,null,false),false);assert.deepEqual(events,[[6,'missing.pet',0x1597,0x1598,0x84a50000,1],'destroy']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
import {createNativePetRegistryLoading} from '../../web/petz/native-pet-registry-loading.js';
function registryScan(bytes,filename,path,installBitmap){
 const f=setup(bytes,false),h=f.heap,{surface}=installBitmap(f),namespace='C:\\CatSnapshot',directory=namespace+'\\Adopted Petz\\';
 const shl={field38:Uint8Array.from(namespace+'\0',x=>x.charCodeAt(0)),field278:2,flag364:0};f.world.getShlGlobals=()=>shl;f.world.getShell=()=>shl;
 const file=installReadOnlyFilePlatform(f,name=>{assert.equal(name,directory+filename);return path;});
 let cwd=namespace;const text=x=>typeof x==='string'?x:String.fromCharCode(...x.subarray(0,x.indexOf(0))),write=(out,value)=>out.set(Uint8Array.from(value+'\0',x=>x.charCodeAt(0))),search={};let searchLive=false;
 f.world.getCurrentDirectoryA=(n,out)=>{write(out,cwd);return cwd.length;};f.world.setCurrentDirectoryA=path=>{const value=text(path);assert.ok(value===namespace||value===directory);cwd=value;return 1;};
 f.world.findFirstFileA=(pattern,out)=>{assert.equal(text(pattern),'*.pet');assert.equal(cwd,directory);assert.equal(searchLive,false);searchLive=true;out.fill(0);write(out.subarray(44),filename);return search;};f.world.findNextFileA=handle=>{assert.equal(handle,search);return 0;};f.world.findClose=handle=>{assert.equal(handle,search);assert.equal(searchLive,true);searchLive=false;return 1;};
 const registry=createNativePetRegistry(f.world,h.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();
 return{originalBytes:bytes,f,h,surface,namespace,file,registry,text,cwd:()=>cwd,searchLive:()=>searchLive};
}
import {createNativeContentSwitch} from '../../web/petz/native-content-switch.js';
nodeTest('the roster skips a disabled pet before opening its file and loads it after it is enabled',t=>{
 const directory=fs.mkdtempSync(join(tmpdir(),'registry-switch-')),path=join(directory,FILE);
 t.after(()=>{if(fs.existsSync(path))fs.unlinkSync(path);fs.rmdirSync(directory);});
 const bytes=authoredCurrentSave(TEST_PETS.maleCat,{id:3197});
 fs.writeFileSync(path,bytes);
 const {f,file,registry,searchLive,surface}=registryScan(bytes,FILE,path,installAuthoredBitmapPlatform);
 f.world.nativeContentSwitch=createNativeContentSwitch(f.world,{off:['petz\\'+FILE.toLowerCase()]});
 const scanner=createNativePetRegistryLoading(f.world,registry);
 scanner.load();
 assert.equal(registry.descriptors.field4,0);assert.equal(registry.infos.field4,0);
 assert.deepEqual(file.events,[]);assert.equal(searchLive(),false);
 f.world.nativeContentSwitch.set([]);
 scanner.load();
 assert.equal(registry.descriptors.field4,1);assert.equal(registry.infos.field4,1);
 assert.equal(registry.descriptorRows()[0].field0,3197);
 assert.deepEqual(file.events,['open','stat','close']);assert.equal(searchLive(),false);
 const info=registry.infoRows()[0].fieldc;
 registry.destroyInfos();registry.destroyDescriptors();
 retireSaveInfo(f,info,surface,1);
});
const originalRegistryScan=()=>registryScan(original(),FILE,livedPath,installOriginalBitmapPlatform);

for(const appendFails of [false,true]){
 const scenario=appendFails?'releases the roster reference after an append failure':'loads a named pet into its roster';
 nodeTest('authored current save scanner '+scenario,t=>{
  const directory=fs.mkdtempSync(join(tmpdir(),'registry-scan-'));
  const pet=TEST_PETS.femaleCat,displayName='Renée.Jr',filename=displayName+'.pet',path=join(directory,filename);
  t.after(()=>{if(fs.existsSync(path))fs.unlinkSync(path);fs.rmdirSync(directory);});
  const bytes=authoredCurrentSave(pet,{id:3197});
  fs.writeFileSync(path,bytes);
  const {f,h,surface,namespace,file,registry,text,cwd,searchLive}=registryScan(bytes,filename,path,installAuthoredBitmapPlatform);
  let info;
  if(appendFails){
   const error=Object.assign(new Error('roster append failed'),{nativeCode:1});
   const fault={...registry,assignInfo(reference,target){info=target;return registry.assignInfo(reference,target);},appendInfo(){throw error;}};
   assert.throws(()=>createNativePetRegistryLoading(f.world,fault).load(),cause=>cause===error);
   assert.equal(registry.infos.field4,0);
   assert.equal(info.field1408.field8,info.field1408);
   assert.equal(info.field1408.field4,info.field1408);
  }else{
   createNativePetRegistryLoading(f.world,registry).load();
   assert.equal(registry.infos.field4,1);
   const row=registry.infoRows()[0];
   info=row.fieldc;
   assert.equal(info.field1408.field4,row);
  }
  assert.equal(registry.descriptors.field4,1);
  const descriptor=registry.descriptorRows()[0];
  assert.equal(descriptor.field0,3197);
  assert.equal(text(descriptor.field2),displayName);
  assert.equal(text(info.field5bbb4.field8),displayName);
  assert.ok(h.readPointer(info,0x1404));
  assert.deepEqual(file.events,['open','stat','close']);
  assert.equal(file.opened.size,0);
  assert.equal(cwd(),namespace);
  assert.equal(searchLive(),false);
  assert.deepEqual(new Uint8Array(fs.readFileSync(path)),bytes);
  registry.destroyInfos();registry.destroyDescriptors();
  retireSaveInfo(f,info,surface,1);
 });
}
test('actual source scanner loads the selected lived-in cat through a read-only file namespace and owns its roster rows',()=>{
 const {originalBytes,f,h,surface,namespace,file,registry,text,cwd,searchLive}=originalRegistryScan();
 createNativePetRegistryLoading(f.world,registry).load();
 assert.equal(cwd(),namespace);assert.equal(searchLive(),false);assert.deepEqual(file.events,['open','stat','close']);assert.equal(file.opened.size,0);assert.deepEqual([f.world.global66aa04,f.world.global66aa08,f.world.global66aa14,f.world.global66aa18],[1,1,1,1]);
 const descriptor=registry.descriptorRows()[0],info=registry.infoRows()[0].fieldc;assert.equal(descriptor.field0,petId);assert.equal(text(descriptor.field2),NAME);assert.equal(text(info.field5bbb4.field8),NAME);assert.equal(info.field1408.field4,registry.infoRows()[0]);assert.ok(info.field5bb88.field4===3);assert.ok(h.readPointer(info,0x1404));assert.equal(h.stackDiagnostics().frames,0);assert.deepEqual(original(),originalBytes);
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
 assert.ok(f.heap.diagnostics().heapAllocations>1500);
 assert.ok(f.heap.readPointer(info,0x5bb78), 'original restored history is owned');
 assert.ok(info.field5bb88.field4>0, 'original genome retains restored records');
 retireSaveInfo(f,info,surface,1+f.retainedPlatformAllocations);
}
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';

test('native save snapshots registered pets and synchronizes the last matching WORD identity before framing',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);f.world.getNativeNullSprite=()=>null;f.world.nextRandom=()=>0;f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;
 const pets=[0,1].map(()=>{const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0=NATIVE_PET_CONSTRUCTION_VTABLES.root;actor.execution.field3694=petId;return actor;});assert.equal(f.read(false),true);f.world.global66a85c=f.world.allocateNativePetConstruction(8);pets.forEach((actor,i)=>f.heap.writePointer(f.world.global66a85c,i*4,actor));f.world.global66a860=2;
 const calls=[];f.world.invokeNativePetSaveCoordinatorVirtual=(actor,table,slot,force)=>{calls.push([actor,table,slot,force]);f.info.field48=456;};const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,1),pending=iterator.next();assert.equal(pending.done,false);assert.deepEqual(calls,[[pets[1],pets[1].execution.field0,0x910,0]]);assert.equal(f.info.field48,456);assert.deepEqual(iterator.next(true),{value:true,done:true});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);for(const actor of pets)f.world.freeNativePetConstruction(actor);f.world.freeNativePetConstruction(f.world.global66a85c);retireRestoredInfo(f,f.info,surface);
});

nodeTest('authored current save writes the last matching active pet into the committed file',()=>{
 const id=0xc123;
 const f=setupAuthoredSave(authoredCurrentSave(TEST_PETS.femaleCat,{id}));
 assert.equal(f.read(false),true);
 const {world,heap}=f;
 world.getNativeNullSprite=()=>null;
 world.nextRandom=()=>0;
 world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);
 const actors=[id,id,id+1].map(petId=>{
  const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
  actor.execution.field0=NATIVE_PET_CONSTRUCTION_VTABLES.root;
  actor.execution.field3694=petId;
  return actor;
 });
 world.global66a85c=world.allocateNativePetConstruction(actors.length*4);
 actors.forEach((actor,i)=>heap.writePointer(world.global66a85c,i*4,actor));
 world.global66a860=actors.length;
 let synced=0;
 world.invokeNativePetSaveCoordinatorVirtual=(actor,table,slot,force)=>{
  assert.equal(actor,actors[1]);
  assert.deepEqual([table,slot,force],[actor.execution.field0,0x910,0]);
  f.info.field9bc=987654;
  synced++;
 };
 const baseline=heap.diagnostics();
 const writer=createNativePetSaveCoordinator(world).save(f.header,f.info,1);
 const intent=writer.next().value;
 assert.equal(intent.kind,'write');
 assert.equal(synced,1);
 assert.deepEqual(writer.next(true),{done:true,value:true});
 assert.deepEqual(heap.diagnostics(),baseline);
 const restored=setupAuthoredSave(intent.bytes);
 assert.equal(restored.read(false),true);
 assert.equal(restored.info.field9bc,987654);
 restored.retire();
 actors.forEach(actor=>world.freeNativePetConstruction(actor));
 world.freeNativePetConstruction(world.global66a85c);
 world.global66a85c=null;
 world.global66a860=0;
 f.retire();
});

function verifySaveSeed(f,name){
 assert.equal(f.read(false),true);
 f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);
 f.info.field9bc=0;
 let samples=0;
 f.world.queryPerformanceCounter=out=>{
  assert.equal(out.length,8);
  new DataView(out.buffer,out.byteOffset,8).setBigUint64(0,0x1122334487654321n,true);
  samples++;
  return false;
 };
 const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames;
 for(let saveNumber=0;saveNumber<2;saveNumber++){
  const writer=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0);
  const pending=writer.next();
  assert.equal(pending.done,false);
  assert.equal(pending.value.kind,'write');
  assert.equal(pending.value.name,name);
  assert.equal(pending.value.relativePath,'\\Adopted Petz\\'+name+'.pet');
  assert.ok(pending.value.bytes.length>0x330);
  assert.equal(f.info.field9bc>>>0,0x87654321);
  assert.equal(samples,1);
  assert.equal(f.heap.stackDiagnostics().frames,frames+1);
  assert.deepEqual(writer.next(true),{done:true,value:true});
  assert.deepEqual(f.heap.diagnostics(),before);
  assert.equal(f.heap.stackDiagnostics().frames,frames);
 }
}
test('native filename coordinator waits for committed bytes and initializes only a missing QPC seed',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);
 verifySaveSeed(f,NAME);
 retireRestoredInfo(f,f.info,surface);
});
nodeTest('a save cannot overwrite a disabled pet even when the naming dialog is bypassed',()=>{
 const pet=TEST_PETS.femaleCat,f=setupAuthoredSave(authoredCurrentSave(pet));
 assert.equal(f.read(false),true);
 f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);
 f.world.nativeContentSwitch=createNativeContentSwitch(f.world,{off:['petz\\'+pet.name.toLowerCase()+'.pet']});
 const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames;
 assert.deepEqual(createNativePetSaveCoordinator(f.world).save(f.header,f.info,0).next(),{done:true,value:false});
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);
 f.retire();
});
nodeTest('authored current save samples the seed once across consecutive committed writes',()=>{
 const pet=TEST_PETS.femaleCat;
 const f=setupAuthoredSave(authoredCurrentSave(pet));
 verifySaveSeed(f,pet.name);
 f.retire();
});

test('native save retry reframes live owners and preserves original filename while suppressing later prompts',()=>{
 const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);f.info.field9bc=123;f.world.global6587d0=0;let prompts=0;f.world.showNativePetSaveFailure401380=(id,name,...args)=>{assert.equal(id,0x33);assert.deepEqual(args,[0x15a0,0x1589,0x15,1]);assert.equal(name[0],NAME.charCodeAt(0));prompts++;f.info.field48=456;return 4;};
 const before=f.heap.diagnostics(),iterator=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0),first=iterator.next().value,second=iterator.next(false).value;assert.equal(prompts,1);assert.equal(second.relativePath,first.relativePath);assert.notDeepEqual(second.bytes,first.bytes);f.world.global6587d0=1;assert.deepEqual(iterator.next(false),{value:false,done:true});assert.equal(prompts,1);assert.deepEqual(f.heap.diagnostics(),before);retireRestoredInfo(f,f.info,surface);
});

nodeTest('authored current save retries a failed write with the latest pet data and the same ANSI filename',()=>{
 const source=setupAuthoredSave(authoredCurrentSave());
 assert.equal(source.read(false),true);
 source.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);
 source.world.global6587d0=0;
 source.heap.bytes(source.header,2,1)[0]=0x80;
 source.info.field9bc=123;
 const writer=createNativePetSaveCoordinator(source.world).save(source.header,source.info,0);
 const first=writer.next().value;
 assert.equal(first.kind,'write');
 assert.ok(first.name.startsWith('€'));
 const prompt=writer.next(false).value;
 assert.equal(prompt.kind,'retry-dialog');
 source.info.field9bc=456;
 const retried=writer.next(4).value;
 assert.equal(retried.kind,'write');
 assert.equal(retried.relativePath,first.relativePath);
 assert.deepEqual(writer.next(true),{done:true,value:true});
 for(const [attempt,seed] of [[first,123],[retried,456]]){
  const reopened=setupAuthoredSave(attempt.bytes);
  assert.equal(reopened.read(false),true);
  assert.equal(reopened.info.field9bc,seed);
  assert.equal(reopened.heap.bytes(reopened.header,2,1)[0],0x80);
  reopened.retire();
 }
 source.retire();
});

nodeTest('authored current save can cancel after the writer takes ownership of the output buffer',()=>{
 const originalBytes=authoredCurrentSave(), originalCopy=originalBytes.slice();
 const f=setupAuthoredSave(originalBytes);
 assert.equal(f.read(false),true);
 f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);
 f.world.global6587d0=0;
 f.info.field9bc=2468;
 const before=f.heap.diagnostics(),stackBefore=f.heap.stackDiagnostics();
 const writer=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0);
 const write=writer.next().value;
 assert.equal(write.kind,'write');
 const transferred=structuredClone(write.bytes,{transfer:[write.bytes.buffer]});
 assert.equal(write.bytes.byteLength,0);
 const dialog=writer.next(false).value;
 assert.equal(dialog.kind,'retry-dialog');
 assert.deepEqual(writer.next(2),{done:true,value:false});
 assert.deepEqual(f.heap.diagnostics(),before);
 assert.deepEqual(f.heap.stackDiagnostics(),stackBefore);
 assert.deepEqual(originalBytes,originalCopy);
 const reopened=setupAuthoredSave(transferred);
 assert.equal(reopened.read(false),true);
 assert.equal(reopened.info.field9bc,2468);
 reopened.retire();
 f.retire();
});

function verifyWriteException(f,error){
 assert.equal(f.read(false),true);
 f.world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n);
 f.info.field9bc=123;
 const before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames;
 const writer=createNativePetSaveCoordinator(f.world).save(f.header,f.info,0);
 assert.equal(writer.next().value.kind,'write');
 const pending=f.heap.diagnostics();
 assert.equal(pending.heapAllocations,before.heapAllocations+1);
 assert.equal(f.heap.stackDiagnostics().frames,frames+1);
 assert.throws(()=>writer.throw(error),cause=>cause===error);
 if(error.nativeCode){
  assert.deepEqual(f.heap.diagnostics(),before);
  assert.equal(f.heap.stackDiagnostics().frames,frames);
 }else{
  assert.deepEqual(f.heap.diagnostics(),pending);
  assert.equal(f.heap.stackDiagnostics().frames,frames+1);
 }
}

test('native write exception retires coordinator vector while a host boundary retains its prefix',()=>{
 for(const error of [{nativeCode:7},Error('platform boundary')]){
  const f=setup(),{surface}=installOriginalBitmapPlatform(f);
  verifyWriteException(f,error);
  if(error.nativeCode)retireRestoredInfo(f,f.info,surface);
 }
});

nodeTest('authored current save releases the pending write vector on a native exception and retains it on a host exception',()=>{
 const bytes=authoredCurrentSave();
 for(const error of [{nativeCode:7},Error('platform boundary')]){
  const f=setupAuthoredSave(bytes);
  verifyWriteException(f,error);
  if(error.nativeCode)f.retire();
 }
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

function legacyFile({breed='Boxer',bitmap=true,corrupt=false,trailing=false,flags=0xc22}={}){
 const thumbnail=bitmap?authoredThumbnail():new Uint8Array(),bytes=new Uint8Array(0x320+0x81c4+thumbnail.length+(trailing?4:0)),d=new DataView(bytes.buffer),write=(o,s)=>bytes.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),o);
 d.setInt16(0,3000,true);write(2,PETZ2);write(0x102,breed);d.setInt32(0x310,1,true);d.setInt32(0x314,flags,true);d.setInt32(0x318,0x4d3,true);
 d.setInt32(0x320+4,12,true);d.setInt32(0x320+0x44,1000,true);for(let i=0;i<56;i++)bytes[0x320+0x7cdc+i]=i+17;
 d.setUint16(0x31e,bytes.subarray(0x320,0x84e4).reduce((a,b)=>(a+b)&65535,0),true);d.setUint16(0x31c,bytes.subarray(0,0x320).reduce((a,b)=>(a+b)&65535,0),true);bytes.set(thumbnail,0x320+0x81c4);if(trailing)bytes.set([77,88,99,111],bytes.length-4);if(corrupt)bytes[0x320+4]^=1;return bytes;
}
function setupLegacy(options={}){
 const bytes=legacyFile(options),f=setup(bytes),platform=installAuthoredBitmapPlatform(f),h=f.heap,random=new NativeRandom(123),events=[],write=(b,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));
 const crypto={getRandomValues:bytes=>bytes.fill(7)};
 Object.assign(f.world,createBrowserUuidPlatform({crypto}).hostServices);f.world.global6656b0=h.registerStaticStorage(new Uint8Array(16));f.world.nextRandom=()=>{events.push('rand');return random.next();};
 const shell={field38:new Uint8Array([46,0]),field240:Uint8Array.from('Legacy Adopter\0',c=>c.charCodeAt(0))};f.world.getShlGlobals=()=>shell;f.world.stricmp=(a,b)=>Buffer.from(a.subarray(0,a.indexOf(0))).toString('latin1').toLowerCase().localeCompare(Buffer.from(b.subarray(0,b.indexOf(0))).toString('latin1').toLowerCase());
 const catalog=h.registerStaticStorage(new Uint8Array(0x430));write(catalog.subarray(0x102),options.installed??'Bulldog');write(catalog.subarray(0x202),'\\Resource\\Dogz\\Bulldog.dog');write(catalog.subarray(0x330),'Bulldog');const d=new DataView(catalog.buffer);d.setInt32(0x308,1000,true);d.setInt32(0x30c,77,true);d.setInt32(0x314,0x101,true);f.world.global66a598=catalog;f.world.global66a59c=1;
 const read=f.world.readNativePetSaveStream;f.world.readNativePetSaveStream=(input,out,n)=>{events.push(['read',input.position,n]);read(input,out,n);};f.world.nextUnixTime=()=>{events.push('time');return 1000+3*86400;};
 const retire=()=>retireSaveInfo(f,f.info,platform.surface,1);
 return{...f,...platform,events,bytes,catalog,random,retire};
}
const ansi=bytes=>Buffer.from(bytes.subarray(0,bytes.indexOf(0))).toString('latin1');
import {createNativeBreedConstruction} from '../../web/petz/native-breed-construction.js';
import {admitNativeBreedChild,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCasePetAdmission} from '../../web/petz/native-case-pet-admission.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativePetRegistryRefresh} from '../../web/petz/native-pet-registry-refresh.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';

nodeTest('authored Petz II refresh initializes the converted owner and admits it through the Case sex prompt',async()=>{
 const f=setupLegacy({bitmap:false,flags:0}),{heap,world,info}=f;
 const shell=world.getShlGlobals(),app={field34:0},module={container:'Dogz/Bulldog.dog'},loads=[],banners=[];
 Object.assign(shell,{flag2b:0,flag2c:1,flag2d:1,flagc:0,flagd:0,flage:0,field30:1,field278:2,field2c8:null,field368:240,field518:{},field540:{}});
 // The breed's native dispatch is shared with the shipped parent. The test supplies
 // the module at the platform boundary without exercising retail program verification.
 const moduleBytes=Uint8Array.from('Authored Bulldog for Petz II refresh and Case admission',c=>c.charCodeAt(0));
 await assert.rejects(createNativeBreedConstruction(module,moduleBytes,heap,world),/verified shipped breed module/);
 admitNativeBreedChild(createHash('sha256').update(moduleBytes).digest('hex'),NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Bulldog.dog').sha256);
 const factory=await createNativeBreedConstruction(module,moduleBytes,heap,world);
 for(const name of ['initializeNativeBreedNormal','isAlpoInitializationPet','getAlpoInitializationId','getPetLnzBreedIndex',
  'getPetStartupSpecies','percentChance','invokePetStartupCreateGenome','isPetStartupGenomeDog','isPetStartupGenomeCat',
  'setPetStartupSpriteGene','setPetStartupBehaviorGene'])world[name]=factory.hostServices[name];
 const path='\\Resource\\Dogz\\Bulldog.dog',stackBytes=n=>new Uint8Array(n).fill(0xa5),noop=()=>{};
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));
 registry.bind();registry.constructDescriptors(1);registry.constructInfos(1);
 const row=registry.appendDescriptor(),reference=registry.appendInfo();
 const catalog=new DataView(f.catalog.buffer,f.catalog.byteOffset,0x430);
 catalog.setInt16(0,1000,true);catalog.setInt32(0x308,0,true);catalog.setInt32(0x310,1,true);
 assert.equal(f.read(false),true);copyNativeLoadInfoBytes(row,f.header,0x430);registry.assignInfo(reference,info);
 const pending=info.field5bc84,guid=info.field5bbb4.field1c.slice();
 assert.equal(row.field318,0x4d3);assert.equal(row.field314,0x101);assert.equal(info.flag5bbb0,1);
 assert.equal(info.field5bb88,null);assert.equal(info.field5bb80,null);assert.equal(info.field5bb84,null);

 const lnz=createNativeLnzSaveReading(world),encoder=new TextEncoder();
 Object.assign(world,{
  global66a85c:heap.registerStaticStorage(new Uint8Array(4)),global66a860:0,global66aacc:null,global66ab54:null,
  global66a820:null,global66a094:null,global66a810:{field50:0,field4c:[]},global6597e4:null,
  global6658d0:heap.registerStaticStorage(new Uint8Array(0x2100)),
  getNativeNullSprite:()=>null,getPettingScene:()=>null,getScriptCallbackGlobals:()=>shell,
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
  getAlpoInitializationRegistry:()=>({count:0}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0},global668a88:app}),
  getNativePetRegistryRefreshStackBytes:stackBytes,getNativePetSaveCoordinatorStackBytes:stackBytes,
  getNativePetPictureStackBytes:stackBytes,getNativeCasePetAdmissionStackBytes:stackBytes,
  getNativeCaseDestructionStackBytes:(_actor,n)=>stackBytes(n),
  updateInitGasGuage:noop,queueNativeResourceLibraryModule:owner=>assert.equal(owner,module),
  loadLibraryA(filename){assert.equal(filename,'.'+path);return module;},
  getProcAddress(owner,name){assert.equal(owner,module);assert.ok(['GetDLLVersion','GetSprite'].includes(name));return name;},
  invokeNativeDownloadExport(owner,entry,descriptor,libraries){
   assert.equal(owner,module);assert.equal(entry,'GetSprite');assert.equal(ansi(descriptor.field202),path);
   const actor=factory.getSprite(descriptor,libraries);assert.ok(actor);loads.push(actor);return actor;
  },
  // Supply the media and world services used around the real breed bootstrap.
  initPetStartupHost:noop,loadPetStateNames:noop,initPetScriptSprite:noop,setPetUtilitySprites:noop,setFudgerValues:noop,
  loadPetStartupScripts:noop,adjustPetLnzGeometry:noop,createPetStartupBodyGenesFromLnz:noop,loadPetStartupBiorhythms:noop,
  newPetStartupGlobalState:noop,petStartupKnowsSprite:()=>true,getPetStartupCursorSprite:()=>null,isPetStartupShelfHere:()=>false,
  initPetStartupDramaManager:noop,computePetStartupMatchmakerID:()=>1000,addPetStartupAlpo:noop,addPetUpdateAccessory:noop,newState:noop,
  loadNativeBreedBanner(actor,_member,_table,filename){assert.equal(actor.execution.field4b64,info);banners.push(filename);},
  setBaseVariables(actor,filename){
   assert.equal(filename,'\\ptzfiles\\dog\\bd\\bd.lnz');
   const owner=actor.execution.field4b64.field1414;
   for(const [age,scales] of [[owner.field1e274,[101,122]],[owner.field3c4e8,[61,78]]]){
    const bytes=encoder.encode(`[Default Scales]\r\n${scales.join('\r\n')}\r\n\0`);
    world.writeNativeLnzOutputStream(lnz.construct(age),bytes,bytes.length);
   }
  },
  updatePetStartupLinez(actor){
   if(loads.length===1)actor.execution.field3080=prepareNativeBallzStorage(heap,world.allocateNativePetConstruction(0xb220));
   actor.execution.flag3b68=1;actor.execution.flag366a=1;
  },
  computeNativePetPicturePose4564b0(_actor,state){state.field104=-20;state.field108=-10;state.field10c=20;state.field110=10;},
  renderNativePetPicture45a960(){
   const dib=world.globalAlloc(2,40+108*80*3),bytes=world.globalLock(dib),header=new DataView(bytes.buffer,bytes.byteOffset,40);
   header.setUint32(0,40,true);header.setInt32(4,108,true);header.setInt32(8,80,true);
   header.setUint16(12,1,true);header.setUint16(14,24,true);header.setUint32(20,108*80*3,true);
   bytes.set([23,45,67],40);world.globalUnlock(dib);return dib;
  },
  performNativePetDestructionAction4d3620:noop,
  saveNativePet57f840(actor){const model=actor.execution.field3080;actor.execution.field3080=null;world.freeNativePetConstruction(model);},
  queryPerformanceCounter(bytes){bytes[0]=9;return true;},
 });

 const refresh=createNativePetRegistryRefresh(world).runTask(0),write=refresh.next();
 assert.equal(write.done,false);assert.equal(write.value.kind,'write');assert.equal(write.value.relativePath,`\\Adopted Petz\\${PETZ2}.pet`);
 assert.equal(row.field318,0x4d3);assert.equal(row.field314,0x101);assert.equal(info.field5bc84,null);
 assert.throws(()=>heap.bytes(pending),/freed/);assert.ok(info.field5bb88);assert.equal(info.field5bb80.field8,41);assert.equal(info.field5bb84.field8,22);
 assert.equal(refresh.next(true).done,true);assert.throws(()=>heap.bytes(loads[0]),/freed/);
 assert.equal(row.field318,0xacb0003);assert.equal(row.field314,0xd01);assert.equal(reference.fieldc,info);

 const reopened=setupAuthoredSave(write.value.bytes);
 assert.equal(reopened.read(false),true);assert.equal(reopened.input.position,write.value.bytes.length);
 assert.equal(ansi(reopened.info.field5bbb4.field8),PETZ2);assert.deepEqual(reopened.info.field5bbb4.field1c,guid);
 const bitmap=reopened.heap.readPointer(reopened.info,0x1404),dib=reopened.heap.readPointer(bitmap,4),pixels=reopened.world.globalLock(dib);
 const image=new DataView(pixels.buffer,pixels.byteOffset,40);
 assert.deepEqual([image.getInt32(4,true),image.getInt32(8,true)],[108,80]);assert.deepEqual([...pixels.subarray(40,43)],[23,45,67]);
 reopened.world.globalUnlock(dib);reopened.retire();

 const suitcase=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 suitcase.execution.field3dc0=1;
 const admit=createNativeCasePetAdmission(world).admitTask(suitcase,row.field0,0,0,0),dialog=admit.next();
 assert.equal(dialog.done,false);assert.equal(dialog.value.kind,'dialog');assert.equal(dialog.value.id,0xa7);
 assert.equal(dialog.value.procedure,NATIVE_IMPORT_CONFIRM_DIALOG);assert.equal(ansi(heap.readPointer(dialog.value.param,0)),PETZ2);
 assert.equal(dialog.value.param[4],1);assert.equal(app.field34,1);assert.equal(loads.length,1);assert.equal(info.flag5bbb0,1);
 const genome=info.field5bb88;
 assert.deepEqual(admit.next(6),{done:true,value:true});
 const pet=loads[1];assert.equal(suitcase.execution.field3da8.fieldc,pet);assert.equal(pet.execution.field4b64,info);
 assert.equal(info.field5bb88,genome);assert.equal(info.flag5bbb0,0);assert.equal(info.field5bbb4.flag31,0);
 assert.equal(row.field314,0x101);assert.equal(info.field1408.field4,pet.execution.field4b58);
 assert.deepEqual(banners,Array(2).fill('\\Ptzfiles\\Dog\\Bd\\BEvent_Dog_Bd.txt'));
 shell.flag2c=0;
 const deletion=createNativeActorDeletion(world);
 deletion.invoke(pet,pet.execution.field0,0,1);
 deletion.invoke(suitcase,suitcase.execution.field0,0,1);
 registry.assignInfo(reference,null);registry.destroyDescriptors();registry.destroyInfos();
 f.retire();
});
nodeTest('authored Petz II save maps the breed and restores identity, pending appearance and thumbnail',()=>{
 const f=setupLegacy(),before=f.bytes.slice();assert.equal(f.read(false),true);assert.equal(f.input.position,f.bytes.length);assert.equal(f.input.failed,false);assert.deepEqual([...f.mismatch,...f.missing],[0,0]);assert.equal(f.info.field8,12);
 assert.equal(ansi(f.header.subarray(0x102)),'Bulldog');assert.equal(ansi(f.header.subarray(0x202)),'\\Resource\\Dogz\\Bulldog.dog');assert.equal(view(f.heap,f.header,0x308).getInt32(0,true),1000);assert.equal(view(f.heap,f.header,0x30c).getInt32(0,true),77);assert.equal(view(f.heap,f.header,0x314).getInt32(0,true),0xd01);
 const ancestry=f.info.field5bbb4;assert.equal(ansi(ancestry.field8),PETZ2);assert.equal(ansi(ancestry.fieldc),'Bulldog');assert.equal(ansi(ancestry.field10),'Legacy Adopter');assert.equal(ancestry.flag30,1);assert.equal(ancestry.flag31,f.info.flag5bbb0);assert.deepEqual(ancestry.field1c,f.header.subarray(0x320,0x330));assert.ok(ancestry.field1c.some(v=>v!==0));
 assert.deepEqual(f.heap.bytes(f.info.field5bc84),f.bytes.subarray(0x320+0x7cdc,0x320+0x7d14));assert.equal(ansi(f.info.field5bbb8.field4),'Legacy Adopter');assert.equal(f.events.filter(x=>x==='time').length,208);assert.equal(f.events.filter(x=>x==='rand').length,2);
 const reads=f.events.filter(Array.isArray);assert.deepEqual(reads.slice(0,3),[['read',0,0x320],['read',0x320,0x81c4],['read',0x84e4,4]]);assert.ok(!reads.some(x=>x[2]===15));
 const bitmap=f.heap.readPointer(f.info,0x1404),dib=f.heap.readPointer(bitmap,4);
 assert.deepEqual(f.world.globalLock(dib),before.subarray(0x84e8));f.world.globalUnlock(dib);
 const pixels=f.surface.bitmapPixels(f.heap.readPointer(bitmap,0));assert.deepEqual([...pixels.subarray(0,9)],[11,22,33,3,4,5,11,22,33]);
 assert.equal(f.cursor(),f.arrow);assert.deepEqual(f.bytes,before);f.retire();
});
nodeTest('authored Petz II save accepts an absent thumbnail and retires its incomplete owner',()=>{
 const f=setupLegacy({bitmap:false});assert.equal(f.read(false),true);assert.equal(f.input.failed,true);assert.equal(f.input.position,0x84e4);assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.ok(f.info.field5bc84);assert.ok(f.info.field5bbb4);assert.deepEqual(f.events.filter(Array.isArray).at(-1),['read',0x84e4,4]);f.retire();
});
nodeTest('authored Petz II save preserves all 260 path bytes and leaves trailing file bytes unread',()=>{
 const f=setupLegacy({trailing:true}),path='X'.repeat(259);f.catalog.fill(88,0x202,0x305);f.catalog[0x305]=0;assert.equal(f.read(false),true);assert.equal(ansi(f.header.subarray(0x202)),path);assert.equal(f.input.position,f.bytes.length-4);assert.deepEqual(f.input.copyRemaining(),Uint8Array.from([77,88,99,111]));f.retire();
});
nodeTest('authored Petz II save rejects a missing catalog breed and corrupt payload before ancestry or thumbnail',()=>{
 for(const options of[{installed:'bulldog'},{corrupt:true}]){const f=setupLegacy(options);assert.equal(f.read(false),false);assert.equal(f.info.field5bbb4,null);assert.equal(f.info.field5bc84,null);assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.events.filter(x=>x==='rand').length,0);assert.equal(f.events.filter(x=>x==='time').length,options.corrupt?208:1);assert.equal(f.missing[0],options.corrupt?0:1);assert.equal(f.input.position,options.corrupt?0x84e4:0x320);assert.equal(ansi(f.header.subarray(0x102)),'Bulldog');f.retire();}
});
nodeTest('authored Petz II save retains unpublished ancestry when its name allocation fails',()=>{
 const f=setupLegacy({bitmap:false}),allocate=f.world.allocateNativePetConstruction,error={nativeCode:17};let ancestry;
 f.world.allocateNativePetConstruction=n=>{if(n===7)throw error;const raw=allocate(n);if(n===52)ancestry=raw;return raw;};assert.throws(()=>f.read(false),e=>e===error);assert.ok(ancestry);assert.equal(f.info.field5bbb4,null);assert.ok(f.info.field5bc84);assert.ok(f.info.field5bbb8);assert.deepEqual(f.heap.bytes(ancestry,28,16),f.header.subarray(0x320,0x330));assert.equal(f.input.position,0x84e4);assert.equal(f.heap.stackDiagnostics().frames,0);
 // Original state4 ended before SetName: the unpublished ancestry survives.
 f.world.freeNativePetConstruction(ancestry);f.retire();
});
test('memory framing preserves native Genome, learned attitudes, relationships and identity in independently restored owners',()=>{const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const now=f.info.field48;f.world.nextUnixTime=()=>now;const frame=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(frame.success,true);const g=setup(frame.bytes),other=installOriginalBitmapPlatform(g);g.world.nextUnixTime=()=>now;assert.equal(g.read(false),true);for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const first=f.heap.readPointer(f.info,offset),second=g.heap.readPointer(g.info,offset);assert.notEqual(first,second);const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(f.world)[method](first,a);createNativePetSaveWriting(g.world)[method](second,b);assert.deepEqual(b.copyBytes(),a.copyBytes(),method+' '+offset.toString(16));}retireRestoredInfo(g,g.info,other.surface);retireRestoredInfo(f,f.info,surface);});
nodeTest('authored current save can retry serialization after a failure before the portrait is written',()=>{
 const f=setupAuthoredSave(authoredCurrentSave());
 assert.equal(f.read(false),true);
 const framing=createNativePetSaveFraming(f.world);
 const expected=framing.frame(f.header,f.info);
 assert.equal(expected.success,true);
 const portrait=f.heap.readPointer(f.info,0x1404);
 assert.ok(portrait);
 const before=f.heap.diagnostics(),stack=f.heap.stackDiagnostics();
 const write=f.world.writeNativePetSaveStream, failure={nativeCode:7};
 f.world.writeNativePetSaveStream=(stream,bytes,length)=>{
  if(length===15 && Buffer.from(bytes).toString('ascii')==='PFMAGICPETZIII\0'){
   assert.equal(f.heap.readPointer(f.info,0x1404),null);
   throw failure;
  }
  return write(stream,bytes,length);
 };
 assert.throws(()=>framing.frame(f.header,f.info),error=>error===failure);
 assert.equal(f.heap.readPointer(f.info,0x1404),portrait);
 assert.deepEqual(f.heap.diagnostics(),before);
 assert.deepEqual(f.heap.stackDiagnostics(),stack);
 f.world.writeNativePetSaveStream=write;
 const retry=framing.frame(f.header,f.info);
 assert.equal(retry.success,true);
 assert.deepEqual(retry.bytes,expected.bytes);
 f.retire();
});
test('memory framing native serialization failure restores thumbnail and automatic storage',()=>{const f=setup(),{surface}=installOriginalBitmapPlatform(f);assert.equal(f.read(false),true);const picture=f.heap.readPointer(f.info,0x1404),before=f.heap.diagnostics(),frames=f.heap.stackDiagnostics().frames,error={nativeCode:7};f.world.writeNativePetSaveStream=()=>{assert.equal(f.heap.readPointer(f.info,0x1404),null);throw error;};assert.throws(()=>createNativePetSaveFraming(f.world).frame(f.header,f.info),x=>x===error);assert.equal(f.heap.readPointer(f.info,0x1404),picture);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,frames);retireRestoredInfo(f,f.info,surface);});


function setupRetailVersionedSave(bytes){
 const f=setup(bytes),{surface}=installOriginalBitmapPlatform(f);
 return {...f,retire:()=>retireRestoredInfo(f,f.info,surface)};
}

const conceptionTime=1699999400;
const sire=TEST_PETS.secondMaleCat,paternalGrandmother=TEST_PETS.femaleShorthair;
const unbornBreed=TEST_PETS.secondFemaleCat.breed;
const familyGuid=first=>Uint8Array.from({length:16},(_,i)=>first+i);

function authorVersion2Family({world,info},copy){
 const identity=createNativePetIdentityInfo(world),adopt=createNativeAncestryParentAdoption(world);
 const allocate=()=>world.allocateNativePetConstruction(52);
 function ancestor(role,firstByte){
  const entry=identity.constructAncestry(allocate(),role.sex==='female',1);
  identity.setAncestryName(entry,role.name);
  identity.setAncestryBreed(entry,role.breed);
  entry.field1c.set(familyGuid(firstByte));
  return entry;
 }
 const partner=ancestor(sire,0x60);
 adopt.adoptMother(partner,ancestor(paternalGrandmother,0x80));
 const unborn=identity.constructAncestry(allocate(),1,0);
 identity.setAncestryBreed(unborn,unbornBreed);
 unborn.field1c.set(familyGuid(0x40));
 adopt.adoptMother(unborn,copy.clone(info.field5bbb4));
 adopt.adoptFather(unborn,partner);
 info.field5bb94=unborn;
 info.field5bb98=conceptionTime;
 info.flag5bb9c=1;
}

function assertVersion2Pregnancy(info,parentGuid,withAuthoredFamily){
 assert.ok(info.field5bb90);
 assert.ok(info.field5bba0);
 assert.equal(info.field5bc10,null);
 const unborn=info.field5bb94;
 if(!withAuthoredFamily){assert.deepEqual(unborn.field1c,parentGuid);return;}
 assert.equal(info.field5bb98,conceptionTime);
 assert.equal(info.flag5bb9c,1);
 assert.deepEqual(unborn.field1c,familyGuid(0x40));
 assert.equal(unborn.field8,null);
 assert.equal(ansi(unborn.fieldc),unbornBreed);
 assert.equal(unborn.flag30,0);
 assert.equal(unborn.flag31,1);
 assert.equal(unborn.field2c,3);

 const mother=unborn.field0,father=unborn.field4,grandmother=father.field0;
 assert.notEqual(mother,info.field5bbb4);
 assert.deepEqual(mother.field1c,parentGuid);
 assert.equal(ansi(mother.field8),TEST_PETS.femaleCat.name);
 assert.equal(ansi(mother.fieldc),TEST_PETS.femaleCat.breed);
 assert.equal(father.field4,null);
 assert.deepEqual(father.field1c,familyGuid(0x60));
 assert.equal(ansi(father.field8),sire.name);
 assert.equal(ansi(father.fieldc),sire.breed);
 assert.equal(father.field2c,2);
 assert.deepEqual(grandmother.field1c,familyGuid(0x80));
 assert.equal(ansi(grandmother.field8),paternalGrandmother.name);
 assert.equal(ansi(grandmother.fieldc),paternalGrandmother.breed);
}

// Version 2 omits the child-count DWORD, the 64-byte appearance tail and
// each final 196-byte LnZ descriptor row. The loader checks the restored
// owners through the current StreamOut layout.
async function version2File(source,pregnant,setupReader,withAuthoredFamily=false){
 const f=setupReader(source);assert.equal(f.read(false),true);
 const h=f.heap,info=f.info;h.bytes(info,0x5bc44,64).fill(0);
 if(pregnant){
  const {createNativeGenomeCopy}=await import('../../web/petz/native-genome-copy.js'),{createNativeLnzObjectConstruction}=await import('../../web/petz/native-lnz-object-construction.js'),{createNativeLnzObjectCopy}=await import('../../web/petz/native-lnz-object-copy.js'),{createNativeAncestryCopy}=await import('../../web/petz/native-ancestry-copy.js');
  info.field5bb90=createNativeGenomeCopy(f.world).construct(f.world.allocateNativePetConstruction(24),info.field5bb88);
  const unborn=createNativeLnzObjectConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x5a764));createNativeLnzObjectCopy(f.world).assign(unborn,info.field1414);info.field5bba0=unborn;
  const ancestryCopy=createNativeAncestryCopy(f.world);
  if(withAuthoredFamily)authorVersion2Family(f,ancestryCopy);
  else info.field5bb94=ancestryCopy.clone(info.field5bbb4);
  info.field5bb8c=1;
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
 const bytes=new Uint8Array(Buffer.concat([header,legacy.copyBytes(),source.subarray(bodyEnd(source))]));
 const result={bytes,bodyEnd:0x330+legacy.copyBytes().length,rawChecksum:legacy.checksum,normalizedChecksum:normalized.checksum,now:info.field48,guid:h.bytes(info.field5bbb4,0x1c,16).slice()};
 f.retire();return result;
}

async function verifyVersion2Upgrade(source,setupReader,withAuthoredFamily=false){
 for(const pregnant of[false,true]){
  const legacy=await version2File(source,pregnant,setupReader,withAuthoredFamily),f=setupReader(legacy.bytes);f.world.nextUnixTime=()=>legacy.now;
  assert.equal(f.read(false),true);assert.equal(f.world.global66aa28,0xacb0002);assert.equal(f.input.position,legacy.bytes.length);assert.equal(f.info.field5bb8c,Number(pregnant));assert.equal(Boolean(f.info.field5bb90),pregnant);assert.deepEqual(f.heap.bytes(f.info,0x5bc44,64),new Uint8Array(64));assert.deepEqual(f.heap.bytes(f.info.field5bbb4,0x1c,16),legacy.guid);
  if(pregnant)assertVersion2Pregnancy(f.info,legacy.guid,withAuthoredFamily);
  const framed=createNativePetSaveFraming(f.world).frame(f.header,f.info);assert.equal(framed.success,true);assert.equal(new DataView(framed.bytes.buffer,framed.bytes.byteOffset).getUint32(0x318,true),0xacb0003);
  const g=setupReader(framed.bytes);g.world.nextUnixTime=()=>legacy.now;assert.equal(g.read(false),true);assert.equal(g.input.position,framed.bytes.length);assert.equal(g.info.field5bb8c,Number(pregnant));assert.deepEqual(g.heap.bytes(g.info.field5bbb4,0x1c,16),legacy.guid);
  if(pregnant)assertVersion2Pregnancy(g.info,legacy.guid,withAuthoredFamily);
  assert.deepEqual(framed.bytes.subarray(bodyEnd(framed.bytes)),source.subarray(bodyEnd(source)));
  g.retire();f.retire();
 }
}

async function verifyVersion2RejectsRawChecksum(source,setupReader){
 const legacy=await version2File(source,true,setupReader);assert.notEqual(legacy.rawChecksum,legacy.normalizedChecksum);
 const bytes=legacy.bytes.slice(),d=new DataView(bytes.buffer);d.setUint16(0x31e,legacy.rawChecksum,true);d.setUint16(0x31c,0,true);d.setUint16(0x31c,bytes.subarray(0,0x330).reduce((sum,b)=>(sum+b)&65535,0),true);
 const f=setupReader(bytes);f.world.nextUnixTime=()=>legacy.now;assert.equal(f.read(false),false);assert.equal(f.input.position,legacy.bodyEnd);assert.equal(f.info.field5bb8c,1);assert.ok(f.info.field5bb90);assert.equal(f.heap.readPointer(f.info,0x1404),null);assert.equal(f.calls.at(-1),'shell');assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
}

nodeTest('authored Petz save version 2 preserves the unborn pedigree and upgrades to the current framing',async()=>{
 const pet=TEST_PETS.femaleCat,source=authoredCurrentSave(pet,{breed:pet.breed}),before=source.slice();
 await verifyVersion2Upgrade(source,setupAuthoredSave,true);
 assert.deepEqual(source,before);
});
nodeTest('authored Petz save version 2 rejects the raw checksum before loading the thumbnail',async()=>{
 await verifyVersion2RejectsRawChecksum(authoredCurrentSave(),setupAuthoredSave);
});

nodeTest('authored Petz save version 2 adjusts owned history and conception time before creating the thumbnail', async () => {
 const pet = TEST_PETS.femaleCat, play = 0x504c4159, feed = 0x46454544;
 const history = [
  {tag: play, time: 1699999700, value: 35},
  {tag: feed, time: -7, value: 12},
  {tag: play, time: 0x7ffffffe, value: 45},
 ];
 const legacy = await version2File(authoredCurrentSave(pet, {breed: pet.breed, history}), true, setupAuthoredSave, true);
 const before = legacy.bytes.slice(), day = 86400;
 function openAt(elapsed) {
  const f = setupAuthoredSave(legacy.bytes);
  f.world.nextUnixTime = () => legacy.now + elapsed;
  return f;
 }
 function assertHistory({heap, info}, shift) {
  const owner = info.field5bb78, rows = heap.readPointer(owner, 0);
  const word = (allocation, offset) => view(heap, allocation, offset).getInt32(0, true);
  assert.equal(word(owner, 4), 2);
  for (const [index, tag] of [play, feed].entries()) {
   const row = heap.readPointer(rows, index * 4), events = history.filter(event => event.tag === tag);
   const vector = offset => {
    const values = heap.readPointer(row, offset);
    return Array.from({length: word(row, offset + 4)}, (_, i) => word(values, i * 4));
   };
   assert.equal(word(row, 0), tag);
   assert.deepEqual(vector(8), events.map(event => (event.time + shift) | 0));
   assert.deepEqual(vector(20), events.map(event => event.value));
  }
  assert.equal(info.field5bb98, conceptionTime + shift);
 }

 const near = openAt(2 * day - 1);
 assert.equal(near.read(false), true);
 assertHistory(near, 0);
 near.retire();

 const elapsed = 3 * day + 3600, shift = 2 * day;
 const complete = openAt(elapsed);
 assert.equal(complete.read(false), true);
 assert.equal(complete.input.position, legacy.bytes.length);
 assertHistory(complete, shift);
 assert.ok(complete.heap.readPointer(complete.info, 0x1404));
 complete.retire();

 const failed = openAt(elapsed), allocate = failed.world.allocateNativePetConstruction;
 const signal = Object.assign(new Error('thumbnail owner allocation failed'), {nativeCode: 1});
 const bitmapStart = legacy.bodyEnd + 15;
 failed.world.allocateNativePetConstruction = size => {
  if (size === 8 && failed.input.position === bitmapStart) throw signal;
  return allocate(size);
 };
 assert.throws(() => failed.read(false), error => error === signal);
 assert.equal(failed.input.position, bitmapStart);
 assert.equal(failed.heap.readPointer(failed.info, 0x1404), null);
 assertHistory(failed, shift);
 failed.retire();
 assert.deepEqual(legacy.bytes, before);
});

test('version2 old-layout files validate normalized native checksums, retain pregnancy and upgrade through current framing',async()=>{
 const source=original();
 await verifyVersion2Upgrade(source,setupRetailVersionedSave);
 assert.deepEqual(original(),source);
});
test('version2 rejects a raw-stream checksum when normalized pregnancy count changes the checksum',async()=>{
 await verifyVersion2RejectsRawChecksum(original(),setupRetailVersionedSave);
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

nodeTest('authored Petz II missing-breed loader retains its closed stream and exact paths through delete, move and warning',async()=>{
 for(const result of[0,1]){
  const f=await missingBreedLoader(),task=f.api.loadTask(...f.args);assert.deepEqual(task.next().value,{kind:'file-delete',path:'C:\\Snapshot\\Petz Missing Breedz\\'+PETZ2+'.pet'});assert.equal(f.closed(),true);assert.equal(f.destroyed(),false);assert.equal(f.heap.stackDiagnostics().frames,1);
  assert.deepEqual(task.next(result).value,{kind:'file-move',source:'C:\\Snapshot\\Adopted Petz\\'+PETZ2+'.pet',destination:'C:\\Snapshot\\Petz Missing Breedz\\'+PETZ2+'.pet'});
  const dialog=task.next(result);assert.equal(dialog.done,false);assert.equal(dialog.value.kind,'dialog');assert.equal(dialog.value.id,0xb0);assert.equal(f.world.global6696c0,0x44);assert.equal(f.shell.field550,1);assert.equal(f.destroyed(),false);assert.equal(f.heap.stackDiagnostics().frames,1);
  assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.destroyed(),true);assert.equal(f.shell.field550,0);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='open').length,1);assert.deepEqual(f.events.filter(x=>typeof x==='string'),['close','destroy']);f.retire();
 }
});

nodeTest('authored Petz II missing-breed loader preserves the warning shutoff and screensaver gates',async()=>{
 for(const suppress of['shutoff','screensaver']){
  const f=await missingBreedLoader({exists:false,shutoff:suppress==='shutoff'?0:1}),task=f.api.loadTask(...f.args);assert.equal(task.next().value.kind,'file-move');if(suppress==='screensaver')f.ssv.flag10=1;
  assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]==='delete'),false);assert.equal(f.events.some(x=>Array.isArray(x)&&x[0]==='string'),false);assert.equal(f.destroyed(),true);f.retire();
 }
});

nodeTest('authored Petz II missing-breed loader closes the stream once when interrupted and unwinds its frame',async()=>{
 const f=await missingBreedLoader(),task=f.api.loadTask(...f.args),error={nativeCode:7};assert.equal(task.next().value.kind,'file-delete');assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.destroyed(),true);assert.deepEqual(f.events.filter(x=>typeof x==='string'),['close','destroy']);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});

nodeTest('authored Petz II file-open diagnostic respects screensaver suppression and destroys its input',async()=>{
 const f=await missingBreedLoader({open:false}),task=f.api.loadTask(...f.args),first=task.next();assert.equal(first.value.kind,'message-box');assert.equal(f.world.global6696c0,6);assert.equal(f.destroyed(),false);assert.equal(f.heap.stackDiagnostics().frames,3);assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.destroyed(),true);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
 const g=await missingBreedLoader({open:false,screensaver:1});assert.equal(g.api.load(...g.args),false);assert.equal(g.events.some(x=>Array.isArray(x)&&x[0]==='string'),false);g.retire();
});

nodeTest('authored Petz II quarantine resumes without reopening the file or repeating deletion',async()=>{
 const {claimNativeTaskContinuation}=await import('../../web/petz/native-runtime-continuation.js'),f=await missingBreedLoader({shutoff:0});let request;
 assert.throws(()=>f.api.load(...f.args),e=>{request=e.continuation;return Boolean(request);});const task=claimNativeTaskContinuation(request);assert.equal(task.next().value.kind,'file-delete');assert.equal(task.next(1).value.kind,'file-move');assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='open').length,1);assert.equal(f.events.filter(x=>Array.isArray(x)&&x[0]==='delete').length,1);f.retire();
});
