import {NATIVE_ADOPTION_SPRITE_TABLES as tables,isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// EXE4dd290/4dd2c0; ENV2a80 directly imports the same complete body.
// EH5df810/5df830: state1 reverse references, state0 inherited Alpo.
export function createNativeAdoptionSpriteDestruction(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Adoption sprite destruction requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Adoption sprite destruction requires synchronous ${name}.`);return r;};
 function destroy(actor){
  const s=actor.execution,links=createNativeReferenceLink(world),vb=s.field130;
  s.field0=tables.root;s.field3430.field0=tables.update;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;
  const base=()=>world.destroyNativeAdoptionSpriteAlpo===undefined?createNativeAlpoDestruction(world).destroy(actor):call('destroyNativeAdoptionSpriteAlpo',actor);
  const refs=()=>{try{links.destroy(s.field3cf4,0);}catch(e){if(Number.isInteger(e?.nativeCode))links.destroy(s.field3ce4,0);throw e;}links.destroy(s.field3ce4,0);};
  let state=1;
  try{
   if(!nil(s.field3d18)){
    const count=world.global66a59c;if(!Number.isInteger(count))throw Error('Native Adoption sprite destruction requires global66a59c.');
    if(count>0){const remove=world.deleteObject;if(typeof remove!=='function')throw Error('Native Adoption sprite destruction requires deleteObject.');
     let i=0;do{const storage=s.field3d18,h=nativeRuntimeMemoryFor(storage),item=h?h.readPointer(storage,i*4):storage[i];if(!nil(item)){const result=remove.call(world,item);if(result?.then)throw Error('Native Adoption sprite destruction requires synchronous deleteObject.');}const liveCount=world.global66a59c;i++;if(i>=liveCount)break;}while(true);
    }
    const storage=s.field3d18;if(!nil(storage)){call('freeNativePetConstruction',storage);s.field3d18=null;}
   }
   for(const offset of [0x3d08,0x3d0c,0x3d10,0x3d14]){const key='field'+offset.toString(16),film=s[key];if(!nil(film)){if(world.invokeNativeAdoptionSpriteDestructionVirtual===undefined)createNativeTextureBitmap(world).destroy(film,1);else call('invokeNativeAdoptionSpriteDestructionVirtual',film,film.field0,0,1);s[key]=null;}}
   state=0;refs();state=-1;base();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(state===1)refs();if(state>=0)base();}throw error;}
 }
 function invoke(actor,table,slot,flags){if(slot!==0||!isNativeAdoptionSpriteTable(table))throw Error('Native Adoption sprite destruction requires canonical captured root slot0.');destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3d20);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{destroy,invoke};
}
