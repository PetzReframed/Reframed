import { runTrace, TRACE_LIMITS } from "/script-vm.js";
import { traceAction } from "/script-trace.js";
import { goalRequestWeight, chooseGoalRequest, idleGoalFilter, initialIdlePlan, idleActionForSpecies,
  BEHAVIOR_TRAIT_NAMES, stepBehaviorValue, readBehaviorTrait, map0To100ToRange, mapTraitToRange,
  lookupGoalAssociation, validateGoalAssociations, projectGoalAttitude, resolveGoalAssociationToken,
  createDefaultGoalRegistry, registerGoalIdentity, matchBehaviorTrait,
  distantDogBarkingFilter, distantDogBarkingPlan, patchBackYardScripts,
  createCatMomentState, stepCatMoment, evaluatePetScriptCallback, NativeRandom, nativeTimerRandomSeed } from "/goal-selection.js";
import { NATIVE_GOAL_LABELS, NATIVE_DEFAULT_GOAL_CODES, NATIVE_DEFAULT_GOAL_LIBRARY_ID,
  NATIVE_BACK_YARD_GOAL } from "/native-goals.js";
import { createTransitionModel } from "/transitions.js";
import { normalizePetzAngle, YawMotion, headAimTrace } from "/motion.js";
import { createNativeDepthOrderState } from "/renderer.js";
import { startNativeLayeredAction, stepNativeSecondaryFrames, applyNativeFudgerTarget,
  prepareNativePrimaryProgram, prepareNativeStoredAction, stepNativePrimaryCommands,
  dispatchNativeSceneContacts,
  consumeNativeDownloadAreaContact, rasterNativeFootSprite, setNativeActorDrawRect, setNativeActorHoldPoint,
  stepNativePrimaryUpdate, stepNativePostPublicationTail,
  NativeFrameBoundsCache } from "/texture-body.js";

