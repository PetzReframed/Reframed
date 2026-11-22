import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {createNativePhotoDialog,nativePhotoPetOrder,NATIVE_PHOTO_DIALOG} from '../../web/petz/native-photo-dialog.js';
import {createBrowserNativeResourceLabels} from '../../web/petz/browser-native-resource-labels.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
// Petz Photo with more than two pets out (owner, 2026-11-22): Take Other Petz Photo (0x41d, 418900 type 1) is shown as
// Take Next Petz Photo and steps through every pet, wrapping; Take Both Petz Photo (0x41e, type 2) reads Take All Petz
// Photo while more than two pets are out. The pets here are made by this file: scene children with a pet class table
// (the scene query's own test, native-scene-candidate-query.js), an adopted id (+3694) and the host byte (+3e14).
const PET=Object.freeze({address:0x5b7e28});
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const pet=(id,host=0)=>({execution:{field0:PET,flag1c8:0,field3430:{flag8:0},field3694:id,flag3e14:host}});
function fixture(pets,rows=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],items=new Map(),item=id=>{if(!items.has(id))items.set(id,{id});return items.get(id);};
 const record=(size,pointers=[])=>{const raw=heap.hostServices.allocateNativePetConstruction(size);heap.bytes(raw).fill(0);return nativePlainHeapRecord(heap,raw,0,size,pointers);};
 const shell=record(0x764,[0x2c8,0x518,0x540,0x544]);shell.field30=1;shell.field518={module:'Petz 5.exe'};shell.field540={hwnd:'main'};shell.field544=shell.field540;
 const raw=heap.hostServices.allocateNativePetConstruction(0x18c);heap.bytes(raw).fill(0);const dlg=createNativeShellOptionsStorage(raw);dlg.field2c=256;
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getShell:()=>shell,getPetLifecycleGlobals:()=>dlg,getNativeApplicationGlobals:()=>dlg,getNativeShellGlobalStorage:()=>({global668a84:null}),global6587d0:0,
  loadStringA:(module,id,out)=>{out[0]=0;return 0;},getWindowRect:(w,r)=>{r.field0=0;r.field4=0;r.field8=500;r.fieldc=330;return 1;},getDlgItem:(w,id)=>item(id),checkDlgButton:()=>{},
  setDlgItemTextA:(w,id,b)=>calls.push(['text',id,ansi(b)]),enableWindow:(c,v)=>calls.push(['enable',c.id,v]),loadNativePhotoBitmap43d350:()=>0,global66a810:{field38:0}};
 const f={heap,shell,dlg,world,calls,target:()=>heap.readPointer(shell,0x2c8)};
 f.scene=list=>{const children=world.allocateNativePetConstruction(Math.max(4,list.length*4));heap.bytes(children).fill(0);list.forEach((p,i)=>heap.writePointer(children,i*4,p));world.global66a820={field114:list.length,field10c:3,field110:children,flag109:0};};
 f.scene(pets);
 // The roster (LoadInfo rows of 0x430 bytes, the adopted id at +0), in adopted order.
 const roster=world.allocateNativePetConstruction(Math.max(0x430,rows.length*0x430));heap.bytes(roster).fill(0);rows.forEach((id,row)=>heap.bytes(roster,row*0x430,2).set([id&255,id>>8]));world.global66aa00=roster;world.global66aa04=rows.length;
 return f;
}
const shown=f=>{const out=f.calls.filter(c=>c[0]==='enable'||c[1]===0x41e);f.calls.length=0;return out;};

