import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
// Alpo1a0 4a7780..4a788a; CursorManager45e940..45e96f and400 POINTs5a9640.
// Starter and ball modules import the same +1a0 and +40 EXE exports as the bowl.
// Every Pet breed table, like the Mouse, keeps Alpo +1a0/+34/+38/+40 (4a7780/48d490/4a80a0/4a82b0);
// so do the picture frames (Yellow Picture Frame root 249c), which a player can carry.
const heldToy=table=>nativeStarterToyKind(table)||nativeAdoptionBallKind(table);
const offsets=new Map([[300,[-10,17]],[301,[-10,19]],[302,[-10,21]],[303,[-10,23]],[320,[-14,-3]],[321,[-17,-3]],[322,[-18,-3]],[323,[-21,-3]],[324,[-23,-3]],[325,[-24,-3]],[340,[-10,0]],[341,[-9,-2]],[342,[-8,-4]],[343,[-8,-7]],[344,[-8,-8]],[345,[-8,-10]],[360,[-14,-2]],[361,[-10,-3]],[362,[-7,-4]],[363,[-5,-5]],[364,[-3,-5]]]);
export function createNativeAlpoGrabbed(world,invokeVirtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Alpo grabbed requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Alpo grabbed requires synchronous ${n}.`);return r;};
 const child=(actor,slot,...args)=>{const table=actor.execution.field0;if(invokeVirtual)return invokeVirtual(actor,table,slot,...args);if(table===NATIVE_MOUSE_SPRITE_TABLES.root||table===NATIVE_CASE_TABLES.root||isNativeBreedVtable(table)){if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);if(slot===0x34||slot===0x40){const p=slot===0x34?createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args):createNativeLightFrameHost(world).invoke(actor,table,slot,...args);args[0].field0=p.x;args[0].field4=p.y;return args[0];}}if(slot===0x40&&heldToy(table))return createNativeLightFrameHost(world).invoke(actor,table,slot,...args);return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);};
 function adjust(manager,p){const index=manager.field120;if(index<0)return;if(!Number.isInteger(index)||index>=400)throw Error('Native Alpo grabbed requires reached cursor offset table address.');const row=offsets.get(index)??[0,0];p.field0=(p.field0+row[0])|0;p.field4=(p.field4+row[1])|0;}
 function run(actor){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),v=createNativeHeapRecordViews(heap,raw),p=v.record(0,8),out=v.record(8,8),s=actor.execution;
  try{
   if(s.flag3bac){const shell=call('getShlGlobals');p.field0=shell.field2f8;p.field4=shell.field2fc;adjust(world.global663238,p);child(actor,0x40,out,p.field0,p.field4);}
   else{if(s.flag3bc0){const current=call('getShlGlobals'),previous=call('getShlGlobals'),dx=(current.field2f8-previous.field300)|0,dy=(current.field2fc-previous.field304)|0;s.field3bc4=(s.field3bc4+dx)|0;s.field3bc8=(s.field3bc8+dy)|0;}
    else{const returned=child(actor,0x34,out);s.field3bc4=returned.field0;const y=returned.field4;s.flag3bc0=1;s.field3bc8=y;}
    p.field0=s.field3bc4;p.field4=s.field3bc8;adjust(world.global663238,p);child(actor,0x38,out,p.field0,p.field4);
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot){if((table===NATIVE_MOUSE_SPRITE_TABLES.root||table===NATIVE_CASE_TABLES.root||isNativeBreedVtable(table)||['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','xmaslight','bugbarn','legacyroach','legacyglobe','vacuum','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','chest','pillow','post','clock','brush','bowl','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','hotc','spra','mist','musicbox','seed','wcan','bfly','danc','ppom'].includes(nativeFamilyRoomToyKind(table))||isNativePictureFrameTable(table)||heldToy(table))&&slot===0x1a0)return run(actor);return call('invokeUnknownNativeAlpoGrabbedVirtual',actor,table,slot);}
 return{run,invoke,adjust};
}