const results = [];
const op = (command, ...args) => ({ command, arguments: args });
const rand = (low, high) => op("rand2", low, high);
const script = (body, id = 1, variant = 0) => ({
  action: { id }, scriptIndex: variant,
  script: { instructions: [op("startPos"), ...body, op("endPos")].map((item, i) => ({ ...item, word_offset: i })) },
});
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function equal(actual, expected) {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);
}
async function test(name, work) {
  try { await work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}
const noCalls = async () => { throw new Error("Unexpected resolver call"); };
const run = (body, seed = 1) => runTrace(script(body), [], noCalls, seed);
const traitState = { base: 50, modifier: 12, period: 60, stamp: 0, flag12: 0 };
const barkingInput = Object.freeze({ age: 12, petField4900: -1, searchContext: 0, adjective1: 1,
  shellFlag2b: false, shellField30: 1, okayToDoStuff: true, eventName: 13, stimulusName: "DistantDog" });
const barkingConfidence = Object.freeze({ base: 80, field08: 0, modifier: 0, period: 60, stamp: 0, flag12: 0 });
const unexpectedSample = () => { throw new Error("Unexpected clock/random/patch call"); };
const patchState = Object.freeze({ stamps: Object.freeze([0,1,2,3,4,5,6,7]), patchedPetId: "previous", patchedSlot: 4 });
const patchInput = Object.freeze({ petId: "pet", matchedPetIds: Object.freeze(["pet"]), downloadedActionCount: 0,
  removeDownloadRequested: false, petFlag3e0c: false, controllerFlag20: true });
const patchRequest = Object.freeze({script:"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp",flag:false});
await test("native random streams match independent system CRT seed vectors", () => {
  const vectors=[
    [0,[38,7719,21238,2437,8855,11797,8365,32285,10450,30612,5853,28100]],
    [1,[41,18467,6334,26500,19169,15724,11478,29358,26962,24464,5705,28145]],
    [0x80000000,[38,7719,21238,2437,8855,11797,8365,32285,10450,30612,5853,28100]],
    [0xffffffff,[35,29739,3374,11141,31308,7870,5253,2445,26706,3992,6001,28056]],
    [252645135,[38,32145,8622,29934,15958,21203,21675,7400,30682,13626,5862,22315]],
  ];
  for(const [seed,expected] of vectors) {
    const random=new NativeRandom(seed);
    equal(expected.map(()=>random.next()),expected);
    random.reseed(seed);
    equal(expected.map(()=>random.next()),expected);
  }
  const first=new NativeRandom(1),second=new NativeRandom(1);
  first.next();first.next();
  equal(second.next(),41);
});
await test("native random state wraps exactly, snapshots resume and failed reseeds retain state", () => {
  const random=new NativeRandom(0xffffffff);
  let exact=0xffffffffn;
  for(let i=0;i<10000;i++) {
    exact=(exact*214013n+2531011n)&0xffffffffn;
    equal(random.next(),Number((exact>>16n)&32767n));
    equal(random.state,Number(exact));
  }
  const resumed=new NativeRandom(random.state);
  for(let i=0;i<32;i++) equal(random.next(),resumed.next());
  const before=random.state;
  for(const invalid of [undefined,null,false,-1,1.5,NaN,Infinity,0x100000000,"1"]) {
    let rejected=false;
    try {random.reseed(invalid);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected && random.state===before,"Bad reseed silently changed the shared stream");
    rejected=false;
    try {new NativeRandom(invalid);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Native stream invented a default seed");
  }
});
await test("native random timer seeding divides unsigned milliseconds by seventeen", () => {
  assert(Object.is(nativeTimerRandomSeed(-0),0) && Object.is(new NativeRandom(-0).state,0),"Native unsigned seed retained a negative zero");
  for(const [milliseconds,seed] of [[0,0],[16,0],[17,1],[33,1],[34,2],[17000,1000],[0xffffffff,252645135]]) {
    equal(nativeTimerRandomSeed(milliseconds),seed);
    equal(new NativeRandom(nativeTimerRandomSeed(milliseconds)).state,seed);
  }
  for(const invalid of [-1,1.5,NaN,Infinity,0x100000000,null,undefined,"17"]) {
    let rejected=false;
    try {nativeTimerRandomSeed(invalid);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Invalid timer sample was converted into a random seed");
  }
});
await test("Back Yard patch slot uses the last identity match and defaults absent or ninth-plus matches to zero", () => {
  for (const [matchedPetIds,slot] of [[[],0],[["other"],0],[["pet","other","pet"],2],
    [[...Array(7).fill("other"),"pet"],7],[["pet",...Array(7).fill("other"),"pet"],0]]) {
    const result=patchBackYardScripts(patchState,{...patchInput,matchedPetIds},patchRequest,()=>17000,()=>true);
    equal([result.slot,result.state.patchedSlot,result.state.patchedPetId],[slot,slot,"pet"]);
    equal(result.state.stamps,patchState.stamps.map((stamp,index)=>index===slot?1000:stamp));
    assert(result.state!==patchState&&result.state.stamps!==patchState.stamps,"Shared patch state");
  }
  equal(patchState.stamps,[0,1,2,3,4,5,6,7]);
});
await test("Back Yard world gates preserve state and consume neither clock nor loader", () => {
  for (const [patch,reason] of [[{downloadedActionCount:1},"downloaded-actions"],
    [{removeDownloadRequested:true},"remove-download-requested"],[{petFlag3e0c:true},"pet-flag-3e0c"],
    [{controllerFlag20:false},"controller-flag-20"]]) {
    equal(patchBackYardScripts(patchState,{...patchInput,...patch},patchRequest,unexpectedSample,unexpectedSample),
      {loaded:false,reason,slot:0,tick:null,stampTick:null,loadAttempted:false,state:patchState});
  }
  equal(patchBackYardScripts(patchState,{...patchInput,downloadedActionCount:-1},patchRequest,()=>3077,()=>true).loaded,true);
});
await test("Back Yard patch delay is strictly greater than 180 ticks, with an independent second sample", () => {
  for (const [milliseconds,tick,allowed] of [[0,0,false],[16,0,false],[3059,179,false],[3060,180,false],
    [3076,180,false],[3077,181,true]]) {
    let clocks=0,loads=0;
    const result=patchBackYardScripts(patchState,patchInput,patchRequest,
      ()=>{clocks++;return clocks===1?milliseconds:3094;},()=>{loads++;return true;});
    equal([result.tick,result.loaded,clocks,loads,result.stampTick],[tick,allowed,allowed?2:1,allowed?1:0,allowed?182:null]);
    equal(result.state.stamps[0],allowed?182:0);
    equal(result.state.patchedPetId,allowed?"pet":"previous");
  }
});
await test("Back Yard patch clock preserves unsigned deadline wrap and accepts a wrapped second sample", () => {
  const state={...patchState,stamps:[0xffffffff,...patchState.stamps.slice(1)]};
  let index=0;
  const samples=[3060,0];
  const result=patchBackYardScripts(state,patchInput,patchRequest,()=>samples[index++],()=>true);
  equal([result.loaded,result.tick,result.stampTick,index],[true,180,0,2]);
  equal(patchBackYardScripts(state,patchInput,patchRequest,()=>3043,unexpectedSample).reason,"patch-delay");
  const wrapped={...state,stamps:[0xffffff4c,...state.stamps.slice(1)]};
  equal(patchBackYardScripts(wrapped,patchInput,patchRequest,()=>17,()=>true).loaded,true);
  const future={...state,stamps:[252645135,...state.stamps.slice(1)]};
  equal(patchBackYardScripts(future,patchInput,patchRequest,()=>0xffffffff,unexpectedSample).reason,"patch-delay");
});
await test("failed Back Yard loads retain their new stamp and old owner, delaying the next attempt", () => {
  let calls=0;
  const failed=patchBackYardScripts(patchState,patchInput,patchRequest,()=>calls++===0?3077:3094,
    request=>{equal(request,patchRequest);request.script="modified";return false;});
  equal([failed.loaded,failed.reason,failed.loadAttempted,failed.state.stamps[0]], [false,"load-failed",true,182]);
  equal([failed.state.patchedPetId,failed.state.patchedSlot],["previous",4]);
  equal(patchRequest.script,"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp");
  const blocked=patchBackYardScripts(failed.state,patchInput,patchRequest,()=>6154,unexpectedSample);
  equal([blocked.reason,blocked.tick,blocked.state.stamps[0]],["patch-delay",362,182]);
  const retry=patchBackYardScripts(failed.state,patchInput,patchRequest,()=>6171,()=>true);
  equal([retry.loaded,retry.state.stamps[0],retry.state.patchedPetId,retry.state.patchedSlot],[true,363,"pet",0]);
});
await test("Back Yard patch gates compose with goal dispatch without installing a plan on failed load", () => {
  for (const loaded of [false,true]) {
    let gate=null;
    const dispatch=distantDogBarkingPlan(0,0,1,request=>{
      gate=patchBackYardScripts(patchState,patchInput,request,()=>3077,()=>loaded);
      return gate.loaded;
    });
    equal([gate.state.stamps[0],dispatch.status,dispatch.plan?.planIndex??null],[181,loaded?0:5,loaded?53:null]);
  }
});
await test("Back Yard patch rejects malformed snapshots and propagates clock and loader errors", async () => {
  for (const state of [null,{...patchState,stamps:[]},{...patchState,stamps:new Array(8)},
    {...patchState,stamps:Array(8).fill(-1)},{...patchState,stamps:Array(8).fill(0x100000000)},
    {...patchState,patchedPetId:undefined},{...patchState,patchedSlot:NaN}]) {
    await rejects(()=>patchBackYardScripts(state,patchInput,patchRequest,unexpectedSample,unexpectedSample),/Back Yard patching/);
  }
  for (const input of [null,{...patchInput,matchedPetIds:new Array(1)},
    {...patchInput,matchedPetIds:Array(4097).fill("pet")},{...patchInput,petId:""},
    {...patchInput,downloadedActionCount:0.5},{...patchInput,removeDownloadRequested:1},
    {...patchInput,controllerFlag20:undefined}]) {
    await rejects(()=>patchBackYardScripts(patchState,input,patchRequest,unexpectedSample,unexpectedSample),/Back Yard patching/);
  }
  for (const request of [null,{script:"",flag:false},{script:"a\0b",flag:false},{script:"test",flag:0}]) {
    await rejects(()=>patchBackYardScripts(patchState,patchInput,request,unexpectedSample,unexpectedSample),/Back Yard patching/);
  }
  equal(patchBackYardScripts(patchState,{...patchInput,matchedPetIds:Array(4096).fill("pet")},
    patchRequest,()=>3077,()=>true).slot,0);
  for (const sample of [-1,0x100000000,1.5,undefined]) {
    await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>sample,unexpectedSample),/clock sample/);
  }
  let samples=0;
  await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>samples++===0?3077:-1,unexpectedSample),/clock sample/);
  for (const value of [undefined,1,Promise.resolve(true)]) {
    await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>3077,()=>value),/explicit boolean/);
  }
  await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>3077,()=>{throw new Error("load exploded");}),/load exploded/);
  equal(patchState.stamps,[0,1,2,3,4,5,6,7]);
});
await test("native copied-trait matching discards modifiers and preserves don't-care and bitset branches", () => {
  for (const [base,expected] of [[0,0],[75,68],[76,69],[80,74],[100,100],[200,0],[-1,50]]) {
    equal(matchBehaviorTrait({...barkingConfidence,base,modifier:900},100,75),expected);
  }
  for (const flag12 of [1,128,255]) {
    equal(matchBehaviorTrait({...barkingConfidence,base:4,flag12},100,75),100);
    equal(matchBehaviorTrait({...barkingConfidence,base:8,flag12},100,75),0);
    equal(matchBehaviorTrait({...barkingConfidence,base:-1,flag12},100,75),50);
  }
  equal(matchBehaviorTrait(barkingConfidence,-1,0),50);
  equal(matchBehaviorTrait({...barkingConfidence,field08:24},100,75),80);
  equal(barkingConfidence.modifier,0);
});
await test("native copied-trait overlap wraps arithmetic and rejects native IDIV faults", async () => {
  equal(matchBehaviorTrait({...barkingConfidence,field08:-77},100,75),2100);
  equal(matchBehaviorTrait({...barkingConfidence,base:-2147483648},0,0),100);
  await rejects(()=>matchBehaviorTrait({...barkingConfidence,field08:-76},100,75),/division/);
  await rejects(()=>matchBehaviorTrait({...barkingConfidence,base:536870912,field08:-2},0,0),/division/);
  for (const trait of [null,{}, {...barkingConfidence,base:1.5},{...barkingConfidence,field08:NaN},
    {...barkingConfidence,flag12:256}]) {
    await rejects(()=>matchBehaviorTrait(trait,100,75),/Trait matching/);
  }
  await rejects(()=>matchBehaviorTrait(barkingConfidence,0x80000000,75),/Trait matching/);
});
await test("distant barking rejects each event gate without touching targets, priority, confidence or random", () => {
  for (const [patch,reason] of [
    [{petField4900:0},"pet-field-4900"],[{age:5},"newborn"],[{age:6},"infant"],[{age:11},"infant"],
    [{searchContext:3},"search-context"],[{adjective1:0},"adjective-1"],
    [{shellFlag2b:true},"shell-flag-2b"],[{shellField30:0},"shell-field-30"],
    [{okayToDoStuff:false},"not-okay-to-do-stuff"],[{eventName:12},"event"],
    [{stimulusName:"distantdog"},"stimulus-name"],[{stimulusName:"DistantDogX"},"stimulus-name"]]) {
    equal(distantDogBarkingFilter({...barkingInput,...patch},barkingConfidence,unexpectedSample,unexpectedSample),
      {eligible:false,filterValue:0,priority:null,clearTargets:false,reason,confidence:barkingConfidence,draw:null});
  }
});
await test("distant barking clears targets and writes priority before strict confidence and random rejection", () => {
  const weak=distantDogBarkingFilter(barkingInput,{...barkingConfidence,base:75},unexpectedSample,unexpectedSample);
  equal([weak.reason,weak.filterValue,weak.priority,weak.clearTargets,weak.draw],["confidence",0,98,true,null]);
  const accepted=distantDogBarkingFilter(barkingInput,barkingConfidence,unexpectedSample,()=>0);
  equal(accepted,{eligible:true,filterValue:74,priority:98,clearTargets:true,reason:null,
    confidence:barkingConfidence,draw:0});
  assert(accepted.confidence!==barkingConfidence,"Shared confidence state");
  for (const age of [12,100]) {
    equal(distantDogBarkingFilter({...barkingInput,age,shellField30:-1},barkingConfidence,unexpectedSample,()=>0).eligible,true);
  }
  const zeroMatch=distantDogBarkingFilter(barkingInput,{...barkingConfidence,base:200},unexpectedSample,()=>0);
  equal([zeroMatch.eligible,zeroMatch.reason,zeroMatch.priority],[false,"confidence-match",98]);
});
await test("distant barking checks every raw random sample with strict mapped-confidence comparison", () => {
  let calls=0;
  for (let sample=0; sample<32768; sample++) {
    const result=distantDogBarkingFilter(barkingInput,barkingConfidence,unexpectedSample,()=>{calls++;return sample;});
    const draw=Math.floor(sample/4)%100;
    equal([result.draw,result.eligible,result.filterValue],[draw,draw<80,draw<80?74:0]);
  }
  equal(calls,32768);
});
await test("distant barking preserves sequential source decay but match uses the unmodified base", () => {
  let calls=0;
  const source=Object.freeze({...barkingConfidence,modifier:12});
  const result=distantDogBarkingFilter(barkingInput,source,()=>{calls++;return 61200;},()=>356);
  equal([calls,result.filterValue,result.confidence.modifier,result.confidence.stamp],[4,74,11,7200]);
  equal(source.modifier,12);
  let index=0;
  const samples=[0,0,61200,0];
  const later=distantDogBarkingFilter(barkingInput,{...source,base:60,modifier:20},
    ()=>samples[index++],()=>316);
  equal([index,later.reason,later.draw,later.confidence.modifier,later.confidence.stamp],[4,"random",79,19,7200]);
  let weakCalls=0;
  const weak=distantDogBarkingFilter(barkingInput,{...source,base:64},()=>{weakCalls++;return 61200;},unexpectedSample);
  equal([weakCalls,weak.reason,weak.confidence.modifier],[2,"confidence",11]);
});
await test("distant barking validates explicit observations and propagates clock and random failures", async () => {
  for (const patch of [{age:101},{age:NaN},{petField4900:32768},{searchContext:0.5},{adjective1:null},
    {shellFlag2b:0},{shellField30:Infinity},{okayToDoStuff:1},{eventName:"13"},{stimulusName:null},
    {stimulusName:"DistantDog\0suffix"}]) {
    await rejects(()=>distantDogBarkingFilter({...barkingInput,...patch},barkingConfidence,unexpectedSample,()=>0),/Distant barking/);
  }
  await rejects(()=>distantDogBarkingFilter(barkingInput,{...barkingConfidence,field08:undefined},unexpectedSample,()=>0),/Distant barking/);
  await rejects(()=>distantDogBarkingFilter(barkingInput,{...barkingConfidence,period:0},unexpectedSample,()=>0),/Behavior value/);
  await rejects(()=>distantDogBarkingFilter(barkingInput,barkingConfidence,unexpectedSample,()=>32768),/rand sample/);
  await rejects(()=>distantDogBarkingFilter(barkingInput,{...barkingConfidence,modifier:1},()=>-1,()=>0),/clock sample/);
});
await test("distant barking execution preserves noninitial status and handles blocked or failed patch requests", () => {
  for (const status of [-2147483648,-1,1,2,3,4,5,2147483647]) {
    equal(distantDogBarkingPlan(status,0,1,unexpectedSample),
      {status:status===3||status===4?5:status,patchRequest:null,plan:null});
  }
  equal(distantDogBarkingPlan(0,1,1,unexpectedSample),{status:5,patchRequest:null,plan:null});
  let calls=0;
  for (const adjective1 of [0,1,2]) {
    const result=distantDogBarkingPlan(0,-1,adjective1,request=>{
      calls++;equal(request,{script:adjective1===1?"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp":"none",flag:false});
      return false;
    });
    equal([result.status,result.plan],[5,null]);
  }
  equal(calls,3);
});
await test("distant barking successful patch projects exact plan and side effects without advancing token status", async () => {
  const result=distantDogBarkingPlan(0,0,1,request=>{request.script="changed";return true;});
  equal(result,{status:0,patchRequest:{script:"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp",flag:false},
    plan:{planIndex:53,parameters:[100000,0,0],tokenFlag138:1,copyPetField3ce0:true,detachSprites:[-1,666]}});
  result.plan.parameters[0]=1;
  equal(distantDogBarkingPlan(0,0,1,()=>true).plan.parameters[0],100000);
  for (const returned of [undefined,null,1,"true",Promise.resolve(true)]) {
    await rejects(()=>distantDogBarkingPlan(0,0,1,()=>returned),/explicit boolean/);
  }
  await rejects(()=>distantDogBarkingPlan(0,NaN,1,()=>true),/signed/);
  await rejects(()=>distantDogBarkingPlan(0,0,1,()=>{throw new Error("Patch failed");}),/Patch failed/);
});
await test("native behavior name-table order retains all 22 distinct labels", () => {
  equal(BEHAVIOR_TRAIT_NAMES.join(","),
    "Liveliness,Playfulness,Independence,Confidence,Naughtiness,Acrobaticness,Patience,Kindness,Nurturing,Finickiness,Intelligence,Messiness,Quirkiness,Insanity,Constitution,Metabolism,Dogginess,LoveDestiny,Fertility,LoveLoyalty,Libido,OffspringSex");
  equal(new Set(BEHAVIOR_TRAIT_NAMES).size, 22);
  assert(Object.isFrozen(BEHAVIOR_TRAIT_NAMES), "Trait label table is mutable");
});
await test("native DataValue update preserves the 17ms clock and strict stamp boundary", () => {
  for (const [milliseconds, tick, updated, stamp] of [[0,0,false,0],[16,0,false,0],[17,1,true,3601],
    [61199,3599,true,7199],[61200,3600,true,7200]]) {
    const result = stepBehaviorValue(traitState, () => milliseconds);
    equal([result.tick,result.updated,result.state.stamp], [tick,updated,stamp]);
    equal(result.state.modifier, tick >= 3600 ? 11 : 12);
  }
  equal(stepBehaviorValue({...traitState,stamp:3600},()=>61200).updated, false);
  equal(stepBehaviorValue({...traitState,stamp:3600},()=>61217).state.stamp, 7201);
});
await test("native trait modifier decay moves both signs toward zero without clamping the base", () => {
  for (const modifier of [-12,12]) {
    for (const steps of [1,11,12,13,100]) {
      const result = stepBehaviorValue({...traitState,modifier},()=>steps*3600*17);
      const expected = Math.sign(modifier)*Math.max(0,12-steps);
      equal(result.state.modifier, expected);
      equal(result.value, 50+expected);
      equal(result.steps, steps);
    }
  }
  equal(stepBehaviorValue({...traitState,base:100,modifier:12},()=>61200).value,111);
});
await test("trait bypass and zero modifiers do not read the clock or share input state", () => {
  const never = () => { throw new Error("Unexpected clock read"); };
  for (const flag12 of [1,128,255]) {
    const state=Object.freeze({...traitState,flag12});
    const result=stepBehaviorValue(state,never);
    equal(result,{state,value:62,tick:null,steps:0,updated:false});
    assert(result.state!==state,"Returned source object");
  }
  equal(stepBehaviorValue({...traitState,modifier:0},never).tick,null);
  const state=Object.freeze({...traitState});
  const result=stepBehaviorValue(state,()=>61200);
  result.state.modifier=99;
  equal(state.modifier,12);
  equal(stepBehaviorValue(state,()=>61200).state.modifier,11);
});
await test("native zero-step updates advance the stamp rather than accumulating elapsed time", () => {
  const first=stepBehaviorValue(traitState,()=>17);
  equal([first.state.modifier,first.state.stamp,first.steps],[12,3601,0]);
  const held=stepBehaviorValue(first.state,()=>3601*17);
  equal([held.updated,held.state.stamp],[false,3601]);
  const later=stepBehaviorValue(held.state,()=>3602*17);
  equal([later.state.modifier,later.state.stamp,later.steps],[12,7202,0]);
});
await test("native trait update retains unsigned clock/stamp wrap and signed integer edges", () => {
  const last=stepBehaviorValue({...traitState,period:1,stamp:252645134},()=>0xffffffff);
  equal([last.tick,last.state.stamp,last.steps],[252645135,252645195,0]);
  equal(stepBehaviorValue(last.state,()=>0).updated,false);
  equal(stepBehaviorValue({...traitState,period:71582788},()=>1700).state.stamp,84);
  equal(stepBehaviorValue({...traitState,base:0x7fffffff,modifier:1,flag12:1},()=>0).value,-0x80000000);
  equal(stepBehaviorValue({...traitState,modifier:-0x80000000},()=>17).state.modifier,0);
});
await test("trait update clock conversion matches unsigned native multiplication across sample domain", () => {
  for (let milliseconds=0;milliseconds<=100000;milliseconds++) {
    const tick=Number((BigInt(milliseconds)*0xf0f0f0f1n)>>36n);
    equal(stepBehaviorValue({...traitState,stamp:0xffffffff},()=>milliseconds).tick,tick);
  }
});
await test("malformed trait values and clock failures surface without mutating source state", async () => {
  for (const patch of [{base:NaN},{modifier:1.5},{period:0},{period:-1},{period:71582789},
    {stamp:-1},{stamp:0x100000000},{flag12:true},{flag12:256}]) {
    await rejects(()=>stepBehaviorValue({...traitState,...patch},()=>0),/Behavior value/);
  }
  await rejects(()=>stepBehaviorValue(null,()=>0),/Behavior value/);
  await rejects(()=>stepBehaviorValue(traitState,null),/Behavior value/);
  for (const milliseconds of [-1,0x100000000,NaN,1.5]) {
    await rejects(()=>stepBehaviorValue(traitState,()=>milliseconds),/Behavior clock/);
  }
  const failure = new Error("Explicit clock failure");
  let caught;
  try { stepBehaviorValue(traitState,()=>{throw failure;}); } catch (cause) { caught=cause; }
  assert(caught===failure,"Clock error was swallowed");
  equal(traitState,{base:50,modifier:12,period:60,stamp:0,flag12:0});
});
await test("native trait read updates source first and returns the separately updated local value", () => {
  let calls = 0;
  const result = readBehaviorTrait(traitState, () => { calls++; return 61200; });
  equal(result, {
    value: 60, usedDefault: false,
    source: {state: {...traitState,modifier:11,stamp:7200},value:61,tick:3600,steps:1,updated:true},
    local: {state: {...traitState,modifier:10,stamp:7200},value:60,tick:3600,steps:1,updated:true},
  });
  equal(calls, 2);
  for (const modifier of [-12,12]) {
    const signed = readBehaviorTrait({...traitState,modifier},()=>61200);
    equal([signed.source.state.modifier,signed.local.state.modifier],
      [Math.sign(modifier)*11,Math.sign(modifier)*10]);
    equal(signed.value, 50+Math.sign(modifier)*10);
  }
});
await test("trait assignment copies period and value fields but not a held source stamp", () => {
  const state = {...traitState,base:27,modifier:10,period:5,stamp:0xffffffff};
  let calls = 0;
  const result = readBehaviorTrait(state,()=>[0,5100][calls++]);
  equal(result.source,{state,value:37,tick:0,steps:0,updated:false});
  equal(result.local,{state:{...state,modifier:9,stamp:600},value:36,tick:300,steps:1,updated:true});
  equal(calls,2);
});
await test("trait read preserves zero, one and two clock-call gates", () => {
  for (const [modifier,flag12,milliseconds,expectedCalls] of [
    [0,0,61200,0],[12,1,61200,0],[-12,255,61200,0],
    [1,0,61200,1],[-1,0,61200,1],[-0x80000000,0,17,1],
    [12,0,0,2],[12,0,17,2],[12,0,61200,2],
  ]) {
    let calls=0;
    const result=readBehaviorTrait({...traitState,modifier,flag12},()=>{
      assert(++calls<=expectedCalls,"Unexpected extra clock read");
      return milliseconds;
    });
    equal(calls,expectedCalls);
    if (expectedCalls<2) equal([result.local.tick,result.local.state.stamp],[null,0]);
    if (expectedCalls===1) equal([result.source.state.modifier,result.local.state.modifier,result.value],[0,0,50]);
  }
});
await test("explicitly absent descriptor constructs the native default without reading a clock", async () => {
  const result=readBehaviorTrait(null,()=>{throw new Error("Unexpected default clock read");});
  const state={base:50,modifier:0,period:60,stamp:0,flag12:0};
  const update={state,value:50,tick:null,steps:0,updated:false};
  equal(result,{value:50,usedDefault:true,source:update,local:update});
  for (const invalid of [undefined,{},false,0,{...traitState,period:0}]) {
    await rejects(()=>readBehaviorTrait(invalid,()=>0),/Behavior value/);
  }
  await rejects(()=>readBehaviorTrait(null,null),/Behavior value/);
});
await test("trait read consumes distinct clock samples in order including native rollover", () => {
  for (const [samples,expected] of [
    [[17,61200],[12,3601,11,7200,61]],
    [[61200,122400],[11,7200,9,10800,59]],
    [[61200,0],[11,7200,11,0,61]],
    [[0xffffffff,0],[1,252645195,1,0,51]],
  ]) {
    let calls=0;
    const state=samples[0]===0xffffffff ? {...traitState,modifier:1,period:1,stamp:252645134} : traitState;
    const result=readBehaviorTrait(state,()=>samples[calls++]);
    const actual=[result.source.state.modifier,result.source.state.stamp,
      result.local.state.modifier,result.local.state.stamp,result.value];
    equal(actual,expected);
    equal(calls,2);
  }
});
await test("trait reads keep source, local and caller state independent across repeated reads", () => {
  const input=Object.freeze({...traitState});
  const first=readBehaviorTrait(input,()=>61200);
  const repeated=readBehaviorTrait(input,()=>61200);
  equal(first,repeated);
  const subsequent=readBehaviorTrait(first.source.state,()=>61200);
  equal([subsequent.source.state.modifier,subsequent.local.state.modifier,subsequent.value],[11,10,60]);
  first.local.state.modifier=999;
  equal(first.source.state.modifier,11);
  first.source.state.base=1;
  equal(repeated.source.state.base,50);
  equal(input,traitState);
  equal(readBehaviorTrait({...traitState,base:0x7fffffff,modifier:1,flag12:128},()=>0).value,-0x80000000);
});
await test("trait read propagates second-clock failures without partially mutating its caller", async () => {
  const input=Object.freeze({...traitState});
  let calls=0, caught;
  const failure=new Error("Local clock unavailable");
  try {
    readBehaviorTrait(input,()=>{
      if (++calls===2) throw failure;
      return 61200;
    });
  } catch (cause) { caught=cause; }
  assert(caught===failure,"Local clock failure was hidden");
  equal(calls,2);
  equal(input,traitState);
  for (const bad of [-1,NaN,1.5,0x100000000]) {
    let index=0;
    await rejects(()=>readBehaviorTrait(input,()=>[61200,bad][index++]),/Behavior clock/);
  }
});
await test("native range mapping retains endpoint order and does not clamp outlying trait values", () => {
  for (const [value,first,last,expected] of [
    [0,10,30,10],[100,10,30,30],[0,30,10,30],[100,30,10,10],
    [50,1000,0,500],[-25,10,30,5],[125,10,30,35],[125,30,10,5],
    [0x7fffffff,7,7,7],[-0x80000000,-8,-8,-8],
  ]) equal(map0To100ToRange(value,first,last),expected);
});
await test("native 53-bit range mapping keeps truncation quirks instead of simplified interpolation", () => {
  equal(map0To100ToRange(58,0,100),57);
  equal(map0To100ToRange(34,100,0),65);
  equal(map0To100ToRange(35,100,0),64);
  equal(map0To100ToRange(80,100,0),19);
  equal(map0To100ToRange(41,100,0),59);
  equal(map0To100ToRange(29,100,0),71);
});
await test("range mapping wraps the signed span and converts the offset before adding the lower endpoint", () => {
  equal(map0To100ToRange(50,-0x80000000,0x7fffffff),-0x80000000);
  equal(map0To100ToRange(100,-0x80000000,0x7fffffff),0x7fffffff);
  equal(map0To100ToRange(0x7fffffff,1,0x7fffffff),966367641);
  equal(map0To100ToRange(-0x80000000,-0x80000000,0x7fffffff),-2126008812);
});
await test("trait range mapping uses the final local read and preserves clock gates even for equal endpoints", () => {
  const state=Object.freeze({...traitState});
  let calls=0;
  const result=mapTraitToRange(state,2,7,()=>{calls++;return 61200;});
  equal([result.value,result.trait.value,result.trait.source.state.modifier,calls],[5,60,11,2]);
  equal(state,traitState);
  calls=0;
  equal(mapTraitToRange(state,7,7,()=>{calls++;return 61200;}).value,7);
  equal(calls,2);
  calls=0;
  equal(mapTraitToRange({...state,modifier:1},10,30,()=>{calls++;return 61200;}).value,20);
  equal(calls,1);
  const defaulted=mapTraitToRange(null,10,30,()=>{throw new Error("Unexpected default clock read");});
  equal([defaulted.value,defaulted.trait.usedDefault],[20,true]);
});
await test("invalid range inputs fail explicitly without consuming clocks or swallowing read errors", async () => {
  for (const invalid of [null,undefined,NaN,Infinity,"50",1.5,-0x80000001,0x80000000]) {
    for (let index=0;index<3;index++) {
      const args=[50,0,100]; args[index]=invalid;
      await rejects(()=>map0To100ToRange(...args),/Range mapping/);
    }
    for (const endpoints of [[invalid,100],[0,invalid]]) {
      await rejects(()=>mapTraitToRange(traitState,...endpoints,()=>{
        throw new Error("Unexpected clock read");
      }),/Range mapping/);
    }
  }
  await rejects(()=>mapTraitToRange(undefined,0,100,()=>0),/Behavior value/);
  let calls=0,caught;
  const failure=new Error("Mapping local clock failed");
  try {
    mapTraitToRange(traitState,0,100,()=>{
      if (++calls===2) throw failure;
      return 61200;
    });
  } catch (cause) { caught=cause; }
  assert(caught===failure,"Trait read failure was hidden by range mapping");
  equal(calls,2);
});
const associationFixture = () => ({
  spriteKeys: [{id:7,guidHex:"abcdef0123456789abcdef0123456789",indices:[2,0]}],
  goalKeys: [{id:20000,indices:[0,1,2]}], values:[25,-10,30], timestamps:[100,200,-5],
});
await test("native goal association distinguishes untargeted mean from first shared targeted entry", () => {
  const matrix=associationFixture();
  equal(lookupGoalAssociation(matrix,20000,null),{value:15,timestamp:200,indices:[0,1,2]});
  equal(lookupGoalAssociation(matrix,20000,{id:7,guidHex:matrix.spriteKeys[0].guidHex.toUpperCase()}),
    {value:30,timestamp:0,indices:[2]});
  for (const [code,target] of [[20001,null],[20000,{...matrix.spriteKeys[0],id:8}],
    [20000,{id:7,guidHex:"0".repeat(32)}]]) {
    equal(lookupGoalAssociation(matrix,code,target),{value:0,timestamp:0,indices:[]});
  }
});
await test("association key order and duplicate links retain native first-match and averaging behavior", () => {
  const matrix=associationFixture();
  matrix.goalKeys[0].indices=[0,0,1];
  matrix.goalKeys.push({id:20000,indices:[2]});
  matrix.spriteKeys.push({...matrix.spriteKeys[0],indices:[1]});
  equal(lookupGoalAssociation(matrix,20000,null),{value:13,timestamp:200,indices:[0,0,1]});
  equal(lookupGoalAssociation(matrix,20000,matrix.spriteKeys[0]),{value:25,timestamp:0,indices:[0]});
  const before=JSON.stringify(matrix);
  const result=lookupGoalAssociation(matrix,20000,null);
  result.indices.push(999);
  equal(JSON.stringify(matrix),before);
});
await test("untargeted associations use signed wrapped sums and signed timestamps without negative zero", () => {
  const matrix={spriteKeys:[],goalKeys:[{id:20000,indices:[0,1]}],values:[0x7fffffff,1],timestamps:[-1,-2]};
  equal(lookupGoalAssociation(matrix,20000,null),{value:-1073741824,timestamp:0,indices:[0,1]});
  matrix.values=[-1,0];
  const result=lookupGoalAssociation(matrix,20000,null);
  equal(result.value,0);
  assert(!Object.is(result.value,-0),"Returned floating negative zero");
});
await test("an empty stored goal key surfaces the native untargeted divide fault but not a missing targeted match", async () => {
  const matrix=associationFixture();
  matrix.goalKeys[0].indices=[];
  await rejects(()=>lookupGoalAssociation(matrix,20000,null),/divide by zero/);
  equal(lookupGoalAssociation(matrix,20000,matrix.spriteKeys[0]),{value:0,timestamp:0,indices:[]});
  equal(lookupGoalAssociation(matrix,20001,null),{value:0,timestamp:0,indices:[]});
});
await test("malformed association matrices and lookup identifiers are rejected before lookup", async () => {
  for (const patch of [{values:[1]},{timestamps:[0,0,NaN]},{values:new Array(3)},
    {spriteKeys:new Array(1)},{spriteKeys:[{id:7,guidHex:"bad",indices:[]}]},
    {goalKeys:[{id:40000,indices:[]}]},{goalKeys:[{id:20000,indices:[-1]}]},
    {goalKeys:[{id:20000,indices:[3]}]},{goalKeys:[{id:20000,indices:new Array(1)}]}]) {
    await rejects(()=>validateGoalAssociations({...associationFixture(),...patch}),/Association/);
  }
  await rejects(()=>validateGoalAssociations(null),/Association/);
  await rejects(()=>validateGoalAssociations({spriteKeys:[],goalKeys:[],
    values:new Array(33000).fill(0),timestamps:new Array(33000).fill(0)}),/budget/);
  for (const target of [undefined,{},false,{id:0,guidHex:"bad"}]) {
    await rejects(()=>lookupGoalAssociation(associationFixture(),20000,target),/Association lookup/);
  }
  await rejects(()=>lookupGoalAssociation(associationFixture(),32768,null),/Association lookup/);
});
await test("goal attitude uses the native don't-care similarity and preserves association details without mutation", () => {
  const matrix=associationFixture(), before=JSON.stringify(matrix);
  equal(projectGoalAttitude(matrix,20000,null),
    {value:65,similarity:50,signedSum:65,association:{value:15,timestamp:200,indices:[0,1,2]}});
  equal(projectGoalAttitude(matrix,20000,matrix.spriteKeys[0]),
    {value:80,similarity:50,signedSum:80,association:{value:30,timestamp:0,indices:[2]}});
  projectGoalAttitude(matrix,20000,null).association.indices.push(999);
  equal(JSON.stringify(matrix),before);
});
await test("goal attitude wraps the signed sum before clamping, including integer extremes", () => {
  for (const [bias,sum,value] of [[-2147483648,-2147483598,0],[-51,-1,0],[-50,0,0],[-49,1,1],
    [0,50,50],[49,99,99],[50,100,100],[51,101,100],
    [2147483597,2147483647,100],[2147483598,-2147483648,0],[2147483647,-2147483599,0]]) {
    const matrix={spriteKeys:[],goalKeys:[{id:20000,indices:[0]}],values:[bias],timestamps:[123]};
    const result=projectGoalAttitude(matrix,20000,null);
    equal(result,{value,similarity:50,signedSum:sum,association:{value:bias,timestamp:123,indices:[0]}});
    assert(!Object.is(result.value,-0),"Returned floating negative zero");
  }
});
await test("native absence contributes zero association, not zero attitude, while ordered duplicate links survive", () => {
  const matrix=associationFixture();
  for (const [code,target] of [[20001,null],[20000,{...matrix.spriteKeys[0],id:8}]]) {
    equal(projectGoalAttitude(matrix,code,target),
      {value:50,similarity:50,signedSum:50,association:{value:0,timestamp:0,indices:[]}});
  }
  matrix.goalKeys[0].indices=[0,0,1];
  matrix.goalKeys.push({id:20000,indices:[2]});
  matrix.spriteKeys.push({...matrix.spriteKeys[0],indices:[1]});
  equal(projectGoalAttitude(matrix,20000,null).value,63);
  equal(projectGoalAttitude(matrix,20000,matrix.spriteKeys[0]).value,75);
});
await test("attitude projection never turns malformed input or native division faults into default 50", async () => {
  await rejects(()=>projectGoalAttitude(null,20000,null),/Association/);
  await rejects(()=>projectGoalAttitude({...associationFixture(),values:[1]},20000,null),/Association/);
  await rejects(()=>projectGoalAttitude(associationFixture(),32768,null),/Association lookup/);
  await rejects(()=>projectGoalAttitude(associationFixture(),20000,undefined),/Association lookup/);
  const matrix=associationFixture();
  matrix.goalKeys[0].indices=[];
  await rejects(()=>projectGoalAttitude(matrix,20000,null),/divide by zero/);
  equal(projectGoalAttitude(matrix,20000,matrix.spriteKeys[0]).value,50);
});
await test("native goal labels preserve class codes and reserved absence rather than registry indices", () => {
  equal(Object.keys(NATIVE_GOAL_LABELS).length,110);
  assert(Object.isFrozen(NATIVE_GOAL_LABELS),"Native labels are mutable");
  equal(NATIVE_GOAL_LABELS[20000],"No specific goal");
  equal(NATIVE_GOAL_LABELS[20045],"GoalIdle");
  equal(NATIVE_GOAL_LABELS[20074],"GoalPropUsed");
  equal(NATIVE_GOAL_LABELS[20085],"GoalSharpenClawsOnSprite");
  equal([20044,20050,20077,20078].map(code=>NATIVE_GOAL_LABELS[code]),
    ["GoalHostPassThrough","GoalJumpThroughHoop","GoalReactToSound","GoalReactToYesNo"]);
  for (const code of [0,44,20109,32767]) equal(NATIVE_GOAL_LABELS[code],undefined);
});
await test("goal tokens resolve explicit registry order, not arithmetic class-code offsets", () => {
  const registry=Object.freeze([20085,20045,-123,20074,20045]);
  for (const [index,code] of [[-1,20000],[0,20085],[1,20045],[2,-123],[3,20074],[4,20045]]) {
    equal(resolveGoalAssociationToken(registry,{goalIndex:index,target:null}),{goalCode:code,target:null});
  }
  equal(resolveGoalAssociationToken([],{goalIndex:-1,target:null}),{goalCode:20000,target:null});
});
await test("native null and EmptySprite take the untargeted branch without reading an identity", () => {
  const empty={kind:"empty",get id(){throw new Error("Read EmptySprite ID");},
    get guidHex(){throw new Error("Read EmptySprite GUID");}};
  for (const target of [null,empty]) {
    const resolved=resolveGoalAssociationToken([],{goalIndex:-1,target});
    equal(resolved,{goalCode:20000,target:null});
    equal(projectGoalAttitude(associationFixture(),resolved.goalCode,resolved.target).value,65);
  }
});
await test("native pet identities preserve GUIDs while non-pets match a zero-GUID class key", () => {
  const matrix=associationFixture();
  matrix.spriteKeys.push({id:7,guidHex:"0".repeat(32),indices:[1]});
  const pet={kind:"pet",id:7,guidHex:matrix.spriteKeys[0].guidHex.toUpperCase()};
  const object={kind:"object",id:7,get guidHex(){throw new Error("Read non-pet GUID");}};
  for (const [target,value,index] of [[pet,80,2],[object,40,1]]) {
    const resolved=resolveGoalAssociationToken([20000],{goalIndex:0,target});
    const result=projectGoalAttitude(matrix,resolved.goalCode,resolved.target);
    equal(result.value,value);
    equal(result.association,{value:value-50,timestamp:0,indices:[index]});
  }
});
await test("token resolution returns independent canonical identity data", () => {
  const target=Object.freeze({kind:"pet",id:-32768,guidHex:"AB".repeat(16)});
  const token=Object.freeze({goalIndex:0,target}), registry=Object.freeze([32767]);
  const resolved=resolveGoalAssociationToken(registry,token);
  equal(resolved,{goalCode:32767,target:{id:-32768,guidHex:"ab".repeat(16)}});
  resolved.target.id=5;
  equal(token.target.id,-32768);
  equal(resolveGoalAssociationToken(registry,token).target.id,-32768);
});
await test("unsupported registry, token and target inputs fail instead of becoming no-specific-goal", async () => {
  for (const registry of [null,{},[32768],[1.5],new Array(1),new Array(65537).fill(20000)]) {
    await rejects(()=>resolveGoalAssociationToken(registry,{goalIndex:-1,target:null}),/Goal registry/);
  }
  for (const token of [null,{}, {goalIndex:-2,target:null},{goalIndex:1,target:null},{goalIndex:0.5,target:null}]) {
    await rejects(()=>resolveGoalAssociationToken([20000],token),/Goal token index/);
  }
  for (const target of [undefined,{},false,{kind:"sprite"},{kind:"pet",id:1,guidHex:"bad"},
    {kind:"pet",id:40000,guidHex:"0".repeat(32)},{kind:"object",id:32768}]) {
    await rejects(()=>resolveGoalAssociationToken([20000],{goalIndex:0,target}),/Goal token target/);
  }
});
await test("the native default registry includes private constructors but omits exported GoalDefendMe", () => {
  const registry=createDefaultGoalRegistry();
  equal(registry.length,107);
  equal(new Set(registry.map(entry=>entry.classId)).size,107);
  assert(Object.isFrozen(NATIVE_DEFAULT_GOAL_CODES),"Default registration order is mutable");
  equal(NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x44454620);
  for (const [index,classId] of [[0,20001],[20,20021],[21,20023],[42,20044],[43,20045],
    [48,20050],[72,20074],[75,20077],[76,20078],[83,20085],[106,20108]]) {
    equal(registry[index],{libraryId:0x44454620,classId});
  }
  assert(!registry.some(entry=>[20000,20022].includes(entry.classId)),"Registered an absent default goal");
  equal(NATIVE_GOAL_LABELS[20022],"GoalDefendMe");
  let registered=[];
  for (const classId of NATIVE_DEFAULT_GOAL_CODES) {
    const result=registerGoalIdentity(registered,{libraryId:0x44454620,classId});
    equal([result.index,result.added],[registered.length,true]);
    registered=result.registry;
  }
  equal(registered,registry);
});
await test("goal registration deduplicates library and class together and never reorders existing entries", () => {
  const original=createDefaultGoalRegistry();
  const duplicate=registerGoalIdentity(original,{libraryId:0x44454620,classId:20045});
  equal([duplicate.index,duplicate.added],[43,false]);
  equal(duplicate.registry,original);
  const otherLibrary=registerGoalIdentity(original,{libraryId:0xffffffff,classId:20045});
  equal([otherLibrary.index,otherLibrary.added],[107,true]);
  equal(otherLibrary.registry.slice(0,107),original);
  const defend=registerGoalIdentity(otherLibrary.registry,{libraryId:0x44454620,classId:20022});
  equal([defend.index,defend.added],[108,true]);
  const token=resolveGoalAssociationToken(defend.registry.map(entry=>entry.classId),{goalIndex:108,target:null});
  equal(token,{goalCode:20022,target:null});
  equal(registerGoalIdentity([{libraryId:0,classId:-1},{libraryId:0,classId:-1}],
    {libraryId:0,classId:-1}).index,0);
});
await test("goal registry projections return independent identities even on duplicate registration", () => {
  const source=Object.freeze(createDefaultGoalRegistry().map(Object.freeze));
  const goal=Object.freeze({libraryId:0x44454620,classId:20045});
  const result=registerGoalIdentity(source,goal);
  result.registry[0].classId=1;
  equal(source[0].classId,20001);
  equal(createDefaultGoalRegistry()[0].classId,20001);
  const added=registerGoalIdentity([],{libraryId:0,classId:-32768});
  equal(added,{registry:[{libraryId:0,classId:-32768}],index:0,added:true});
});
await test("goal registration rejects malformed identity projections without native defaults", async () => {
  const valid={libraryId:0x44454620,classId:20045};
  for (const registry of [null,{},new Array(1),[{}],new Array(65537).fill(valid)]) {
    await rejects(()=>registerGoalIdentity(registry,valid),/Goal registry/);
  }
  for (const goal of [null,{}, {libraryId:-1,classId:0},{libraryId:0x100000000,classId:0},
    {libraryId:1.5,classId:0},{libraryId:0,classId:32768},{libraryId:0,classId:NaN}]) {
    await rejects(()=>registerGoalIdentity([],goal),/Goal registry/);
  }
});
await test("a full registry accepts existing identities but explicitly rejects one more entry", async () => {
  const goal={libraryId:0,classId:1}, registry=new Array(65536).fill(goal);
  const result=registerGoalIdentity(registry,goal);
  equal([result.index,result.added,result.registry.length],[0,false,65536]);
  await rejects(()=>registerGoalIdentity(registry,{libraryId:1,classId:1}),/budget/);
  equal(registry.length,65536);
});
await test("Back Yard's goal-registration event appends its verified identity and repeats retain the index", () => {
  assert(Object.isFrozen(NATIVE_BACK_YARD_GOAL),"Back Yard identity is mutable");
  equal(NATIVE_BACK_YARD_GOAL,{libraryId:0x44454620,classId:20113});
  equal(NATIVE_GOAL_LABELS[20113],"GoalDistantDogBarking");
  const defaults=createDefaultGoalRegistry(), added=registerGoalIdentity(defaults,NATIVE_BACK_YARD_GOAL);
  equal([added.index,added.added,added.registry.length],[107,true,108]);
  equal(added.registry.slice(0,107),defaults);
  const repeated=registerGoalIdentity(added.registry,NATIVE_BACK_YARD_GOAL);
  equal([repeated.index,repeated.added,repeated.registry.length],[107,false,108]);
  equal(repeated.registry,added.registry);
  equal(resolveGoalAssociationToken(repeated.registry.map(entry=>entry.classId),{goalIndex:107,target:null}),
    {goalCode:20113,target:null});
  const matrix=associationFixture();
  matrix.goalKeys[0].id=20113;
  equal(projectGoalAttitude(matrix,20113,null).value,65);
  equal(projectGoalAttitude(matrix,20113,matrix.spriteKeys[0]).value,80);
});
await test("Back Yard registration depends on prior library order without inserting into default indices", () => {
  const defaults=createDefaultGoalRegistry();
  const prior=registerGoalIdentity(defaults,{libraryId:0x44454620,classId:20114}).registry;
  const added=registerGoalIdentity(prior,NATIVE_BACK_YARD_GOAL);
  equal([added.index,added.added],[108,true]);
  equal(added.registry[107].classId,20114);
  const foreign=registerGoalIdentity(defaults,{libraryId:1,classId:20113}).registry;
  equal(registerGoalIdentity(foreign,NATIVE_BACK_YARD_GOAL).index,108);
  equal(registerGoalIdentity(added.registry,{...NATIVE_BACK_YARD_GOAL}).index,108);
  equal(defaults.length,107);
});
await test("native head aim advances with default acceleration and damping without input mutation", () => {
  const initial = [0, 0, 0], target = [64, -64, 0];
  const trace = headAimTrace(initial, target, 80);
  equal(trace.slice(0, 3), [[3, -3, 0], [9, -9, 0], [18, -18, 0]]);
  equal(trace.at(-1), target);
  equal(initial, [0, 0, 0]);
  equal(target, [64, -64, 0]);
  trace[0][0] = 99;
  equal(trace[1], [9, -9, 0]);
  equal(headAimTrace([8, 9, 10], [8, 9, 10], 2), [[8, 9, 10], [8, 9, 10]]);
});
await test("native head yaw crosses the front rather than taking the body-yaw angle shortcut", () => {
  const trace = headAimTrace([120, 120, 120], [-120, -120, -120], 1);
  equal(trace, [[117, 123, 123]]);
  equal(headAimTrace([-120, -120, -120], [120, 120, 120], 1), [[-117, -123, -123]]);
  const yaw = new YawMotion();
  yaw.yaw = 120;
  yaw.enableAim(0, true);
  yaw.setTarget(0, -120);
  equal(yaw.advance().yaw, 123);
});
await test("native head aim validates its finite frame budget and every angle", async () => {
  for (const args of [
    [[0, 0, 0], [0, 0, 0], 0], [[0, 0, 0], [0, 0, 0], 257],
    [[0, 0, 0], [0, 0, 0], 1.5], [new Array(3), [0, 0, 0], 1],
    [[0, 0, 0], [129, 0, 0], 1], [[-129, 0, 0], [0, 0, 0], 1],
    [[0, 0, 0], [0, NaN, 0], 1],
  ]) await rejects(() => headAimTrace(...args), /Head aim requires/);
});
await test("default native idle filter permits infants but excludes newborns, wrong context and real targets", () => {
  for (let age = 0; age <= 100; age++) {
    for (const context of [-1, 0, 1, 2, 3, 4]) {
      for (const primary of [false, true]) for (const secondary of [false, true]) {
        const eligible = age >= 6 && context === 3 && !primary && !secondary;
        const result = idleGoalFilter(age, context, primary, secondary);
        equal([result.eligible, result.filterValue, result.priority], [eligible, eligible ? 50 : 0, eligible ? 75 : null]);
        if (eligible) equal(result.reason, null);
        else assert(typeof result.reason === "string", "Idle rejection had no reason");
      }
    }
  }
  equal(idleGoalFilter(5, 0, true, true).reason, "newborn");
  equal(idleGoalFilter(6, 0, true, true).reason, "search-context");
  equal(idleGoalFilter(6, 3, true, true).reason, "primary-target");
  equal(idleGoalFilter(6, 3, false, true).reason, "secondary-target");
  equal(goalRequestWeight(idleGoalFilter(12, 3, false, false).filterValue, 100), 100);
});
await test("initial idle planning preserves native random consumption and separates species from the shell field", () => {
  let calls = 0;
  for (const shellMode of [-0x80000000, -1, 0, 1, 2, 0x7fffffff]) for (const parameter of [-1, 0, 1, 10]) {
    const plan = initialIdlePlan("dog", shellMode, parameter, () => { calls++; return 0; });
    equal(plan, { planIndex: 53, parameters: [shellMode === 0 ? 601 : parameter === 0 ? 389 : 390,
      parameter === 0 ? 1 : 0, 0] });
  }
  equal(calls, 0);
  for (let sample = 0; sample < 32768; sample++) {
    const plan = initialIdlePlan("cat", 1, 0, () => { calls++; return sample; });
    equal(plan, Math.floor(sample / 4) % 100 < 50
      ? { planIndex: 12, parameters: null } : { planIndex: 53, parameters: [389, 1, 0] });
  }
  equal(calls, 32768);
  equal(initialIdlePlan("cat", 0, -1, () => 200), { planIndex: 53, parameters: [601, 0, 0] });
});
await test("verified idle unified actions map to different species SCP IDs without a fallback", async () => {
  equal([1, 2, 27].map(id => idleActionForSpecies("cat", id)), [210, 146, 13]);
  equal([389, 390, 601].map(id => idleActionForSpecies("cat", id)), [816, 1565, 1148]);
  equal([389, 390, 601].map(id => idleActionForSpecies("dog", id)), [260, 1542, 1235]);
  for (const args of [["cat", 0], ["dog", 1], ["dog", 27], ["dog", 620], ["cat", "389"], ["other", 389], ["__proto__", 389], [["cat"], 389]]) {
    await rejects(() => idleActionForSpecies(...args), /Idle action mapping/);
  }
});
const catMomentViewport = { left: 10, top: 20, right: 30, bottom: 40 };
const catMomentInput = { exiting: false, scriptSkipped: false, scriptResult: 0, offscreenHandled: false };
function catMomentSamples(values) {
  let index = 0;
  return {
    next: () => {
      if (index === values.length) throw new Error("Unexpected CatMoment random draw");
      return values[index++] * 4;
    },
    consumed: () => index,
  };
}
await test("CatMoment entry consumes five native draws and keeps a nonempty local look rectangle", () => {
  const random = catMomentSamples([2,5,6,0,0]);
  equal(createCatMomentState(catMomentViewport, random.next), {
    cycles:0,countdown:0,unifiedAction:1,minimumCycles:3,stopping:false,actorFlag3ea0:true,
    lookRect:{left:15,top:26,right:16,bottom:27},
  });
  equal(random.consumed(),5);
  const zero = catMomentSamples([0,10,20,89,89]);
  const state = createCatMomentState({left:0,top:0,right:0,bottom:0}, zero.next);
  equal(state.lookRect,{left:0,top:0,right:89,bottom:89});
  equal(zero.consumed(),5);
  for (let raw=0;raw<32768;raw++) {
    const result=createCatMomentState(catMomentViewport,()=>raw);
    const draw=raw>>2;
    equal([result.minimumCycles,result.lookRect.left,result.lookRect.top],
      [draw%3+1,10+draw%20,20+draw%20]);
  }
});
await test("CatMoment look, aim-rate and roll commands retain native draw order and bounds", () => {
  const state={...createCatMomentState(catMomentViewport,()=>0),lookRect:{left:10,top:20,right:15,bottom:26}};
  const before=JSON.stringify(state),random=catMomentSamples([39,74,2,3,69,19]);
  const result=stepCatMoment(state,catMomentInput,random.next);
  equal([result.state.cycles,result.state.countdown,random.consumed()],[1,48,6]);
  equal(result.commands,[
    {type:"look-forward"},{type:"head-yaw-aim-rate",value:2500},{type:"head-pitch-aim-rate",value:2500},
    {type:"head-target",point:{x:12,y:23},mode:0},{type:"head-roll-aim-rate",value:2000},
    {type:"head-roll-target",value:9},
  ]);
  equal(JSON.stringify(state),before);
  result.state.lookRect.left=0;
  equal(state.lookRect.left,10);
  const user=catMomentSamples([0,75,70]);
  const other=stepCatMoment(state,catMomentInput,user.next);
  equal([other.state.countdown,user.consumed(),other.commands],[9,3,[{type:"look-at-user"}]]);
});
await test("CatMoment wrapper skips, offscreen handling and exit preserve state and do not consume RNG", () => {
  const state=createCatMomentState(catMomentViewport,()=>0);
  const skipped=stepCatMoment(state,{...catMomentInput,scriptSkipped:true,scriptResult:null},unexpectedSample);
  equal(skipped,{state,commands:[]});
  equal(stepCatMoment(state,{...catMomentInput,offscreenHandled:true},unexpectedSample),
    {state,commands:[{type:"plan-step-status",value:3}]});
  equal(stepCatMoment(state,{...catMomentInput,exiting:true,offscreenHandled:true},unexpectedSample),
    {state,commands:[{type:"stop-social-diversion"},{type:"head-roll-target",value:0},
      {type:"head-roll-reset"},{type:"look-forward"}]});
});
await test("CatMoment countdown advances only after a nongated script call and does not redraw on reaching zero", () => {
  const state={...createCatMomentState(catMomentViewport,()=>0),countdown:1};
  const result=stepCatMoment(state,catMomentInput,unexpectedSample);
  equal([result.state.countdown,result.state.cycles,result.commands],[0,0,[]]);
  const ready=stepCatMoment(state,{...catMomentInput,scriptResult:1},unexpectedSample);
  equal(ready.commands,[{type:"push-action",unifiedAction:1},{type:"pop-script"}]);
});
await test("CatMoment switches action 1 to 2 then toggles 2 and 27 only after five look cycles", () => {
  for(const [action,expected] of [[1,2],[2,27],[27,2]]) {
    const state={...createCatMomentState(catMomentViewport,()=>0),cycles:5,unifiedAction:action};
    const random=catMomentSamples([0,75,70,39]);
    const result=stepCatMoment(state,catMomentInput,random.next);
    equal([result.state.cycles,result.state.unifiedAction,random.consumed()],[6,expected,4]);
    const edge=catMomentSamples([0,75,70,40]);
    equal(stepCatMoment(state,catMomentInput,edge.next).state.unifiedAction,action);
  }
  const random=catMomentSamples([0,75,70]);
  equal(stepCatMoment({...createCatMomentState(catMomentViewport,()=>0),cycles:4},
    catMomentInput,random.next).state.unifiedAction,1);
  equal(random.consumed(),3);
});
await test("CatMoment stopping uses exact 25/90 thresholds and performs a final action before signalling status 3", () => {
  const base={...createCatMomentState(catMomentViewport,()=>0),countdown:2,unifiedAction:27};
  for(const cycles of [2,4,5,6]) for(let raw=0;raw<32768;raw++) {
    let calls=0;
    const result=stepCatMoment({...base,cycles},{...catMomentInput,scriptResult:1},()=>{calls++;return raw;});
    const stop=(raw>>2)%100<(cycles<5?25:90);
    equal([result.state.stopping,calls,result.commands],[
      stop,1,[{type:"push-action",unifiedAction:stop?1:27},{type:"pop-script"}],
    ]);
  }
  const first=stepCatMoment({...base,cycles:2},{...catMomentInput,scriptResult:1},()=>0);
  const last=stepCatMoment(first.state,{...catMomentInput,scriptResult:1},unexpectedSample);
  equal(last.commands,[{type:"plan-step-status",value:3}]);
  equal(stepCatMoment({...base,cycles:1},{...catMomentInput,scriptResult:1},unexpectedSample).state.stopping,false);
  equal(stepCatMoment({...base,stopping:true},{...catMomentInput,scriptResult:2},unexpectedSample).commands,[]);
});
await test("CatMoment retains look updates before checking an already pending stop", () => {
  const state={...createCatMomentState(catMomentViewport,()=>0),cycles:3,stopping:true};
  const random=catMomentSamples([0,75,70]);
  const result=stepCatMoment(state,{...catMomentInput,scriptResult:1},random.next);
  equal(result.commands,[{type:"look-at-user"},{type:"plan-step-status",value:3}]);
  equal([result.state.cycles,random.consumed()],[4,3]);
});
await test("CatMoment rejects missing runtime inputs and propagates RNG failures without mutating state", async () => {
  for(const viewport of [null,{}, {...catMomentViewport,left:31},{...catMomentViewport,bottom:Infinity},
    {...catMomentViewport,right:0x7fffffff}]) {
    await rejects(()=>createCatMomentState(viewport,()=>0),/CatMoment initialization/);
  }
  const state=createCatMomentState(catMomentViewport,()=>0),before=JSON.stringify(state);
  for(const patch of [{countdown:49},{countdown:-1},{minimumCycles:0},{cycles:1.5},{stopping:0},
    {unifiedAction:389},{actorFlag3ea0:false},{lookRect:null}]) {
    await rejects(()=>stepCatMoment({...state,...patch},catMomentInput,()=>0),/CatMoment update/);
  }
  for(const patch of [{scriptSkipped:0},{scriptSkipped:true},{scriptResult:null},{scriptResult:1.5},
    {offscreenHandled:undefined},{exiting:0}]) {
    await rejects(()=>stepCatMoment(state,{...catMomentInput,...patch},()=>0),/CatMoment update/);
  }
  await rejects(()=>stepCatMoment(state,catMomentInput,()=>32768),/rand sample/);
  const failure=Error("CatMoment RNG unavailable");let caught;
  try { stepCatMoment(state,catMomentInput,()=>{throw failure;}); } catch(error) { caught=error; }
  assert(caught===failure,"Random failure was replaced");
  equal(JSON.stringify(state),before);
});
await test("idle primitives reject malformed or unavailable runtime inputs rather than inventing them", async () => {
  for (const args of [[-1, 3, false, false], [101, 3, false, false], [5.5, 3, false, false],
    [12, 3.1, false, false], [12, NaN, false, false], [12, 3, 0, false], [12, 3, false, null]]) {
    await rejects(() => idleGoalFilter(...args), /Idle eligibility/);
  }
  for (const args of [["cat", 0x80000000, 0], ["cat", true, 0], ["dog", 1, NaN], ["bird", 0, 0],
    ["cat", 0, 0x80000000]]) {
    await rejects(() => initialIdlePlan(...args, () => 0), /Idle planning/);
  }
  await rejects(() => initialIdlePlan("dog", 1, 0, null), /Idle planning/);
  await rejects(() => initialIdlePlan("cat", 1, 0, () => 32768), /rand sample/);
});
await test("pet shell callbacks test the actual shell field and ignore the evaluated parameter", () => {
  for(const shellField30 of [-0x80000000,-1,0,1,0x7fffffff]) for(const parameter of [-1,0,1,99]) {
    equal(evaluatePetScriptCallback(2,parameter,{shellField30},unexpectedSample),Number(shellField30===0));
  }
  for(const type of [-0x80000000,-1,3,100,0x7fffffff]) {
    equal(evaluatePetScriptCallback(type,1,null,unexpectedSample),0);
  }
});
await test("pet percent callbacks consume one shifted raw sample even at out-of-range thresholds", () => {
  for(const threshold of [-1,0,1,49,50,99,100,101]) for(let raw=0;raw<32768;raw++) {
    let calls=0;
    equal(evaluatePetScriptCallback(0,threshold,null,()=>{calls++;return raw;}),
      Number(Math.floor(raw/4)%100<threshold));
    equal(calls,1);
  }
});
await test("pet adult-sound callbacks invoke the supplied predicate once without inventing age rules", () => {
  for(const value of [false,true]) {
    let calls=0;
    equal(evaluatePetScriptCallback(1,-1,{canSoundAdult:()=>{calls++;return value;}},unexpectedSample),Number(value));
    equal(calls,1);
  }
});
await test("pet callbacks reject missing facts, asynchronous results and invalid raw samples", async () => {
  for(const [type,parameter] of [[null,0],[1.5,0],[2,NaN],[2,0x80000000]]) {
    await rejects(()=>evaluatePetScriptCallback(type,parameter,{},()=>0),/signed type and parameter/);
  }
  await rejects(()=>evaluatePetScriptCallback(0,50,null,null),/raw random provider/);
  await rejects(()=>evaluatePetScriptCallback(0,50,null,()=>32768),/rand sample/);
  await rejects(()=>evaluatePetScriptCallback(1,0,{},unexpectedSample),/adult-sound predicate/);
  for(const value of [1,null,Promise.resolve(true)]) {
    await rejects(()=>evaluatePetScriptCallback(1,0,{canSoundAdult:()=>value},unexpectedSample),/explicit boolean/);
  }
  for(const shellField30 of [undefined,null,true,1.5]) {
    await rejects(()=>evaluatePetScriptCallback(2,0,{shellField30},unexpectedSample),/explicit signed shellField30/);
  }
});