test('the catalog shows Take Other Petz Photo as Take Next Petz Photo; Take Both Petz Photo keeps its name there',()=>{
 const mainModule={},resolve=createBrowserNativeResourceLabels({mainModule,i18n:createBrowserI18n()}),base={module:mainModule,resourceType:5,id:135,entry:NATIVE_PHOTO_DIALOG,part:'control',controlClass:128,controlStyle:0x50012f00};
 assert.equal(resolve({...base,controlId:1053,original:'Take &Other Petz Photo'}),'Take &Next Petz Photo');
 assert.equal(resolve({...base,controlId:1054,original:'Take &Both Petz Photo'}),'Take &Both Petz Photo');
 // The caption the game sets for more than two pets is not a catalog entry: it is shown as it is set.
 assert.equal(resolve({...base,part:'initializedControl',controlId:1054,original:'Take &Both Petz Photo',nativeText:'Take A&ll Petz Photo'}),null);
});
test('WM_INITDIALOG: no pet disables the three Take buttons, one pet enables Take Another alone, two or more enable all; above two the third button reads Take All Petz Photo',()=>{
 for(const [count,enabled,caption] of [[0,[0,0,0],null],[1,[1,0,0],null],[2,[1,1,1],null],[3,[1,1,1],'Take A&ll Petz Photo'],[4,[1,1,1],'Take A&ll Petz Photo']]){
  const f=fixture([]),h={hwnd:'photo'};assert.equal(createNativePhotoDialog(f.world).procedure(h,0x110,0,count),1);
  assert.deepEqual(shown(f),[['enable',0x41c,enabled[0]],['enable',0x41d,enabled[1]],['enable',0x41e,enabled[2]],...(caption?[['text',0x41e,caption]]:[])],`${count} pets`);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('0x85d (the pets changed): the buttons and the third button\'s caption follow the pets in the scene, hosts counted, and the photographed pet is kept or becomes the first',()=>{
 const a=pet(3001),b=pet(3002),c=pet(3003),d=pet(3004),host=pet(9000,1),f=fixture([a]),h={hwnd:'photo'},dialog=createNativePhotoDialog(f.world),changed=list=>{f.scene(list);assert.equal(dialog.procedure(h,0x85d,0x84a50000,0),0);return shown(f);};
 const one=[['enable',0x41c,1],['enable',0x41d,0],['enable',0x41e,0],['text',0x41e,'Take &Both Petz Photo']],two=[['enable',0x41c,1],['enable',0x41d,1],['enable',0x41e,1],['text',0x41e,'Take &Both Petz Photo']],more=[...two.slice(0,3),['text',0x41e,'Take A&ll Petz Photo']];
 assert.deepEqual(changed([a]),one);assert.equal(f.target(),a);
 assert.deepEqual(changed([a,b]),two);assert.equal(f.target(),a,'kept');
 assert.deepEqual(changed([a,b,c]),more);
 assert.deepEqual(changed([a,b,c,d]),more);
 assert.deepEqual(changed([b,host]),two,'a pet and a host: two');assert.equal(f.target(),b,'the photographed pet left: the first pet');
 assert.deepEqual(changed([b,host,c]),more,'two pets and a host: all');
 assert.deepEqual(changed([b,c]),two,'two again: Both again');
 assert.deepEqual(changed([]),[['enable',0x41c,1],['enable',0x41d,0],['enable',0x41e,0],['text',0x41e,'Take &Both Petz Photo']],'the original enables Take Another here whatever the count');assert.ok(!f.target(),'no pet: none');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the order of Take Next Petz Photo: the pets out in adopted (roster) order, then every host in scene order',()=>{
 const order=(scene,rows)=>nativePhotoPetOrder(scene.length,rows,i=>scene[i].id,i=>scene[i].host===true);
 assert.deepEqual(order([{id:3001}],[3001]),[0]);
 assert.deepEqual(order([{id:3002},{id:3001}],[3001,3002]),[1,0]);
 assert.deepEqual(order([{id:3003},{id:3001},{id:3002}],[3001,3002,3003]),[1,2,0]);
 assert.deepEqual(order([{id:3004},{id:3003},{id:3001},{id:3002}],[3001,3002,3003,3004]),[2,3,1,0]);
 assert.deepEqual(order([{id:9000,host:true},{id:3002},{id:3001}],[3001,3002,3003]),[2,1,0],'a host after the adopted pets; a roster pet that is not out has no place');
 assert.deepEqual(order([{id:9001,host:true},{id:3001},{id:9000,host:true},{id:3002}],[3002,3001]),[3,1,0,2]);
});
// DoPhotoDialog 418900 itself, as far as the shutter: this fixture has no cursor (66a338), so each press stops there
// with the photo dialog's own explicit failure, after Shell +2c8 has taken the pet the photo would be of.
test('Take Next Petz Photo (418900 type 1) steps through every pet out and wraps to the first; Take Another (type 0) and the all-together photo (type 2) leave the photographed pet as it is',()=>{
 const press=(f,type)=>{assert.throws(()=>createNativePhotoDialog(f.world).photoTask(type).next(),/Native photo dialog requires global66a338\./);return f.target();};
 {const a=pet(3001),f=fixture([a],[3001]);assert.equal(press(f,1),a,'one pet: itself');assert.equal(press(f,1),a);}
 {const a=pet(3001),b=pet(3002),f=fixture([a,b],[3001,3002]);assert.deepEqual([press(f,0),press(f,1),press(f,1),press(f,1)],[a,b,a,b],'two pets: the other, and back, as the original');}
 {const a=pet(3001),b=pet(3002),c=pet(3003),f=fixture([c,a,b],[3001,3002,3003]);assert.equal(press(f,0),c,'no pet yet: the first in the scene');
  assert.deepEqual([press(f,1),press(f,1),press(f,1),press(f,1)],[a,b,c,a],'three pets: adopted order, wrapping');
  assert.equal(press(f,0),a,'Take Another: the same pet');assert.equal(press(f,2),a,'all together: the photographed pet stays');assert.equal(press(f,1),b,'and the next step goes on from it');}
 {const a=pet(3001),b=pet(3002),c=pet(3003),host=pet(9000,1),f=fixture([a,host,b,c],[3002,3001,3003]);assert.equal(press(f,0),a);
  assert.deepEqual([press(f,1),press(f,1),press(f,1),press(f,1),press(f,1)],[c,host,b,a,c],'four out: the adopted pets in roster order, then the host, then the first again');}
 {const a=pet(3001),first=pet(9000,1),second=pet(9001,1),f=fixture([first,a,second],[3001]);assert.equal(press(f,0),first);
  assert.deepEqual([press(f,1),press(f,1),press(f,1)],[second,a,first],'two hosts: both, in scene order, after the adopted pet');}
});
