import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Ballz456ff0(ball,flag): the omission byte at content+0x35cc+ball becomes
// (flag==0), so a zero flag hides the ball and a nonzero one shows it again.
export function setNativeBallShown(ballz,ball,flag){
 const model=ballz.fieldc.field184,heap=nativeRuntimeMemoryFor(model);
 if(!heap)throw Error('Native Ballz omission requires shared Ballz content.');
 heap.bytes(model,(0x35cc+ball)|0,1)[0]=Number((Number(flag)&255)===0);
}