await test("native goal weights truncate attitude before multiplying the filter result", () => {
  for (let attitude = 0; attitude <= 100; attitude++) {
    for (let filter = 0; filter <= 100; filter++) {
      equal(goalRequestWeight(filter, attitude), filter * (attitude < 50 ? 0 : attitude < 100 ? 1 : 2));
    }
  }
  equal([49, 50, 99, 100].map(attitude => goalRequestWeight(50, attitude)), [0, 50, 50, 100]);
});
await test("native goal choice preserves inclusive boundaries, zero entries and registry order", () => {
  const weights = [0, 50, 0, 100, 0], before = JSON.stringify(weights);
  for (let sample = 0; sample < 32768; sample++) {
    const draw = Math.floor(sample / 4) % 151;
    equal(chooseGoalRequest(weights, () => sample), { index: draw <= 50 ? 1 : 3, total: 150, draw });
  }
  equal(JSON.stringify(weights), before);
  equal(chooseGoalRequest([1, 1], () => 0).index, 0);
  equal(chooseGoalRequest([1, 1], () => 4).index, 0);
  equal(chooseGoalRequest([1, 1], () => 8).index, 1);
});
await test("goal choice consumes exactly one rand result only for a positive total", () => {
  let calls = 0;
  const random = () => { calls++; return 32767; };
  equal(chooseGoalRequest([], random), { index: null, total: 0, draw: null });
  equal(chooseGoalRequest([0, 0], random), { index: null, total: 0, draw: null });
  equal(calls, 0);
  equal(chooseGoalRequest([5], random), { index: 0, total: 5, draw: 1 });
  equal(calls, 1);
  equal(chooseGoalRequest([0, 0x7ffffffe], random), { index: 1, total: 0x7ffffffe, draw: 8191 });
  equal(goalRequestWeight(0x3fffffff, 100), 0x7ffffffe);
});
await test("goal primitives reject unsupported overflow and invalid inputs without drawing randomness", async () => {
  for (const args of [[-1, 50], [1.5, 50], [1, 101], [1, -1], [1, 50.5],
    [0x40000000, 100], [0x7fffffff, 50], [Infinity, 50], [true, 50]]) {
    await rejects(() => goalRequestWeight(...args), /Goal weight/);
  }
  let calls = 0;
  for (const weights of [null, [-1], [1.1], [true], [NaN], Array(2), Array(4097).fill(0),
    [0x7ffffffe, 1], [0x7fffffff]]) {
    await rejects(() => chooseGoalRequest(weights, () => { calls++; return 0; }), /Goal/);
  }
  equal(calls, 0);
  for (const sample of [-1, 32768, .5, NaN, true]) {
    await rejects(() => chooseGoalRequest([1], () => sample), /rand sample/);
  }
  await rejects(() => chooseGoalRequest([1], null), /Goal selection/);
});

