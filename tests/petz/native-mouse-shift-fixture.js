// Shared Node/module-worker component fixture. These explicitly arranged owners
// exercise native Mouse +108; this does not claim natural Mouse carrying behavior.
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMouseUpdate} from '../../web/petz/native-mouse-update.js';
import {createNativeRegionAdd} from '../../web/petz/native-region-add.js';
import {createNativeShiftSpriteUpdate} from '../../web/petz/native-shift-sprite-update.js';
export function runMouseShiftFixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n),getShell:()=>({field288:0,field28c:0,field290:1024,field294:768})},make=()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),actor=make(),child=make(),s=actor.execution,c=child.execution;
 const film=createNativeTextureBitmapStorage(world.allocateNativePetConstruction(0x150));film.fieldc=2;film.field11c.field4=100;film.field11c.field0=80;film.field112=0;
 Object.assign(s,{field330c:child,field3310:0,field3c24:film,field140:10,field144:20,field148:110,field14c:100,field32fc:child});
 Object.assign(c,{field3310:-1,field140:0,field144:0,field148:40,field14c:60});
 const cv=createNativeHeapRecordViews(heap,heap.owner(child));for(const offset of[0x160,0x16c,0x18c])cv.pointers.add(offset);createNativeRegionAdd(world).add(cv.record(0x160,0x34),{field0:300,field4:400,field8:330,fieldc:450});
 createNativeMouseUpdate(world).invoke(actor,NATIVE_MOUSE_SPRITE_TABLES.root,0x108);
 const v=createNativeHeapRecordViews(heap,heap.owner(actor));v.pointers.add(0x160);const region=v.record(0x160,0x34),raw=heap.bytes(region.field0),rows=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 const result={rect:[c.field140,c.field144,c.field148,c.field14c],dirty:c.flag3bcc,regions:Array.from({length:region.field4},(_,i)=>[0,4,8,12].map(o=>rows.getInt32(i*16+o,true))),stack:heap.stackDiagnostics()};
 s.field0={address:0x1234};try{createNativeShiftSpriteUpdate(world).updateShiftSprite(actor);}catch(error){result.unknownError=error.message;}
 return result;
}
