import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSnowSceneRunAndSlide} from '../../web/petz/native-snow-scene-run-and-slide.js';
import {createNativeSnowSceneBehaviorRegistration,nativeSnowSceneBehaviorTables} from '../../web/petz/native-snow-scene-behavior-registration.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import {createNativeSnowSceneInitialization} from '../../web/petz/native-snow-scene-initialization.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {initializeNativeBehaviorRegistryStorage,getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry,releaseNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
import {createNativeGoalCandidateFilters} from '../../web/petz/native-goal-candidate-filters.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
function fixture(){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices,getNativeSnowRunAndSlideStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getScriptCallbackGlobals:()=>({field4fc:3})},module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256},raw=w.allocateNativePetConstruction(0x5000),views=createNativeHeapRecordViews(h,raw);for(const o of[0,0x3d50,0x4acc,0x4b1c,0x4b2c,0x330c])views.pointers.add(o);raw.execution=views.record(0,0x5000);const pet=raw,s=pet.execution;s.field0={address:0x5b7e28};s.field4900=-1;s.field3e04=10;s.field3d50={field0:{address:0x5bf1ec},field14:[{field34:3}]};
 const descriptors={},b=createNativeSnowSceneBehaviorRegistration(w),tables=nativeSnowSceneBehaviorTables(module);for(const[k,kind]of[['goal','goal'],['plan','plan'],['state','state']]){const d=b.project(w.allocateNativePetConstruction(kind==='goal'?44:kind==='plan'?24:20),kind);b.construct(d,kind,-1,null,1,0x44454620);d.field0=tables[k==='goal'?'runAndSlide':k];if(k==='goal')d.flag1b=1;descriptors[k]=d;}
 const target=createNativeSnowSceneInitialization(w).constructGoalUtility(w.allocateNativePetConstruction(0x3c74),module),empty=createNativePetUtilitySprites(pet,w).construct(w.allocateNativePetConstruction(0x3c6c),1);h.bytes(target,0x3696,12).set(new TextEncoder().encode('RunAndSlide\0'));w.resolveReferenceLinkHead=(p,o)=>p.execution['field'+o.toString(16)];w.getEmptySprite=()=>empty;w.getShlGlobals=()=>({flag2b:0,field30:{}});const scene={field0:{}};w.global66a810={field4:{fieldc:scene}};w.invokeNativeSnowRunAndSlideAreaVirtual=()=>0;
 function ref(a){const p=w.allocateNativePetConstruction(16),v=createNativeHeapRecordViews(h,p);for(const n of[0,4,8,12])v.pointers.add(n);const r=constructNativeSpriteReference(v.record(0,16));createNativeReferenceLink(w).assign(r,a);return r;}
 const calls=[];w.invokeNativeSnowRunAndSlideVirtual=(a,t,slot,...args)=>{calls.push([slot,...args]);if(slot===0x7e8)return 1;if(slot===0x318||slot===0x34){args[0].field0=100;args[0].field4=100;return args[0];}if(slot===0x374)return 0;if(slot===0x4a0){args[0].field0=0;return 0;}return 0;};w.invokeNativeSnowRunAndSlideManagerVirtual=(a,m,t,slot,...args)=>calls.push(['manager',slot,...args]);const api=createNativeSnowSceneRunAndSlide(w);return{h,w,module,pet,s,descriptors,target,empty,ref,calls,api,first:ref(target),second:ref(target)};}