const action = (id, from, to, eligible = true) => ({
  id, startState: from, endState: to, transitionEligible: eligible, scriptCount: 1,
});
const stateModel = actions => createTransitionModel({
  stateCount: 20, startState: 19, headerWords: [0, 0], actions,
});
function stateScript(body, descriptor) {
  const result = script(body, descriptor.id);
  result.action.start_state = descriptor.startState;
  result.action.end_state = descriptor.endState;
  return result;
}
async function rejects(work, pattern) {
  try { await work(); } catch (cause) {
    assert(pattern.test(cause.message), cause.message);
    return;
  }
  throw new Error(`Expected rejection: ${pattern}`);
}

await test("inclusive ascending, descending and singleton sequences", async () => {
  equal((await run([op("sequence2", 1, 3), op("sequence2", 3, 1), op("sequence2", 9, 9)])).frameIds, [1, 2, 3, 3, 2, 1, 9]);
});
await test("counted nested loops execute the exact number of iterations", async () => {
  equal((await run([op("startBlockLoop1", 2), op("frame", 1), op("startBlockLoop1", 3),
    op("frame", 2), op("endBlock0"), op("endBlock0"), op("frame", 9)])).frameIds, [1, 2, 2, 2, 1, 2, 2, 2, 9]);
});
await test("zero loop skips its whole nested body", async () => {
  equal((await run([op("startBlockLoop1", 0), op("startBlockLoop1", 3),
    op("frame", 2), op("endBlock0"), op("endBlock0"), op("frame", 9)])).frameIds, [9]);
});
await test("callback blocks retain integer counts, else selection and one invocation per entry", async () => {
  const root=script([op("startBlockCallback2",2,1),op("frame",7),op("endBlock0"),
    op("startBlockElse0"),op("frame",9),op("endBlock0"),op("frame",4)]);
  const before=JSON.stringify(root);
  for(const count of [0,1,3]) {
    const seen=[];
    const trace=await runTrace(root,[],noCalls,1,null,null,(type,parameter)=>{seen.push([type,parameter]);return count;});
    equal(trace.frameIds,[...(count?Array(count).fill(7):[9]),4]);
    equal(seen,[[2,1]]);
    assert(trace.events.includes(`Callback 2(1): ${count} at output boundary 0 (action 1, pool word 1)`),
      "Callback result lost its execution location");
  }
  equal(JSON.stringify(root),before);
});
await test("callback operands resolve in order at every entry rather than during preparation", async () => {
  const root=script([op("startBlockLoop1",2),op("startBlockCallback2",rand(0,1),rand(10,20)),
    op("frame",7),op("endBlock0"),op("endBlock0")]);
  const seen=[];
  const trace=await runTrace(root,[],noCalls,1,null,null,(type,parameter)=>{seen.push([type,parameter]);return 1;});
  equal(seen,[[0,14],[1,17]]);
  equal(trace.frameIds,[7,7]);
});
await test("skipped nested callback blocks consume no operands or callback calls", async () => {
  const body=[op("startBlockLoop1",0),op("startBlockCallback2",rand(0,10),rand(0,10)),
    op("frame",7),op("endBlock0"),op("endBlock0"),rand(10,20)];
  const trace=await runTrace(script(body),[],noCalls,1,null,null,unexpectedSample);
  equal(trace.frameIds,(await run([rand(10,20)])).frameIds);
});
await test("callback block results remain sprite-level across called actions and following else blocks", async () => {
  const root=script([op("playAction2",2,1),op("startBlockElse0"),op("frame",9),op("endBlock0")]);
  const child=script([op("startBlockCallback2",2,0),op("frame",7),op("endBlock0")],2);
  for(const count of [0,2]) {
    const trace=await runTrace(root,[{id:2,scriptCount:1}],async()=>child,1,null,null,()=>count);
    equal(trace.frameIds,count?[7,7]:[9]);
  }
});
await test("callbacks preserve the native 999 nondecrementing sentinel and normal trace budgets", async () => {
  const root=script([op("startBlockCallback2",2,0),op("frame",7),op("endBlock0")]);
  let calls=0;
  await rejects(()=>runTrace(root,[],noCalls,1,null,null,()=>{calls++;return 999;}),/budget|limit/);
  equal(calls,1);
});
await test("callback inputs and provider failures are explicit and unsupported bodies are not bypassed", async () => {
  const root=script([op("startBlockCallback2",2,0),op("frame",7),op("endBlock0")]);
  await rejects(()=>runTrace(root,[],noCalls),/explicit runtime callback resolver/);
  for(const result of [-1,1.5,true,undefined,0x80000000,Promise.resolve(1)]) {
    await rejects(()=>runTrace(root,[],noCalls,1,null,null,()=>result),/block count synchronously/);
  }
  await rejects(()=>runTrace(root,[],noCalls,1,null,null,()=>{throw Error("callback failed");}),
    /Action 1, variant 0, pool word 1: callback failed/);
  await rejects(()=>runTrace(script([op("startBlockCallback2",2,0),op("lookAtUser0"),op("endBlock0")]),
    [],noCalls,1,null,null,unexpectedSample),/Unsupported lookAtUser0.*no effects were skipped/);
  await rejects(()=>runTrace(script([op("startBlockCallback2",2),op("endBlock0")]),
    [],noCalls,1,null,null,()=>1),/Invalid operands/);
});
await test("literal-bound random endpoints and seed replay", async () => {
  equal((await run([rand(10, 13)], 1972)).frameIds, [10]);
  equal((await run([rand(10, 13)], 1500)).frameIds, [13]);
  const body = Array.from({ length: 20 }, () => rand(10, 20));
  equal(await run(body, 42), await run(body, 42));
  assert(JSON.stringify((await run(body, 42)).frameIds) !== JSON.stringify((await run(body, 43)).frameIds), "Seeds must affect choices");
});
await test("sequence randomness is expanded once before loops", async () => {
  const trace = await run([op("startBlockLoop1", 3), op("sequence2", rand(1, 4), 5), op("endBlock0")]);
  const length = trace.frameIds.length / 3;
  equal(trace.frameIds.slice(0, length), trace.frameIds.slice(length, length * 2));
  equal(trace.frameIds.slice(0, length), trace.frameIds.slice(length * 2));
});
await test("calls return to caller, repetitions execute in preparation order", async () => {
  const choices = [];
  const root = script([op("frame", 0), op("playAction2", 2, 3), op("frame", 9)]);
  const result = await runTrace(root, [{ id: 2, scriptCount: 8 }], async (id, variant) => {
    choices.push(variant);
    return script([op("frame", variant + 10)], id, variant);
  }, 1);
  equal(result.frameIds, [0, ...choices.map(i => i + 10), 9]);
  equal(result.calls, 4);
  equal(result.events.filter(event => event.startsWith("Enter")).length, 4);
});
await test("zero and negative call counts do not resolve missing actions", async () => {
  equal((await run([op("playAction2", 123, 0), op("playAction2", 123, -1)])).frameIds, []);
});
await test("random loop count is inclusive and evaluated at entry", async () => {
  equal((await run([op("startBlockLoop1", rand(2, 2)), op("frame", 7), op("endBlock0")])).frameIds, [7, 7]);
});
await test("unsupported effects fail even in a zero-count block", async () => {
  await rejects(() => run([op("startBlockLoop1", 0), op("alignBallToPtSetup3", 0, 0, 0), op("endBlock0")]), /Unsupported alignBallToPtSetup3.*pool word/);
});
await test("screen-target research helpers do not enable world-look commands or skip their effects", async () => {
  for (const command of ["lookAtRandomPt0", "lookAtUser0", "lookFoward0"]) {
    const error = new RegExp(`Unsupported ${command}.*no effects were skipped`);
    await rejects(() => run([op(command), op("frame", 1)]), error);
    await rejects(() => run([op("startBlockChance1", 0), op(command), op("endBlock0")]), error);
    await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
      async () => script([op(command), op("frame", 1)], 2)), error);
  }
});
await test("missing action fails without resource fallback", async () => {
  await rejects(() => run([op("playAction2", 123, 1)]), /missing.*selected resource/);
});
await test("resolver failures remain explicit", async () => {
  await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
    async () => { throw new Error("Network unavailable"); }), /Network unavailable/);
});
await test("wrong resolved variant fails", async () => {
  await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
    async () => script([], 3)), /does not match/);
});
await test("recursive calls hit the depth bound", async () => {
  const recursive = script([op("playAction2", 1, 1)]);
  await rejects(() => runTrace(recursive, [{ id: 1, scriptCount: 1 }], async () => recursive), /depth limit/);
});
await test("call count is bounded before allocating children", async () => {
  await rejects(() => run([op("playAction2", 1, TRACE_LIMITS.calls)]), /call budget/);
});
await test("native 999 infinite-loop sentinel cannot freeze browser", async () => {
  await rejects(() => run([op("startBlockLoop1", 999), op("endBlock0")]), /Instruction budget/);
});
await test("frame limit is exact including loop-generated frames", async () => {
  equal((await run([op("sequence2", 0, 4095)])).frameIds.length, 4096);
  await rejects(() => run([op("sequence2", 0, 4096)]), /frame limit/);
  await rejects(() => run([op("startBlockLoop1", 4097), op("frame", 1), op("endBlock0")]), /frame limit/);
});
await test("malformed loop nesting and boundary markers fail", async () => {
  await rejects(() => run([op("endBlock0")]), /Unmatched/);
  await rejects(() => run([op("startBlockLoop1", 1)]), /Unclosed/);
  await rejects(() => run([op("endPos")]), /Interior/);
  await rejects(() => run([op("startBlockLoop1", -1), op("endBlock0")]), /Negative/);
});
await test("block nesting bound is enforced", async () => {
  await rejects(() => run([...Array.from({ length: 17 }, () => op("startBlockLoop1", 1)),
    ...Array.from({ length: 17 }, () => op("endBlock0"))]), /nesting limit/);
});
await test("nested/reversed random bounds are rejected rather than guessed", async () => {
  await rejects(() => run([rand(rand(1, 2), 3)]), /literal/);
  await rejects(() => run([rand(3, 1)]), /ordered/);
});
await test("invalid seeds, frame IDs and operand counts fail", async () => {
  for (const seed of [-1, 1.5, 0x100000000, NaN]) await rejects(() => run([], seed), /Seed/);
  await rejects(() => run([op("frame", -1)]), /frame ID/);
  await rejects(() => run([op("frame", 0x40000000)]), /frame ID/);
  await rejects(() => run([op("sequence2", 1)]), /operands/);
});
await test("source scripts remain unchanged", async () => {
  const root = script([op("startBlockLoop1", 2), op("sequence2", 3, 1), op("endBlock0")]);
  const before = JSON.stringify(root);
  await runTrace(root, [], noCalls);
  equal(JSON.stringify(root), before);
});

await test("transition paths prefer the shortest eligible chain up to five actions", async () => {
  for (let length = 1; length <= 5; length++) {
    const actions = Array.from({ length }, (_, i) => action(i + 1, i + 1, i + 2));
    equal(stateModel(actions).plan(1, length + 1).actionIds, actions.map(a => a.id));
  }
  equal(stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 1, 3)]).plan(1, 3).actionIds, [3]);
  await rejects(async () => stateModel(Array.from({ length: 6 }, (_, i) => action(i + 1, i + 1, i + 2))).plan(1, 7), /five actions/);
});
await test("transition eligibility is not inferred from differing states", async () => {
  await rejects(async () => stateModel([action(1, 1, 2, false)]).plan(1, 2), /No eligible transition/);
  await rejects(async () => stateModel([action(0, 1, 2)]).plan(1, 2), /No eligible transition/);
});
await test("duplicate edges retain lowest action ID and report a warning", async () => {
  const model = stateModel([action(5, 1, 2), action(2, 1, 2)]);
  equal(model.plan(1, 2).actionIds, [2]);
  equal(model.warnings.length, 1);
});
await test("native four-step tie order prioritizes the last intermediate before the middle", async () => {
  const model = stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 3, 8), action(4, 8, 10),
    action(5, 2, 4), action(6, 4, 7), action(7, 7, 10)]);
  equal(model.plan(1, 10).actionIds, [1, 5, 6, 7]);
});
await test("native five-step tie order is not ordinary breadth-first order", async () => {
  const model = stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 3, 4), action(4, 4, 9), action(5, 9, 10),
    action(6, 2, 5), action(7, 5, 6), action(8, 6, 8), action(9, 8, 10)]);
  equal(model.plan(1, 10).actionIds, [1, 6, 7, 8, 9]);
});
await test("default and preserve states follow native bypass and state-update rules", async () => {
  const model = stateModel([]);
  equal(model.plan(1, 1), { actionIds: [], state: 1 });
  equal(model.plan(1, 0), { actionIds: [], state: 1 });
  equal(model.plan(0, 2), { actionIds: [], state: 0 });
  equal(model.plan(1, 19), { actionIds: [], state: 19 });
  equal(model.plan(19, 2), { actionIds: [], state: 19 });
  equal(model.advance(3, 0), 3);
  equal(model.advance(3, 5), 5);
  await rejects(async () => model.plan(-1, 2), /Invalid state/);
  await rejects(async () => model.plan(1, 20), /Invalid state/);
});
await test("unsupported downloaded state tables fail explicitly", async () => {
  await rejects(async () => createTransitionModel({ stateCount: 20, startState: 19, headerWords: [0, 2], actions: [] }), /downloaded/);
});
await test("transition search is bounded even with a dense unreachable graph", async () => {
  const actions = [];
  const add = (from, to) => actions.push(action(actions.length + 1, from, to));
  for (let i = 0; i < 40; i++) {
    add(1, 2 + i);
    add(100 + i, 150);
    for (let j = 0; j < 40; j++) {
      add(2 + i, 50 + j);
      add(50 + i, 160 + j);
    }
  }
  const model = createTransitionModel({ stateCount: 256, startState: 255, headerWords: [0, 0], actions });
  await rejects(async () => model.plan(1, 150), /search budget/);
});
await test("automatic bridges execute before the selected root and update final state", async () => {
  const rootAction = action(9, 3, 4, false);
  const actions = [action(1, 1, 2), action(2, 2, 3), rootAction];
  const resolve = async id => stateScript([op("frame", id)], actions.find(a => a.id === id));
  const result = await runTrace(await resolve(9), actions, resolve, 1, { model: stateModel(actions), initialState: 1 });
  equal(result.frameIds, [1, 2, 9]);
  equal([result.initialState, result.finalState, result.transitionCount], [1, 4, 2]);
});
await test("repeated calls plan from preceding declared ends, nested calls from live state", async () => {
  const actions = [action(1, 1, 2), action(2, 3, 2), action(3, 3, 4),
    action(8, 2, 3, false), action(9, 0, 0, false), action(10, 4, 5, false)];
  const resolve = async id => stateScript(id === 9
    ? [op("playAction2", 8, 2), op("playAction2", 10, 1)] : [op("frame", id)], actions.find(a => a.id === id));
  const result = await runTrace(await resolve(9), actions, resolve, 1, { model: stateModel(actions), initialState: 1 });
  equal(result.frameIds, [1, 8, 2, 8, 3, 10]);
  equal([result.finalState, result.transitionCount], [5, 3]);
});
await test("unsupported bridge instructions and absent routes never produce fallback playback", async () => {
  const actions = [action(1, 1, 2), action(2, 2, 3, false)];
  const root = stateScript([op("frame", 2)], actions[1]);
  await rejects(() => runTrace(root, actions, async () => stateScript([op("alignBallToPtSetup3", 0, 0, 0)], actions[0]), 1,
    { model: stateModel(actions), initialState: 1 }), /Unsupported alignBallToPtSetup3/);
  await rejects(() => runTrace(root, actions, noCalls, 1,
    { model: stateModel(actions), initialState: 7 }), /No eligible transition/);
});

