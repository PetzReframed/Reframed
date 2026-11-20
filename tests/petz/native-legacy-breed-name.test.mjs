import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLegacyBreedName,NATIVE_LEGACY_BREED_NAMES} from '../../web/petz/native-legacy-breed-name.js';
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],world={...heap.hostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(165),stricmp:(a,b)=>{calls.push(text(b));const x=text(a).toLowerCase(),y=text(b).toLowerCase();return x===y?0:x<y?-1:1;}};
 const name=world.allocateNativePetConstruction(256),api=createNativeLegacyBreedName(world);
 const set=s=>{name.fill(165);name.set(ansi(s));};return{heap,world,calls,name,api,set};
}
test('all forty original ANSI spellings map through the native species table',()=>{
 const f=fixture(),dogs=['Bulldog','Chihuahua','Great Dane','Mutt','Scottish Terrier'],cats=['B+W Shorthair','Calico','Orange Shorthair','Persian','Siamese'];
 for(let i=0;i<40;i++){f.set(NATIVE_LEGACY_BREED_NAMES[i].toUpperCase());assert.equal(f.api.map(i<20?1:0,f.name),true);const expected=(i<20?dogs:cats)[i%5];assert.equal(text(f.name),expected);assert.equal(f.name[expected.length],0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('every nonzero DWORD selects dogs; misses preserve every destination byte',()=>{
 const f=fixture();for(const type of[-1,2,5,0xffffffff]){f.set('Rottweiler');assert.equal(f.api.map(type,f.name),true);assert.equal(text(f.name),'Great Dane');}
 for(const[type,name]of[[0,'Bulldog'],[1,'Persan'],[0,'Unknown']]){f.set(name);const before=f.name.slice();f.calls.length=0;assert.equal(f.api.map(type,f.name),false);assert.deepEqual(f.name,before);assert.equal(f.calls.length,20);}
});
test('first match stops comparison and copies through NUL without clearing tail',()=>{
 const f=fixture();f.set('Boxer');const before=f.name.slice();assert.equal(f.api.map(1,f.name),true);assert.deepEqual(f.calls,['Bulldog','Chihuahua','Great Dane','Mutt','Scottish Terrier','Boxer']);assert.deepEqual(f.name.subarray(8),before.subarray(8));
});
test('native comparison sees registered automatic bytes and copy rereads canonical contents',()=>{
 const f=fixture();f.set('anything');let count=0;f.world.stricmp=(_a,b)=>{assert.equal(f.heap.stackDiagnostics().frames,1);if(count++===0){b.set(ansi('Native'));return 0;}assert.fail('stopped at first match');};assert.equal(f.api.map(1,f.name),true);assert.equal(text(f.name),'Native');assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native comparison failure unwinds automatic storage',()=>{
 const f=fixture(),error={nativeCode:7};f.set('Persan');f.world.stricmp=()=>{throw error;};assert.throws(()=>f.api.map(0,f.name),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('each comparison reloads the live CRT callback after the previous nonmatch',()=>{
 const f=fixture();f.set('anything');const calls=[];
 f.world.stricmp=(_a,b)=>{calls.push(['first',text(b)]);f.world.stricmp=(_next,c)=>{calls.push(['replacement',text(c)]);return 0;};return 1;};
 assert.equal(f.api.map(1,f.name),true);assert.equal(text(f.name),'Chihuahua');assert.deepEqual(calls,[['first','Bulldog'],['replacement','Chihuahua']]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
