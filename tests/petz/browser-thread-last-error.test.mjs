import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserProcessPlatform} from '../../web/petz/browser-process-platform.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativeReadFilePlatform} from '../../web/petz/browser-native-read-file-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createBrowserDirectoryWatchPlatform} from '../../web/petz/browser-directory-watch-platform.js';
import {createBrowserDevicePlatform} from '../../web/petz/browser-device-platform.js';
// Win32 keeps one last-error value per thread. The world is assembled with the
// same platforms in the same Object.assign order as browser-native-application.js,
// so whichever platform's getLastError wins must read the value the last failing
// call wrote, whatever platform made that call.
function productionWorld(){
 const lastError={value:0},module={},heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n),lastError}),world={...heap.hostServices};
 const surface=createBrowserSurfacePlatform(heap,{lastError});
 Object.assign(world,surface.hostServices,createBrowserProcessPlatform({modules:[{module,path:'C:\\Petz\\Petz 5.exe'}],mainModule:module,workArea:()=>({left:0,top:0,right:1024,bottom:768}),lastError}).hostServices);
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Adopted Petz\\Cat.pet',bytes:Uint8Array.of(1)},{path:'C:\\Petz\\RunAway Petz\\Cat.pet',bytes:Uint8Array.of(2)}],directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Petz\\RunAway Petz'],currentDirectory:'C:\\Petz',lastError});
 Object.assign(world,fs.hostServices);
 Object.assign(world,createBrowserNativeReadFilePlatform({filesystem:fs,fallback:{...world}}).hostServices);
 installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:Array(20).fill(0),lastError}));
 Object.assign(world,createBrowserDirectoryWatchPlatform({filesystem:fs,entry:{},runThread:()=>0,fallbackHostServices:{...world}}).hostServices);
 Object.assign(world,createBrowserDevicePlatform({fallback:{...world},debug:()=>{},lastError}).hostServices);
 return {world,fs};
}
const format=(world,code)=>{const out=new Uint8Array(260);return world.formatMessageA(0x1000,null,code,0x400,out,260,null);};
test('a failed MoveFileA after the startup MMouse open reads its own error and FormatMessageA formats it',()=>{
 const {world}=productionWorld();
 assert.equal(world.createFileA('\\\\.\\MMouse.VxD',0,0,null,1,0x4000000,null),0xffffffff);assert.equal(world.getLastError(),50);
 assert.equal(world.moveFileA('C:\\Petz\\Adopted Petz\\Dog.pet','C:\\Petz\\RunAway Petz\\Dog.pet'),0);assert.equal(world.getLastError(),2);assert.ok(format(world,2)>0);
 assert.equal(world.moveFileA('C:\\Petz\\Adopted Petz\\Cat.pet','C:\\Petz\\RunAway Petz\\Cat.pet'),0);assert.equal(world.getLastError(),183);assert.ok(format(world,183)>0);
 assert.equal(world.moveFileA('C:\\Petz\\Adopted Petz\\Cat.pet','C:\\Petz\\Missing\\Cat.pet'),0);assert.equal(world.getLastError(),3);assert.ok(format(world,3)>0);
});
test('every platform writes the one thread slot that the world GetLastError reads',()=>{
 const {world,fs}=productionWorld();
 assert.equal(world.createFileA('C:\\Petz\\Missing.dat',0x80000000,1,null,3,0,null),0xffffffff);assert.equal(world.getLastError(),2);
 assert.equal(world.createCompatibleDC({}),null);assert.equal(world.getLastError(),87);
 assert.equal(world.getModuleFileNameA({},new Uint8Array(8),8),0);assert.equal(world.getLastError(),126);
 assert.equal(world.getPaletteEntries({},0,1,new Uint8Array(4)),0);assert.equal(world.getLastError(),6);
 assert.equal(world.createDirectoryA('C:\\Petz\\RunAway Petz',null),0);assert.equal(world.getLastError(),183);
 assert.equal(world.globalLock({}),null);assert.equal(world.getLastError(),6);
 assert.equal(world.findFirstChangeNotificationA('C:\\Petz\\Missing',0,1),-1);assert.equal(world.getLastError(),3);
 fs.setLastError(112);assert.equal(world.getLastError(),112);
});
// Success paths as measured on Windows 11 kernel32 (SetLastError(1234), call,
// GetLastError): MoveFileA, CreateDirectoryA and GlobalReAlloc keep the prior
// value; CreateFileA OPEN_EXISTING and GlobalUnlock reaching zero clear it.
test('success paths keep or clear the slot as kernel32 does',()=>{
 const {world}=productionWorld(),fail=()=>{world.createCompatibleDC({});assert.equal(world.getLastError(),87);};
 fail();assert.equal(world.moveFileA('C:\\Petz\\Adopted Petz\\Cat.pet','C:\\Petz\\RunAway Petz\\Cat2.pet'),1);assert.equal(world.getLastError(),87);
 fail();assert.equal(world.createDirectoryA('C:\\Petz\\Skinz',null),1);assert.equal(world.getLastError(),87);
 const memory=world.globalAlloc(2,4);fail();assert.equal(world.globalReAlloc(memory,8,2),memory);assert.equal(world.getLastError(),87);
 world.globalLock(memory);world.globalLock(memory);fail();assert.equal(world.globalUnlock(memory),true);assert.equal(world.getLastError(),87);assert.equal(world.globalUnlock(memory),false);assert.equal(world.getLastError(),0);world.globalFree(memory);
 fail();const handle=world.createFileA('C:\\Petz\\RunAway Petz\\Cat2.pet',0x80000000,1,null,3,0,null);assert.notEqual(handle,0xffffffff);assert.equal(world.getLastError(),0);assert.equal(world.closeHandle(handle),1);
});
