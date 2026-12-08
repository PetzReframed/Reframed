import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeAdoptionAreaTable,NATIVE_DOWNLOAD_AREA_TABLES} from './native-download-area-construction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint,isNativeAlpoDrawPointTable} from './native-alpo-draw-point.js';
// Mouse host index52e0c0..52e0e9 and target52e0f0..52e1f9.
// The target is the actual UtilitySprite+3dc4, moved using the captured host
// rectangle or live Shell rectangle. No replacement target or pose is created.
// The Editor's +d0 is the imported Area::GetLairList 4ad550 (+680).
export function createNativeMouseTarget(world){
 const fail=n=>{throw Error(`Native Mouse target requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},nil=x=>x===null||x===0;
 const points=createNativeFramePointVirtuals(world),shell=()=>call('getShlGlobals');
 function hosts(){const area=world.global66a820,table=area?.field0;if(table!==NATIVE_AREA_TABLES.root&&table!==NATIVE_AREA_TABLES.crib&&!isNativePlaypenAreaTable(table)&&table!==NATIVE_DOWNLOAD_AREA_TABLES.root&&!(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||isNativeEditorAreaTable(table)||isNativeAdoptionAreaTable(table)))return call('invokeNativeMouseTargetVirtual',area,table,0xd0);/*every Area's +d0 is 4ad550*/const heap=nativeRuntimeMemoryFor(area);if(!heap)fail('shared Area storage');const views=createNativeHeapRecordViews(heap,heap.owner(area));views.pointers.add(0x680);return views.record(0x680,12);}
 function index(){const count=hosts().field4;if(count<=0)return 0;const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)fail('MSVCRT rand result');return(sample>>2)%count;}
 function target(actor){const s=actor.execution;if(s.field0!==NATIVE_MOUSE_SPRITE_TABLES.root)fail('canonical Mouse');const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8)),out=createNativeHeapRecordViews(heap,raw).record(0,8);try{const vector=hosts(),first=shell();let x,y;
  if((nil(first)||!shell().flag2b)&&vector.field4>0&&!(world.nativeSceneOptions?(s.flag3d5c?world.nativeSceneOptions.cockroachesDisabled(world.global66a820):world.nativeSceneOptions.mouseHolesClosed(world.global66a820)):shell().flag3ef)){
   if(s.field3d60>=vector.field4)s.field3d60=index();
   const selected=nativeRuntimeMemoryFor(vector.field0).pointerWords(vector.field0)[s.field3d60],rect=points.invoke(selected,selected.execution.field0,0x28);
   const left=rect.left,top=rect.top,right=rect.right,bottom=rect.bottom;x=Math.trunc(((left+right)|0)/2)|0;y=Math.trunc(((top+bottom)|0)/2)|0;
  }else{x=(shell().field2ac.left-25)|0;const rect=shell().field2ac,live=shell(),top=rect.top,bottom=rect.bottom;y=(Math.trunc(((bottom-top)|0)/2)+live.field2ac.top)|0;}
  const utility=s.field3dc4;if(isNativeAlpoDrawPointTable(utility?.execution?.field0))createNativeAlpoDrawPoint(utility,world).setDrawPoint(out,x,y);
  else call('invokeNativeMouseTargetVirtual',utility,utility?.execution?.field0,0x38,out,x,y);
  const result=s.field3dc4;heap.releaseStackStorage(raw);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}

 }
 return{hosts,index,target};
}