await test("chance uses a strict less-than threshold over 0 through 99", async () => {
  const body = threshold => [op("startBlockChance1", threshold), op("frame", 7), op("endBlock0"),
    op("startBlockElse0"), op("frame", 8), op("endBlock0")];
  equal((await run(body(23), 1)).frameIds, [8]);
  equal((await run(body(24), 1)).frameIds, [7]);
  equal((await run(body(0), 1)).frameIds, [8]);
  equal((await run(body(100), 1)).frameIds, [7]);
  equal((await run(body(-1), 1)).frameIds, [8]);
  equal((await run(body(101), 1)).frameIds, [7]);
});
await test("chance evaluates random operands before drawing its probability roll", async () => {
  const trace = await run([op("startBlockChance1", rand(30, 30)), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")], 1);
  equal(trace.frameIds, [2]);
  assert(trace.events.some(event => event.startsWith("Chance 36 < 30: skip")), "Wrong random draw order");
});
await test("nested chance blocks and else do not overwrite their outer block result", async () => {
  equal((await run([op("startBlockChance1", 100), op("startBlockChance1", 0), op("frame", 1),
    op("endBlock0"), op("startBlockElse0"), op("frame", 2), op("endBlock0"), op("endBlock0"),
    op("startBlockElse0"), op("frame", 3), op("endBlock0")])).frameIds, [2]);
});
await test("else uses the original loop count, not its decremented remainder", async () => {
  equal((await run([op("startBlockLoop1", 2), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")])).frameIds, [1, 1]);
  equal((await run([op("startBlockLoop1", 0), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")])).frameIds, [2]);
});
await test("successive else blocks invert the result each time", async () => {
  equal((await run([op("startBlockChance1", 0), op("endBlock0"),
    op("startBlockElse0"), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0"),
    op("startBlockElse0"), op("frame", 3), op("endBlock0")])).frameIds, [1, 3]);
});
await test("block results survive calls at the same runtime nesting depth", async () => {
  const child = script([op("startBlockChance1", 0), op("endBlock0")], 2);
  const root = script([op("startBlockChance1", 100), op("endBlock0"), op("playAction2", 2, 1),
    op("startBlockElse0"), op("frame", 9), op("endBlock0")]);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.frameIds, [9]);
});
await test("else without an initialized block result fails rather than inventing state", async () => {
  await rejects(() => run([op("startBlockElse0"), op("frame", 1), op("endBlock0")]), /no previous block result/);
});
await test("runtime block depth is bounded across recursive action calls", async () => {
  const root = script([op("startBlockChance1", 100), op("playAction2", 1, 1), op("endBlock0")]);
  await rejects(() => runTrace(root, [{ id: 1, scriptCount: 1 }], async () => root), /Runtime block nesting/);
});
await test("unselected branches do not resolve calls or emit cues", async () => {
  const trace = await run([op("startBlockChance1", 0), op("playAction2", 999, 1), op("cueCode1", 4),
    op("endBlock0"), op("frame", 1)]);
  equal(trace.cues, []);
  equal(trace.frameCueMasks, [0]);
});
await test("cue bits accumulate idempotently until the next frame, then reset", async () => {
  const trace = await run([op("cueCode1", 0), op("cueCode1", 31), op("cueCode1", 31),
    op("sequence2", 2, 4), op("cueCode1", 5), op("frame", 8)]);
  equal(trace.frameCueMasks, [0x80000001, 0, 0, 32]);
  equal(trace.completionCueMask, 0);
  equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[0, 0], [31, 0], [31, 0], [5, 3]]);
  equal([trace.cues[0].actionId, trace.cues[0].scriptIndex, trace.cues[0].wordOffset], [1, 0, 1]);
});
await test("cues cross calls and returns without becoming action-scoped flags", async () => {
  const child = script([op("frame", 2), op("cueCode1", 3)], 2);
  const trace = await runTrace(script([op("cueCode1", 1), op("playAction2", 2, 1), op("frame", 4)]),
    [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.frameCueMasks, [2, 8]);
  equal(trace.cues.map(cue => cue.actionId), [1, 2]);
});
await test("cues after the final frame remain completion signals, not retroactive frame flags", async () => {
  const trace = await run([op("frame", 2), op("cueCode1", 19)]);
  equal(trace.frameCueMasks, [0]);
  equal(trace.completionCueMask, 1 << 19);
  equal(trace.cues[0].frameIndex, trace.frameIds.length);
  const empty = await run([op("cueCode1", 4)]);
  equal(empty.frameCueMasks, []);
  equal(empty.completionCueMask, 16);
});
await test("cue operands support literal-bound random values and reject invalid IDs", async () => {
  equal((await run([op("cueCode1", rand(7, 7)), op("frame", 0)])).frameCueMasks, [128]);
  for (const code of [-1, 32]) await rejects(() => run([op("cueCode1", code)]), /Cue code/);
});
await test("unsupported effects in false chance branches still fail preflight", async () => {
  await rejects(() => run([op("startBlockChance1", 0), op("alignBallToPtSetup3", 0, 0, 0), op("endBlock0")]), /Unsupported/);
});

await test("native angles use 256 units and preserve signed half-turn endpoints", () => {
  for (const [input, expected] of [[0, 0], [128, 128], [-128, -128], [129, -127],
    [-129, 127], [256, 0], [-256, 0], [384, 128], [-384, -128],
    [0x7fffffff, -1], [-0x80000000, 0]]) equal(normalizePetzAngle(input), expected);
});
await test("yaw starts at zero and advances once per sequence frame, including reverse sequences", async () => {
  const trace = await run([op("frame", 0), op("setFudgerDrift2", 0, 2), op("sequence2", 5, 3)]);
  equal(trace.frameIds, [0, 5, 4, 3]);
  equal(trace.motionFrames, [{ yaw: 0, step: 0 }, { yaw: 2, step: 2 }, { yaw: 4, step: 2 }, { yaw: 6, step: 2 }]);
  equal(trace.finalMotion, { yaw: 6, channelYaw: 6, drift: 2, mode: "drift", target: 0, aimEnabled: false,
    velocity: 0, rate: 10, acceleration: 10 / 3, damping: .9, braking: 0,
    alignment: { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 } });
});
await test("drift wraps both directions and records the commanded step", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 127), op("sequence2", 0, 2),
    op("setFudgerDrift2", 0, -128), op("sequence2", 3, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [127, -2, 125, -3, 125]);
  equal(trace.motionFrames.map(item => item.step), [127, 127, 127, -128, -128]);
});
await test("drift uses signed 32-bit addition before native normalization", () => {
  const motion = new YawMotion();
  motion.set(0, 0x7fffffff);
  equal(motion.advance(), { yaw: -1, step: 0x7fffffff });
  motion.set(0, -0x80000000);
  equal(motion.advance(), { yaw: -1, step: -0x80000000 });
});
await test("zero drift holds yaw; completion directives do not change earlier frames", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 3), op("cueCode1", 19), op("sequence2", 0, 1),
    op("setFudgerDrift2", 0, 0), op("frame", 2), op("setFudgerDrift2", 0, -5)]);
  equal(trace.motionFrames, [{ yaw: 3, step: 3 }, { yaw: 6, step: 3 }, { yaw: 6, step: 0 }]);
  equal(trace.frameCueMasks, [1 << 19, 0, 0]);
  equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [6, -5, "drift"]);
});
await test("yaw and drift persist across calls, repetitions and parent resumption", async () => {
  const root = script([op("setFudgerDrift2", 0, 2), op("playAction2", 2, 2), op("frame", 9)]);
  const child = script([op("startBlockLoop1", 2), op("frame", 1), op("endBlock0")], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4, 6, 8, 10]);
});
await test("motion randomness is reproducible and skipped branches do not set drift", async () => {
  const body = [op("startBlockChance1", 0), op("setFudgerDrift2", 0, 20), op("endBlock0"),
    op("setFudgerDrift2", 0, rand(2, 5)), op("frame", 1)];
  equal((await run(body)).motionFrames, [{ yaw: 3, step: 3 }]);
  equal((await run(body)).motionFrames, (await run(body)).motionFrames);
});
await test("empty traces expose final drift without advancing yaw; runs are isolated", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 5)]);
  equal(trace.motionFrames, []);
  equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [0, 5, "drift"]);
  equal((await run([op("frame", 0)])).motionFrames, [{ yaw: 0, step: 0 }]);
});
await test("other channels, alignment and invalid motion values are rejected", async () => {
  for (const channel of [-1, 1, 58, 59, 72]) {
    await rejects(() => run([op("setFudgerDrift2", channel, 2)]), /Unsupported Fudger channel/);
  }
  await rejects(() => run([op("alignBallToPtSetup3", 0, 0, 0)]), /Unsupported/);
  for (const value of [NaN, 1.5, 0x80000000, -0x80000001]) {
    await rejects(() => new YawMotion().set(0, value), /signed 32-bit/);
    await rejects(() => normalizePetzAngle(value), /signed 32-bit/);
  }
});

await test("native yaw baseline is idle with aiming disabled and recovered rate defaults", () => {
  equal(new YawMotion().snapshot(), { yaw: 0, channelYaw: 0, drift: 0, mode: "idle", target: 0, aimEnabled: false,
    velocity: 0, rate: 10, acceleration: 10 / 3, damping: .9, braking: 0,
    alignment: { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 } });
});
await test("setting a target selects aim but does not enable it", async () => {
  const trace = await run([op("setFudgerTarget2", 0, 20), op("sequence2", 0, 2)]);
  equal(trace.motionFrames, Array.from({ length: 3 }, () => ({ yaw: 0, step: 0 })));
  equal([trace.finalMotion.mode, trace.finalMotion.target, trace.finalMotion.aimEnabled], ["aim", 20, false]);
});
await test("aim accelerates, brakes and captures its target in both directions", async () => {
  for (const sign of [1, -1]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, sign * 20), op("enableFudgeAim1", 0), op("sequence2", 0, 6)]);
    equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12, 16, 18, 20, 20].map(yaw => yaw * sign));
    equal(trace.motionFrames.map(item => item.step), [2, 4, 6, 4, 2, 2, 0].map(step => step * sign));
    equal(trace.finalMotion.velocity, 0);
  }
});
await test("aim rounds signed halves away from zero before damping velocity", async () => {
  for (const sign of [1, -1]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 400, 2, 50, 0),
      op("setFudgerTarget2", 0, 30 * sign), op("enableFudgeAim1", 0), op("sequence2", 0, 2)]);
    equal(trace.motionFrames.map(item => item.yaw), [2, 5, 9].map(yaw => yaw * sign));
    equal(trace.finalMotion.velocity, 1.75 * sign);
  }
});
await test("native half-turn ties choose positive rotation even for target -128", async () => {
  for (const target of [-128, 128, 384]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, target), op("enableFudgeAim1", 0), op("frame", 0)]);
    equal(trace.motionFrames, [{ yaw: 2, step: 2 }]);
  }
});
await test("wrapped aiming retains native raw-target braking and capture behavior", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 126), op("frame", 0),
    op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0), op("setFudgerTarget2", 0, -126),
    op("enableFudgeAim1", 0), op("sequence2", 1, 6)]);
  equal(trace.motionFrames.map(item => item.yaw), [126, 128, -124, -122, -122, -124, -126]);
  equal(trace.motionFrames.map(item => item.step), [126, 2, 4, 2, 0, -2, -2]);
});
await test("aim disabling freezes velocity; reenabling resumes it without affecting drift", async () => {
  const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("setFudgerTarget2", 0, 20), op("enableFudgeAim1", 0), op("frame", 0),
    op("disableFudgeAim1", 0), op("sequence2", 1, 2), op("enableFudgeAim1", 0), op("frame", 3),
    op("setFudgerDrift2", 0, -3), op("disableFudgeAim1", 0), op("frame", 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 2, 2, 6, 3]);
  equal(trace.finalMotion.velocity, 4);
});
await test("rate and enable commands do not switch idle or drift to aim", async () => {
  const trace = await run([op("enableFudgeAim1", 0), op("setFudgerRate2", 0, 200),
    op("frame", 0), op("setFudgerDrift2", 0, 3), op("setFudgerRate2", 0, 1000), op("frame", 1)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 3]);
  equal(trace.finalMotion.mode, "drift");
});
await test("rate changes scale hundredths, clamp acceleration to one and preserve velocity", () => {
  const motion = new YawMotion();
  motion.setTarget(0, 40); motion.enableAim(0, true); motion.advance();
  const velocity = motion.velocity;
  motion.setRate(0, 50);
  equal([motion.rate, motion.acceleration, motion.velocity], [.5, 1, velocity]);
});
await test("zero rate clamps movement but permits native near-target capture", async () => {
  const trace = await run([op("setFudgerRate2", 0, 0), op("enableFudgeAim1", 0),
    op("setFudgerTarget2", 0, 20), op("frame", 0), op("setFudgerTarget2", 0, 1), op("frame", 1)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 1]);
});
await test("defaults retain negative optional fields and reset restores stored rates only", () => {
  const motion = new YawMotion();
  motion.setDefaults(0, 800, 4, 50, 2);
  motion.setDefaults(0, 400, -1, -1, -1);
  equal([motion.rate, motion.acceleration, motion.damping, motion.braking], [4, 1, .5, 2]);
  motion.setRate(0, 1600); motion.setTarget(0, 40); motion.enableAim(0, true); motion.advance();
  const { yaw, velocity } = motion.snapshot();
  motion.reset(0);
  equal([motion.rate, motion.acceleration, motion.damping, motion.braking], [4, 1, .5, 2]);
  equal([motion.mode, motion.yaw, motion.velocity, motion.aimEnabled, motion.target], ["idle", yaw, velocity, true, 40]);
  equal(motion.advance(), { yaw, step: 0 });
});
await test("braking parameter divides predicted stopping distance", async () => {
  const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 1),
    op("setFudgerTarget2", 0, 20), op("enableFudgeAim1", 0), op("sequence2", 0, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12, 20, 26]);
});
await test("called scripts inherit aim settings and completion targets do not rewrite frames", async () => {
  const root = script([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, 20), op("playAction2", 2, 2),
    op("frame", 9), op("setFudgerTarget2", 0, -20)]);
  const child = script([op("frame", 0)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12]);
  equal([trace.finalMotion.yaw, trace.finalMotion.target], [12, -20]);
});
await test("random motion operands follow source order and are evaluated only on selected paths", async () => {
  const trace = await run([op("startBlockChance1", 0), op("setFudgerTarget2", 0, rand(-20, 20)),
    op("endBlock0"), op("setFudgeAimDefaults5", rand(0, 0), rand(400, 500), rand(2, 4), rand(50, 100), rand(0, 2)),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, rand(10, 30)), op("cueCode1", 19), op("sequence2", 0, 1)]);
  equal([trace.finalMotion.rate, trace.finalMotion.acceleration, trace.finalMotion.damping,
    trace.finalMotion.braking, trace.finalMotion.target], [4.5, 1.125, .52, 1, 26]);
  equal(trace.motionFrames.map(item => item.yaw), [1, 3]);
  equal(trace.frameCueMasks, [1 << 19, 0]);
});
await test("automatic transitions share the yaw controller with their destination action", async () => {
  const actions = [action(1, 1, 2), action(2, 2, 3, false)];
  const bridge = stateScript([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("setFudgerTarget2", 0, 20), op("frame", 0)], actions[0]);
  const root = stateScript([op("enableFudgeAim1", 0), op("frame", 1)], actions[1]);
  const trace = await runTrace(root, actions, async () => bridge, 1,
    { model: stateModel(actions), initialState: 1 });
  equal(trace.motionFrames, [{ yaw: 0, step: 0 }, { yaw: 2, step: 2 }]);
  equal([trace.finalState, trace.transitionCount, trace.finalMotion.target], [3, 1, 20]);
});
await test("unsupported channel expressions are blocked even inside skipped branches", async () => {
  for (const channel of [1, 59, rand(0, 1)]) {
    await rejects(() => run([op("startBlockChance1", 0), op("setFudgerTarget2", channel, 20), op("endBlock0")]), /Unsupported Fudger channel/);
  }
});
await test("invalid and unverified aim parameters fail explicitly", async () => {
  for (const args of [[0, -1, 3, 90, 0], [0, 1000, 0, 90, 0], [0, 1000, 3, 101, 0],
    [0, 1000, 3, 90, 0x7fffffff]]) {
    await rejects(() => run([op("setFudgeAimDefaults5", ...args)]), /Unsupported aim defaults/);
  }
  await rejects(() => run([op("setFudgerRate2", 0, -1)]), /Negative aim rates/);
  await rejects(() => run([op("setFudgerNow2", 0, 10)]), /Unsupported/);
});
await test("aim stopping prediction shares the VM work budget", async () => {
  await rejects(() => run([op("setFudgeAimDefaults5", 0, 0x7fffffff, 0x7fffffff, 100, 0x7ffffffe),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, 128),
    op("sequence2", 0, TRACE_LIMITS.frames - 1)]), /Instruction budget exceeded/);
});

await test("alignment go without a pending request is an explicit no-op", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 2), op("alignBallToPtGo0"),
    op("rand2", 10, 20), op("alignBallToPtStop0"), op("frame", 0)]);
  equal(trace.frameIds, [12, 0]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4]);
  equal(trace.alignmentRequest, { armed: false, queued: false });
  assert(trace.events.some(event => event.includes("no pending setup")), "Missing no-setup explanation");
});
await test("timed alignment starts after the triggering frame and ends at the counted boundary", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"),
    op("sequence2", 0, 4), op("alignBallToPtStop0"), op("frame", 5)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 2, 4, 6, 8, 8]);
  equal(trace.finalMotion.mode, "idle");
  equal(trace.finalMotion.aimEnabled, false);
  equal(trace.finalMotion.alignment, { target: 8, pending: false, remaining: 0, increment: 2, accumulated: 8 });
});
await test("fractional alignment truncates cumulative changes in both directions", async () => {
  for (const sign of [-1, 1]) {
    const trace = await run([op("alignFudgeBallToPtSetup2", 0, sign * 10), op("alignBallToPtGo0"),
      op("sequence2", 0, 4)]);
    equal(trace.motionFrames.map(item => item.yaw), [0, 2, 5, 7, 10].map(yaw => yaw * sign));
    equal(trace.motionFrames.map(item => item.step), [0, 2, 3, 2, 3].map(step => step * sign));
  }
});
await test("alignment uses the post-frame heading rather than the heading at the go command", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 2), op("alignFudgeBallToPtSetup2", 0, 10),
    op("alignBallToPtGo0"), op("sequence2", 0, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4, 6, 8, 10]);
});
await test("alignment wraps by shortest direction with positive half-turn ties", () => {
  const motion = new YawMotion();
  motion.set(0, 126); motion.advance(); motion.setupAlignment(0, -126); motion.beginAlignment(2);
  equal([motion.advance(), motion.advance()], [{ yaw: 128, step: 2 }, { yaw: -126, step: 2 }]);
  for (const target of [-128, 128]) {
    const half = new YawMotion();
    half.setupAlignment(0, target); half.beginAlignment(2);
    equal([half.advance().yaw, half.advance().yaw], [64, 128]);
  }
});
await test("setup does not change mode; zero following frames retain the channel setup", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 3), op("alignFudgeBallToPtSetup2", 0, 20),
    op("frame", 0), op("alignBallToPtGo0"), op("frame", 1), op("alignBallToPtStop0")]);
  equal(trace.motionFrames.map(item => item.yaw), [3, 6]);
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.pending], ["drift", true]);
  equal(trace.alignmentRequest, { armed: false, queued: false });
});
await test("alignment commands without frames report pending state without inventing a pose", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 20), op("alignBallToPtGo0")]);
  equal(trace.motionFrames, []);
  equal(trace.alignmentRequest, { armed: false, queued: true });
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.pending], ["idle", true]);
});
await test("lookahead counts prepared sequence frames but does not expand loops or execute branches", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 12), op("alignBallToPtGo0"), op("frame", 0),
    op("startBlockLoop1", 2), op("sequence2", 1, 2), op("endBlock0"),
    op("startBlockChance1", 0), op("frame", 3), op("endBlock0"), op("alignBallToPtStop0")]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 4, 8, 12, 12]);
  assert(trace.events.some(event => event.includes("3 following frames")), "Lookahead used runtime rather than lexical frame count");
});
await test("stop is a counting delimiter, not immediate cancellation of an active alignment", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"), op("frame", 0),
    op("startBlockChance1", 0), op("sequence2", 1, 4), op("endBlock0"),
    op("alignBallToPtStop0"), op("frame", 5)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 2]);
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.remaining], ["align", 3]);
});
await test("lookahead consumes random frame draws but not random command operands", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"), op("frame", 0),
    op("rand2", 10, 20), op("setFudgerRate2", 0, rand(100, 200)), op("alignBallToPtStop0")]);
  equal(trace.frameIds, [0, 14]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 8]);
  equal(trace.finalMotion.rate, 1.5);
});
await test("alignment setup crosses calls and lookahead stays in the current script", async () => {
  const root = script([op("alignFudgeBallToPtSetup2", 0, 8), op("playAction2", 2, 1), op("frame", 9)]);
  const child = script([op("alignBallToPtGo0"), op("sequence2", 0, 2)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [0, 4, 8, 8]);
  equal(trace.finalMotion.alignment.remaining, 0);
});
await test("lookahead skips call operands while child frames still advance an active alignment", async () => {
  const root = script([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"),
    op("frame", 0), op("playAction2", 2, 1), op("frame", 9)]);
  const child = script([op("sequence2", 1, 2)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [0, 8, 8, 8]);
  assert(trace.events.some(event => event.includes("1 following frames")), "Lookahead expanded a child call");
});
await test("reenabling aim does not override alignment and later targets can switch it to aim", () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 8); motion.beginAlignment(4); motion.enableAim(0, true);
  equal(motion.advance(), { yaw: 2, step: 2 });
  motion.setTarget(0, 20);
  equal(motion.mode, "aim");
  equal(motion.advance(), { yaw: 5, step: 3 });
});
await test("alignment snapshots are detached and invalid channels/targets are rejected", async () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 8); motion.beginAlignment(4);
  const snapshot = motion.snapshot();
  motion.advance();
  equal(snapshot.alignment.remaining, 4);
  for (const target of [-129, 129, 1.5]) {
    await rejects(() => run([op("alignFudgeBallToPtSetup2", 0, target)]), /Alignment targets|Unsupported operand/);
  }
  await rejects(() => run([op("alignFudgeBallToPtSetup2", 1, 8)]), /Unsupported Fudger channel/);
  await rejects(() => run([op("alignBallToPtSetup3", 0, 20, 30)]), /Unsupported alignBallToPtSetup3/);
});
await test("lookahead shares the work budget even when counted future frames are skipped", async () => {
  await rejects(() => run([op("startBlockLoop1", 10), op("alignFudgeBallToPtSetup2", 0, 128),
    op("alignBallToPtGo0"), op("frame", 0), op("startBlockChance1", 0),
    op("sequence2", 1, 4090), op("endBlock0"), op("endBlock0")]), /Instruction budget exceeded/);
});

