import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
// Shared Toy pickup4ebad0/release4ebb50 and their Alpo4a76f0/4a7720 bases.
// The caller validates the captured class table; live child virtuals are reloaded.
export function createNativeToyPickup(world,invokeVirtual){
 const nil=v=>v===null||v===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native toy pickup requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native toy pickup requires synchronous ${name}.`);return value;};
 const child=(actor,slot,...args)=>invokeVirtual===undefined?call('invokeNativeToyPickupVirtual',actor,actor.execution.field0,slot,...args):invokeVirtual(actor,actor.execution.field0,slot,...args);
 const notify=(...args)=>world.notifyNativeToyPickup===undefined?createNativeAlpoDestruction(world).notify(...args):call('notifyNativeToyPickup',...args);
 const reset=(film,value)=>world.resetNativeToyPickupFilmstrip===undefined?createNativeFilmstripPlayback(world).reset(film,value):call('resetNativeToyPickupFilmstrip',film,value);
 const select=(film,name)=>world.selectNativeToyPickupFilmstrip===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyPickupFilmstrip',film,name);
 function basePickup(actor){child(actor,0x2a8,0,-1);notify(2,actor,actor.execution.field3c38,0);}
 function baseRelease(actor){const bytes=nativeRuntimeMemoryFor(actor).bytes(actor),speed=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getFloat64(0x3bd0,true);if(speed<30||Number.isNaN(speed)){child(actor,0x2a8,1,-1);notify(3,actor,actor.execution.field3c48,0);}else notify(5,actor,actor.execution.field3c48,0);}
 function pickup(actor,name){const s=actor.execution;basePickup(actor);
  if(s.flag3666&&!nil(s.field3c24)&&child(actor,0x18c,5)===-1){reset(s.field3c24,1);if(nil(name))name='GrabbedA';select(s.field3c24,name);child(actor,0x1f8);}
  if(s.field3654!==0){const source=s.field3650,heap=nativeRuntimeMemoryFor(actor),src=heap.bytes(source),target=world.global647d28,dst=target instanceof Uint8Array?target:nativeRuntimeMemoryFor(target)?.bytes(target);if(!dst||src.length<576||dst.length<576)throw Error('Native toy pickup requires original 576-byte global647d28 Banner storage.');const a=new DataView(src.buffer,src.byteOffset,src.byteLength),b=new DataView(dst.buffer,dst.byteOffset,dst.byteLength);for(let i=0;i<576;i+=4)b.setUint32(i,a.getUint32(i,true),true);}
 }
 function release(actor,dropped,resting,preserveOrigin=false){const s=actor.execution;baseRelease(actor);
  if(s.flag3666&&!nil(s.field3c24)&&child(actor,0x18c,5)===-1){reset(s.field3c24,preserveOrigin?1:0);if(nil(dropped))dropped='DroppedA';select(s.field3c24,dropped);if(nil(resting))resting='RestingA';select(s.field3c24,resting);return;}
  child(actor,0x208);
 }
 return{pickup,release,basePickup,baseRelease};
}
