import {createNativeEnchantedBoxBehaviorRegistration,nativeEnchantedBoxBehaviorTables} from './native-enchanted-box-behavior-registration.js';
import {isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from './native-enchanted-box-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
// Original bounding rectangles2130..22fe. Moved/SetMoved are420aa0/420ab0.
export function createNativeEnchantedBoxProperties(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Enchanted Box properties requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Enchanted Box properties requires synchronous ${name}.`);return result;};
 const frames=createNativeFilmstripFrames(world),word=x=>(x<<16)>>16;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeEnchantedBoxPropertiesVirtual!==undefined)return call('invokeNativeEnchantedBoxPropertiesVirtual',actor,table,slot,...args);
  if(isNativeEnchantedBoxTable(table)){
   const s=actor.execution;if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return s.flag3bcc;}
   if(slot===0x28){const out={};for(const o of [0,4,8,12])Object.defineProperty(out,'field'+o.toString(16),{get:()=>s['field'+(0x140+o).toString(16)]});return out;}
   if(slot===0x190){s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]=args[1];return args[1];}
   if(slot===0x1ac)return geometry(actor,...args);if(slot===0x2e4)return initialize(actor,...args);if(slot===0x2e8)return;
  }return call('invokeUnknownNativeEnchantedBoxPropertiesVirtual',actor,table,slot,...args);
 }
 //18f0..1b6b: register the original module Plan, State and Goal descriptors. The Haunted Box's
 //+2e4 10001da0 is the same body with its frame group 'hauntedboxclosedstill' for 'RestA'.
 function initialize(actor,first,_second){
  const s=actor.execution,h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeEnchantedBoxPropertiesStackBytes',actor,68);if(!(bytes instanceof Uint8Array)||bytes.length!==68)throw Error('Native Enchanted Box properties requires68 automatic bytes.');const raw=h.registerStackStorage(bytes),child=(slot,...args)=>invoke(actor,s.field0,slot,...args),behavior=createNativeEnchantedBoxBehaviorRegistration(world),module=s.field0.module,tables=nativeEnchantedBoxBehaviorTables(module);let stage=-1,target;
  const register=(kind,value,library)=>world.registerNativeEnchantedBoxBehavior===undefined?behavior.register(kind,value,library):call('registerNativeEnchantedBoxBehavior',kind,value,library);
  try{
   if(Number(first)&255){child(0x190,2,78);child(0x190,6,0);child(0x190,7,13);const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Enchanted Box properties requires shared rand.');for(const [index,mod,base]of [[8,11,50],[9,11,50],[10,5,32],[19,11,20],[26,11,20],[27,11,75]]){const table=s.field0,value=((random.call(world)>>2)%mod)+base;invoke(actor,table,0x190,index,value);}}
   const group=isNativeHauntedBoxTable(s.field0)?'hauntedboxclosedstill':'RestA',firstFilm=s.field3c24,find=world.getNativeEnchantedBoxCommentIndex??frames.find;const firstIndex=find.call(world,firstFilm,group),same=s.field3c24;s.field3cb8=word(firstIndex);const index=find.call(world,same,group);s.field3cc0=world.getNativeEnchantedBoxCommentCount===undefined?frames.count(same,index):call('getNativeEnchantedBoxCommentCount',same,index);
   h.bytes(actor,0x3c70,32).fill(0);const planLibrary=s.field4;target=behavior.project(h.bytes(raw,0,24),'plan');s.field3cc4=0;s.field3cc8=0;behavior.construct(target,'plan',0x70,behavior.globals(module,h).planName,0x44454620);target.field0=tables.plan;stage=0;s.field3c68=register('plan',target,planLibrary);stage=-1;target.field0=tables.plan;behavior.destroy(target,'plan');
   const stateLibrary=s.field4;target=behavior.project(h.bytes(raw,0,20),'state');behavior.construct(target,'state',0x61fd,0x44454620);target.field0=tables.state;stage=1;const stateIndex=register('state',target,stateLibrary),temporaryLibrary=target.field4;s.field3c6c=stateIndex;stage=-1;target.field0={address:0x5b9cc0};if(temporaryLibrary!==null&&temporaryLibrary!==0)call('deleteRawMemoryLibrary',temporaryLibrary,1);
   const name=behavior.globals(module,h).field8144,goalLibrary=s.field4;target=behavior.project(h.bytes(raw,24,44),'goal');behavior.construct(target,'goal',0x4e93,name,1,0x44454620);target.field18=1;target.field0=tables.goal;stage=2;register('goal',target,goalLibrary);stage=-1;target.field0=tables.goal;behavior.destroy(target,'goal');h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage>=0){const kind=['plan','state','goal'][stage];target.field0=tables[kind];behavior.destroy(target,kind);}h.releaseStackStorage(raw);}throw error;}
 }
 function geometry(actor,force){
  const s=actor.execution,h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeEnchantedBoxPropertiesStackBytes',actor,16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native Enchanted Box geometry requires16 automatic bytes.');const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw),rect=v.record(0,16),child=(slot,...args)=>invoke(actor,s.field0,slot,...args);
  try{
   if((Number(child(0x238))&255)!==0||(Number(force)&255)!==0){
    child(0x23c,0);const film=s.field3c24,bounds=world.getNativeEnchantedBoxFilmBounds??frames.rectangle,result=bounds.call(world,film,rect,word(film.field112)),table=s.field0,left=result.field0,top=result.field4,draw=invoke(actor,table,0x28),x=(draw.field0-left)|0,y=(draw.field4-top)|0,index=word(word(s.field3cbc)+word(s.field3cb8)),next=bounds.call(world,s.field3c24,rect,index);
    s.field3ca4=next.field0;s.field3cac=next.field8;s.field3ca8=next.field4;s.field3cb0=next.fieldc;
    const a=s.field3ca4,b=s.field3ca8,c=s.field3cac,d=s.field3cb0;s.field3ca4=(a+x)|0;s.field3ca8=(b+y)|0;s.field3cac=(c+x)|0;s.field3cb0=(d+y)|0;
   }
   const host=s.field3b64,area=host===null||host===0?null:world.castNativeEnchantedBoxArea===undefined?castNativePetUpdateAttachment(actor,host,world):call('castNativeEnchantedBoxArea',host);
   if(area!==null&&area!==0){
    const first=child(0x28);s.field3bb0=first.field0;s.field3bb8=first.field8;const top=first.field4;s.field3bb4=top;s.field3bbc=first.fieldc;const inset=s.flag3c91?40:30,secondTable=s.field0;s.field3bb4=(top+inset)|0;
    const second=invoke(actor,secondTable,0x28);s.field3c94=second.field0;s.field3c9c=second.field8;const secondTop=second.field4;s.field3c98=secondTop;s.field3ca0=second.fieldc;s.field3ca0=(secondTop+(s.flag3c91?40:30))|0;
   }else for(const offset of [0x3bb0,0x3bb4,0x3bb8,0x3bbc,0x3c94,0x3c98,0x3c9c,0x3ca0])s['field'+offset.toString(16)]=0;
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{invoke,geometry,initialize};
}