const glueInfo = (frameIds, headings = [0, 0]) =>
  ({ frameIds, frameHeadings: headings, baseBallCount: 67, defaultGlueBall: 50 });
const runGlue = (body, resolver = async ids => glueInfo(ids)) =>
  runTrace(script(body), [], noCalls, 1, null, resolver);

await test("shared script loader caches calls and glue pairs and honors the saved default anchor", async () => {
  const original = globalThis.fetch;
  const calls = [];
  const root = script([op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1),
    op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1)]);
  try {
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      const result = options ? glueInfo(JSON.parse(options.body).frameIds) : script([op("frame", 1)], 2);
      return new Response(JSON.stringify(result));
    };
    const options = { breedId: "cat-test", source: "species:CAT", defaultGlueBall: 7 };
    const trace = await traceAction(root, [{ id: 2, scriptCount: 1 }], options);
    equal(trace.frameIds, [0, 1, 0, 1]);
    equal(trace.frameGlueBalls, [null, 7, null, 7]);
    equal(calls.length, 2);
    assert(calls.some(call => call.url === "/api/scripts/cat-test?source=species%3ACAT&action=2&script=0"),
      "Wrong source or variant");
    equal(JSON.parse(calls.find(call => call.options).options.body), { frameIds: [0, 1] });
    const stock = await traceAction(root, [{ id: 2, scriptCount: 1 }], { ...options, defaultGlueBall: undefined });
    equal(stock.frameGlueBalls, [null, 50, null, 50]);
    globalThis.fetch = async () => new Response('{"error":"Fixture script unavailable"}', { status: 422 });
    await rejects(() => traceAction(root, [{ id: 2, scriptCount: 1 }], options), /Fixture script unavailable/);
  } finally { globalThis.fetch = original; }
});

await test("glue affects only the next emitted frame, retaining cues and completion requests", async () => {
  const pairs = [];
  const trace = await runGlue([op("sequence2", 10, 12), op("glueScripts0"), op("cueCode1", 22),
    op("sequence2", 20, 22), op("glueScriptsBall1", 6)], async ids => {
    pairs.push(ids); return glueInfo(ids);
  });
  equal(pairs, [[12, 20]]);
  equal(trace.frameGlueBalls, [null, null, null, 50, null, null]);
  equal(trace.frameCueMasks, [0, 0, 0, 1 << 22, 0, 0]);
  equal(trace.completionGlue, 6);
  equal(trace.motionFrames.map(frame => frame.yaw), [0, 0, 0, 0, 0, 0]);
});
await test("last glue wins and invalid explicit indices select the base default", async () => {
  for (const index of [-1, 0, 6, 66, 67, 0x7fffffff]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("glueScriptsBall1", rand(index, index)), op("frame", 1)]);
    equal(trace.frameGlueBalls, [null, index >= 0 && index < 67 ? index : 50]);
  }
});
await test("glue correction threshold excludes both -6 and +6", async () => {
  for (const difference of [-7, -6, 0, 6, 7]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => glueInfo(ids, [0, difference]));
    equal(trace.motionFrames[1].yaw, Math.abs(difference) > 6 ? difference : 0);
    equal(trace.finalMotion.channelYaw, 0);
  }
});
await test("glue compares raw headings across wrap but interpolates the short correction", async () => {
  const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
    async ids => glueInfo(ids, [127, -127]));
  equal(trace.motionFrames[1], { yaw: 2, step: 2 });
});
await test("glue physical correction preserves native signed half-turn endpoints", () => {
  const motion = new YawMotion();
  motion.set(0, 128); motion.advance();
  equal(motion.correctFrameHeading(-256), 0);
  equal([motion.yaw, motion.channelYaw], [-128, 128]);
});
await test("invalid raw frame headings suppress rotation without suppressing anchoring", async () => {
  for (const headings of [[null, 64], [64, null], [null, null]]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => glueInfo(ids, headings));
    equal(trace.frameGlueBalls, [null, 50]);
    equal(trace.motionFrames[1], { yaw: 0, step: 0 });
  }
});
await test("glue correction follows motion but timed setup reads the pre-glue channel", async () => {
  const trace = await runGlue([op("frame", 0), op("setFudgerDrift2", 0, 2),
    op("alignFudgeBallToPtSetup2", 0, 10), op("alignBallToPtGo0"), op("glueScripts0"),
    op("sequence2", 1, 5)], async ids => glueInfo(ids, [0, 64]));
  equal(trace.motionFrames.map(frame => frame.yaw), [0, 66, 68, 70, 72, 74]);
  equal(trace.finalMotion.alignment.increment, 2);
});
await test("next drift update consumes glue-corrected physical heading", async () => {
  const trace = await runGlue([op("setFudgerDrift2", 0, 2), op("frame", 0),
    op("glueScripts0"), op("sequence2", 1, 2)], async ids => glueInfo(ids, [0, 64]));
  equal(trace.motionFrames.map(frame => frame.yaw), [2, 68, 70]);
  equal(trace.finalMotion.channelYaw, 70);
});
await test("glue crosses call and return boundaries", async () => {
  const root = script([op("frame", 0), op("glueScriptsBall1", 6), op("playAction2", 2, 1), op("frame", 2)]);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }],
    async () => script([op("frame", 1), op("glueScripts0")], 2), 1, null, async ids => glueInfo(ids));
  equal(trace.frameGlueBalls, [null, 6, 50]);
});
await test("glue follows actual loops and skips rather than lexical frames", async () => {
  const pairs = [];
  const trace = await runGlue([op("frame", 0), op("startBlockLoop1", 2), op("glueScripts0"),
    op("startBlockChance1", 0), op("frame", 9), op("endBlock0"),
    op("sequence2", 1, 2), op("endBlock0")], async ids => { pairs.push(ids); return glueInfo(ids); });
  equal(pairs, [[0, 1], [2, 1]]);
  equal(trace.frameGlueBalls, [null, 50, null, 50, null]);
});
await test("initial-pose absence and missing metadata fail without partial playback", async () => {
  await rejects(() => runGlue([op("glueScripts0"), op("frame", 0)]), /preceding emitted pose/);
  await rejects(() => run([op("frame", 0), op("glueScripts0"), op("frame", 1)]), /frame-metadata resolver/);
  await rejects(() => runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
    async () => { throw new Error("Metadata unavailable"); }), /Metadata unavailable/);
});
await test("malformed or mismatched glue metadata is rejected", async () => {
  for (const change of [{ frameIds: [1, 0] }, { frameHeadings: [0, 129] },
    { frameHeadings: [NaN, 0] }, { frameHeadings: [0] }, { baseBallCount: 0 },
    { defaultGlueBall: 67 }, { defaultGlueBall: -1 }]) {
    await rejects(() => runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => ({ ...glueInfo(ids), ...change })), /Invalid or mismatched/);
  }
});
await test("unconsumed glue never invents a final pose or resolves geometry", async () => {
  const trace = await runGlue([op("glueScripts0")], noCalls);
  equal(trace.frameGlueBalls, []);
  equal(trace.completionGlue, -1);
});
await test("head-tracking and predictive positioning remain blocked with glue", async () => {
  await rejects(() => runGlue([op("lookAtUser0"), op("glueScripts0")]), /Unsupported lookAtUser0/);
  await rejects(() => runGlue([op("alignBallToPtSetup3", 0, 0, 0), op("glueScripts0")]), /Unsupported alignBallToPtSetup3/);
});

await test("sound play selects one candidate, not all operands", async () => {
  const trace = await run([op("soundPlay5", -1, 10, -1, 20, 30), op("frame", 0)]);
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[10, 0]]);
  equal((await run([op("soundPlay3", 10, 20, 30)], 1500)).sounds.map(event => event.id), [30]);
});
await test("single-candidate sounds still consume the native choice draw", async () => {
  equal((await run([op("soundPlay1", 7), rand(0, 99)])).frameIds, [36]);
  equal((await run([op("soundPlay2", -1, -2), rand(0, 99)])).frameIds, [23]);
});
await test("sound operands resolve before candidate selection", async () => {
  const trace = await run([op("soundPlay2", rand(9, 9), -1), op("frame", 0)]);
  equal(trace.sounds.map(event => event.id), [9]);
});
await test("sound boundaries preserve command order and completion requests", async () => {
  const trace = await run([op("soundPlay1", 1), op("cueCode1", 22), op("sequence2", 0, 2),
    op("soundPlay2", 2, 2), op("soundPlay1", 3)]);
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[1, 0], [2, 3], [3, 3]]);
  equal(trace.frameCueMasks, [1 << 22, 0, 0]);
  equal(trace.completionCueMask, 0);
});
await test("sound events follow calls, returns, repetitions and skipped blocks", async () => {
  const trace = await runTrace(script([op("soundPlay1", 1), op("playAction2", 2, 2), op("soundPlay1", 3)]),
    [{ id: 2, scriptCount: 1 }], async () => script([op("startBlockChance1", 0),
      op("soundPlay1", 99), op("endBlock0"), op("soundPlay1", 2), op("frame", 0)], 2));
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[1, 0], [2, 0], [2, 1], [3, 2]]);
});
await test("sound event budget is exact and prevents sound-only infinite loops", async () => {
  equal((await run([op("startBlockLoop1", 256), op("soundPlay1", 1), op("endBlock0")])).sounds.length, 256);
  await rejects(() => run([op("startBlockLoop1", 999), op("soundPlay1", 1), op("endBlock0")]), /Sound event budget/);
});
await test("unimplemented sound controls remain explicit failures", async () => {
  for (const instruction of [op("soundStop0"), op("soundQueue1", 1), op("soundSetPitch1", 20)]) {
    await rejects(() => run([op("startBlockLoop1", 0), instruction, op("endBlock0")]), /Unsupported/);
  }
});

function soundFixture(id) {
  const data = new ArrayBuffer(50), bytes = new Uint8Array(data), view = new DataView(data);
  for (const [offset, text] of [[0, "RIFF"], [8, "WAVEfmt "], [36, "data"]]) {
    bytes.set(new TextEncoder().encode(text), offset);
  }
  for (const [offset, value] of [[4, 42], [16, 16], [24, 22050], [28, 44100], [40, 6]]) view.setUint32(offset, value, true);
  for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16], [44, id], [46, 0], [48, 0]]) view.setInt16(offset, value, true);
  return { metadata: { id, sampleCount: 3, sampleRate: 22050, channels: 1 }, data };
}
function soundContext() {
  const starts = [], sources = [];
  return { starts, sources, destination: {},
    createBufferSource() {
      const source = { connect() {}, disconnect() { this.disconnected = true; },
        start() { starts.push(Math.round(this.buffer.getChannelData(0)[0] * 32768)); },
        stop() { this.stopped = true; } };
      sources.push(source);
      return source;
    } };
}
await test("PCM preview preserves source sample rate and dispatches each boundary once", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  const calls = [];
  await preview.prepare([{ id: 3, frameIndex: 0 }, { id: 3, frameIndex: 2 }, { id: 9, frameIndex: 3 }],
    async id => { calls.push(id); return soundFixture(id); });
  equal(calls, [3, 9]);
  preview.advance(0); preview.advance(0); preview.advance(1);
  equal(context.starts, [3]);
  preview.advance(2); preview.advance(3);
  equal(context.starts, [3, 3, 9]);
  equal(preview.buffers.get(3).sampleRate, 22050);
  context.sources[0].onended();
  equal(preview.active.size, 2);
  preview.stop();
  assert(context.sources.every(source => source.disconnected), "Audio nodes were not disconnected");
});
await test("stopping a preview cancels voices and prevents scrub-triggered replay", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  await preview.prepare([{ id: 1, frameIndex: 0 }, { id: 2, frameIndex: 3 }], async id => soundFixture(id));
  preview.advance(0); preview.stop(); preview.advance(3);
  equal(context.starts, [1]);
  assert(context.sources[0].stopped, "Playing voice was not stopped");
});
await test("audio preparation failures never start partial playback", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0 }], async () => soundFixture(2)), /metadata/);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0 }], async () => { throw new Error("Missing clip"); }), /Missing clip/);
  await rejects(() => preview.prepare(Array.from({ length: 33 }, (_, id) => ({ id, frameIndex: 0 })), noCalls), /32 distinct/);
  equal(context.starts, []);
});
await test("simultaneous sound voices are bounded", async () => {
  const { SoundPreview } = await import("/audio.js");
  const preview = new SoundPreview(soundContext());
  await preview.prepare(Array.from({ length: 33 }, () => ({ id: 1, frameIndex: 0 })), async id => soundFixture(id));
  await rejects(async () => preview.advance(0), /32 simultaneous/);
  preview.stop();
  equal(preview.active.size, 0);
});

await test("shared sound resolver preserves metadata and rejects both request failure stages", async () => {
  const { resolveSound } = await import("/audio.js");
  const original = globalThis.fetch;
  const calls = [], fixture = soundFixture(3);
  try {
    globalThis.fetch = async url => {
      calls.push(url);
      return url.startsWith("/api/sounds/")
        ? new Response(JSON.stringify({ ...fixture.metadata, url: "/fixture.wav" }))
        : new Response(fixture.data);
    };
    const result = await resolveSound("cat-test", 3);
    equal(calls, ["/api/sounds/cat-test?id=3", "/fixture.wav"]);
    equal([...new Uint8Array(result.data)], [...new Uint8Array(fixture.data)]);
    equal(result.metadata.id, 3);
    globalThis.fetch = async () => new Response('{"error":"Missing native sound"}', { status: 422 });
    await rejects(() => resolveSound("cat-test", 3), /Missing native sound/);
    globalThis.fetch = async url => url.startsWith("/api/sounds/")
      ? new Response('{"url":"/fixture.wav"}') : new Response('{"error":"Missing WAV"}', { status: 404 });
    await rejects(() => resolveSound("cat-test", 3), /Missing WAV/);
  } finally { globalThis.fetch = original; }
});
await test("audio activation reports blocked and rejected resume and always clears its timeout", async () => {
  const { resumeSoundContext } = await import("/audio.js");
  let called = 0;
  await resumeSoundContext({ state: "running", resume() { called++; return Promise.resolve(); } });
  equal(called, 1);
  await rejects(() => resumeSoundContext({ state: "suspended", resume: async () => {} }), /blocked/);
  await rejects(() => resumeSoundContext({ resume: async () => { throw new Error("Resume rejected"); } }), /Resume rejected/);
  const originalSet = globalThis.setTimeout, originalClear = globalThis.clearTimeout;
  let delay, cleared;
  try {
    globalThis.setTimeout = (work, milliseconds) => { delay = milliseconds; queueMicrotask(work); return 42; };
    globalThis.clearTimeout = id => { cleared = id; };
    await rejects(() => resumeSoundContext({ resume: () => new Promise(() => {}) }), /did not start/);
    equal([delay, cleared], [5000, 42]);
  } finally {
    globalThis.setTimeout = originalSet;
    globalThis.clearTimeout = originalClear;
  }
});
await test("a voice which fails to start is disconnected before the error escapes", async () => {
  const { SoundPreview } = await import("/audio.js");
  const context = soundContext(), create = context.createBufferSource.bind(context);
  context.createBufferSource = () => {
    const source = create();
    source.start = () => { throw new Error("Source start rejected"); };
    return source;
  };
  const preview = new SoundPreview(context);
  await preview.prepare([{ id: 1, frameIndex: 0 }], async id => soundFixture(id));
  await rejects(() => preview.advance(0), /Source start rejected/);
  assert(context.sources[0].disconnected && context.sources[0].onended === null, "Failed source leaked");
  equal(preview.active.size, 0);
});

