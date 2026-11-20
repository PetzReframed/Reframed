import {resolveNativeStack} from './native-stack-storage.js';
// ScriptSprite+98 GetNumFrames480490..48054e (190 bytes).
// SHA256324cb4f01526045155da426da0366731eb4e83c934e526766d55ce2008478c30.
// Save/restore only the active cursor: RAND effects and live stack replacement
// survive the scan. Termination is40000001; other verbs skip their operands.
export function countNativeScriptFrames(actor,world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native script frame count requires ${name}.`);const r=world[name](actor,...args);if(r?.then)throw Error(`Native script frame count requires synchronous ${name}.`);return r;};
 const active=()=>resolveNativeStack(actor.stackReset,actor.stackReset.activeStack);
 let stack=active(),count=0;const cursor=stack.field98;stack.field84=(stack.field84+1)|0;stack.savedPositions[stack.field84]=cursor;
 stack=active();
 while(stack.field90>stack.field98){
  let word=stack.words[stack.field98];
  if(word===0x4000002f)word=call('resolveStackRand',stack);else stack.field98=(stack.field98+1)|0;
  if(word===0x40000001)break;
  if(word<0x40000000)count=(count+1)|0;else{const operands=call('getStackVerbOperandCount',word);call('skipStackOperands',active(),operands);}
  stack=active();
 }
 stack=active();const depth=stack.field84;stack.field98=stack.savedPositions[depth];stack.field84=(depth-1)|0;return count;
}
