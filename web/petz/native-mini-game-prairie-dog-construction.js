import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMiniGameBase} from './native-mini-game-base.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {nativePrairieDogView,NATIVE_PRAIRIE_DOG_TABLES as T} from './native-mini-game-prairie-dog-storage.js';
// MG_PrarieDog5909a0..590c1f; destructor590c50..590d6c and wrapper590c20.
// Constructor allocates no derived children; Init320 owns their later creation.
export function createNativePrairieDogConstruction(world){
 const nil=x=>x===0||x===null,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error('Native Prairie Dog construction requires '+n+'.');const r=world[n](...a);if(r?.then)throw Error('Native Prairie Dog construction requires synchronous '+n+'.');return r;};
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativePrairieDogStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Prairie Dog requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function publish(s){const vb=s.field130;s.field0=T.root;s.field3430.field0=T.host;s.field364c.field0=T.member;s['field'+(vb.field4+0x130).toString(16)].field0=T.head;}
 function construct(raw,controller,area,virtualBase=1){const actor=nativePrairieDogView(raw),s=actor.execution,f=frame(actor,8),local=f.v.record(0,8);f.h.writePointer(f.raw,4,actor);local.field0=0;try{if(virtualBase!==0){s.field130=T.vb;s.field3434=T.hostVb;local.field0=1;const head=s.field4528;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}createNativeMiniGameBase(world).construct(actor,controller,0);publish(s);s.field3c64=area;s.field3c6c=1;s.field4478=-1;s.field4474=-1;s.field4464=2;s.field4318=2;s.field4468=0;s.field446c=0;for(const o of[0x447c,0x447d,0x447e,0x447f,0x4481,0x4480,0x4482])s['flag'+o.toString(16)]=0;s.field4280=null;s.field4314=null;s.flag427c=0;for(let o=0x4284;o<0x4314;o+=4)s['field'+o.toString(16)]=null;
  for(const [o,n]of[[0x4494,329],[0x4498,375],[0x449c,470],[0x44a0,440],[0x44a4,505],[0x44a8,375],[0x44ac,622],[0x44b0,440],[0x44b8,375],[0x44c0,440],[0x44b4,655],[0x44bc,778],[0x44c4,329],[0x44c8,465],[0x44cc,465],[0x44d0,545],[0x44d4,505],[0x44d8,465],[0x44dc,630],[0x44e0,545],[0x44e4,660],[0x44e8,465],[0x44ec,810],[0x44f0,545],[0x44fc,465],[0x44f4,330],[0x44f8,575],[0x4500,710],[0x4504,505],[0x4508,575],[0x450c,645],[0x4510,710],[0x4518,575],[0x4520,710],[0x4514,680],[0x451c,820]])s['field'+o.toString(16)]=n;f.release();return actor;
 }catch(e){if(Number.isInteger(e?.nativeCode)){if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s.field4528);f.release();}throw e;}}
 function destroy(raw){const actor=nativePrairieDogView(raw),s=actor.execution,f=frame(actor,4);f.h.writePointer(f.raw,0,actor);publish(s);let stage=0;function child(offset){const key='field'+offset.toString(16),value=s[key];if(!nil(value)){const table=(value.execution??value).field0;if(world.invokeNativePrairieDogOwnedVirtual!==undefined)call('invokeNativePrairieDogOwnedVirtual',value,table,0,1);else createNativeActorDeletion(world).invoke(value,table,0,1);s[key]=null;}s[key]=null;}
  try{for(let o=0x4284;o<0x4314;o+=4)child(o);child(0x4280);child(0x4314);stage=-1;createNativeMiniGameBase(world).destroy(actor);f.release();}catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===0)createNativeMiniGameBase(world).destroy(actor);f.release();}throw e;}}
 function deleteActor(raw,flags=1){const actor=nativePrairieDogView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field4528);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,destroy,deleteActor};
}
