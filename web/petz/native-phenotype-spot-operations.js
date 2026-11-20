import {nativeLnzPointerView} from './native-lnz-pointer-view.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';
import {randomSample,nativeTimerRandomSeed} from './goal-selection.js';
// Bounded DoMixSpot children: scalar colors, vector ownership and shared RNG.
export function createNativePhenotypeSpotOperations(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype spot requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native phenotype spot requires synchronous ${n}.`);return r;},heap=p=>nativeRuntimeMemoryFor(nativeLnzFurAllocationOwner(p)),bytes=(p,o,n)=>{const h=heap(p),b=h.bytes(nativeLnzFurAllocationOwner(p)),owner=h.owner(p),base=h.bytes(owner);return h.bytes(owner,b.byteOffset-base.byteOffset+o,n);},word=(p,o)=>{const b=bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},put=(p,o,v)=>{const b=bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);},fur=p=>nativeLnzFurAllocationView(p,'fur'),mark=(f,i)=>nativeLnzFurAllocationView(f.field80.field0,'markings')[i];
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;throw Object.assign(Error('Native phenotype spot allocation failed.'),{nativeCode:state.code,parameter:state.parameter});}bytes(p,0,Math.max(n>>>0,1)).fill(0);return p;}
 function initializePairs(p,count){bytes(p,0,(count*8)>>>0).fill(0);for(let i=0;i<count;i++){put(p,i*8,-1);put(p,i*8+4,-1);}}
 function append(v,stride){const wanted=(v.field4+1)|0,capacity=v.field8;if(wanted>capacity){const old=v.field0,grown=Math.max(wanted,Math.max((capacity<<1)|0,1));v.field8=grown;const fresh=allocate(Math.imul(grown,stride)),initial=v.field4;v.field0=fresh;if(stride===8)initializePairs(fresh,initial);else bytes(fresh,0,(initial*4)>>>0).fill(0);let count=v.field4;const destination=v.field0;for(let i=0;count>0;i++,count--){put(destination,i*stride,word(old,i*stride));if(stride===8)put(destination,i*8+4,word(old,i*8+4));}if(!nil(old))call('freeNativePetConstruction',old);}
  if(stride===4){const count=v.field4,base=v.field0;v.field4=(count+1)|0;const p=bytes(base,count*4,4);put(p,0,0);return p;}const count=(v.field4+1)|0;v.field4=count;const p=bytes(v.field0,(count-1)*8,8);initializePairs(p,1);return p;
 }
 function destroy(v){const p=v.field0;if(!nil(p)){call('freeNativePetConstruction',p);v.field0=null;}}
 const isColor=x=>x>=10&&x<150,family=x=>isColor(x)?Math.trunc((x-10)/10):0,baseColor=x=>isColor(x)?(family(x)+1)*10:x,shade=x=>isColor(x)?(x-10)%10:0;
 function setColor(receiver,index,color){receiver.fieldd7d4[index]=color;const base=receiver.field8;if(index>=base)receiver.field15110[Math.imul((index-base)|0,14)+4]=color;}
 function matchingPaint(input,pair){const f=fur(input),count=f.field80.field4;if(count<=0)return false;const rows=nativeLnzFurAllocationView(f.field80.field0,'markings');for(let i=0;i<count;i++){const v=rows[i].field1c;if(v.field4>0){const first=word(pair,0),p=v.field0;let at=0;for(;;){if(word(p,at*12)===first&&word(p,at*12+4)===word(pair,4))return true;at++;if(at>=v.field4)break;}}}return false;}
 function groupBall(input,row){if(row.field0!==1)return 0;const paintCount=row.field28.field4,total=(paintCount+row.field10.field4)|0;if(total<=0)return 0;const index=word(row.field10.field0,0),f=fur(input);let owner=f.field0;if(typeof owner==='number'&&!nil(owner))owner=heap(f).resolvePointer(owner);return nativeLnzPointerView(owner).field74[index];}
 function shuffle(p,count){for(let i=0;i<count;i++){const index=(randomSample(()=>call('nextRandom'))>>2)%count;if(i!==index){const second=word(p,index*4),first=word(p,i*4);put(p,i*4,second);put(p,index*4,first);}}}
 function reseed(){call('srand',nativeTimerRandomSeed(call('timeGetTime')));}
 return{bytes,word,put,fur,mark,allocate,append,destroy,isColor,family,baseColor,shade,setColor,matchingPaint,groupBall,shuffle,reseed,call};
}
