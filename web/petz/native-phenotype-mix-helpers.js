import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {initializeNativeGenomePhenotypeTables,NATIVE_GENOME_PALETTE_CANDIDATES} from './native-genome-phenotypes.js';
import {createNativeLnzAddedBalls} from './native-lnz-added-balls.js';
import {createNativeLnzLoading} from './native-lnz-loading.js';
import {createNativeLnzFurFinish} from './native-lnz-fur-finish.js';
import {createNativePhenotypeMixReset} from './native-phenotype-mix-reset.js';
import {createNativePhenotypeMixTongue} from './native-phenotype-mix-tongue.js';
import {createNativePhenotypeBaseOffset} from './native-phenotype-base-offset.js';
import {createNativePhenotypeExtraOffset} from './native-phenotype-extra-offset.js';
import {createNativePhenotypeClothingAdjustment} from './native-phenotype-clothing-adjustment.js';
import {createNativePhenotypeBallAppearance} from './native-phenotype-ball-appearance.js';
import {createNativePhenotypeCopyLinez} from './native-phenotype-copy-linez.js';
import {nativePhenotypeFurTraitArea} from './native-phenotype-fur-trait.js';
import {createNativePhenotypeTextureLookup} from './native-phenotype-texture-lookup.js';
import {createNativePhenotypeCopyBall} from './native-phenotype-copy-ball.js';
import {createNativePhenotypeMixGeometry} from './native-phenotype-mix-geometry.js';
import {createNativePhenotypeMixWhiskers} from './native-phenotype-mix-whiskers.js';
import {createNativePhenotypeMixFur} from './native-phenotype-mix-fur.js';
import {createNativePhenotypeMixPaint} from './native-phenotype-mix-paint.js';
import {createNativePhenotypeMixSpot} from './native-phenotype-mix-spot.js';
import {createNativePhenotypeColorArea} from './native-phenotype-color-area.js';
const tables=initializeNativeGenomePhenotypeTables(new Uint8Array(0x74)),tongue=[20,23,13,16,20,23,20,23];
// Recovered XSex children used by MixTraits4899c0.
// Unhandled slots remain explicit dependencies.
export function createNativePhenotypeMixHelpers(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype mix helpers require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native phenotype mix helpers require synchronous ${n}.`);return r;},nil=p=>p===null||p===0,key=o=>'field'+o.toString(16),read=(p,o)=>{const h=nativeRuntimeMemoryFor(p),b=h?h.bytes(p,o,4):p.subarray(o,o+4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 function getInt(selector,index){const value=selector[key(Math.imul(index,4))];if(index===12||index===13){const list=NATIVE_GENOME_PALETTE_CANDIDATES[index-12];if(value<0||value>=list.length)throw Error('Native phenotype palette index exceeds source table.');return list[value];}if(index>=14&&index<=18)return read(world.nativeGenomePhenotypeTables??tables,Math.imul(value,4));return value;}
 function initFromBase(receiver,source){const destination=receiver.field15110,input=source.field15110;for(let i=0;i<10;i++){for(let j=0;j<14;j++)destination[i*14+j]=input[i*14+j];destination[i*14+12]=-1;destination[i*14+7]=-1;}}
 function setValid(lnz){const count=lnz.fieldc;createNativeLnzAddedBalls(world).copy(lnz,0,count);createNativeLnzLoading(world).availableGroups(lnz);const source=lnz.fieldd7d4,destination=lnz.fielddfd4;for(let i=0;i<512;i++)destination[i]=source[i];const fur=lnz.field3214;lnz.field4=1;if(!nil(fur))createNativeLnzFurFinish(world).finish(fur);}
 function invoke(receiver,table,slot,...args){if(world.invokeNativePhenotypeMixHelperVirtual!==undefined)return call('invokeNativePhenotypeMixHelperVirtual',receiver,table,slot,...args);const address=table?.address??table;if(address===0x5aa4a0&&slot===4)return createNativePhenotypeBaseOffset(world).invoke(receiver,table,slot,...args);if(address!==0x5aa99c)return call('invokeUnknownNativePhenotypeMixVirtual',receiver,table,slot,...args);
  if(slot===0xc)return createNativePhenotypeMixReset(world).reset(receiver);
  if(slot===0x80)return createNativePhenotypeMixTongue(world,invoke).mix(receiver,args[0]);
  if(slot===0x30)return createNativePhenotypeExtraOffset(world).check(receiver,...args);
  if(slot===0x2c)return createNativePhenotypeCopyLinez(world).copy(receiver,...args);
  if(slot===0x28)return createNativePhenotypeCopyBall(world,invoke).copy(receiver,...args);
  if(slot===0x68)return createNativePhenotypeMixGeometry(world,invoke).mix(receiver,...args);
  if(slot===0x8c)return createNativePhenotypeMixWhiskers(world,invoke).mix(receiver,...args);
  if(slot===0x54)return createNativePhenotypeMixFur(world,invoke,getInt,setValid).setBall(receiver,...args);
  if(slot===0x6c)return createNativePhenotypeMixFur(world,invoke,getInt,setValid).mix(receiver,...args);
  if(slot===0x70)return createNativePhenotypeMixFur(world,invoke,getInt,setValid).colors(receiver,...args);
  if(slot===0x60)return createNativePhenotypeMixPaint(world,invoke).add(receiver,...args);
  if(slot===0x74)return createNativePhenotypeMixPaint(world,invoke).mixGroup(receiver,...args);
  if(slot===0x78||slot===0x7c)return createNativePhenotypeMixPaint(world,invoke).groups(receiver,args[0],slot===0x78?2:3);
  if(slot===0x90)return createNativePhenotypeMixSpot(world,invoke).mix(receiver,...args);
  if(slot===0x94)return createNativePhenotypeMixSpot(world,invoke).apply(receiver,...args);
  if(slot===0x5c)return createNativePhenotypeColorArea(world).change(receiver,...args);
  if(slot===0x58||slot===0x64)return createNativePhenotypeClothingAdjustment(world).invoke(receiver,table,slot,...args);
  if([4,0x14,0x38,0x3c,0x40,0x98].includes(slot))return createNativePhenotypeBaseOffset(world).invoke(receiver,table,slot,...args);
  if(slot===0x10)return initFromBase(receiver,args[0]);
  if(slot===0x18)return createNativePhenotypeBallAppearance(world,invoke).size(receiver,...args);
  if(slot===0x20)return createNativePhenotypeBallAppearance(world,invoke).outline(...args);
  if(slot===0x24)return nativePhenotypeFurTraitArea(...args);
  if(slot===0x44)return createNativePhenotypeTextureLookup(world,invoke).byBall(receiver,...args);
  if(slot===0x48)return createNativePhenotypeTextureLookup(world,invoke).byTexture(receiver,...args);
  if(slot===0x1c){const kind=receiver.field18,index=(((kind<<1)-(kind===1?55:63))+args[0])|0;if(index<0||index>=tongue.length)throw Error('Native phenotype tongue index exceeds source table.');return tongue[index];}
  if(slot===0x4c){const captured=receiver.field0,index=args[1],source=args[2],value=invoke(receiver,captured,0x44,index,source),out=args[0];out.field0=value;out.flag4=source.field8dc[index].field4&255;return;}
  if(slot===0x50){const source=args[0],captured=receiver.field0;return invoke(receiver,captured,0x44,-1,source);}
  if(slot===0x84){const first=receiver.field8a8,value=args[0];receiver.fielde7d4[first]=value;const second=receiver.field8ac;receiver.fielde7d4[second]=value;return;}
  if(slot===0x88){const value=args[0];receiver.field35c8=-1;receiver.field35c4=value;receiver.field35c0=value;return;}
  return call('invokeUnknownNativePhenotypeMixVirtual',receiver,table,slot,...args);
 }
 return{invoke,getInt,initFromBase,setValid};
}
