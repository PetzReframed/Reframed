import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatOptions,runBrowserCheatOperation,BROWSER_CHEAT_CONTROLS,browserCheatControlKey} from '../../web/petz/browser-cheat-options.js';
import {ADOPTION_NAMES} from './test-pets.js';
function fixture(){
 const calls=[],state={state:'initialized',phase:2},rows=[{id:'pet-1',name:ADOPTION_NAMES.adopted}],gates={allowed:true,busy:false};
 const inventory={snapshot:()=>({toys:{available:8,total:110}}),apply:r=>{calls.push(['inventory',r]);return 'Toys unlocked.';}},pets={snapshot:()=>rows,apply:r=>{calls.push(['pet',r]);return 'Pet updated.';}};
 const boundary={run:async operation=>{calls.push('enter');try{return await operation();}finally{calls.push('leave');}}};
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>state,isBusy:()=>gates.busy,allowed:()=>gates.allowed,run:op=>boundary.run(op),inventory,pets,commit:()=>calls.push('commit')});
 return{api,state,rows,calls,gates,boundary,pets,inventory};
}
test('cheat snapshots are detached and do not mutate; inventory commits inside the exclusive boundary',async()=>{
 const f=fixture(),snapshot=await f.api.snapshot();snapshot.pets[0].name=ADOPTION_NAMES.secondAdopted;assert.equal(f.rows[0].name,ADOPTION_NAMES.adopted);assert.deepEqual(f.calls,['enter','leave']);
 f.calls.length=0;const result=await f.api.apply({action:'unlock-toys'});assert.equal(result.message,'Toys unlocked.');assert.deepEqual(f.calls,['enter',['inventory',{action:'unlock-toys'}],'commit','leave']);
 f.calls.length=0;await f.api.apply({action:'heal',petId:'pet-1'});assert.deepEqual(f.calls,['enter',['pet',{action:'heal',petId:'pet-1'}],'leave']);
});
test('deployment, busy and inactive game gates prevent mutations',async()=>{
 const f=fixture();f.gates.allowed=false;await assert.rejects(f.api.apply({action:'unlock-rooms'}),/disabled/);f.gates.allowed=true;f.gates.busy=true;await assert.rejects(f.api.snapshot(),/busy/);assert.deepEqual(f.calls,[]);
 f.gates.busy=false;f.state.state='closed';const status=await f.api.snapshot();assert.equal(status.ready,false);assert.deepEqual(status.pets,[]);await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),/Start the game/);assert.ok(!f.calls.some(Array.isArray));
});
test('invalid or ambiguous action arguments never enter the runtime',()=>{
 const f=fixture();for(const request of[null,[],{}, {action:'execute'}, {action:'heal'}, {action:'heal',petId:1}, {action:'unlock-toys',petId:'pet-1'}, {action:'set-age',petId:'pet-1',value:1.5}, {action:'set-age',petId:'pet-1',value:Infinity}])assert.throws(()=>f.api.apply(request),TypeError);assert.deepEqual(f.calls,[]);
});
test('queued requests copy their target, reject overlapping actions and recheck live readiness',async()=>{
 const f=fixture();let release;f.boundary.run=op=>new Promise(resolve=>{release=()=>resolve(op());});const request={action:'set-age',petId:'pet-1',value:10},first=f.api.apply(request);request.petId='pet-2';request.value=20;
 await assert.rejects(f.api.apply({action:'unlock-toys'}),/busy/);release();await first;assert.deepEqual(f.calls,[['pet',{action:'set-age',petId:'pet-1',value:10}]]);
 const second=f.api.apply({action:'heal',petId:'pet-1'});f.state.state='closing';release();await assert.rejects(second,/Start the game/);assert.equal(f.calls.length,1);
});
test('failed mutations and failed commits release the action gate and report failure',async()=>{
 const f=fixture();f.pets.apply=()=>{throw Error('Pet is no longer available.');};await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),/no longer available/);assert.equal((await f.api.snapshot()).ready,true);
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,run:op=>op(),inventory:f.inventory,pets:f.pets,commit:()=>{throw Error('Storage full');}});await assert.rejects(api.apply({action:'unlock-toys'}),/Storage full/);assert.equal((await api.snapshot()).ready,true);
});
test('retained native failures fail the runtime before releasing the boundary; validation errors remain recoverable',async()=>{
 for(const frames of [0,2]){
  const failure=Error('cheat operation failed'),events=[];let held=true;
  try{await assert.rejects(runBrowserCheatOperation(async()=>{throw failure;},{stackDiagnostics:()=>({frames}),onFailure:error=>{assert.equal(held,true);assert.equal(error,failure);events.push('failed');}}),e=>e===failure);}
  finally{held=false;events.push('released');}
  assert.deepEqual(events,frames?['failed','released']:['released']);
 }
});
test('every cheat action has its own control key and exact arguments; a disabled key refuses inside the boundary',async()=>{
 assert.equal(browserCheatControlKey('speed-up-pregnancy'),'menu.options.cheat_options.speed_up_pregnancy');assert.equal(browserCheatControlKey('make-pregnant'),'menu.options.cheat_options.make_pregnant');
 assert.equal(new Set(Object.values(BROWSER_CHEAT_CONTROLS)).size,Object.keys(BROWSER_CHEAT_CONTROLS).length);
 const f=fixture(),denied=new Set(['love']),api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,actionAllowed:action=>!denied.has(action),run:op=>f.boundary.run(op),inventory:f.inventory,pets:f.pets});
 for(const request of [{action:'set-need',petId:'p',need:1,value:5},{action:'set-trait',petId:'p',trait:2,value:5},{action:'set-mini-game',petId:'p',game:0,wins:1,played:2},{action:'speed-up-pregnancy',petId:'p',seconds:3600},{action:'make-pregnant',petId:'p',partnerId:'q'},{action:'spay',petId:'p'},{action:'unspay',petId:'p'},{action:'award-certificate',petId:'p'},{action:'revoke-certificate',petId:'p'}])await api.apply(request);
 assert.deepEqual(f.calls.filter(Array.isArray).map(([,r])=>r.action),['set-need','set-trait','set-mini-game','speed-up-pregnancy','make-pregnant','spay','unspay','award-certificate','revoke-certificate']);
 for(const request of [{action:'set-need',petId:'p',need:1},{action:'set-need',petId:'p',need:1,value:5,trait:1},{action:'love',petId:'p'},{action:'love',petId:'p',partnerId:''},{action:'speed-up-pregnancy',petId:'p',seconds:'1'},{action:'spay',petId:'p',value:1}])assert.throws(()=>api.apply(request),TypeError);
 const before=f.calls.length;await assert.rejects(api.apply({action:'love',petId:'p',partnerId:'q'}),/disabled/);assert.equal(f.calls.filter(Array.isArray).length,9);assert.ok(f.calls.length>before,'refused inside the exclusive boundary');
});
test('Grow up has its own control key and takes exactly a whole-number growth value',async()=>{
 assert.equal(browserCheatControlKey('grow-up'),'menu.options.cheat_options.grow_up');
 const f=fixture();await f.api.apply({action:'grow-up',petId:'p',value:12});assert.deepEqual(f.calls.filter(Array.isArray).map(([,r])=>r),[{action:'grow-up',petId:'p',value:12}]);
 for(const request of [{action:'grow-up',petId:'p'},{action:'grow-up',petId:'p',value:'12'},{action:'grow-up',petId:'p',value:1.5},{action:'grow-up',petId:'p',value:12,need:1}])assert.throws(()=>f.api.apply(request),TypeError);
});
test('Retake picture takes the selected pet; Retake all pictures takes no pet; each has its own key',async()=>{
 assert.equal(browserCheatControlKey('retake-picture'),'menu.options.cheat_options.retake_picture');assert.equal(browserCheatControlKey('retake-pictures'),'menu.options.cheat_options.retake_pictures');
 const f=fixture();await f.api.apply({action:'retake-picture',petId:'p'});await f.api.apply({action:'retake-pictures'});
 assert.deepEqual(f.calls.filter(Array.isArray).map(([,r])=>r),[{action:'retake-picture',petId:'p'},{action:'retake-pictures'}]);
 for(const request of [{action:'retake-picture'},{action:'retake-pictures',petId:'p'},{action:'retake-picture',petId:'p',value:1}])assert.throws(()=>f.api.apply(request),TypeError);
});

