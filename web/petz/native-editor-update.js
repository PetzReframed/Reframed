import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {nativeEditorOutlineKind,createNativeEditorOutline} from './native-editor-outline.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {createNativeEditorSounds} from './native-editor-sounds.js';

// Complete Editor RunUpdate1000c030..c4d9 outer body. The interaction's Sprite_BMP
// activation is native-editor-media.js; XSoundPlay 1000ec30 is native-editor-sounds.js.
export function createNativeEditorUpdate(world,updateScenePhase){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor update requires ${n}.`);},captured=(f,n,...a)=>{if(typeof f!=='function')fail(n);const r=f.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),heap=p=>nativeRuntimeMemoryFor(p)??fail('shared native owner');
 const bytes=(p,o=0,n)=>{const h=heap(p);if(o>=0)return h.bytes(p,o,n);const base=h.owner(p);return h.bytes(base,h.bytes(p).byteOffset-base.byteOffset+o,n);},data=(p,o=0,n)=>{const b=bytes(p,o,n);return new DataView(b.buffer,b.byteOffset,b.length);},ptr=(p,o)=>o<0?heap(p).readPointer(bytes(p,o,4),0):heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x),get=(p,o)=>data(p,o,4).getInt32(0,true),set=(p,o,x)=>data(p,o,4).setInt32(0,x,true),flag=(p,o)=>bytes(p,o,1)[0],actor=p=>p.execution?p:createNativeActorStorage(heap(p),heap(p).owner(p),'alpo'),table=p=>p.execution?.field0??p.field0??ptr(p,0);
 const global=n=>world[n]===undefined?fail(n):world[n];
 const play=(area,name,flag)=>world.playNativeEditorSound1000ec30===undefined?createNativeEditorSounds(world).play(area,name,flag):call('playNativeEditorSound1000ec30',area,name,flag); //XSoundPlay 1000ec30
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor vector allocation failed'),{nativeCode:e.code});}
 function invoke(p,t,slot,...args){if(world.invokeNativeEditorUpdateVirtual!==undefined)return call('invokeNativeEditorUpdateVirtual',p,t,slot,...args);if(slot===0)return createNativeActorDeletion(world).invoke(p,t,slot,...args);if(slot===0x2c)return createNativeAlpoDrawPoint(actor(p),world).setDrawRect(...args);if(nativeEditorOutlineKind(t))return createNativeEditorOutline(world).invoke(actor(p),t,slot,...args);return call('invokeUnknownNativeEditorUpdateVirtual',p,t,slot,...args);}
 // __RTDynamicCast(AlpoSprite -> Sprite_Interaction). Only Editor.env defines
 // Sprite_Interaction (constructor 10008190, AlpoSprite at +0); its other Sprite_Outline
 // classes, Sprite_Horizon and every class from another module or the exe are not one.
 function interaction(sprite){const t=table(sprite);if(world.castNativeEditorInteraction===undefined&&nativeEditorOutlineKind(t)==='interaction')return sprite;if(world.castNativeEditorInteraction===undefined&&(t?.module?.container!=='Area/Editor.env'||nativeEditorOutlineKind(t)))return null;return call('castNativeEditorInteraction',sprite,0,0x100247a8,0x10024b08,0);}
 // 10009de0 (the Sprite_BMP's press activation and its frame step 10009e70) is in native-editor-media.js.
 function activate(object){if(world.activateNativeEditorBitmap10009de0!==undefined)return call('activateNativeEditorBitmap10009de0',object);createNativeEditorMedia(world).activate(actor(object));}
 function* runTask(area){if(!isNativeEditorAreaTable(area.field0))fail('canonical Editor table');const h=heap(area),supplied=call('getNativeEditorUpdateStackBytes',area,12);if(!(supplied instanceof Uint8Array)||supplied.length!==12)fail('actual12-byte automatic storage');const raw=h.registerStackStorage(supplied),v=createNativeHeapRecordViews(h,raw);v.pointers.add(0);v.pointers.add(8);const local=v.record(0,12);local.field8=area;let getShell=world.getShlGlobals;const shell=()=>captured(getShell,'captured GetShlGlobals');
  try{
   shell().flag1=0;
   if(world.runNativeEditorBaseAreaUpdateTask!==undefined)yield* resolveNativeTaskResultTask(call('runNativeEditorBaseAreaUpdateTask',area));else yield* createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
   shell();const pointOwner=shell(),point=bytes(pointOwner,0x2f8,8);local.field0=point;
   if(shell().flag2da&&!shell().flag2db&&nil(global('global66a088').fieldc)){
    const stopped=global('global66a098').fieldc;
    if(nil(stopped)||!nil(interaction(stopped))){
     for(let i=0;i<get(area,0xd34);i++){
      const interaction=ptr(ptr(area,0xd30),i*4),p=data(point),root=table(interaction);
      if(invoke(interaction,root,0x2e8,p.getInt32(0,true),p.getInt32(4,true))&255){
       const selected=ptr(ptr(area,0xd30),i*4),sounds=bytes(selected,0x3ccc,12),count=get(sounds,4);
       if(count!==0){const sample=call('nextRandom')|0;play(area,ptr(ptr(sounds,0),(sample%count)*4),0);}
       const object=ptr(ptr(ptr(area,0xd30),i*4),0x3cc8);
       if(!nil(object)){if(get(ptr(ptr(object,0x3c80),0x3cbc),0xdd4)!==15)activate(object);put(area,0xf78,ptr(ptr(area,0xd30),i*4));}
       getShell=world.getShlGlobals;
      }
     }
    }
   }
   if(!shell().flag2da&&shell().flag2db){const selected=ptr(area,0xf78);if(!nil(selected)){if(get(selected,0x3cc4)===1){const object=ptr(selected,0x3cc8);if(!nil(object)&&get(ptr(ptr(object,0x3c80),0x3cbc),0xdd4)!==15)activate(object);}put(area,0xf78,null);}}
   for(let i=0;i<get(area,0xd28);i++){const object=ptr(ptr(area,0xd24),i*4);invoke(object,table(object),0x314);}
   local.field4=0;
   do{
    const offset=({3:0xcf4,12:0xd0c,13:0xd18,14:0xd24,15:0xd30,17:0xd00})[local.field4];
    if(offset!==undefined){const vector=bytes(area,offset,12);for(let i=0;i<get(vector,4);i++){
     const object=ptr(ptr(vector,0),i*4);
     if(flag(object,0x3cac)){
      if(!nil(object))invoke(object,table(object),0,1);
      if(i>=get(vector,4)-1){const oldCount=get(vector,4),base=ptr(vector,0);set(vector,4,oldCount-1);void base;/*10018fb0 is RET8; tail pointer remains untouched.*/}
      else{
       local.field0=ptr(vector,0);const fresh=allocate(Math.imul(get(vector,8),4)),count=(get(vector,4)-1)|0;put(vector,0,fresh);set(vector,4,count);for(let n=0;n<count;n++)put(fresh,n*4,null);
       const copy=(out,outOffset,input,inputOffset,n)=>{for(let j=0;j<n;j++)put(out,outOffset+j*4,ptr(input,inputOffset+j*4));};
       copy(ptr(vector,0),0,local.field0,0,i);copy(ptr(vector,0),i*4,local.field0,i*4+4,get(vector,4)-i);
       if(!nil(local.field0)){call('freeNativePetConstruction',local.field0);local.field0=null;}
      }
     }
    }}
    local.field4=(local.field4+1)|0;
   }while(local.field4<21);
   const now=call('getTickCount')>>>0,old=get(area,0xf30)>>>0,elapsed=(now-old)>>>0;
   if(now<old)set(area,0xf30,0);
   if(elapsed>1000){set(area,0xf30,(get(area,0xf30)+Math.imul(Math.floor(elapsed/1000),1000))|0);local.field4=4;let frequency=0xd74,soundCount=0xd48;
    do{const index=Math.trunc(Math.imul((get(area,0xf0c)-1)|0,get(area,frequency))/100),divisor=Math.max(get(ptr(area,0xf08),index*4),1),sample=call('nextRandom')|0;
     if(sample%divisor===0&&get(area,soundCount)>0&&call('getShlGlobals').flag3ed){const count=get(area,soundCount),selection=call('nextRandom')|0;if(count===0)fail('nonzero native ambient divisor');if(world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)!==true)play(area,ptr(ptr(area,soundCount-4),(selection%count)*4),0);}
     frequency+=4;soundCount+=12;local.field4=(local.field4-1)|0;
    }while(local.field4!==0);
   }
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{run:area=>runNativeSynchronousTask(runTask(area)),runTask};
}
