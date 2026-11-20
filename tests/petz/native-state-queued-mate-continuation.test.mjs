import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {composedFixture} from './native-mating-continuation-fixture.js';
const specs=[['action','executeTask',0,1],['bounce-dock','executeTask',0,1],['cat-moment','executeTask',0,1],['cat-stalking','executeTask',0,1],['drop-sprite','executeTask',0,1],['enter-basket','executeTask',1,2],['in-basket','execute42Task',0,1],['ledge-entry','executeTask',0,1],['ledge-jump','executeTask',0,1],['enter-door','managerVirtualTask',0,0]];
for(const[file,method,enter,extraFrames]of specs){const url=new URL('../../web/petz/native-pet-state-'+file+'.js',import.meta.url),source=await readFile(url,'utf8'),module=await import(url.href),factory=module[source.match(/export function (createNativePetState\w+)/)[1]];
 for(const failure of[false,true])test(file+' state manager resumes queued real Mate '+(failure?'and unwinds failure':'without replay'),()=>{
  const f=composedFixture(),w=f.world,a=f.mother,s=a.execution,gm=createNativePetManagers(a,w).constructGoalManager(w.allocateNativePetConstruction(0x174));gm.field10=a;gm.flag20=1;s.field3d50=gm;s.field338c=0;s.field3ce4=0;s.field3068=0;s.field3e04=20;
  const head=constructNativeSpriteReference({});Object.defineProperty(f.father,'field130',{value:{field4:0},configurable:true});w.resolveReferenceLinkHead=()=>head;
  Object.assign(gm.field14[0],{field4:13,field34:1,field38:99});Object.assign(gm.field14[0].field40,{field4:12,field34:1,field38:0});Object.assign(gm.field14[1],{field4:56,field34:2,field38:90});Object.assign(gm.field14[1].field40,{field4:52,field34:2,field38:44,field4c:-1,field28:1});createNativeReferenceLink(w).assign(gm.field14[1].field40.field18,f.father);
  const dispatch=createNativePetGoalDispatch(w);w.dispatchPettingGoalTask=(actor,id,g)=>dispatch.dispatchGoalTask(actor,id,g);w.dispatchPettingPlanTask=(actor,p)=>dispatch.dispatchPlanTask(actor,p);w.maybeAddPettingPauseGoal=()=>{};w.invokeNativeCatMomentPlanOwnerVirtual=()=>{};w.getNativeNullSprite=()=>null;
  for(const match of source.matchAll(/['"](getNative\w+StackBytes)['"]/g))w[match[1]]=(...args)=>new Uint8Array(args.at(-1));
  const child=(actor,table,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x318||slot===0x4cc||slot===0xf8){args[0].field0=0;args[0].field4=0;return args[0];}if(slot===0x528){args[0].field0=0;args[1].field0=1;return;}if(slot===0x374)return file==='ledge-entry'?100:0;if(slot===0x414)return 21;if(slot===0x4e8)return file==='cat-moment'?1:0;return 0;};
  for(const match of source.matchAll(/['"](invokeNative\w+Virtual)['"]/g))if(!match[1].includes('Manager')&&!match[1].includes('Area'))w[match[1]]=child;
  if(failure)w.saveNativeMatingPet=function*(){yield {kind:'durable-save'};throw {nativeCode:5};};
  const api=factory(w);let op;if(method==='managerVirtualTask'){gm.flag20=0;gm.field14[0].flag138=1;op=api.managerVirtualTask(gm,0x2c,1);}else op=api[method](a,enter,0);
  assert.equal(op.next().value.kind,'durable-save');assert.equal(gm.field14[0].field4,56);assert.equal(f.h.stackDiagnostics().frames,3+extraFrames);assert.equal(f.events.filter(x=>x[0]==='hart').length,0);
  if(failure){assert.throws(()=>op.next(),e=>e.nativeCode===19);assert.equal(f.events.filter(x=>x[0]==='hart').length,0);}else{assert.equal(op.next().done,true);assert.equal(f.events.filter(x=>x[0]==='hart').length,1);}assert.equal(f.h.stackDiagnostics().frames,0);
 });
}
