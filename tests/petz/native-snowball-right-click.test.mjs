import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAlpoUpdatePhases} from '../../web/petz/native-alpo-update-phases.js';
import {createNativeSnowball} from '../../web/petz/native-snowball.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const mouse={flag2d:1,field2f8:15,field2fc:25,flag2d0:1,flag2d1:0,flag2da:0,flag2db:0};
 const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},
  global66a088:{fieldc:null},global66a098:{fieldc:null},global66a338:{},getShlGlobals:()=>mouse,
  getNativeSnowballStackBytes:(_actor,n)=>new Uint8Array(n),
  getNativeFamilyRoomPhaseStackBytes:(_actor,n)=>new Uint8Array(n),
  getNativeSoundPlaybackFxScratch:(_actor,n)=>new Uint8Array(n),
  nextRandom:()=>{events.push('random');return 12;},
  resetNativeToyFilmstrip435b00:film=>{events.push('reset');film.field114.field90=0;film.field114.field98=0;},
  selectNativeToyFilmstrip4351a0:(film,name)=>{events.push(name);film.field114.field90++;},
  getSoundShlGlobals:()=>({flag2b:0,flag2e:1}),
  getSoundName:(_actor,id)=>({value:String(id)}),
  playCachedSound:(_actor,_mixer,name,fx)=>{events.push(['sound',name.value,fx.field0,fx.field4,fx.field8,fx.flagc]);return [1,0,1,0,0];},
  isSoundHandleValid:()=>1,
 };
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Snowballz.toy');
 const raw=world.allocateNativePetConstruction(0x3cac),actor=createNativeAdoptionBallConstruction(world).construct(raw,'snwb',module),s=actor.execution;
 Object.assign(s,{field3c98:3,field3b64:null,field3c38:null,field3c48:null,field3c58:null,
  field140:10,field144:20,field148:40,field14c:50,flag3667:1,flag3690:0,flag3b68:0,flag1c8:0,
  flag18:1,field24:{},field28:{},field3c24:{field114:{field90:1,field98:0}}});
 const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 data.setFloat64(0x3bd0,8,true);data.setFloat64(0x3bd8,0,true);
 const dispatch=createNativeToyUpdateVirtuals(world);
 const input=createNativeAlpoUpdatePhases(actor,world,()=>{},dispatch);
 return {heap,world,events,mouse,actor,s,data,dispatch,input,update:createNativeSnowball(world,dispatch)};
}

test('right press breaks small and large Snowballs through canonical Alpo input and retires after the splat',()=>{
 for(const small of [1,0])for(const left of [false,true]){
  const f=fixture();f.s.flag3c94=small;f.data.setFloat64(0x3bd8,left?Math.PI:0,true);
  f.input.runInputPhase();
  assert.equal(f.s.field3c98,5);assert.equal(f.data.getFloat64(0x3bd0,true),0);
  assert.deepEqual(f.events,['reset',`Splat${left?'Left':'Right'}${small?'A':'B'}`,'random',['sound','5',0,0,0,0]]);
  assert.equal(f.s.flag1c8,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  f.update.runUpdate(f.actor,()=>{});assert.equal(f.s.flag1c8,0);
  f.s.field3c24.field114.field98=f.s.field3c24.field114.field90;
  f.update.runUpdate(f.actor,()=>{});assert.equal(f.s.flag1c8,1);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('right press requires a fresh button edge inside the unheld Snowball',()=>{
 for(const change of [
  f=>{f.mouse.flag2d0=0;},
  f=>{f.mouse.flag2d1=1;},
  f=>{f.mouse.field2f8=40;},
  f=>{f.mouse.field2fc=50;},
  f=>{f.world.global66a088.fieldc={};},
  f=>{f.world.global66a098.fieldc={};},
 ]){
  const f=fixture();change(f);f.input.runInputPhase();
  assert.equal(f.s.field3c98,3);assert.deepEqual(f.events,[]);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
 const f=fixture(),holder={field130:{field4:0}},head={};head.field4=head;head.field8=head;
 f.world.resolveReferenceLinkHead=()=>head;f.s.field3c38=holder;
 f.input.runInputPhase();f.dispatch(f.actor,f.s.field0,0x194);
 assert.equal(f.s.field3c38,holder);assert.equal(f.s.field3c98,3);assert.deepEqual(f.events,[]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('another right press does not restart a Snowball splat or play its sound twice',()=>{
 const f=fixture();f.input.runInputPhase();const events=[...f.events];
 f.s.field3c24.field114.field98=1;
 f.mouse.flag2d1=1;f.input.runInputPhase();
 f.mouse.flag2d0=0;f.input.runInputPhase();
 f.mouse.flag2d0=1;f.mouse.flag2d1=0;f.input.runInputPhase();
 f.dispatch(f.actor,f.s.field0,0x194);
 assert.deepEqual(f.events,events);assert.equal(f.s.field3c24.field114.field98,1);
 f.update.runUpdate(f.actor,()=>{});assert.equal(f.s.flag1c8,1);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('ordinary Ball right-click dispatch retains its inherited no-op',()=>{
 const f=fixture(),module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Tennis Ball.toy');
 const actor=createNativeAdoptionBallConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c7c),'star',module);
 f.dispatch(actor,actor.execution.field0,0x194);
 assert.deepEqual(f.events,[]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
