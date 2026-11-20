import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetCatFightHelpers} from './native-pet-cat-fight-helpers.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
// Pet544,528820..52895e.32 automatic bytes; diagnostic4098f0 is RET.
export function createNativePetViewportReturn(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native viewport return requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native viewport return requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0;
 const shl=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
 function edge(shell,offset){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const rect=shell.field2ac;if(rect&&typeof rect==='object')return rect[['left','top','right','bottom'][(offset-0x2ac)/4]];return shell['field'+offset.toString(16)];}
 function child(a,t,slot,...args){if(world.invokeNativePetViewportReturnVirtual!==undefined)return call('invokeNativePetViewportReturnVirtual',a,t,slot,...args);if(slot===0x47c)return createNativePetGoalPause(world).child(a,t,slot,...args);return createNativePetCatFightHelpers(world).invoke(a,t,slot,...args);}
 function select(actor,out){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetViewportReturnStackBytes',actor,32);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native viewport return requires shared actor and32 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),flags=views.record(0,8),point=views.record(8,8),rect=views.record(16,16),s=actor.execution;
  function body(){child(actor,s.field0,0x328,rect,actor);const right=(edge(shl(),0x2b4)-50)|0,left=(edge(shl(),0x2ac)+50)|0,bottom=(edge(shl(),0x2b8)-50)|0,top=(edge(shl(),0x2b0)+50)|0,rx=rect.field0,rr=rect.field8;flags.field4=top;const beyondRight=rx>right,rt=rect.field4;flags.flag0=Number(rr<left);flags.flag1=Number(beyondRight);const beyondBottom=rt>bottom;flags.flag2=Number(beyondBottom);const above=rect.fieldc<top;flags.flag3=Number(above);
   if(!beyondRight&&!flags.flag0&&!beyondBottom&&!above)return false;if(low(child(actor,s.field0,0x47c)))return false;
   const p=child(actor,s.field0,0x318,point,actor),x=p.field0;out.field0=x;const isRight=flags.flag1,y=p.field4;out.field4=y;
   if(isRight)out.field0=(right-s.field3e04)|0;if(flags.flag0)out.field0=(s.field3e04+left)|0;if(flags.flag2)out.field4=(bottom-s.field3e08)|0;if(flags.flag3){const height=s.field3e08,bound=flags.field4;out.field4=(height+bound)|0;}return true;
  }
  let result;try{result=body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);return result;
 }
 return{select};
}
