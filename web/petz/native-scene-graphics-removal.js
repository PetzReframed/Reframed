import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRegionAdd} from './native-region-add.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {wideBeachWaveBounds} from './native-wide-beach-wave.js';
// Sprite48d110..48d224: invalidate last draw rectangle and historical regions,
// then clear lengths/bounds without freeing backing allocations. The renderer
// is reloaded after the first addition, then captured throughout history walk.
export function createNativeSceneGraphicsRemoval(world){
 const nil=v=>v===null||v===0,regions=createNativeRegionAdd(world);
 function record(owner,offset,length,pointers=[]){const heap=nativeRuntimeMemoryFor(owner);if(!heap)throw new Error('Native scene graphics removal requires live shared storage.');const base=heap.owner(owner),relative=heap.bytes(owner).byteOffset-heap.bytes(base).byteOffset,views=createNativeHeapRecordViews(heap,base);for(const p of pointers)views.pointers.add(relative+offset+p);return views.record(relative+offset,length);}
 const region=(owner,offset)=>record(owner,offset,0x34,[0,12,44]);
 const virtual=(receiver,slot,...args)=>invokeNativeFramePublicationVirtual(world,receiver,receiver.field0,slot,...args);
 const count=target=>{const delegate=target.field2c;return nil(delegate)?target.field4:virtual(delegate,8,target.field30);};
 const at=(target,index)=>{const delegate=target.field2c;return nil(delegate)?record(target.field0,index*16,16):virtual(delegate,16,target.field30);};
 const add=(destination,rect)=>{if(world.addNativeFramePublicationRegion===undefined)return regions.add(destination,rect);const value=world.addNativeFramePublicationRegion(destination,rect);if(value?.then)throw new Error('Native scene graphics removal requires synchronous region addition.');return value;};
 function remove(actor){
  const s=actor.execution??record(actor,0,0x1c8),initial=world.global668e30;
  add(region(initial,s.flag136?0x14:0x48),wideBeachWaveBounds(world,actor,record(actor,0x150,16)));
  const renderer=world.global668e30,history=region(actor,0x194);
  if(s.flag136){for(let i=0;i<count(history);i++)add(region(renderer,0x14),wideBeachWaveBounds(world,actor,at(history,i)));}
  else if(count(history)>0){const destination=region(renderer,0x48);let i=0;do{add(destination,wideBeachWaveBounds(world,actor,at(history,i)));i++;}while(i<count(history));}
  for(const offset of [0x150,0x154,0x158,0x15c])s[`field${offset.toString(16)}`]=0;
  for(const offset of [4,16,28,32,36,40])history[`field${offset.toString(16)}`]=0;
  s.field164=0;const old=s.field16c,oldCount=s.field170; //519180 RET8 still reads both arguments.
  void old;void oldCount;s.field170=0;for(const offset of [0x17c,0x180,0x184,0x188])s[`field${offset.toString(16)}`]=0;
 }
 return {remove,hostServices:{removeNativeSceneActorGraphics:remove}};
}
