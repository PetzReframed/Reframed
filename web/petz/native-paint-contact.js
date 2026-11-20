import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePaintActorView} from './native-paint-lifecycle.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {NATIVE_CHARACTER_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeCarpetSceneQuery} from './native-carpet-scene-query.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativeCartesianPoseState} from './native-cartesian-pose-cache.js';
import {createNativeBallzColor} from './native-ballz-color.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';

const CASE_REFERENCE=Object.freeze({address:0x5b1524});
// Complete Brush49d7b0..49db3a and Can49eb70..49eedc. Both own the
// same72-byte automatic layout; the Brush adds its actual tip and uses the
// UsedA film length, while the Can stores a fixed14-update cooldown.
export function createNativePaintContact(world,dispatch){
 const nil=x=>x===null||x===0,fail=n=>{throw Error('Native Paint contact requires '+n+'.');};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const cursor=()=>use('getNativePaintCursor',()=>world.global66a338);
 function virtual(a,slot,...args){const table=a.execution.field0;
  if(isNativeFrameRectangleTable(table)){
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(a),a).record(0x140,16);
   if(slot===0x10||slot===0x1c)return createNativeGoalTargetTypes(world).invoke(a,table,slot,...args);
   if(slot===0x1b8)return createNativePetLocomotionCase(world).isBefore(a,...args);
   if(slot===0x790)return createNativePetEventInsertion(world).invoke(a,table,slot,...args);
   if(slot===0x474)return createNativePetPicture(world).capture(a);
  }
  if(typeof dispatch!=='function')fail('actual captured virtual dispatch');return dispatch(a,table,slot,...args);
 }
 function paint(a,kind){nativePaintActorView(a,kind);const h=nativeRuntimeMemoryFor(a),bytes=call(kind==='can'?'getNativePaintCanStackBytes':'getNativePaintBrushStackBytes',a,72);if(!(bytes instanceof Uint8Array)||bytes.length!==72)fail('72 automatic bytes');
  const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw);for(const o of[12,16,20,28,56,60,64,68])views.pointers.add(o);
  const point=views.record(4,8),predicate=views.record(12,16),vector=views.record(28,12),bounds=views.record(40,16),outer=views.record(56,16),output=createNativeWorldFrameOutput(world),links=createNativeReferenceLink(world);let stage=-1;
  const at=i=>h.readPointer(vector.field0,i*4),inside=(p,r)=>{const x=p.field0;if(x<r.field0||x>=r.field8)return false;const y=p.field4;return y>=r.field4&&y<r.fieldc;};
  const retire=r=>{r.field0=CASE_REFERENCE;links.destroy(r,0);};
  const getCase=r=>use('getNativePaintCaseReference',out=>createNativePetStartupWorldReferences(world).caseReference(out),r);
  const release=clear=>{if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);if(clear)vector.field0=null;}};
  const finish=clear=>{stage=-1;release(clear);h.releaseStackStorage(raw);};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);stage=0;
   if(cursor().execution.field3cbc>0x20d0&&(nil(call('getShlGlobals'))||!call('getShlGlobals').flag2b)){finish(true);return;}
   output.constructPredicate(predicate,0);predicate.field0=NATIVE_CHARACTER_SCENE_PREDICATE;predicate.fieldc=0;stage=1;
   use('queryNativePaintCharacters',(scene,out,p)=>createNativeCarpetSceneQuery(world).query(scene,out,p,0),world.global66a820,vector,predicate);
   stage=0;output.destroyPredicate(predicate);for(const o of[12,16,20])views.pointers.delete(o);
   bytes[3]=0;const tip=virtual(a,0x34,views.record(12,16));
   if(kind==='brush'){const x=(tip.field0-18)|0,y=tip.field4;tip.field0=x;tip.field4=(y-10)|0;}
   point.field0=tip.field0;point.field4=tip.field4;
   let index=(vector.field4-1)|0;for(;index>=0;index--)if(inside(point,virtual(at(index),0x28)))break;
   if(index<0){finish(false);return;}
   const first=getCase(outer),caseActor=first.fieldc;stage=2;const before=Number(virtual(at(index),0x1b8,caseActor,1))&255;let usable=true;
   if(before){for(const o of[12,16,20,24])views.pointers.add(o);const inner=getCase(predicate);stage=3;usable=!inside(point,virtual(inner.fieldc,0x28));if(kind==='can')bytes[2]=usable?1:0;retire(predicate);if(kind==='can'){const saved=bytes[2];bytes[2]=0;if(saved)bytes[2]=1;usable=bytes[2]!==0;}}
   else if(kind==='can')bytes[2]=1;
   stage=0;retire(outer);if(kind==='can')usable=bytes[2]!==0;
   if(!usable){finish(false);return;}
   if(Number(virtual(at(index),0x10))&255){
    const target=at(index),rect=virtual(target,0x28);bounds.field0=rect.field0;bounds.field8=rect.field8;bounds.field4=rect.field4;bounds.fieldc=rect.fieldc;
    const node=target.execution.field3080,b=h.bytes(target,0x31b8,0x134),state=createNativeCartesianPoseState(new Uint32Array(b.buffer,b.byteOffset,77));
    const group=use('hitNativePaintColorGroup',(pet,n,r,s,p)=>createNativeBallzColor(pet,world).hitColorGroup(n,r,s,p),target,node,bounds,state,point);
    if(group>=0&&(nil(call('getShlGlobals'))||!call('getShlGlobals').flag2b||(target.execution.field39a8&0x200))){
     const color=a.execution[kind==='can'?'field3c7c':'field3c6c'],liveNode=target.execution.field3080;
     use('setNativePaintGroupColor',(pet,n,g,c)=>createNativeBallzColor(pet,world).setGroupColor(n,g,c),target,liveNode,group,color);
     let holder=a.execution.field3c38;if(nil(holder))holder=cursor();virtual(target,0x790,14,a,holder);
     if(nil(call('getShlGlobals'))||!call('getShlGlobals').flag2b)virtual(target,0x474,243);bytes[3]=1;
    }
   }
   if(Number(virtual(at(index),0x1c))&255){const backing=vector.field0,color=a.execution[kind==='can'?'field3c7c':'field3c6c'],target=h.readPointer(backing,index*4),node=target.execution.field3080;use('setNativePaintGroupBallColor',(pet,n,i,c)=>createNativeBallzColor(pet,world).setGroupBallColor(n,i,c),target,node,9,color);}
   else if(!bytes[3]){finish(false);return;}
   if(kind==='can')a.execution.field3c78=14;
   else{const film=a.execution.field3c24,frames=createNativeFilmstripFrames(world),group=use('findNativePaintGroup',(f,n)=>frames.find(f,n),film,'UsedA');a.execution.field3c68=use('countNativePaintGroup',(f,g)=>frames.count(f,g),film,group);}
   if(!nil(a.execution.field3c38)){const film=a.execution.field3c24,stack=film.field114;if(stack.field90<=stack.field98)use('pushNativePaintGroup',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,'UsedA');}
   virtual(a,0x2a8,8,-1);finish(false);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===3)retire(predicate);if(stage>=2)retire(outer);if(stage===1)output.destroyPredicate(predicate);if(stage>=0)release(true);h.releaseStackStorage(raw);}throw e;}
 }
 return{paint};
}
