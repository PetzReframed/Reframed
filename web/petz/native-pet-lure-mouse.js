import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample,map0To100ToRange} from './goal-selection.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from './native-pet-utility-sprites.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeSceneCandidateQuery,NATIVE_SCENE_KIND_PREDICATE} from './native-scene-candidate-query.js';
// Pet mouse-lure helpers used by Plan49 lureMouse:
// +934 57fb30..57fc10: random lair (Area+d0, GetLairList4ad550) centre on the floor
//   becomes the +4aec utility target when it lies inside the Shell view.
// +93c 57fc20..57fccf: out = utility centre +50 down, shifted 3*+3e04 to a side
//   with room (490a00 picks when both sides fit); false with no room.
// +938 57fce0..57fe00: scene query41b990 with the5a799c (+1c) predicate; true
//   once a match's state +3d04 is outside1 (or1/2 when the byte argument is set).
// +40c 4b8ad0..4b8b3c: IsPet guard, then +72c need mapped like +410's range map.
export function createNativePetLureMouse(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native lure-mouse helpers require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native lure-mouse helpers require synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,signed=x=>Number(x)|0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,either=(a,b)=>draw()%2===0?a:b;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(s,offset){const heap=nativeRuntimeMemoryFor(s);if(heap){const b=heap.bytes(s,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof s.field2ac==='object')return signed(s.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]);return signed(s['field'+offset.toString(16)]);}
 // 48d490/420c10 read the live RECT at +140 of any ScriptSprite-based owner.
 const live=a=>{const s=a.execution;return{left:signed(s.field140),top:signed(s.field144),right:signed(s.field148),bottom:signed(s.field14c)};};
 const centre=a=>{const r=live(a);return{x:Math.trunc(((r.left+r.right)|0)/2)|0,y:Math.trunc(((r.top+r.bottom)|0)/2)|0};};
 function helperCentre(helper){const t=helper.execution.field0;if(world.invokeNativeLureMouseSpriteVirtual!==undefined)return call('invokeNativeLureMouseSpriteVirtual',helper,t,0x34,{});if(isNativeUtilitySpriteTable(t)||known(t))return centre(helper);return call('invokeUnknownNativeLureMouseSpriteVirtual',helper,t,0x34);}
 function setHelperPoint(helper,x,y){if(world.invokeNativeLureMouseSpriteVirtual!==undefined)return call('invokeNativeLureMouseSpriteVirtual',helper,helper.execution.field0,0x38,{},x,y);return createNativePetStateVirtuals(world).target(helper,0x38,{},x,y);}
 function rectOf(sprite){const t=sprite.execution.field0;if(isNativeLairTable(t))return live(sprite);const r=createNativeFramePointVirtuals(world).invoke(sprite,t,0x28);return{left:signed(r.left??r.field0),top:signed(r.top??r.field4),right:signed(r.right??r.field8),bottom:signed(r.bottom??r.fieldc)};}
 function lairs(area){const t=area.field0;if(t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib||isNativePlaypenAreaTable(t)||t===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeFamilyRoomAreaTable(t)||isNativeEditorAreaTable(t)||isNativeAdoptionAreaTable(t)||isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t)){/*+d0 is Area::GetLairList 4ad550 in the exe's three Area tables and, through an import thunk, in all sixteen Area modules (Editor.env 1001a80a)*/const count=signed(area.field684);return{count,at:i=>(nativeRuntimeMemoryFor(area.field680)?.pointerWords(area.field680)??area.field680)[i]};}const list=call('invokeUnknownNativeLureMouseAreaVirtual',area,t,0xd0);return{count:signed(list.field4),at:i=>(nativeRuntimeMemoryFor(list.field0)?.pointerWords(list.field0)??list.field0)[i]};}
 function chooseLair(actor){
  const area=world.global66a820,list=lairs(area),count=list.count,first=shell();
  if(!nil(first)&&low(shell().flag2b))return 0;
  if(count<=0)return 0;
  const lair=list.at(draw()%count),r=rectOf(lair),x=Math.trunc(((r.left+r.right)|0)/2)|0,point={field0:x,field4:Math.trunc(((r.top+r.bottom)|0)/2)|0};
  const y=(signed(createNativePetRestoredAdmission(world).floor(area,area.field0,point))+1)|0;point.field4=y;
  const view=shell();if(x<shellField(view,0x2ac)||x>=shellField(view,0x2b4)||y<shellField(view,0x2b0)||y>=shellField(view,0x2b8))return 0;
  setHelperPoint(actor.execution.field4aec,x,y);return 1;
 }
 function approachPoint(actor,out){
  const c=helperCentre(actor.execution.field4aec);out.field0=c.x;out.field4=c.y;out.field4=(c.y+50)|0;
  const x=c.x,left=(x-shellField(shell(),0x2ac))|0,right=(shellField(shell(),0x2b4)-x)|0,w3=Math.imul(signed(actor.execution.field3e04),3);
  if(left>w3){if(right>w3){out.field0=(either(w3,-w3)+x)|0;return 1;}out.field0=(x-w3)|0;return 1;}
  if(right>w3){out.field0=(w3+x)|0;return 1;}
  return 0;
 }
 function miceBusy(actor,allowRunning){
  const vector={field0:call('allocateNativePetConstruction',0x14),field4:0,field8:5},filter={field0:NATIVE_SCENE_KIND_PREDICATE,field4:null,field8:null,fieldc:0};
  const release=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);vector.field0=null;};
  try{
   const count=createNativeSceneCandidateQuery(world).query(world.global66a820,vector,filter,0),heap=nativeRuntimeMemoryFor(vector.field0);
   for(let i=0;i<count;i++){const mouse=heap?heap.readPointer(vector.field0,i*4):vector.field0[i],state=signed(mouse.execution.field3d04);if(low(allowRunning)?state!==1&&state!==2:state!==1){release();return 1;}}
  }catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
  release();return 0;
 }
 function mapNeed(actor,table,index,first,last,child){if(!low(child(0x10)))return 0;return map0To100ToRange(signed(child(0x72c,actor,index)),first,last);}
 function invoke(actor,table,slot,child,...args){
  if(!known(table))return call('invokeUnknownNativeLureMouseVirtual',actor,table,slot,...args);
  if(slot===0x934)return chooseLair(actor);
  if(slot===0x93c)return approachPoint(actor,args[0]);
  if(slot===0x938)return miceBusy(actor,args[0]);
  if(slot===0x40c)return mapNeed(actor,table,args[0],args[1],args[2],child);
  return call('invokeUnknownNativeLureMouseVirtual',actor,table,slot,...args);
 }
 return{invoke,chooseLair,approachPoint,miceBusy,helperCentre,setHelperPoint};
}
