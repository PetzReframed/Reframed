import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
export const NATIVE_CASE_BUTTON_NAMES=Object.freeze(['ButtA','ButtB','ButtC','ButtD','ButtD2','ButtE','ButtF','Scroll_Cursor','ButtIconA','ButtIconB']);
export function caseButtonName(state,index){
 const name=NATIVE_CASE_BUTTON_NAMES[index];
 return state.field3c24?.fittedToolbar&&state.field3c60!==2&&(index===2||index===3||index===5||index===6)?'Fit'+name:name;
}
// Case4e3fd0 returns a DWORD sum; the geometry caller subsequently sign-extends AX.
// Draw4e40e0 also reaches the two preceding static entries: -2 SizeBB, -1 NULL.
// NULL lookup returns -1 before reading the corresponding receiver offset.
export function createNativeCaseButtonFrames(world){
 const frames=createNativeFilmstripFrames(world),nil=x=>x===null||x===0;
 function species(actor,table){if(world.invokeNativeCaseButtonTargetVirtual)return world.invokeNativeCaseButtonTargetVirtual(actor,table,0x14);if(table===NATIVE_ALPO_CONSTRUCTION_VTABLES.root)return 0;const evidence=getNativeBreedVtableEvidence(table);if(evidence)return evidence.kind==='bunny'||evidence.kind==='pig'?0:Number(evidence.name.endsWith('.cat'));if(table?.address===0x5b88c0)return 1;if(table?.address===0x5b92d8)return 0;throw Error('Native Case button requires invokeNativeCaseButtonTargetVirtual.');}
 function frame(actor,index){const s=actor.execution??actor,name=index===-2?'SizeBB':index===-1?null:caseButtonName(s,index);if(name===undefined)throw Error('Native Case button requires original table index.');const base=frames.find(s.field3c24,name);if((base&65535)===65535)return -1;
  const slots=world.nativeCaseSlots,target=i=>slots?slots.target(s,slots.visible(s,i)):s[i===0?'field3d98':'field3da8'].fieldc,offset=()=>s[`field${(0x3d3c+index*4).toString(16)}`]; //port addition: target(i) is the logical slot button i shows (native-case-slots.js)
  if(index===8||index===9){const which=index-8,first=target(which);if(!nil(first)){const state=first.execution??first,cat=Number(species(first,state.field0))&255,live=target(which),info=(live.execution??live).field4b64,gender=Number(info.flag5bbb0)&255;return(base+offset()+(gender?0:4)+(cat?0:2))|0;}}
  if(index===0||index===1){const adjustment=offset(),present=!nil(target(index));return(base+adjustment+(present?2:0))|0;}
  const extra=index===5&&s.field3c60===1?2:0;return(base+offset()+extra)|0;
 }
 // Port addition (deliberate deviation): 4e3fd0 gives a pig or bunny
 // the Case skin's cat or dog ButtIconA/B frame. Draw 4e40e0 shows the pet's own CaseIcon film
 // instead (Pig +4bf4/+4bf8, Bunny +4bdc/+4be0, F/M; native-pig-bunny-icons.js): its NormA
 // frame plus the button's pressed offset +3d3c, at the skin frame's button rectangle. Null for
 // any other pet, an empty slot or a missing film: the skin frame is drawn as before.
 function icon(actor,index){
  if(index!==8&&index!==9)return null;const s=actor.execution??actor,slots=world.nativeCaseSlots,which=index-8,pet=slots?slots.target(s,slots.visible(s,which)):s[which===0?'field3d98':'field3da8'].fieldc;if(nil(pet))return null;
  const state=pet.execution??pet,evidence=getNativeBreedVtableEvidence(state.field0),kind=evidence?.kind;
  const horse=kind==='horse'||evidence?.animal==='horse'||Boolean(state.field4b64?.isHorse);
  if(kind!=='pig'&&kind!=='bunny'&&!horse)return null;
  const heap=nativeRuntimeMemoryFor(pet),female=Number(state.field4b64.flag5bbb0)&255,film=heap.readPointer(pet,(kind==='pig'?0x4bf4:0x4bdc)+(female?0:4));if(nil(film))return null;
  const base=frames.find(film,'NormA');if((base&65535)===65535)return null;return{film,frame:(base+s[`field${(0x3d3c+index*4).toString(16)}`])|0};
 }
 return{frame,icon};
}