test('Stop pregnancy and Swap sex take only a selected pet and enforce independent deployment gates',async()=>{
 const f=fixture(),denied=new Set(),api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,actionAllowed:action=>!denied.has(action),run:op=>f.boundary.run(op),inventory:f.inventory,pets:f.pets});
 for(const [action,key]of [['stop-pregnancy','stop_pregnancy'],['swap-sex','swap_sex']]){
  assert.equal(browserCheatControlKey(action),'menu.options.cheat_options.'+key);
  for(const request of [{action},{action,petId:''},{action,petId:'p',value:1},{action,petId:'p',partnerId:'q'}])assert.throws(()=>api.apply(request),TypeError);
  await api.apply({action,petId:'p'});assert.deepEqual(f.calls.filter(Array.isArray).at(-1),['pet',{action,petId:'p'}]);
  const count=f.calls.filter(Array.isArray).length;denied.add(action);
  await assert.rejects(api.apply({action,petId:'p'}),/disabled/);assert.equal(f.calls.filter(Array.isArray).length,count);
 }
});

test('optional litter size is bounded and copied before a queued conception',async()=>{
 const f=fixture();for(const litterSize of[null,1,2,3,4])await f.api.apply({action:'make-pregnant',petId:'p',partnerId:'q',litterSize});
 for(const litterSize of[0,5,'2',1.5,{},NaN])assert.throws(()=>f.api.apply({action:'make-pregnant',petId:'p',partnerId:'q',litterSize}),/litter size/i);
 assert.throws(()=>f.api.apply({action:'love',petId:'p',partnerId:'q',litterSize:2}),/Unsupported/);
 let release;f.boundary.run=op=>new Promise(resolve=>{release=()=>resolve(op());});const request={action:'make-pregnant',petId:'p',partnerId:'q',litterSize:2},pending=f.api.apply(request);request.litterSize=4;release();await pending;
 assert.equal(f.calls.filter(Array.isArray).at(-1)[1].litterSize,2);
});


