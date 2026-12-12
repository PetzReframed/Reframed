import {mutationRate} from './native-mutation-rates.js';
import {recordNativeEyeColorParent} from './native-eye-pair-inheritance.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {initializeNativeGenomePhenotypeTables,NATIVE_GENOME_PALETTE_CANDIDATES} from './native-genome-phenotypes.js';
import {randomSample} from './goal-selection.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeLnzConstruction,NATIVE_LNZ_VTABLES} from './native-lnz-construction.js';
import {createNativeLnzCopy} from './native-lnz-copy.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLnzClothingAttachment} from './native-lnz-clothing-attachment.js';
import {createNativeLnzAppearanceLoading} from './native-lnz-appearance-loading.js';
const defaults=initializeNativeGenomePhenotypeTables(new Uint8Array(0x74));
// Phenotype selection4768c0, ranges476a10/476b30, clamp477270,
// and closest body-size selection477340. Output cells retain native aliases.
export function createNativeLnzAppearanceSelection(world){
 const fail=n=>{throw Error(`Native LnZ appearance selection requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);return world[n](...a);};
 const read=(p,o)=>{const h=nativeRuntimeMemoryFor(p),b=h?h.bytes(p,o,4):p.subarray(o,o+4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 function fixedRange(index,min,max,initial){min.field0=0;max.field0=-32768;initial.field0=0;
  if(index===2){min.field0=75;max.field0=160;initial.field0=100;}
  else if(index===12||index===13){min.field0=0;const top=index===12?92:17;max.field0=top;initial.field0=Math.trunc(((min.field0+top)|0)/2);}
  else if(index>=14&&index<=18){max.field0=9;initial.field0=read(world.nativeGenomePhenotypeTables??defaults,0x28+index*4);}
  else if(index===19||index===20){max.field0=100;initial.field0=100;}
  else if(index===23){min.field0=-20;initial.field0=0;max.field0=20;}
  else if(index===24){min.field0=-50;initial.field0=0;max.field0=30;}
 }
 function getRange(receiver,index,min,max,initial){min.field0=0;max.field0=-32768;initial.field0=0;if(index===1||(index>=3&&index<=11)||index===21||index===22){const end=(receiver.field70.field14-1)|0;max.field0=end<0?0:end;return 1;}fixedRange(index,min,max,initial);return 0;}
 function set(receiver,index,value){const h=nativeRuntimeMemoryFor(receiver);if(!h)fail('shared selector');const bytes=call('getNativeLnzAppearanceSelectionStackBytes',12);if(!(bytes instanceof Uint8Array)||bytes.length!==12)fail('12 automatic/argument bytes');const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw),minimum=v.record(8,4),maximum=v.record(0,4),initial=v.record(4,4);minimum.field0=index;try{getRange(receiver,index,minimum,maximum,initial);const low=minimum.field0;if(value<low)receiver['field'+(index*4).toString(16)]=low;else{const high=maximum.field0;receiver['field'+(index*4).toString(16)]=value>high?high:value;}return receiver;}finally{h.releaseStackStorage(raw);}}
 // allowed (port addition, Affinity Goals' part mixing, native-lnz-appearance-descriptor.js): whether part i's row (3 to
 // 10) may be the young's own breed. The first part allowed stands in for the head's as the first choice; without
 // allowed every part may, as in the original.
 function nearestSize(receiver,allowed=null){const base=receiver.field70.field10;let selected=4,offset=16;if(allowed!==null&&!allowed(4)){const first=[3,5,6,7,8,9,10].find(i=>allowed(i));if(first!==undefined){selected=first;offset=first*4;}}const abs=x=>{const sign=x>>31;return ((x^sign)-sign)|0;};for(let i=3;i<=10;i++){if(allowed!==null&&!allowed(i))continue;const current=receiver['field'+(i*4).toString(16)],best=receiver['field'+offset.toString(16)],a=Math.imul(current,0x1e274),b=Math.imul(best,0x1e274);if(a!==b){const bestSize=read(base,b+0x118fc),target=receiver.field8,bestDistance=abs((bestSize-target)|0),liveTarget=receiver.field8,distance=abs((read(base,a+0x118fc)-liveTarget)|0);if(distance<bestDistance){selected=i;offset=i*4;}}}const result=receiver['field'+(selected*4).toString(16)];receiver.field4=result;return result;}
 function combineValue(_receiver,index,first,second){const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');const captured=()=>randomSample(()=>random.call(world))>>2;let side=captured()%100<50?0:1,selected=side===0?first:second,split=world.global6413d8;if(!Number.isInteger(split))fail('global6413d8');if(split<0){world.global6413d8=0;split=0;const palette=NATIVE_GENOME_PALETTE_CANDIDATES[0];while(split<93&&palette[split]!==120)split++;world.global6413d8=split;}
  const range=(lo,hi)=>hi<=lo?lo:(lo+((randomSample(()=>call('nextRandom'))>>2)%(((hi-lo)|0)+1)))|0;
  if(index===12){if((first<split)!==(second<split)){side=first<split?1:0;selected=side===0?first:second;}recordNativeEyeColorParent(_receiver,side);if(captured()%100<mutationRate(world,'eyeShade')){const delta=range(0,10)-5;if(delta!==0){const value=(selected+delta)|0;if(value!==0)return Math.max(0,Math.min(92,value));}}}
  else if([2,19,20,23,24].includes(index))selected=first<second?range(first,second):range(second,first);return selected;
 }
 const nil=p=>p===null||p===0,lnzViews=new WeakMap();
 function lnz(base,index){const h=nativeRuntimeMemoryFor(base);if(!h)fail('shared LnZ vector');let entry=lnzViews.get(base);if(!entry){entry={context:createNativeHeapRecordViews(h,base),rows:new Map()};lnzViews.set(base,entry);}if(!entry.rows.has(index))entry.rows.set(index,createNativeLnzStorage(h,base,index*0x1e274,0x1e274,entry.context));return entry.rows.get(index);}
 function constructRows(base,index,count){const h=nativeRuntimeMemoryFor(base);h.bytes(base,index*0x1e274,count*0x1e274).fill(0);for(let i=0;i<count;i++)createNativeLnzConstruction(world).construct(lnz(base,index+i),null);}
 function destroyRow(row){const table=row.field0;if(table===NATIVE_LNZ_VTABLES.root||table?.address===0x5aa4a0)createNativeLnzDestruction(world).destroy(row);else call('invokeNativeLnzAppearanceDestructor',row,table,0,0);}
 function append(receiver,name,seed,library){let index=0,offset=0,container=receiver.field70;if(container.field14>0){for(;;){const row=lnz(container.field10,offset/0x1e274);if(row.field8b0.field104===seed&&call('stricmp',name,row.field8b0.field0)===0)return index;container=receiver.field70;index++;offset+=0x1e274;if(index>=container.field14)break;}}
  const owner=receiver.field70,v={get field0(){return owner.field10;},set field0(x){owner.field10=x;},get field4(){return owner.field14;},set field4(x){owner.field14=x;},get field8(){return owner.field18;},set field8(x){owner.field18=x;}};const wanted=(v.field4+1)|0,capacity=v.field8;
  if(wanted>capacity){const grown=Math.max(wanted,Math.max((capacity<<1)|0,1)),old=v.field0;v.field8=grown;const fresh=call('allocateNativePetConstruction',Math.imul(grown,0x1e274)>>>0),count=v.field4;v.field0=fresh;constructRows(fresh,0,count);let remaining=v.field4;const destination=v.field0;for(let i=0;remaining>0;i++,remaining--)createNativeLnzCopy(world).copy(lnz(destination,i),lnz(old,i),1);remaining=v.field4;for(let i=0;remaining!==0;i++,remaining--)destroyRow(lnz(old,i));if(!nil(old))call('freeNativePetConstruction',old);}
  const count=(v.field4+1)|0,base=v.field0;v.field4=count;constructRows(base,count-1,1);const row=lnz(receiver.field70.field10,index),libraries=createNativeResourceLibrary(world),previous=row.field8b8;if(!nil(previous)){libraries.deleteLibrary(previous,1);row.field8b8=null;}row.field8b8=nil(library)?null:libraries.clone(library);
  if(world.executeNativeLnzAppearanceLoad470530===undefined)createNativeLnzAppearanceLoading(world).load(row,name,seed,0);else call('executeNativeLnzAppearanceLoad470530',row,name,seed,0);createNativeLnzClothingAttachment(world).detach(row.field3218);return index;
 }
 return{getRange,fixedRange,set,nearestSize,combineValue,append,lnz,constructRows};
}

