import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
// CalcBallSizeDiff486ba0..486c4c and CalcOutlineColor486c50..486d0e.
// The following486d10 static initializer is not part of the outline routine.
export function createNativePhenotypeBallAppearance(world,invoke){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype ball appearance requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native phenotype ball appearance requires synchronous ${n}.`);return r;};
 function size(receiver,index,difference,source){const heap=nativeRuntimeMemoryFor(receiver),bytes=call('getNativePhenotypeBallAppearanceStackBytes',12);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native phenotype ball appearance requires shared receiver and12 incoming bytes.');const raw=heap.registerStackStorage(bytes),data=new DataView(bytes.buffer,bytes.byteOffset,12);data.setInt32(0,index,true);data.setInt32(4,difference,true);heap.writePointer(raw,8,source);
  try{const category=source.field74[index];if(!Number.isInteger(category)||category<0||category>=NATIVE_HEAD_FLAGS.length)throw Error('Native ball-size head category exceeds recovered table.');let scale;if(NATIVE_HEAD_FLAGS[category]){const balance=source.field118f0,percent=source.field118ec;scale=(balance+percent)|0;}else{const liveCategory=source.field74[index];if([6,7,4,5].includes(liveCategory)){const balance=source.field118f8,percent=source.field118f4;scale=(balance+percent)|0;}else scale=100;}
   let original=receiver.field1e274.field188[index],scaled=Math.trunc(Math.imul(original,scale)/100)|0;if(original<=0){if(category===16){if(typeof invoke!=='function')throw Error('Native phenotype ball appearance requires tongue virtual dispatcher.');original=invoke(receiver,receiver.field0,0x1c,index,source);scaled=original;}else{original=0;scaled=0;}}
   const sum=(data.getInt32(4,true)+scaled)|0,numerator=Math.imul(sum,source.field11900),denominator=source.field118fc;if(denominator===0||(numerator===-2147483648&&denominator===-1))throw Error('Native ball-size integer divide fault.');const result=(Math.trunc(numerator/denominator)-original)|0;heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function outline(first,second,drawMode,flag){if(first<0)return-1;if(first>=10&&first<150&&second>=10&&second<150&&Math.trunc((first-10)/10)===Math.trunc((second-10)/10)&&(flag&255))return-1;if(drawMode===-1||drawMode===-4||drawMode===-3)return-1;return 244;}
 return{size,outline};
}
