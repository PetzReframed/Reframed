import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {createNativeCasePetPopup} from './native-case-pet-popup.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
// Browser-only choice; original breed command IDs stay 3000 + descriptor row.
export const NATIVE_ADOPTION_RANDOM_COMMAND=0xef01;
// Port addition: "Petz Looking for a Home" after Random (native-adoption-rehome.js).
export const NATIVE_ADOPTION_LOOKING_COMMAND=0xef02;
export function nativeAdoptionEligibleBreedCount(world){
 const skip=world.nativePigsBunnies===true?0:(world.getShlGlobals().field278===2?1:0)+1;
 return Math.max(0,(world.global66a59c|0)-skip);
}
// Sprite_Adpt Pick A Pet 4dddc0..4ddfda. Builds one MENUITEMINFOA row per
// installed breed (wID 3000+row) and queues command 9 at the button's top-right
// corner. Both watcher events are paused here; only a chosen breed (4ddfe0)
// resumes them. The breed count and descriptor/thumbnail vectors are live reads.
// getNativeAdoptionPetMenuStackBytes(340) supplies the original automatic bytes.
export function createNativeAdoptionPetMenu(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Adoption pet menu requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),shell=()=>call('getShlGlobals');
 const global=n=>world[n]===undefined?fail(n):world[n];
 function request(actor,slot){
  const heap=nativeRuntimeMemoryFor(actor),s=actor?.execution;if(!heap||!isNativeAdoptionSpriteTable(s?.field0))fail('canonical actual Adoption sprite');
  const bytes=call('getNativeAdoptionPetMenuStackBytes',0x154);if(!(bytes instanceof Uint8Array)||bytes.length!==0x154)fail('340 automatic bytes');
  const raw=heap.registerStackStorage(bytes),at=o=>o-16,span=(o,n)=>heap.bytes(raw,at(o),n),b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length);
  try{
   s.field3d04=slot|0;
   const owner=shell(),old=owner.field75c;if(!nil(old))call('destroyMenu',old);
   const menu=call('createPopupMenu');heap.writePointer(raw,at(0x1c),menu);owner.field75c=menu;
   span(0x24,44).fill(0);
   for(const name of ['global6597f0','global6597f4']){const watcher=global(name);if(!nil(watcher)){const event=watcher.field0;watcher.flag14=1;call('resetEvent',event);}}
   //Port switch (native-pigs-bunnies.js): every sorted breed is listed, Pig and Bunny included, as in Petz 4.
   const skip=world.nativePigsBunnies===true?0:(shell().field278===2?1:0)+1;d.setInt32(at(0x20),skip,true);
   let row=0;
   if(((global('global66a59c')|0)-skip)>0)do{
    const rows=global('global66a598'),name=nativeRuntimeMemoryFor(rows).bytes(rows,row*0x430+0x330,0x100),end=name.indexOf(0);if(end<0)fail('terminated breed name');
    const local=span(0x64,0xf0);if(end+1>local.length)fail('bounded breed name');local.set(name.subarray(0,end+1));
    use('translateNativeAdoptionMenuLabel47b0a0',(o,t)=>translateNativeShellLabel(o,t,world),shell(),local);
    d.setUint32(at(0x24),0x2c,true);d.setUint32(at(0x28),0x1b,true);d.setUint32(at(0x2c),0,true);d.setUint32(at(0x30),0,true);d.setUint32(at(0x34),row+0xbb8,true);d.setUint32(at(0x38),0,true);
    const thumbnails=s.field3d18;heap.writePointer(raw,at(0x3c),nativeRuntimeMemoryFor(thumbnails).readPointer(thumbnails,row*4));
    const live=global('global66a598'),descriptor=nativeRuntimeMemoryFor(live).bytes(live,row*0x430,0x430);
    heap.writePointer(raw,at(0x40),use('selectNativeAdoptionMenuIcon4d70a0',(o,desc)=>createNativeCasePetPopup(world).selectIcon(o,desc),global('global66a968'),descriptor));
    d.setUint32(at(0x4c),local.indexOf(0),true);d.setUint32(at(0x44),0,true);heap.writePointer(raw,at(0x48),local);
    call('insertMenuItemA',heap.readPointer(raw,at(0x1c)),row,1,span(0x24,44));
    row++;
   }while(row<((global('global66a59c')|0)-d.getInt32(at(0x20),true)));
   // Insert ahead of the original rows without changing their command IDs or thumbnails.
   span(0x24,44).fill(0);const randomLabel=span(0x64,0xf0);randomLabel.set([82,97,110,100,111,109,0]);
   use('translateNativeAdoptionMenuLabel47b0a0',(o,t)=>translateNativeShellLabel(o,t,world),shell(),randomLabel);
   d.setUint32(at(0x24),44,true);d.setUint32(at(0x28),0x1b,true);d.setUint32(at(0x30),row===0?3:0,true);d.setUint32(at(0x34),NATIVE_ADOPTION_RANDOM_COMMAND,true);
   heap.writePointer(raw,at(0x3c),null);heap.writePointer(raw,at(0x40),null);heap.writePointer(raw,at(0x48),randomLabel);d.setUint32(at(0x4c),randomLabel.indexOf(0),true);
   call('insertMenuItemA',menu,0,1,span(0x24,44));
   const looking=world.nativeAdoptionRehome?.looking();
   if(looking){span(0x24,44).fill(0);const text=span(0x64,0xf0);text.fill(0);text.set(looking.label.subarray(0,0xef));d.setUint32(at(0x24),44,true);d.setUint32(at(0x28),0x1b,true);d.setUint32(at(0x30),looking.state,true);d.setUint32(at(0x34),NATIVE_ADOPTION_LOOKING_COMMAND,true);
    heap.writePointer(raw,at(0x3c),null);heap.writePointer(raw,at(0x40),null);heap.writePointer(raw,at(0x48),text);d.setUint32(at(0x4c),text.indexOf(0),true);call('insertMenuItemA',menu,1,1,span(0x24,44));}
   const button=s.field3d04!==0?16:0;d.setInt32(at(0x14),s['field'+(0x3c68+button).toString(16)],true);d.setInt32(at(0x18),s['field'+(0x3c64+button).toString(16)],true);
   call('clientToScreen',shell().field540,span(0x14,8));
   const current=shell().field75c,x=d.getInt32(at(0x14),true),y=d.getInt32(at(0x18),true);d.setInt32(at(0x50),9,true);
   const position=shell();position.field504=x;position.field508=y;shell().flag50c=1;heap.writePointer(raw,at(0x54),current);
   use('queueNativeAreaNotice',(o,r)=>createNativeApplicationNotice(world).queue(o,r),global('global6587e0'),span(0x50,20));
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{request,hostServices:{requestNativeAdoptionPet4dddc0:request}};
}