if (new URLSearchParams(location.search).get("installed") === "1") {
  async function read(url, options) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
    return result;
  }
  await test("installed CatMoment actions preserve native mappings and explicit callback/look requirements", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const base=`/api/scripts/${breed.id}?source=species:CAT`,summary=await read(base);
    const resolve=(id,variant)=>read(`${base}&action=${id}&script=${variant}`);
    for(const [unified,frames] of [[1,21],[2,33]]) {
      const trace=await runTrace(await resolve(idleActionForSpecies("cat",unified),0),summary.actions,resolve,1);
      equal(trace.frameIds.length,frames);
      equal(trace.cues,[]);
    }
    await rejects(async()=>runTrace(await resolve(idleActionForSpecies("cat",27),0),summary.actions,resolve,1),
      /Action 13, variant 0: Callback block.*explicit runtime callback resolver/);
    for(const shellField30 of [0,1]) {
      const seen=[];
      const trace=await traceAction(await resolve(13,0),summary.actions,{
        breedId:breed.id,source:"species:CAT",
        resolveCallback:(type,parameter)=>{
          seen.push([type,parameter]);
          return evaluatePetScriptCallback(type,parameter,{shellField30},unexpectedSample);
        },
      });
      equal(seen,[[2,1]]);
      equal(trace.frameIds,Array.from({length:29},(_,i)=>8810+i));
      equal(trace.calls,shellField30===0?1:2);
      equal(trace.events.some(event=>event.startsWith("Enter action 1348,")),shellField30!==0);
    }
    await rejects(async()=>runTrace(await resolve(idleActionForSpecies("cat",389),0),summary.actions,resolve,1),
      /Action 816, variant 0: Unsupported lookFoward0/);
  });
  await test("installed CatMoment frame actions execute incrementally with completion on their actual last frame", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    for(const [id,first,last] of [[210,0,20],[146,10564,10596]]) {
      const action=await read(`/api/secondary-sequence-action/${breed.id}?source=species:CAT&action=${id}`);
      const prepared=prepareNativePrimaryProgram(action.sequenceVariants[0]);
      equal(prepared.selector,null);
      let state={words:prepared.words,cursor:0,ballState:new Uint8Array(0x134),
        channels:Array(59).fill(null),slots:[],selector:null,look:null,scriptFrameCount:0};
      new DataView(state.ballState.buffer).setInt32(0,-1,true);
      const frames=[];
      for(let frame=first;frame<=last;frame++) {
        const next=stepNativePrimaryCommands(state,null,unexpectedSample);
        frames.push(next.frameId);
        equal([next.complete,next.state.cursor,next.state.scriptFrameCount],[frame===last,frame-first+1,frame-first+1]);
        equal(new DataView(next.state.ballState.buffer).getInt32(0,true),frame);
        state=next.state;
      }
      equal(frames,Array.from({length:last-first+1},(_,i)=>first+i));
      const exhausted=stepNativePrimaryCommands(state,null,unexpectedSample);
      equal([exhausted.frameId,exhausted.complete,exhausted.state.scriptFrameCount],[null,true,frames.length+1]);
      equal(new DataView(exhausted.state.ballState.buffer).getInt32(0,true),last);
    }
  });
  await test("installed CAT 13 executes both native callback paths including its actual child call and return", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const base=`/api/scripts/${breed.id}?source=species:CAT`,summary=await read(base);
    equal([13,1348].map(id=>summary.actions.find(action=>action.id===id).scriptCount),[1,3]);
    const details=await Promise.all([[13,0],[1348,0],[1348,1],[1348,2]]
      .map(([id,variant])=>read(`${base}&action=${id}&script=${variant}`)));
    const actions=[13,1348].map(id=>{
      const variants=details.filter(detail=>detail.action.id===id);
      return {id,metadata:variants[0].action.metadata,scriptVariants:variants.map(detail=>
        detail.script.instructions.flatMap(instruction=>{
          assert(instruction.arguments.every(Number.isInteger),"Fixture requires literal original operands");
          return [instruction.opcode,...instruction.arguments];
        }))};
    });
    for(const dispatch of [false,true]) for(const shellField30 of [0,1]) {
      const prepared=prepareNativeStoredAction(13,{summary,actions,plannedState:116,transitionSuppressed:false,
        selector:{cursor:0,values:Array(150).fill(0)}});
      const channels=dispatch?Array.from({length:59},()=>({fudgeMode:0,mode:"idle",forceTarget:false,
        value:0,previousValue:-77,target:0,min:-0x80000000,max:0x7fffffff,velocity:0,
        rate:20,acceleration:10,damping:.9,braking:0,aimEnabled:true})):Array(59).fill(null);
      channels[0]={...channels[0],aimEnabled:true,value:9,velocity:2,target:42};
      let state={words:prepared.words,cursor:0,selector:prepared.selector,ballState:new Uint8Array(0x134),
        channels,slots:[],look:null,swing:null,scriptFrameCount:777,callStack:[],
        blockState:{stack:[],previousResults:Array(10).fill(0)},
        actionState:{currentAction:-1,liveState:116,plannedState:prepared.plannedState,callDepth:0,
          queueCapacity:6,transitionSuppressed:prepared.transitionSuppressed,field1d8:0,flag3014:true,
          field304c:77,flag3388:false,flag3389:false,field32ec:0,alignmentPending:false}};
      const callbacks=[],events=[],frames=[];
      const input={actionBoundary:{summary,actions,partner:null},resolveCallback:(type,parameter)=>{
        callbacks.push([type,parameter]);
        return evaluatePetScriptCallback(type,parameter,{shellField30},unexpectedSample);
      }};
      if(dispatch) {
        const view=new DataView(state.ballState.buffer);
        view.setInt32(0xa0,-1,true);view.setInt32(0x3c,130,true);view.setInt32(0x14,100,true);
        state.actionState.field304c=-1;
        state.positionalAlignment={active:false};
        state.groups={state:createNativeDepthOrderState(1,1),geometry:{offsets:[],diameters:[],addedActivity:[]}};
        state.geometry={drawRect:{left:100,top:100,right:120,bottom:120},references:{records:[],resource:0},
          reference:{ballState:new Uint8Array(state.ballState),references:{records:[],resource:0}},
          referenceSaved:false,referenceChanged:false};
        state.actorGeometry={drawRect:{...state.geometry.drawRect},
          auxiliaryRect:{left:0,top:0,right:0,bottom:0},
          field137:false,field13c:false,field3665:true,field3bcc:false};
        input.geometry={cache:new NativeFrameBoundsCache(),baseBallCount:1,defaultGlueBall:0,frameHeading:()=>0,
          computeGeometry:()=>({bounds:{left:0,top:0,right:20,bottom:20},points:[[0,0,0]]})};
        input.fudgers={field2d5c:0,scales:{balls:130,points:100},groupDefinitions:[],headBalls:[]};
        input.glueBall=-1;
        input.sceneConstraints={scene:{bounds:{left:0,top:0,right:1000,bottom:1000},groundEligible:false}};
        input.contacts={contactPredicate64:true};
        input.publication={owner:{kind:"area"},
          scene:{matchesActor:false,bounds:{left:0,top:0,right:1000,bottom:1000}}};
      }
      const advance=dispatch?stepNativePrimaryUpdate:stepNativePrimaryCommands;
      const checkFrame=result=>{
        equal(result.events.filter(event=>event.kind==="fudger").map(event=>event.channel),
          [0,1,2,17,18,14,15,16,3,4,5,9,8,7,6,10,11,31,58,19,20]);
        equal(result.state.channels[0].value,0);
        equal(result.events.filter(event=>event.kind==="translation-fudger").map(event=>[event.kind,event.channel,event.value]),
          [["translation-fudger",13,0],["translation-fudger",12,0]]);
        equal(result.state.previousHoldPoint,{x:110,y:110});
        equal(result.events.filter(event=>event.kind==="scene-contact"),[]);
        const publication=result.events.findIndex(event=>event.kind==="actor-rectangle");
        equal(result.events.slice(publication).map(event=>event.kind),
          ["actor-rectangle","actor-invalidation","actor-bounds",...(result.complete?["completion-tail"]:[])]);
        equal(result.state.actorGeometry.drawRect,result.state.geometry.drawRect);
        equal([result.state.actorGeometry.field137,result.state.actorGeometry.field13c,
          result.state.actorGeometry.field3bcc],[true,true,true]);
        if(result.complete) equal([result.state.words,result.state.cursor],[[0x40000003],0]);
      };
      let maxDepth=0;
      for(let index=0;index<29;index++) {
        const step=advance(state,input,unexpectedSample);
        frames.push(step.frameId);events.push(...step.events);
        equal([step.frameId,step.complete,step.state.scriptFrameCount],[8810+index,false,index+1]);
        maxDepth=Math.max(maxDepth,step.state.callStack.length);
        if(dispatch) checkFrame(step);
        state=step.state;
        if(dispatch) equal([state.geometry.bodyAlignment,state.geometry.drawRect.left,state.geometry.drawRect.top],[64,100,100]);
      }
      const done=advance(state,input,unexpectedSample);
      if(dispatch) checkFrame(done);
      events.push(...done.events);
      equal(frames,Array.from({length:29},(_,index)=>8810+index));
      equal(callbacks,[[2,1]]);
      equal([done.frameId,done.complete,done.state.scriptFrameCount],[null,true,30]);
      equal([done.state.callStack.length,done.state.actionState.callDepth,done.state.actionState.currentAction,
        done.state.actionState.liveState,done.state.actionState.plannedState],[0,0,-1,116,116]);
      equal([done.state.selector.cursor,maxDepth],[shellField30===0?1:2,shellField30===0?0:1]);
      equal(events.filter(event=>event.kind==="action-start").map(event=>event.actionId),
        shellField30===0?[13]:[13,1348]);
      equal(events.filter(event=>event.kind==="call-return").length,shellField30===0?0:1);
      equal(done.state.blockState.stack,[]);
      if(dispatch) {
        const repeated=prepareNativeStoredAction(13,{summary,actions,plannedState:done.state.actionState.plannedState,
          transitionSuppressed:done.state.actionState.transitionSuppressed,selector:done.state.selector});
        const next=advance({...done.state,words:repeated.words,cursor:0,selector:repeated.selector},input,unexpectedSample);
        equal([next.frameId,next.state.scriptFrameCount,next.state.actionState.alignmentPending],[8811,1,false]);
        equal(next.events.filter(event=>event.kind==="alignment-frame").map(event=>event.frameId),[8810]);
        equal(new DataView(next.state.geometry.reference.ballState.buffer).getInt32(0,true),8810);
        checkFrame(next);
        equal(next.state.geometry.bodyAlignment,64);
        // Alignment and looping are harness-supplied; CAT 13 supplies the verified frame window.
        let aligned={...done.state,words:[0x40000004,-11,120,120,0x40000005,frames[0],
          0x40000055,2,...frames.slice(1,3),0x40000011,0x40000006],
          cursor:0,actionState:{...done.state.actionState,alignmentPending:false},
          channels:done.state.channels.map(channel=>({...channel,alignment:{pending:false}}))};
        const predicted=advance(aligned,input,unexpectedSample);
        equal(predicted.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(1,3));
        equal(predicted.state.positionalAlignment.increment,[5,5]);
        equal(predicted.state.blockState.stack,[]);
        aligned=advance(predicted.state,input,unexpectedSample).state;
        aligned=advance(aligned,input,unexpectedSample).state;
        equal(aligned.actorGeometry.drawRect,{left:110,top:110,right:130,bottom:130});
        equal(aligned.positionalAlignment.active,false);
        equal(aligned.blockState.stack[0].remaining,2);
        const root={...done.state,words:[0x40000027,13,1,frames[0],frames[1],0x40000006],cursor:0,
          actionState:{...done.state.actionState,alignmentPending:false},deferredAlignment:true,
          positionalAlignment:{active:false,setupPending:false,key:-11,target:{x:120,y:120}},
          channels:done.state.channels.map(channel=>({...channel,alignment:{pending:false}}))};
        const called=stepNativePostPublicationTail(root,unexpectedSample,input);
        equal(called.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(0,2));
        equal([called.state.words,called.state.cursor,called.state.callStack],[root.words,0,[]]);
        equal(called.state.selector.cursor,root.selector.cursor);
        equal(called.state.positionalAlignment.increment,[5,5]);
        const entered=advance({...root,deferredAlignment:false},input,unexpectedSample);
        const childPrediction=stepNativePostPublicationTail({...entered.state,deferredAlignment:true},unexpectedSample,input);
        equal(childPrediction.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(1));
        equal(childPrediction.events.find(event=>event.kind==="prediction-snapshot").depth,shellField30===0?1:2);
        equal([childPrediction.state.words,childPrediction.state.cursor,childPrediction.state.callStack],
          [entered.state.words,entered.state.cursor,entered.state.callStack]);
        equal(childPrediction.state.blockState,entered.state.blockState);
        equal([childPrediction.state.selector.cursor,childPrediction.state.scriptFrameCount,
          childPrediction.state.actionState.callDepth,childPrediction.state.actionState.field32ec],
          [entered.state.selector.cursor,entered.state.scriptFrameCount,entered.state.actionState.callDepth,0]);
        // This combined schedule is harness-supplied; both actions retain their installed scripts.
        const overlay=await read(`/api/secondary-sequence-action/${breed.id}?source=species:CAT&action=1316`);
        const layeredInput={...input,secondary:{actions:[overlay]}},layerEvents=[],primaryFrames=[];
        let layered={...root,words:[0x4000002a,1316,2,0,0x40000027,13,1,...frames.slice(0,4),0x40000006],
          deferredAlignment:false,selector:{cursor:0,values:Array(150).fill(0)},
          slots:[{referenceId:-1,actionId:-1,repeats:0,cursor:0,words:[],flag:0}]};
        for(let tick=0;tick<32;tick++) {
          const updated=advance(layered,layeredInput,unexpectedSample);
          layered=updated.state;
          primaryFrames.push(updated.frameId);
          const phase=updated.events.filter(event=>event.kind.startsWith("secondary-"));
          equal(phase.length,1);
          assert(updated.events.indexOf(phase[0])<updated.events.findIndex(event=>event.kind==="fudger"),
            "Installed overlay advanced after controller work");
          layerEvents.push(...phase);
          if(tick===0) {
            const snapshot={...layered,deferredAlignment:true};
            const predictedLayer=stepNativePostPublicationTail(snapshot,unexpectedSample,layeredInput);
            const predictedFrames=predictedLayer.events.filter(event=>event.kind==="prediction-frame");
            equal(predictedFrames.map(event=>event.frameId),frames.slice(1));
            equal(predictedLayer.events.find(event=>event.kind==="prediction-snapshot").depth,shellField30===0?1:2);
            const secondaryEvents=predictedFrames.flatMap(event=>event.events.filter(item=>item.kind.startsWith("secondary-")));
            equal(secondaryEvents.filter(event=>event.kind==="secondary-frame").map(event=>event.targetId),
              [...Array.from({length:14},(_,index)=>13311+index),...Array.from({length:13},(_,index)=>13310+index)]);
            equal(secondaryEvents.filter(event=>event.kind!=="secondary-frame").map(event=>event.kind),
              ["secondary-restarted"]);
            equal([predictedLayer.state.cursor,predictedLayer.state.callStack,predictedLayer.state.blockState,
              predictedLayer.state.selector.cursor,predictedLayer.state.scriptFrameCount],
              [snapshot.cursor,snapshot.callStack,snapshot.blockState,snapshot.selector.cursor,snapshot.scriptFrameCount]);
            equal(predictedLayer.state.slots[0],{...snapshot.slots[0],cursor:13,pendingBaseFrame:false});
            assert(predictedLayer.state.ballState===snapshot.ballState,"Installed prediction retained speculative overlay pairs");
            const resumed=advance(predictedLayer.state,layeredInput,unexpectedSample);
            equal([resumed.frameId,resumed.events.find(event=>event.kind==="secondary-frame").targetId,
              resumed.state.slots[0].cursor,resumed.state.slots[0].repeats,resumed.state.selector.cursor],
              [8811,13323,14,2,snapshot.selector.cursor]);
          }
        }
        equal(primaryFrames.slice(0,29),frames);
        equal(layerEvents.filter(event=>event.kind==="secondary-frame").map(event=>event.targetId),
          [...Array.from({length:15},(_,index)=>13310+index),...Array.from({length:15},(_,index)=>13310+index)]);
        equal(layerEvents.filter(event=>event.kind!=="secondary-frame").map(event=>event.kind),
          ["secondary-restarted","secondary-completed"]);
        equal([layered.selector.cursor,layered.slots[0].referenceId,layered.slots[0].actionId],
          [shellField30===0?3:4,-1,-1]);
        const layeredView=new DataView(layered.ballState.buffer);
        equal([layeredView.getInt32(0xb4,true),layeredView.getInt32(0xc8,true)],[-1,-1]);
        const trackedInput={...input,geometry:{...input.geometry,neckBall:0},
          look:{context:{reverse:false,trackingMode:1}}};
        const tracked=advance({...root,deferredAlignment:false,
          look:{defaultDistanceDivisor:24,distanceDivisor:24,headMode:0,eyesOnly:false,
            tracked:{holdPoint:{x:76,y:100},drawBottom:300},lookAtUserPending:false}},trackedInput,unexpectedSample);
        const refresh=tracked.events.find(event=>event.kind==="tracked-look");
        equal([tracked.frameId,refresh.refreshed,refresh.neck,refresh.facing,refresh.targets.head.yaw],
          [8810,"head",{x:100,y:100},1,-58]);
        assert(tracked.events.indexOf(refresh)<tracked.events.findIndex(event=>event.kind==="fudger"),
          "Installed tracked refresh ran after easing");
        const trackedPrediction=stepNativePostPublicationTail({...tracked.state,deferredAlignment:true},
          unexpectedSample,trackedInput);
        const trackedFrames=trackedPrediction.events.filter(event=>event.kind==="prediction-frame");
        equal(trackedFrames.map(event=>event.frameId),frames.slice(1));
        assert(trackedFrames.every(frame=>frame.events.some(event=>event.kind==="tracked-look"&&event.refreshed==="head")),
          "Installed prediction skipped tracked refresh");
        equal([trackedPrediction.state.look,trackedPrediction.state.channels[3],trackedPrediction.state.geometry.bodyAlignment],
          [tracked.state.look,tracked.state.channels[3],tracked.state.geometry.bodyAlignment]);
        const swingInput={...trackedInput,swing:{verticalDivisor:2}};
        const swingStart={...root,deferredAlignment:false,
          swing:{target:{holdPoint:{x:30,y:-11}},alternateX:false,alternateY:true,growLength:true,length:7,damping:.1}};
        const swingView=new DataView(swingStart.ballState.slice().buffer);
        swingView.setInt32(0x48,64,true);swingView.setInt32(0x44,-64,true);
        swingStart.ballState=new Uint8Array(swingView.buffer);
        const swung=advance(swingStart,swingInput,unexpectedSample);
        equal([swung.frameId,swung.state.swing.length,swung.state.channels[1].value,
          swung.state.channels[2].value,swung.state.channels[1].swing.velocity],[8810,10,44,-44,-1]);
        const swingPrediction=stepNativePostPublicationTail({...swung.state,deferredAlignment:true},
          unexpectedSample,swingInput);
        equal(swingPrediction.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(1));
        equal([swingPrediction.state.swing,swingPrediction.state.channels[1],swingPrediction.state.channels[2]],
          [swung.state.swing,swung.state.channels[1],swung.state.channels[2]]);
        let movingSwing=swung.state;
        const movingFrames=[swung.frameId];
        for(let tick=1;tick<frames.length;tick++) {
          const prior=movingSwing;
          const point={x:30+tick*3,y:-11-tick*2};
          movingSwing={...prior,swing:{...prior.swing,target:{holdPoint:point}}};
          const before=JSON.stringify(movingSwing);
          const updated=advance(movingSwing,swingInput,unexpectedSample);
          equal(JSON.stringify(movingSwing),before);
          equal(updated.events.find(event=>event.kind==="swing-targets").point,point);
          equal([updated.state.channels[1].swing.previousTarget,updated.state.channels[2].swing.previousTarget],
            [prior.channels[1].target,prior.channels[2].target]);
          equal([updated.state.channels[1].target,updated.state.channels[2].target],
            [-point.x,-Math.trunc(point.y/2)]);
          const pose=new DataView(updated.state.ballState.buffer);
          equal([pose.getInt32(0x48,true),pose.getInt32(0x44,true)],
            [updated.state.channels[1].value,updated.state.channels[2].value]);
          assert([1,2].every(channel=>Number.isFinite(updated.state.channels[channel].swing.velocity)),
            "Installed moving swing produced nonfinite angular history");
          movingFrames.push(updated.frameId);
          movingSwing=updated.state;
        }
        equal(movingFrames,frames);
        const swingDone=advance(movingSwing,swingInput,unexpectedSample);
        equal([swingDone.frameId,swingDone.complete,swingDone.state.actionState.callDepth],[null,true,0]);
      }
      equal(done.state.blockState.previousResults[0],Number(shellField30!==0));
      equal(done.state.channels[0],{...channels[0],aimEnabled:false,value:dispatch?0:9});
    }
  });
  await test("installed CAT 15 dispatches native foot contacts on frames 2815 and 2818 without replaying cues", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const detail=await read(`/api/scripts/${breed.id}?source=species:CAT&action=15&script=0`);
    equal(detail.script.instructions.at(-1).command,"endPos");
    const words=detail.script.instructions.slice(0,-1).flatMap(instruction=>
      instruction.command==="frame"?instruction.arguments:[instruction.opcode,...instruction.arguments]);
    const prepared=prepareNativePrimaryProgram(words);
    let state={words:prepared.words,cursor:0,ballState:new Uint8Array(0x134),channels:Array(59).fill(null),
      slots:[],selector:null,look:null,scriptFrameCount:0,
      actionState:{currentAction:-1,liveState:0,plannedState:0,callDepth:0,field1d8:0,flag3014:false,
        field304c:-1,flag3388:false,flag3389:false,field32ec:0,alignmentPending:false}};
    const sprite=await read("/api/foot-sprites/G1"),palette=Array(256).fill("#123456"),rasters=[],placements=[];
    const frames=[],masks=[],contacts=[],effects=[];
    let draws=0;
    const area={surface:{bounds:{left:0,top:0,right:640,bottom:480},width:1,cellSize:640,
      values:new Uint8Array([2])},soundBases:[100,101,102],
      emitSound:event=>{effects.push(event);},emitFootSprite:event=>{
        effects.push(event);equal(event.code,sprite.code);
        const image=rasterNativeFootSprite(sprite.frames[0],palette);
        rasters.push([image.width,image.height,image.data.filter((value,index)=>index%4===3&&value===255).length]);
        const frame=sprite.frames[0],blank={left:0,top:0,right:0,bottom:0};
        const initial={actorGeometry:{drawRect:{...blank},auxiliaryRect:{...blank},
          field137:false,field13c:false,field3665:false,field3bcc:false}};
        const sized=setNativeActorDrawRect(initial,{left:frame.left,top:frame.top,
          right:frame.left+frame.width,bottom:frame.top+frame.height},{owner:null});
        const placed=setNativeActorHoldPoint(sized.state,event.point,{owner:null});
        equal(placed.point,event.point);
        placements.push(placed.state.actorGeometry.drawRect);
      }};
    for(let index=0;index<12;index++) {
      const step=stepNativePrimaryCommands(state,null,unexpectedSample);
      frames.push(step.frameId);masks.push(step.state.cueMask);
      const dispatched=dispatchNativeSceneContacts(step.state,{contactPredicate64:true,species:"cat",
        actorDrawRect:{left:100,top:200,right:140,bottom:240},
        ballPoint:(key,rect)=>({x:rect.left+key,y:rect.top+key}),
        emitContact:event=>{
          contacts.push({frameId:step.frameId,...event});
          consumeNativeDownloadAreaContact(event,area,()=>{draws++;return 4;});
        }});
      state=dispatched.state;
    }
    equal(frames,Array.from({length:12},(_,index)=>2807+index));
    equal(masks,Array.from({length:12},(_,index)=>index===8?1<<19:index===11?1<<20:0));
    equal(contacts,[{frameId:2815,kind:"scene-contact",key:6,point:{x:106,y:206},species:0,contactKind:0,flag:false},
      {frameId:2818,kind:"scene-contact",key:7,point:{x:107,y:207},species:0,contactKind:0,flag:false}]);
    equal(draws,2);
    equal(rasters,[[21,11,106],[21,11,106]]);
    equal(placements,[{left:96,top:201,right:117,bottom:212},{left:97,top:202,right:118,bottom:213}]);
    equal(effects,[
      {kind:"scene-sound",surface:2,id:1021,parameters:[0,100,0,0]},
      {kind:"scene-foot-sprite",surface:2,code:"G1",point:{x:106,y:206},idStart:4000,insertionIndex:-1},
      {kind:"scene-sound",surface:2,id:1021,parameters:[0,100,0,0]},
      {kind:"scene-foot-sprite",surface:2,code:"G1",point:{x:107,y:207},idStart:4000,insertionIndex:-1},
    ]);
    const exhausted=stepNativePrimaryCommands(state,null,unexpectedSample);
    equal([exhausted.frameId,exhausted.complete,exhausted.state.cueMask],[null,true,0]);
    equal(dispatchNativeSceneContacts(exhausted.state,{contactPredicate64:true}).events,[]);
  });
  await test("all installed FootA resources rasterize their exact opaque pixel counts", async () => {
    const palette=Array.from({length:256},(_,index)=>`#${index.toString(16).padStart(2,"0").repeat(3)}`);
    for(const [code,counts] of Object.entries({C1:[29,20,10,6],D1:[139,121,86,49],
      G1:[106,95,69,49,97],S1:[94,81,58,16],W1:[338,547,550,411,312]})) {
      const sprite=await read(`/api/foot-sprites/${code}`);
      equal([sprite.sequence,sprite.flags,sprite.frames.length],["FootA",8,counts.length]);
      for(let index=0;index<sprite.frames.length;index++) {
        const image=rasterNativeFootSprite(sprite.frames[index],palette);
        equal(image.data.filter((value,offset)=>offset%4===3&&value===255).length,counts[index]);
        equal(image.data.length,image.width*image.height*4);
      }
    }
  });
  await test("installed CAT idle variant ends by aiming both eyelid closures without changing slants or current outputs", async () => {
    const catalog = await read("/api/catalog"), breed = catalog.breeds.find(item=>item.species==="cat");
    const idle = await read(`/api/scripts/${breed.id}?source=species:CAT&action=816&script=15`);
    const command = idle.script.instructions.at(-2);
    equal([command.command,command.arguments],["setFudgerTarget2",[59,30]]);
    const channels = Array.from({length:59},(_,index)=>({fudgeMode:0,mode:"drift",target:index,
      value:100,velocity:7,rate:50,acceleration:50/3,damping:.9,braking:0,aimEnabled:false}));
    const result = applyNativeFudgerTarget(channels,[command.opcode,...command.arguments],0,unexpectedSample);
    equal(result.selected,[6,7]);
    equal(result.cursor,3);
    for (let index=0;index<59;index++) equal(result.channels[index],
      [6,7].includes(index)?{...channels[index],mode:"aim",target:30}:channels[index]);
  });
  await test("installed CAT 1348 call targets retain native action boundaries and all three selected variants", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const base=`/api/scripts/${breed.id}?source=species:CAT`,summary=await read(base);
    const details=await Promise.all([0,1,2].map(variant=>read(`${base}&action=1348&script=${variant}`)));
    const scriptVariants=details.map(detail=>{
      equal(detail.script.instructions.map(instruction=>instruction.command),["startPos","sequence2","endPos"]);
      equal([detail.action.start_state,detail.action.end_state],[116,116]);
      return detail.script.instructions.flatMap(instruction=>[instruction.opcode,...instruction.arguments]);
    });
    for(const firstVariant of [0,1,2]) {
      let input={summary,actions:[{id:1348,scriptVariants}],plannedState:116,transitionSuppressed:false,
        selector:{cursor:149,values:Array(150).fill(0)}};
      input.selector.values[149]=firstVariant;
      input.selector.values[0]=(firstVariant+1)%3;
      input.selector.values[1]=(firstVariant+2)%3;
      const before=JSON.stringify(input),original=input;
      const channels=Array(59).fill(null);
      channels[0]={aimEnabled:true,value:9,velocity:2,target:42};
      let runtime={ballState:new Uint8Array(0x134),channels,slots:[],look:null,scriptFrameCount:999,
        actionState:{currentAction:-1,liveState:116,plannedState:116,callDepth:0,field1d8:0,flag3014:true,
          field304c:77,flag3388:false,flag3389:false,field32ec:0,alignmentPending:false}};
      const actionBoundary={summary,actions:details.map(detail=>detail.action).slice(0,1),partner:null};
      for(let repeat=0;repeat<3;repeat++) {
        const variant=(firstVariant+repeat)%3,first=[8810,8851,8879][variant];
        const result=prepareNativeStoredAction(1348,input);
        equal(result.words,[0x40000002,1348,0x40000000,
          ...Array.from({length:29},(_,index)=>first+index),0x40000003,0x40000001]);
        equal([result.variantResult,result.plannedState,result.transitionSuppressed,result.selector.cursor],
          [variant,116,false,repeat===0?150:repeat]);
        equal(result.events.filter(event=>event.kind==="selected").map(event=>event.actionId),[1348]);
        runtime={...runtime,words:result.words,cursor:0,selector:result.selector,
          actionState:{...runtime.actionState,plannedState:result.plannedState}};
        for(let index=0;index<29;index++) {
          const frame=stepNativePrimaryCommands(runtime,{actionBoundary},unexpectedSample);
          equal([frame.frameId,frame.complete,frame.state.scriptFrameCount,frame.state.cursor],
            [first+index,false,index+1,index+4]);
          equal([frame.state.actionState.currentAction,frame.state.actionState.liveState,frame.state.actionState.flag3014],
            [1348,116,false]);
          runtime=frame.state;
        }
        const done=stepNativePrimaryCommands(runtime,{actionBoundary},unexpectedSample);
        equal([done.frameId,done.complete,done.state.scriptFrameCount],[null,true,30]);
        equal([done.state.actionState.currentAction,done.state.actionState.plannedState,
          done.state.actionState.alignmentPending,done.state.actionState.flag3014,done.state.actionState.field304c],
          [-1,116,true,true,-2]);
        equal(done.state.channels[0],{aimEnabled:false,value:9,velocity:2,target:42});
        equal(new DataView(done.state.ballState.buffer).getInt32(0,true),first+28);
        runtime=done.state;
        input={...input,...result};
      }
      equal(JSON.stringify(original),before);
    }
  });
  await test("installed idle layer starts every original CAT 1316 variant and repeats through native secondary boundaries", async () => {
    const catalog = await read("/api/catalog"), breed = catalog.breeds.find(item => item.species === "cat");
    const idle = await read(`/api/scripts/${breed.id}?source=species:CAT&action=816&script=15`);
    const command = idle.script.instructions.find(instruction => instruction.command === "playLayeredAction3");
    equal(command.arguments, [1316,rand(2,3),0]);
    const action = await read(`/api/secondary-sequence-action/${breed.id}?source=species:CAT&action=1316`);
    equal(action.sequenceVariants, [[0x40000033,13310,13324],[0x40000033,13280,13310],
      [0x40000033,13250,13280],[0x40000033,13324,13335]]);
    for (let variant = 0; variant < 4; variant++) {
      for (const raw of [0,4]) {
        let draws = 0, selector = { cursor: 0, values: [variant,...Array(149).fill(0)] };
        const started = startNativeLayeredAction(
          [{ referenceId:-1,actionId:-1,repeats:0,cursor:0,words:[],flag:0 }],
          [command.opcode,command.arguments[0],0x4000002f,...command.arguments[1].arguments,command.arguments[2]],
          0, { actions:[action],selector }, () => { draws++; return raw; });
        const repeats = 2 + raw / 4;
        equal(started.slots[0].repeats, repeats);
        equal(started.events[0].variant, variant);
        let slots = started.slots, state = new Uint8Array(0x134);
        selector = started.selector;
        const emitted = [], boundaries = [];
        for (let tick = 0; tick < 150 && slots[0].referenceId >= 0; tick++) {
          const next = stepNativeSecondaryFrames(state, slots, { actions:[action],selector },
            () => { throw new Error("Plain CAT 1316 frames unexpectedly consumed raw RNG"); });
          state = next.state; slots = next.slots; selector = next.selector ?? selector;
          const event = next.events[0];
          if (event.kind === "frame") emitted.push(event.targetId);
          else boundaries.push(event.kind);
        }
        const range = index => {
          const [,first,last] = action.sequenceVariants[index];
          return Array.from({length:last-first+1},(_,i)=>first+i);
        };
        equal(emitted, [...range(variant),...Array.from({length:repeats-1},()=>range(0)).flat()]);
        equal(boundaries, [...Array(repeats-1).fill("restarted"),"completed"]);
        equal([draws,selector.cursor,slots[0].referenceId,slots[0].actionId], [1,repeats,-1,-1]);
        const view = new DataView(state.buffer);
        equal([view.getInt32(0xb4,true),view.getInt32(0xc8,true)],[-1,-1]);
      }
    }
  });
  await test("installed Bulldog DOG 133 resolves and decodes both original sniff requests", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.name === "Bulldog");
    const base = `/api/scripts/${breed.id}?source=species:DOG`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(133, 0), summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 15 }, (_, i) => 2980 + i));
    equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[386, 0], [386, 9]]);
    const { SoundPreview } = await import("/audio.js");
    const context = soundContext(), preview = new SoundPreview(context);
    await preview.prepare(trace.sounds, async id => {
      const metadata = await read(`/api/sounds/${breed.id}?id=${id}`);
      equal([metadata.name, metadata.sampleRate, metadata.sampleCount], ["BD_SNIFF01", 22050, 5538]);
      const response = await fetch(metadata.url);
      assert(response.ok && response.headers.get("Content-Type") === "audio/wav", "Missing PCM audio response");
      return { metadata, data: await response.arrayBuffer() };
    });
    const buffer = preview.buffers.get(386);
    assert(buffer.getChannelData(0).some(sample => Math.abs(sample) > .001), "Decoded original sniff is silent");
    preview.advance(0); preview.advance(8); preview.advance(9);
    equal(context.sources.length, 2);
    preview.stop();
    const response = await fetch(`/api/sounds/${breed.id}?id=429`);
    equal(response.status, 422);
    assert((await response.json()).error.includes("XTRA01"), "Missing original sound was hidden");
  });
  for (const [actionId, firstSequence, secondSequence, glueIndex] of [
    [205, [3461, 3462, 3463, 3464, 3465], [3476, 3477, 3478, 3479, 3480], 5],
    [98, [3519, 3518, 3517, 3516, 3515, 3514, 3513, 3512, 3511], [3496, 3495, 3494, 3493, 3492, 3491], 9],
    [204, [3491, 3492, 3493, 3494, 3495, 3496], [3511, 3512, 3513, 3514, 3515, 3516, 3517, 3518, 3519], 6],
  ]) {
    await test(`installed DOG action ${actionId} joins original poses at the chest anchor`, async () => {
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(item => item.species === "dog");
      const base = `/api/scripts/${breed.id}?source=species:DOG`;
      const summary = await read(base);
      const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
      const geometry = frameIds => read(`/api/frames/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frameIds }),
      });
      const trace = await runTrace(await resolve(actionId, 0), summary.actions, resolve, 1, null, geometry);
      equal(trace.frameIds, [...firstSequence, ...secondSequence]);
      equal(trace.frameGlueBalls, trace.frameIds.map((_, i) => i === glueIndex ? 50 : null));
      if (actionId !== 205) equal(trace.frameCueMasks[glueIndex], 1 << 22);
      const model = await geometry(trace.frameIds);
      if (actionId === 205) equal(model.frameHeadings.slice(4, 6), [61, 59]);
      const { prepareTraceModel, projectModel, drawModel } = await import("/renderer.js");
      const glued = prepareTraceModel(model, trace);
      for (const angle of [-80, -30, 0, 90]) {
        const before = projectModel(glued, (glueIndex - 1) / 15, angle, .9)[50];
        for (let sample = 0; sample <= 20; sample++) {
          const point = projectModel(glued, (glueIndex - 1 + sample / 20) / 15, angle, .9)[50];
          assert(Math.abs(point.x - before.x) < 1e-6 && Math.abs(point.y - before.y) < 1e-6,
            `Chest slid at angle ${angle}, interpolation sample ${sample}`);
        }
      }
      if (actionId === 205) {
        const plain = { ...model, motionFrames: trace.motionFrames };
        const a = projectModel(plain, 4 / 15, -30, 1)[50], b = projectModel(plain, 5 / 15, -30, 1)[50];
        assert(Math.hypot(a.x - b.x, a.y - b.y) > 50, "Fixture must expose the uncorrected jump");
      }
      const ctx = new OffscreenCanvas(640, 480).getContext("2d");
      drawModel(ctx, glued, { time: glueIndex / 15, angle: -30, scale: .9, x: 320, y: 380, centered: true });
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
      assert(visible > 1000, `Glued pet is not visibly rendered: ${visible} pixels`);
    });
  }
  for (const [species, action, count, calls, first, last] of [
    ["cat", 454, 19, 2, 6633, 6651], ["dog", 305, 18, 3, 0, 16],
    ["cat", 583, 99, 4, 10564, 10596], ["dog", 1148, 20, 5, 7638, 7642],
  ]) {
    await test(`installed ${species} action ${action}: calls, loops and frame geometry`, async () => {
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(item => item.species === species);
      assert(breed, `Missing ${species} breed`);
      const base = `/api/scripts/${breed.id}?source=species:${species.toUpperCase()}`;
      const summary = await read(base);
      const cache = new Map();
      const resolve = async (id, variant) => {
        const key = `${id}:${variant}`;
        if (!cache.has(key)) cache.set(key, await read(`${base}&action=${id}&script=${variant}`));
        return cache.get(key);
      };
      const trace = await runTrace(await resolve(action, 0), summary.actions, resolve, 1);
      equal([trace.frameIds.length, trace.calls, trace.frameIds[0], trace.frameIds.at(-1)], [count, calls, first, last]);
      if (action === 454) equal(trace.frameIds, Array.from({ length: 19 }, (_, i) => 6633 + i));
      if (action === 583) equal(trace.frameIds, Array.from({ length: 99 }, (_, i) => 10564 + i % 33));
      if (action === 1148) equal(trace.frameIds, Array.from({ length: 20 }, (_, i) => 7638 + i % 5));
      const model = await read(`/api/frames/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frameIds: trace.frameIds }),
      });
      equal(model.frameIds, trace.frameIds);
      equal(model.frames.length, count);
      equal(model.baseBallCount, 67);
      assert(model.frames.every(frame => frame.length === model.balls.length &&
        frame.every(point => point.length === 3 && point.every(Number.isFinite))), "Incomplete breed frame geometry");
      const { drawModel } = await import("/renderer.js");
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, model, { time: 0, angle: -30, scale: .9, x: 320, y: 380, centered: true });
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
      assert(visible > 1000, `Pet not visibly rendered above ground: ${visible} pixels`);
    });
  }
  await test("installed CAT action 1 enables aiming without inventing a world target", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const root = await resolve(1, 0);
    const before = JSON.stringify(root);
    const trace = await runTrace(root, summary.actions, resolve);
    equal(trace.frameIds, Array.from({ length: 21 }, (_, i) => 12576 + i));
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[19, 2], [22, 10], [20, 12], [21, 20]]);
    equal(trace.motionFrames, Array.from({ length: 21 }, () => ({ yaw: 0, step: 0 })));
    equal([trace.finalMotion.mode, trace.finalMotion.aimEnabled], ["idle", true]);
    equal(JSON.stringify(root), before);

    // A synthetic caller supplies the target; the installed child script is unchanged.
    const caller = script([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, 20), op("playAction2", 1, 1)], 99999);
    const aiming = await runTrace(caller, summary.actions, resolve);
    equal(aiming.frameIds, trace.frameIds);
    equal(aiming.frameCueMasks, trace.frameCueMasks);
    equal(aiming.motionFrames.map(item => item.yaw), [2, 6, 12, 16, 18, ...Array(16).fill(20)]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: aiming.frameIds }),
    });
    const { drawModel } = await import("/renderer.js");
    const pixels = motionFrames => {
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, { ...model, motionFrames }, {
        time: 5 / 15, angle: 0, scale: .9, x: 320, y: 380, centered: true,
      });
      return ctx.getImageData(0, 0, 640, 360).data;
    };
    const plain = pixels(trace.motionFrames), turned = pixels(aiming.motionFrames);
    let changed = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (plain[i] !== turned[i] || plain[i + 1] !== turned[i + 1] ||
          plain[i + 2] !== turned[i + 2] || plain[i + 3] !== turned[i + 3]) changed++;
    }
    assert(changed > 1000, `Accelerated target not visibly applied: ${changed} changed pixels`);
  });
  await test("installed DOG action 291 turns during its child's enabled-aim window", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "dog");
    const base = `/api/scripts/${breed.id}?source=species:DOG`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(291, 9), summary.actions, resolve);
    equal(trace.frameIds, Array.from({ length: 21 }, (_, i) => 8175 + i));
    equal(trace.motionFrames.map(item => item.yaw), [...Array(6).fill(0), 3, 9, 18, 28, 38, 48, 58, ...Array(8).fill(58)]);
    equal([trace.finalMotion.target, trace.finalMotion.aimEnabled, trace.finalMotion.yaw], [119, false, 58]);
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[0, 13], [27, 13]]);
    assert(trace.events.some(event => event.includes("no pending setup")), "No-setup alignment not explained");
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    const { projectModel } = await import("/renderer.js");
    const turned = projectModel({ ...model, motionFrames: trace.motionFrames }, 12 / 15, 0, 1);
    const plain = projectModel(model, 12 / 15, 0, 1);
    assert(turned.some((point, i) => Math.abs(point.x - plain[i].x) > 50), "Original dog's turning was not projected");
  });
  await test("installed CAT action 398 performs timed yaw alignment for a synthetic caller", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const child = await resolve(398, 0);
    const before = JSON.stringify(child);
    const caller = script([op("alignFudgeBallToPtSetup2", 0, 128), op("playAction2", 398, 1)], 99999);
    const trace = await runTrace(caller, summary.actions, async () => child);
    equal(trace.frameIds, [...Array.from({ length: 12 }, (_, i) => 1282 + i), 1293, 1294, 1295, 1296, 1297]);
    equal(trace.motionFrames.map(item => item.yaw), [0, 0, 0, 0, 16, 32, 48, 64, 80, 96, 112, 128, 128, 128, 128, 128, 128]);
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[23, 10], [24, 10], [25, 10], [26, 10], [0, 12]]);
    equal([trace.finalMotion.mode, trace.finalMotion.alignment.remaining], ["idle", 0]);
    equal(JSON.stringify(child), before);
    assert(trace.events.some(event => event.includes("after output frame 4: 8 following frames")), "Wrong alignment start/count");
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    const { projectModel } = await import("/renderer.js");
    const turned = projectModel({ ...model, motionFrames: trace.motionFrames }, 7 / 15, 0, 1);
    const plain = projectModel(model, 7 / 15, 0, 1);
    assert(turned.some((point, i) => Math.abs(point.x - plain[i].x) > 50), "Timed yaw was not projected");
  });
  await test("installed CAT action 1244 drives visible yaw drift through all fifteen frames", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const root = await resolve(1244, 0);
    const before = JSON.stringify(root);
    const trace = await runTrace(root, summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 15 }, (_, i) => 2844 + i));
    equal(trace.motionFrames, Array.from({ length: 15 }, (_, i) => ({ yaw: 2 * (i + 1), step: 2 })));
    equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [30, 0, "drift"]);
    equal(JSON.stringify(root), before);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frames.length, trace.motionFrames.length);
    const { drawModel } = await import("/renderer.js");
    const pixels = motionFrames => {
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, { ...model, motionFrames }, {
        time: 14 / 15, angle: 0, scale: .9, x: 320, y: 380, centered: true,
      });
      return ctx.getImageData(0, 0, 640, 360).data;
    };
    const plain = pixels(undefined), turned = pixels(trace.motionFrames);
    let changed = 0, visible = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (turned[i + 3]) visible++;
      if (plain[i] !== turned[i] || plain[i + 1] !== turned[i + 1] ||
          plain[i + 2] !== turned[i + 2] || plain[i + 3] !== turned[i + 3]) changed++;
    }
    assert(visible > 1000 && changed > 1000, `Yaw not visibly applied: ${visible} visible, ${changed} changed pixels`);
  });
  await test("installed CAT action 12 inserts action 10 from state 40", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(12, 0), summary.actions, resolve, 1,
      { model: createTransitionModel(summary), initialState: 40 });
    equal(trace.frameIds, [...Array.from({ length: 8 }, (_, i) => 15258 + i),
      ...Array.from({ length: 15 }, (_, i) => 8796 + i)]);
    equal([trace.finalState, trace.transitionCount], [116, 1]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frameIds, trace.frameIds);
    equal(model.frames.length, 23);
  });
  await test("installed CAT action 15 preserves both cue offsets and frame masks", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(15, 0), summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 12 }, (_, i) => 2807 + i));
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[19, 8], [20, 11]]);
    equal(trace.frameCueMasks, Array.from({ length: 12 }, (_, i) => i === 8 ? 1 << 19 : i === 11 ? 1 << 20 : 0));
    equal(trace.completionCueMask, 0);
  });
  await test("installed CAT action 1250 selects both original chance/else paths reproducibly", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    for (const [seed, first, child] of [[1, 11176, 76], [1500, 11201, 80]]) {
      const trace = await runTrace(await resolve(1250, 1), summary.actions, resolve, seed);
      equal(trace.frameIds, Array.from({ length: 9 }, (_, i) => first + i));
      equal(trace.frameCueMasks, Array(9).fill(0));
      equal(trace.calls, 2);
      assert(trace.events.includes(`Enter action ${child}, variant 0, depth 1`), "Wrong branch action");
    }
  });
  await test("installed cue-bearing transition 525 precedes CAT action 10", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(10, 0), summary.actions, resolve, 1,
      { model: createTransitionModel(summary), initialState: 130 });
    equal(trace.frameIds, [...Array.from({ length: 9 }, (_, i) => 2829 + i),
      ...Array.from({ length: 8 }, (_, i) => 15258 + i)]);
    equal(trace.frameCueMasks, Array.from({ length: 17 }, (_, i) => i === 8 ? (1 << 19) | (1 << 20) : 0));
    equal(trace.cues.map(cue => [cue.actionId, cue.code, cue.frameIndex]), [[525, 19, 8], [525, 20, 8]]);
    equal([trace.finalState, trace.transitionCount], [130, 1]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frameIds, trace.frameIds);
    equal(model.frames.length, 17);
  });
}

document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.filter(line => line.startsWith("PASS")).length}/${results.length} passed`;
document.title = results.every(line => line.startsWith("PASS")) ? "PASS: script runner" : "FAIL: script runner";