test('RunAndSlide filter matches named event, sets priority98 and averages native signed attitude scores with captured comparator',()=>{const f=fixture(),out={field0:0};let first=true,comparisons=0;const base=f.w.invokeNativeSnowRunAndSlideVirtual;f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,s,...args)=>{if(s===0x2ec&&first){first=false;f.w.evaluateNativeSocialGoalTrait530a80=(p,data,index)=>{comparisons++;assert.equal(data.field4,100);assert.equal(data.field8,50);f.w.evaluateNativeSocialGoalTrait530a80=()=>assert.fail('captured MatchAttitude');return index===1?-4:1;};}return base(a,t,s,...args);};f.w.evaluateNativeSocialGoalTrait530a80=()=>assert.fail('captured only after first personality call');assert.equal(f.api.filter(f.descriptors.goal,f.pet,0,13,out,f.first,f.second),-1);assert.equal(comparisons,2);assert.equal(out.field0,98);assert.equal(f.second.fieldc,f.empty);assert.equal(f.first.fieldc,f.target);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('RunAndSlide filter retires DataValue and automatic storage on second native comparison failure',()=>{const f=fixture(),error={nativeCode:7};let data;f.w.evaluateNativeSocialGoalTrait530a80=(p,d,i)=>{if(i===0){data=d;throw error;}return 10;};assert.throws(()=>f.api.filter(f.descriptors.goal,f.pet,0,13,{},f.first,f.second),e=>e===error);assert.throws(()=>data.field0,/freed/);assert.equal(f.second.fieldc,f.empty);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('RunAndSlide goal uses live utility plan ID and actual linked plan target without RNG',()=>{const f=fixture(),token={field34:0,field14:f.target,field40:{field8:f.ref(f.empty)}};f.target.execution.field3c60=55;f.api.executeGoal(f.descriptors.goal,f.pet,token);assert.deepEqual([token.flag138,token.field44,token.field68],[1,55,460]);assert.equal(token.field40.field8.fieldc,f.target);token.field34=3;f.api.executeGoal(f.descriptors.goal,f.pet,token);assert.equal(token.field34,5);});
test('RunAndSlide plan phase0 jumps4 without drawing when facing gate fails and retains frame through manager intent',()=>{const f=fixture(),p={field4:3,field34:0,field30:0,field38:0,field50:99};f.w.nextRandom=()=>assert.fail('facing gate prevents random draw');f.w.invokeNativeSnowRunAndSlideManagerVirtual=function*(a,m,t,slot,plan,to){assert.equal(slot,0x68);assert.equal(plan,p);assert.equal(to,4);yield{kind:'test-jump'};};const task=f.api.executePlanTask(f.descriptors.plan,f.pet,p);assert.deepEqual(task.next(),{done:false,value:{kind:'test-jump'}});assert.equal(p.field34,1);assert.equal(p.field50,0);assert.equal(f.h.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('RunAndSlide phase0 captures root before RNG and selects native action66 or67 only within surface/heading gates',()=>{const f=fixture(),p={field4:3,field34:1,field38:0,field14:f.target},old=f.s.field0,next={},base=f.w.invokeNativeSnowRunAndSlideVirtual;f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,s,...args)=>{if(s===0x374)return -100;if(s===0x318){args[0].field0=10;args[0].field4=5;return args[0];}if(s===0x6e0){assert.equal(t,old);assert.deepEqual(args,[67,0,f.target,f.target,1]);return;}return base(a,t,s,...args);};f.w.nextRandom=()=>{f.s.field0=next;return 200;};f.api.executePlan(f.descriptors.plan,f.pet,p);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('RunAndSlide phase8 threshold finishes through current goal then live manager and captures pet root before Empty getter',()=>{const f=fixture(),p={field4:3,field34:1,field38:8,field50:7},old=f.s.field0;f.w.nextRandom=()=>97*4;f.w.getEmptySprite=()=>{f.s.field0={};return f.empty;};f.w.invokeNativeSnowRunAndSlideManagerVirtual=(a,m,t,slot)=>{f.calls.push(['manager',slot]);if(slot===12)return{field14:f.target};};f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,slot,...args)=>{assert.equal(t,old);assert.equal(slot,0x8a8);assert.deepEqual(args,[f.target,f.empty,1,0]);};f.api.executePlan(f.descriptors.plan,f.pet,p);assert.deepEqual(f.calls,[['manager',12],['manager',0x54]]);});
test('RunAndSlide plan preserves signed negative modulo and detects callback replacement of plan ID',()=>{const f=fixture(),p={field4:3,field34:1,field38:-2};f.api.executePlan(f.descriptors.plan,f.pet,p);assert.deepEqual(f.calls,[]);p.field38=12;f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,s)=>{assert.equal(s,0x690);p.field4=4;p.field38=2;};f.api.executePlan(f.descriptors.plan,f.pet,p);assert.equal(p.field34,1);assert.deepEqual(f.calls,[]);});
test('RunAndSlide state preserves original raw-radian cos/sin movement and decrements speed only after move',()=>{const f=fixture();f.s.flag4b89=1;f.s.field4b90=3;f.s.field4b94=1;f.s.field3068=0;f.s.field330c=f.target;f.s.field4b1c=f.target;f.s.field4b2c=f.target;const base=f.w.invokeNativeSnowRunAndSlideVirtual;f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,s,...args)=>{if(s===0x38){assert.equal(f.s.field4b90,3);assert.deepEqual(args.slice(1),[101,102]);return args[0];}return base(a,t,s,...args);};f.api.executeState(f.descriptors.state,f.pet,0,0);assert.equal(f.s.field4b90,2);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('RunAndSlide state captures cue callback but loads cursor callback after first cue and preserves all three cue reads',()=>{const f=fixture(),seen=[],base=f.w.invokeNativeSnowRunAndSlideVirtual;f.s.field4b2c=f.target;f.s.field4b1c=f.target;f.s.field330c=f.empty;f.w.getNativeCursorSprite4ba5a0=()=>assert.fail('read after first cue');f.w.isNativeSnowRunAndSlideCued=(a,n)=>{seen.push(n);f.w.isNativeSnowRunAndSlideCued=()=>assert.fail('captured cue');if(n===5)f.w.getNativeCursorSprite4ba5a0=()=>f.target;return n===5||n===4;};f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,s,...args)=>base(a,t,s,...args);f.api.executeState(f.descriptors.state,f.pet,0,0);assert.deepEqual(seen,[5,4,27]);assert.equal(f.calls.filter(c=>c[0]===0x3b0).length,2);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('RunAndSlide state early native failure releases40 automatic and12 argument bytes',()=>{const f=fixture(),error={nativeCode:99};f.w.invokeNativeSnowRunAndSlideVirtual=()=>{assert.deepEqual(f.h.stackDiagnostics(),{frames:2,bytes:52});throw error;};assert.throws(()=>f.api.executeState(f.descriptors.state,f.pet,0,0),e=>e===error);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});});
test('registered RunAndSlide goal, plan and state reach shared dispatch and preserve a suspended native plan frame',()=>{
 const f=fixture();f.w.nextRandom=()=>0;f.w.getNativeSnowSceneBehaviorStackBytes=n=>new Uint8Array(n);initializeNativeBehaviorRegistryStorage(f.w);
 const registry=createNativeSnowSceneBehaviorRegistration(f.w);for(const kind of ['goal','plan','state'])assert.equal(registry.register(kind,f.descriptors[kind],null),0);
 const registered=[getNativeGoalRegistry(f.w).field0[0],getNativePlanRegistry(f.w).field0[0],getNativeActionRegistry(f.w).field0[0]];
 f.w.evaluateNativeSocialGoalTrait530a80=()=>40;const priority={field0:0};assert.equal(createNativeGoalCandidateFilters(f.w).invoke(registered[0],registered[0].field0,12,f.pet,0,13,priority,f.first,f.second),40);assert.equal(priority.field0,98);
 f.target.execution.field3c60=0;const token={field34:0,field14:f.target,field40:{field8:f.ref(f.empty)}};const dispatch=createNativePetGoalDispatch(f.w);dispatch.dispatchGoal(f.pet,0,token);assert.equal(token.field44,0);assert.equal(token.field40.field8.fieldc,f.target);
 const plan={field4:0,field34:0,field30:0,field38:0};f.w.invokeNativeSnowRunAndSlideManagerVirtual=function*(a,m,t,slot,p,to){assert.equal(slot,0x68);assert.equal(p,plan);assert.equal(to,4);yield{kind:'component-manager-continuation'};};
 const task=dispatch.dispatchPlanTask(f.pet,plan);assert.equal(task.next().value.kind,'component-manager-continuation');assert.deepEqual(f.h.stackDiagnostics(),{frames:1,bytes:16});assert.equal(task.next().done,true);
 let statusCalls=0;const base=f.w.invokeNativeSnowRunAndSlideVirtual;f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){statusCalls++;return 1;}return base(a,t,slot,...args);};createNativePetStateDispatch(f.w).dispatch(f.pet,{field4:0},0,0);assert.equal(statusCalls,1);
 releaseNativeBehaviorRegistries(f.w);for(const d of registered)assert.throws(()=>f.h.bytes(d),/freed|released|retired/);assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});
});

// Observe the real stored-action entry without replacing direct helper guards.
import {readFileSync} from 'node:fs';
import {createNativePetActionMapping} from '../../web/petz/native-pet-action-mapping.js';
const nativeSource=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8').replace(/from ['"]\.\/([^'"]+)['"]/g,(_,p)=>`from '${new URL('../../web/petz/'+p,import.meta.url).href}'`).replace(/from ['"]\.\.\/shared\/([^'"]+)['"]/g,(_,p)=>`from '${new URL('../../web/shared/'+p,import.meta.url).href}'`);
const sourceURL=text=>'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
const storedURL=new URL('../../web/petz/native-stored-actions.js',import.meta.url).href;
const observedStored=sourceURL(`import {createNativeStoredActions as original} from '${storedURL}';export function createNativeStoredActions(actor,world){const api=original(actor,world),push=api.pushStoredAction;return {...api,pushStoredAction(...args){world.observedStoredCalls.push(['push',...args]);return push.apply(api,args);}};}`);
const mappingURL=new URL('../../web/petz/native-pet-action-mapping.js',import.meta.url).href;
const observedMapping=sourceURL(nativeSource('native-pet-action-mapping.js').replace(storedURL,observedStored));
const {createNativePetStateLedgeEntry}=await import(sourceURL(nativeSource('native-pet-state-ledge-entry.js').replace(mappingURL,observedMapping)));
function setup(species){
 const f=fixture(),events=[];f.s.field3ac8=species;f.s.field339c=2000;f.w.observedStoredCalls=events;
 f.s.field4b10=f.ref(f.empty);f.s.field4b20=f.ref(f.empty);
 f.w.nextRandom=()=>assert.fail('mapping460 consumes no RNG');
 const mapping=createNativePetActionMapping(f.w),direct=createNativePetStateLedgeEntry(f.w);
 f.w.invokeNativePetActionMappingVirtual=(a,t,slot,...args)=>{
  if(slot===0x18c)return a.execution.field3ac8;
  if(slot===0xac){events.push(['push',...args]);return;}
  assert.fail(`unexpected direct child ${slot}`);
 };
 f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,slot,...args)=>{
  if(slot===0x84){events.push(['reset',...args]);return;}
  if(slot===0x8bc){events.push(['map',...args]);return mapping.invoke(a,t,slot,...args);}
  if(slot===0x8c0||slot===0x8c4){events.push(['direct',slot,...args]);return direct.invoke(a,t,slot,...args);}
  assert.fail(`unexpected Snow child ${slot}`);
 };
 f.w.newNativeSnowRunAndSlideState=()=>events.push(['state']);
 return {...f,events};
}
function run(f,slot,action){const task=f.api.invokePlanActionTask(f.descriptors.plan,slot,f.pet,action,0,f.target,f.empty);while(!task.next().done){};}
for(const [species,slot,mapped] of [[0,16,1672],[1,12,1621]])test(`Snow generic460 maps for species${species} before unchanged direct helper`,()=>{
 const f=setup(species);run(f,slot,460);
 assert.deepEqual(f.events,[['reset',0,5],['map',460],['direct',species?0x8c4:0x8c0,mapped],['push',mapped,-1,0],['state']]);
 assert.equal(f.s.field4b10.fieldc,f.target);assert.equal(f.s.field4b20.fieldc,f.empty);
});
test('unrelated raw action retains direct ID and avoids mapping initialization',()=>{
 const f=setup(1);run(f,12,459);assert.deepEqual(f.events,[['reset',0,5],['direct',0x8c4,459],['push',459,-1,0],['state']]);assert.equal(f.w.global66b770,undefined);
});
test('wrong species helper still refuses stored action',()=>{
 const f=setup(0);run(f,12,460);assert.equal(f.events.some(r=>r[0]==='push'),false);assert.equal(f.events.at(-1)[0],'state');
});
test('mapping fault preserves identity and prevents direct call/state transition',()=>{
 const f=setup(1),error={nativeCode:73},base=f.w.invokeNativeSnowRunAndSlideVirtual;
 f.w.invokeNativeSnowRunAndSlideVirtual=(a,t,s,...args)=>{if(s===0x8bc)throw error;return base(a,t,s,...args);};
 assert.throws(()=>run(f,12,460),e=>e===error);assert.deepEqual(f.events,[['reset',0,5]]);
 assert.deepEqual(f.h.stackDiagnostics(),{frames:0,bytes:0});
});
