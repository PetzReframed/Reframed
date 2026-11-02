import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
export const NATIVE_CASE_BUTTON_NAMES=Object.freeze(['ButtA','ButtB','ButtC','ButtD','ButtD2','ButtE','ButtF','Scroll_Cursor','ButtIconA','ButtIconB']);
// Case4e3fd0 returns a DWORD sum; the geometry caller subsequently sign-extends AX.
// Draw4e40e0 also reaches the two preceding static entries: -2 SizeBB, -1 NULL.
// NULL lookup returns -1 before reading the corresponding receiver offset.
export function createNativeCaseButtonFrames(world){
 const frames=createNativeFilmstripFrames(world),nil=x=>x===null||x===0;
 function species(actor,table){if(world.invokeNativeCaseButtonTargetVirtual)return world.invokeNativeCaseButtonTargetVirtual(actor,table,0x14);if(table===NATIVE_ALPO_CONSTRUCTION_VTABLES.root)return 0;const evidence=getNativeBreedVtableEvidence(table);if(evidence)return evidence.kind==='bunny'||evidence.kind==='pig'?0:Number(evidence.name.endsWith('.cat'));if(table?.address===0x5b88c0)return 1;if(table?.address===0x5b92d8)return 0;throw Error('Native Case button requires invokeNativeCaseButtonTargetVirtual.');}
 function frame(actor,index){const s=actor.execution??actor,name=index===-2?'SizeBB':index===-1?null:NATIVE_CASE_BUTTON_NAMES[index];if(name===undefined)throw Error('Native Case button requires original table index.');const base=frames.find(s.field3c24,name);if((base&65535)===65535)return -1;
  const slots=world.nativeCaseSlots,target=i=>slots?slots.target(s,slots.visible(s,i)):s[i===0?'field3d98':'field3da8'].fieldc,offset=()=>s[`field${(0x3d3c+index*4).toString(16)}`]; //port addition: target(i) is the logical slot button i shows (native-case-slots.js)
  if(index===8||index===9){const which=index-8,first=target(which);if(!nil(first)){const state=first.execution??first,cat=Number(species(first,state.field0))&255,live=target(which),info=(live.execution??live).field4b64,gender=Number(info.flag5bbb0)&255;return(base+offset()+(gender?0:4)+(cat?0:2))|0;}}
  if(index===0||index===1){const adjustment=offset(),present=!nil(target(index));return(base+adjustment+(present?2:0))|0;}
  const extra=index===5&&s.field3c60===1?2:0;return(base+offset()+extra)|0;
 }
 return{frame};
}