test('room cheats require exact room arguments, route without pet identity, and obey queued policy gates',async()=>{
 const f=fixture(),calls=[],rooms={snapshot:()=>({id:'arabia'}),apply:r=>{calls.push(r);return 'Updated';}};let operation,enabled=true;
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,isBusy:()=>f.gates.busy,actionAllowed:()=>enabled,run:op=>new Promise((resolve,reject)=>{operation=()=>Promise.resolve().then(op).then(resolve,reject);}),inventory:f.inventory,pets:f.pets,rooms});
 for(const request of [{action:'set-room-time',mode:'day'},{action:'set-room-weather',roomId:'arabia',mode:'rain',petId:'pet-1'}])assert.throws(()=>api.apply(request),TypeError);
 const request={action:'set-room-time',roomId:'arabia',mode:'day'},pending=api.apply(request);request.mode='night';await assert.rejects(api.apply({action:'set-room-time',roomId:'arabia',mode:'night'}),/busy/);await operation();assert.equal((await pending).room.id,'arabia');assert.deepEqual(calls,[{action:'set-room-time',roomId:'arabia',mode:'day'}]);assert.deepEqual(f.calls,[]);
 const denied=api.apply({action:'set-room-weather',roomId:'arabia',mode:'rain'});enabled=false;await operation();await assert.rejects(denied,/disabled/);assert.equal(calls.length,1);
});
