import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeCaseSize} from './native-case-size.js';
import {createNativeCaseSkinLoading} from './native-case-skin-loading.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeAdoptionDoor} from './native-adoption-door.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//Case.Init4e1330..4e179a. No global publication is implicit in initialization.
//Resource loading, option persistence and occupied Door/toy consumers remain
//their real coordinators; unknown platform/virtual calls must be supplied.
export function createNativeCaseInitialization(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case initialization requires ${n}.`);return world[n](...a);},nil=x=>x===null||x===0;
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),frames=createNativeFilmstripFrames(world),bounds=createNativeSpriteBoundary(world);
 function invoke(actor,table,slot,...args){if(world.invokeNativeCaseInitializationVirtual)return call('invokeNativeCaseInitializationVirtual',actor,table,slot,...args);if(table!==NATIVE_CASE_TABLES.root)return call('invokeUnknownNativeCaseInitializationVirtual',actor,table,slot,...args);if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x190){actor.execution[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];return;}if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);return createNativeCaseGeometry(world).invoke(actor,table,slot,...args);}
 function initialize(actor,id){const s=actor.execution,heap=nativeRuntimeMemoryFor(s),raw=heap.registerStackStorage(call('getNativeCaseInitializationStackBytes',0x468)),d=new DataView(raw.buffer,raw.byteOffset,raw.length),bytes=heap.bytes(heap.owner(s)),record=offset=>{const r={};for(const k of[0,4,8,12])Object.defineProperty(r,`field${k.toString(16)}`,{get:()=>d.getInt32(offset+k,true),set:x=>d.setInt32(offset+k,x,true)});return r;},rect=record(0),tmp=record(24),named=record(40);let pending=null;
  const allocate=size=>{const p=call('allocateNativePetConstruction',Math.max(size,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case initialization allocation failed'),{nativeCode:e.code});};
  const copy=(to,from)=>{to.field0=from.field0;to.field8=from.field8;to.field4=from.field4;to.fieldc=from.fieldc;};
  const putSkin=()=>{const text='\\Skinz\\default.bmp';for(let i=0;i<=text.length;i++)bytes[0x3e48+i]=i===text.length?0:text.charCodeAt(i);};
  const read=(name,out,size)=>createNativeOptionStorage(world).read(world.global6658d0,name,out,size,3,0);
  const div=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))throw Error('Native Case initialization IDIV fault.');return Math.trunc(a/b)|0;};
  const construct=(size,fn)=>{pending=allocate(size);const result=fn(pending);pending=null;return result;};
  try{const table=s.field0,info=createNativeBreedLoadInfo(world).construct(raw.subarray(56,56+0x430),id,'Case');invoke(actor,table,0x1f4,info,4);for(const[index,value]of[[6,4],[7,8],[8,100],[9,100],[10,70],[22,20]])invoke(actor,s.field0,0x190,index,value);
   read('Case Size',bytes.subarray(0x3c60,0x3c64),4);const path=bytes.subarray(0x3e48,0x3f4c),selected=read('Case SkinName',path,260);if(!selected)putSkin();s.field3c24=construct(0x150,p=>createNativeFilmstripLoading(world).construct(p,s.field4));const skin=createNativeCaseSkinLoading(world);let loaded;
   // A persisted skin selection can outlive its imported file. XLoad throws 14
   // before the invalid-skin fallback; recover only that selected-resource error.
   try{loaded=use('loadNativeCaseSkin',(strip,p)=>skin.load(strip,p),s.field3c24,path);}catch(error){if(!selected||error?.nativeCode!==14)throw error;const state=call('getRawMemoryErrorState');state.previousCode=state.code;state.code=0;loaded=false;}
   if(!loaded){putSkin();use('loadNativeCaseSkin',(strip,p)=>skin.load(strip,p),s.field3c24,path);}
   if(!nil(s.field3b64))castNativeStartupArea(s.field3b64,world);const size=s.field3c60,strip=s.field3c24;s.flag3e3a=0;s.flag3e3b=0;s.flag3e3c=0;const name=['SizeAA','SizeBA','SizeCA'][size];if(name===undefined)throw Error('Native Case initialization requires original size table index.');if(frames.find(strip,name)>=0)frames.select(strip,frames.find(strip,name));copy(rect,frames.namedRectangle(s.field3c24,tmp,name));const midY=div((rect.fieldc+rect.field4)|0,2),midX=div((rect.field8+rect.field0)|0,2);d.setInt32(16,(midX+20)|0,true);d.setInt32(20,(midY+400)|0,true);read('Case Spot',raw.subarray(16,24),8);
   const top=rect.field4,bottom=rect.fieldc,left=rect.field0,dx=(d.getInt32(16,true)-div((rect.field8+left)|0,2))|0,dy=(d.getInt32(20,true)-div((top+bottom)|0,2))|0;rect.field0=(left+dx)|0;const right=(rect.field8+dx)|0;const drawTable=s.field0;rect.field4=(top+dy)|0;rect.field8=right;rect.fieldc=(bottom+dy)|0;invoke(actor,drawTable,0x2c,rect);rect.fieldc=(rect.field4+1)|0;bounds.replace(actor,construct(48,p=>bounds.construct(p,rect,0,1)));
   copy(rect,frames.namedRectangle(s.field3c24,named,'ToyzA'));const width=(rect.field8-rect.field0)|0,topGrid=rect.field4,bottomGrid=rect.fieldc;s.field3e04=div(width,s.field3df8);s.field3e08=div((bottomGrid-topGrid)|0,s.field3dfc);use('loadNativeCaseSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,'\\Art\\Sprites\\Case\\Sounds_Case.txt');use('registerNativeCase',a=>createNativePetUtilitySprites(a,world).register(a),actor);invoke(actor,s.field0,0x1ac,1);createNativeHostInitialization(actor,world).init(s.field3430,2,1,(s.field3e00+1)|0);
   s.field3dc4=construct(0x3ca4,p=>createNativeAdoptionDoor(world).construct(p,1));const mapped=world.mapNativeLoadInfoId?call('mapNativeLoadInfoId',id):createNativeAlpoIdAllocation(actor,world).getUniqueId(id);createNativeAdoptionDoor(world).initialize(s.field3dc4,mapped,'Case');createNativeSceneMembership(world).moveToArea(world.global66a810,s.field3dc4,s.field3430,s.field3e00);bounds.replace(actor,construct(48,p=>bounds.construct(p,rect,0,1)));createNativeCaseSize(world).size(actor,s.field3c60);createNativeCaseOptions(world).load(actor);heap.releaseStackStorage(raw);return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw e;}
 }
 return{initialize,invoke};
}
