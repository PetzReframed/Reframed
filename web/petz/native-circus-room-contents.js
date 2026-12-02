import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCircusProps} from './native-circus-props.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeCircusPump} from './native-circus-pump.js';
import {createNativeCircusWagonShelves} from './native-circus-wagon-shelves.js';

// Circus MakeBand37d0..3e07. The first CRT draw sets x in220..419,
// the second y in550..599. Every later part shares those captured coordinates.
export const NATIVE_CIRCUS_BAND_PARTS=Object.freeze([
 [0xc98,'Band',2,38,null,-1,0],
 [0xc9c,'Bell',90,17,'Bell',12,1],
 [0xca0,'Cymbal',-64,-11,'Cymbals',10,4],
 [0xca4,'Drum',25,27,'Drum',5,1],
 [0xca8,'Horns',-95,72,'Trumpet',3,2],
 [0xcac,'SnareDrum',0,-72,'SDrum',2,4],
 [0xcb0,'Tuba',60,-73,'Tuba',5,1],
 [0xcb4,'Xylophone',-45,80,'Xyl',5,1],
].map(Object.freeze));

export function createNativeCircusRoomContents(world){
 const nil=x=>x===null||x===0,props=createNativeCircusProps(world),links=createNativeReferenceLink(world);
 function call(name,...args){if(typeof world[name]!=='function')throw Error(`Native Circus contents require ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Circus contents require synchronous ${name}.`);return result;}
 const use=(name,fn,...args)=>world[name]===undefined?fn(...args):call(name,...args);
 function automatic(area,size){const heap=nativeRuntimeMemoryFor(area),bytes=call('getNativeCircusContentsStackBytes',area,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Circus contents require exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function allocate(size,allocator=world.allocateNativePetConstruction){if(typeof allocator!=='function')throw Error('Native Circus contents require allocateNativePetConstruction.');const raw=allocator.call(world,size);if(raw?.then)throw Error('Native Circus contents require synchronous allocation.');if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(size);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Circus content allocation failed.'),{nativeCode:state.code});}
 function constructPart(frame,size,pending,hook,constructor,module,allocator){const raw=allocate(size,allocator);frame.heap.writePointer(frame.raw,pending,raw);try{return use(hook,constructor,raw,module);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',frame.heap.readPointer(frame.raw,pending));throw error;}}
 function constructArt(frame,module){const raw=allocate(0x3c7c);frame.heap.writePointer(frame.raw,4,raw);try{return use('constructNativeCircusRoomArt',(p,m)=>props.construct('art',p,m),raw,module);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',frame.heap.readPointer(frame.raw,4));throw error;}}
 function setParent(actor,parent,frame){if(frame)frame.heap.writePointer(frame.raw,4,actor);const ref=actor.execution.field3b7c;if(ref.fieldc!==parent){if(ref.field4!==ref)links.detach(ref);ref.fieldc=parent;if(!nil(parent)){const p=parent.execution;links.link(ref,p['field'+(p.field130.field4+0x130).toString(16)]);}}const target=frame?frame.heap.readPointer(frame.raw,4):actor;target.execution.field3b8c=nil(parent)?-1:2;}
 function makeBand(area){const f=automatic(area,20);try{
  const module=area.field0.module,random=world.nextRandom,library=area.fieldaec;if(typeof random!=='function')throw Error('Native Circus contents require nextRandom.');f.heap.writePointer(f.raw,0,library);
  const first=random.call(world)>>2,second=random.call(world)>>2,x=first%200+220,y=second%50+550;
  for(let index=0;index<NATIVE_CIRCUS_BAND_PARTS.length;index++){
   const [offset,group,dx,dy,sound,delay,count]=NATIVE_CIRCUS_BAND_PARTS[index],actor=constructArt(f,module),point=f.views.record(index===7?12:4,8);
   const selectedLibrary=index<2?library:f.heap.readPointer(f.raw,0);point.field0=(x+dx)|0;point.field4=(y+dy)|0;
   area['field'+offset.toString(16)]=actor;
   use('initializeNativeCircusRoomArt',(a,...args)=>props.initArtPart(a,...args),actor,0,selectedLibrary,'Band_X1.spr',group,point,sound===null?null:`\\Art\\Sprites\\Area\\Circus\\Sounds_Area_Circus_${sound}.txt`,delay,count);
   if(index===7){const parent=area.fieldc98;setParent(area.fieldcb4,parent);}else if(index>0)setParent(area['field'+offset.toString(16)],area.fieldc98,f);
  }f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 // CleanupBand3e10: explicit helper, not called by ordinary Area exit.
 function cleanupBand(area){for(const offset of[0xc98,0xc9c,0xca0,0xca4,0xca8,0xcac,0xcb0,0xcb4]){const key='field'+offset.toString(16),actor=area[key];if(!nil(actor)){use('deleteNativeCircusRoomPart',(a,t)=>createNativeActorDeletion(world).invoke(a,t,0,1),actor,actor.execution.field0);area[key]=null;}}}
 // MakeMachine34c0..37c6. Published parts stay owned by the Area when a later
 // initializer fails; the constructor guard frees only an unpublished object.
 function makeMachine(area){const f=automatic(area,32);try{
  const allocator=world.allocateNativePetConstruction,library=area.fieldaec,module=area.field0.module;
  f.views.record(0,4).field0=0;f.heap.writePointer(f.raw,4,library);
  const art=constructPart(f,0x3c7c,8,'constructNativeCircusRoomArt',(p,m)=>props.construct('art',p,m),module,allocator),bodyPoint=f.views.record(16,8);
  const restored=world.restoredRoomSet?.['Gypsy Circus'];
  area.fieldc88=art;bodyPoint.field0=376;bodyPoint.field4=249;
  use('initializeNativeCircusRoomArt',(a,...args)=>props.initArtPart(a,...args),art,-50010,library,'Blln_M1.spr','Machine',bodyPoint,null,-1,0);
  const dial1=constructPart(f,0x3c6c,8,'constructNativeCircusRoomProp',(p,m)=>props.construct('prop',p,m),module,allocator),dialPoint=f.views.record(8,8);
  area.fieldc90=dial1;dialPoint.field0=452;dialPoint.field4=301;
  use('initializeNativeCircusRoomProp',(a,...args)=>props.initArt(a,...args),dial1,restored?-50000:-49950,library,'Dial01.spr','Turn',dialPoint);
  const dial2=constructPart(f,0x3c6c,8,'constructNativeCircusRoomProp',(p,m)=>props.construct('prop',p,m),module);
  const secondLibrary=f.heap.readPointer(f.raw,4);area.fieldc94=dial2;dialPoint.field0=382;dialPoint.field4=240;
  use('initializeNativeCircusRoomProp',(a,...args)=>props.initArt(a,...args),dial2,restored?-50000:-49900,secondLibrary,'Dial02.spr','Turn',dialPoint);
  const pump=createNativeCircusPump(world),handle=constructPart(f,0x3c84,8,'constructNativeCircusRoomPump',(p,m)=>pump.construct(p,m),module),handleLibrary=f.heap.readPointer(f.raw,4),handlePoint=f.views.record(24,8);
  area.fieldc8c=handle;handlePoint.field0=restored?266:294;handlePoint.field4=restored?267:268;
  handle.execution.field3c64=dial1;handle.execution.field3c68=dial2;
  use('initializeNativeCircusRoomProp',(a,...args)=>props.initArt(a,...args),handle,restored?-50000:-49950,handleLibrary,'Handle.spr','Pump',handlePoint);
  f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 // InitTemp33c0..34be creates shelves on each entry, but chooses the persistent
 // band/machine only when neither already exists. Captured root precedes ID mapping.
 function initTemp(area){const f=automatic(area,20);try{
  const wagon=createNativeCircusWagonShelves(world),actor=constructPart(f,0x3cac,0,'constructNativeCircusRoomWagon',(p,m)=>wagon.construct(p,m),area.field0.module),library=area.fieldaec,rect=f.views.record(4,16);
  rect.field0=682;rect.field8=898;rect.field4=130;rect.fieldc=230;
  const table=actor.execution.field0,id=call('mapNativeLoadInfoId',3000);
  use('initializeNativeCircusRoomWagon',(a,t,...args)=>wagon.invoke(a,t,0x2d8,...args),actor,table,id,rect,Uint8Array.from('Circus_Shelves A\0',c=>c.charCodeAt(0)),library,4,2);
  const band=area.fieldc98;area.fieldcb8=actor;
  if(nil(band)&&nil(area.fieldc88)){if(((call('nextRandom')>>2)%100)<50)use('makeNativeCircusBand',makeBand,area);else use('makeNativeCircusMachine',makeMachine,area);}
  f.release();
 }catch(error){if(Number.isInteger(error?.nativeCode))f.release();throw error;}}
 return{makeBand,cleanupBand,makeMachine,initTemp};
}
