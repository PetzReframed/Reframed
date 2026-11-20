import {readSettledAdmission} from './native-snow-selected-slide-settled-admission.mjs';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {caseClear} from './native-snow-selected-slide-call-oracle.mjs';
let active=null;
export function wrapCallingUpdates(original,pet,before,after,onFault){return function*(actor,receiver,phase,...args){
 const selected=actor===pet&&phase===8;if(selected)before();
 let value;try{value=yield*original.call(this,actor,receiver,phase,...args);}catch(e){if(selected)onFault(e);throw e;}
 if(selected)after();return value;
};}
export function installCall(R,id){
 if(active)throw Error('Calling observer already installed');
 const {world:w,heap:h,manager:m}=R.owners,pet=m.actors.slice(0,m.actorCount).find(a=>a&&isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id);
 if(!pet)throw Error('Original imported pet missing');const sh=w.getShlGlobals(),area=w.global66a820,allocation=h.owner(pet),original=w.dispatchWorldSpriteUpdateTask;
 const state={events:[],goals:[],rows:[],error:null,overflow:false,initial:null};
 function read(){const row=readSettledAdmission({actor:pet,allocation,id,heap:h,world:w,room:area,shell:sh}),k=w.global66ab54.execution,box={left:k.field140,top:k.field144,right:k.field148,bottom:k.field14c};return {...row,caseRect:box,caseClear:!!row.rect&&caseClear(row.rect,box),goal28:row.sameAllocation&&row.registered&&pet.execution.field3d50.field14[0].field4===28,focus:sh.field514,held:w.global66a094!==null&&w.global66a094!==0};}
 state.initial=read();
 const record=fn=>{try{fn();}catch(e){state.error??=String(e);}};
 w.dispatchWorldSpriteUpdateTask=wrapCallingUpdates(original,pet,
 ()=>record(()=>{if(h.owner(pet)!==allocation)throw Error('Calling actor allocation changed');const q=pet.execution.field4b48;if(q.field4<0||q.field4>256)throw Error('Calling event bound exceeded');for(let i=0;i<q.field4;i++){const e=nativePetEventRow(q.field0,i);if(e.field4===47){if(state.events.length>=256){state.overflow=true;return;}state.events.push({tick:sh.field368,empty:e.field8.fieldc===w.global66acf8,cursor:e.field18.fieldc===w.global66a338});}}}),
 ()=>record(()=>{const row=read();if(state.rows.length>=256){state.overflow=true;return;}state.rows.push(row);if(row.sameAllocation)for(const g of pet.execution.field3d50.field14)if(g.field4===28&&g.field18.fieldc===w.global66a338&&!state.goals.includes(28))state.goals.push(28);}),
 e=>{state.error??=String(e);});
 active={w,original,state,read};return state.initial;
}
export function point(R){
 if(!active)throw Error('Calling observer required');const w=active.w,sh=w.getShlGlobals(),r=sh.field2ac,pet=active.state.initial.rect,k=w.global66ab54.execution;
 const y=r.bottom-110;
 for(const fraction of [.5,.35,.65]){const x=Math.round(r.left+(r.right-r.left)*fraction),hit=b=>x>=b.left-20&&x<=b.right+20&&y>=b.top-20&&y<=b.bottom+20;
  if(hit(pet)||hit({left:k.field140,top:k.field144,right:k.field148,bottom:k.field14c}))continue;
  const floor=createNativePetRestoredAdmission({getShell:()=>sh}).floor(w.global66a820,w.global66a820.field0,{field0:x,field4:y});
  if(y-floor>=active.state.initial.threshold*2+30)return {x,y,floor};
 }
 throw Error('No single safe lower-floor call point');
}
export function readCall(){if(!active)throw Error('Calling observer not installed');return {...active.state,current:active.read()};}
export function removeCall(){if(active){active.w.dispatchWorldSpriteUpdateTask=active.original;active=null;}}
