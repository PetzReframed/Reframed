import test from 'node:test';import assert from 'node:assert/strict';
import {createProbe} from './native-snow-selected-slide-observer.mjs';
import {withSelectedInsertion,insertedGoal} from './native-snow-selected-slide-tracking.mjs';
function fixture(){const w={},utility={},pet={execution:{}},p=createProbe(w,pet,utility),input={},m={field10:pet,field14:Array.from({length:10},()=>({field4:-1,field8:{fieldc:null},field38:0}))};pet.execution.field3d50=m;p.shell={field368:7};p.goalId=110;p.selection={id:1,calls:0,completed:false};m.field14[0]={field4:110,field8:{fieldc:utility},field38:100};return {w,p,m,input};}
test('one exact temporary token marks only the actual copied controlled episode',()=>{
 const {w,p,m,input}=fixture();globalThis.__snowSlideProbe=p;let calls=0;
 try{assert.equal(withSelectedInsertion(p,input,()=>{calls++;insertedGoal(w,m,0,input);return 7;}),7);assert.equal(calls,1);assert.equal(p.selectedPending,null);assert.equal(p.selection.completed,true);assert.equal(p.episodes[0].source,'controlled-selected');assert.equal(p.episodes[0].priority,100);assert.equal(p.episodes[0].request,undefined);assert.throws(()=>withSelectedInsertion(p,input,()=>assert.fail('second native call')),/already used/);}
 finally{delete globalThis.__snowSlideProbe;}
});
test('native throw clears borrowed selection token and preserves exact failure without success',()=>{
 const {p,input}=fixture(),fault={nativeCode:8};let calls=0;assert.throws(()=>withSelectedInsertion(p,input,()=>{calls++;throw fault;}),e=>e===fault);assert.equal(calls,1);assert.equal(p.selectedPending,null);assert.equal(p.selection.completed,false);
});
test('foreign input and double insertion cannot be accepted as single selected episode',()=>{
 for(const mode of ['foreign','double']){const {w,p,m,input}=fixture();globalThis.__snowSlideProbe=p;
  try{if(mode==='foreign')assert.throws(()=>withSelectedInsertion(p,input,()=>insertedGoal(w,m,0,{})),/exactly once/);
   else withSelectedInsertion(p,input,()=>{insertedGoal(w,m,0,input);insertedGoal(w,m,0,input);});
   assert.ok(p.error);assert.equal(p.selectedPending,null);
  }finally{delete globalThis.__snowSlideProbe;}
 }
});
