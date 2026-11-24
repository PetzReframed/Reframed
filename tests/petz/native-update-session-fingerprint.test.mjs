import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import inspector from 'node:inspector';
import {TEST_PETS} from './test-pets.js';

// A seeded two-cat session in the Family Room, for comparing two trees: a fingerprint of every world update, which
// must be the same bytes in both, and what each update cost, which is what a speed change is judged by.
//
// The world: two adult male cats of different breeds, which the test adopts through the port's own adoption path
// (native-built-pet-fixture.js), the Family Room with its Lairs and start-up Mice on the game's 1024 by 768 screen,
// the pointer resting on the floor. Nothing is forced: only platform time advances, 100 ms per update. Both cats
// are male so that no litter can start: a conception saves the mother, and these updates run synchronously, with
// no file write to wait for.
//
// Fingerprint, one line per update: published frames and their hash, random draws and the hash of the drawn values
// (traceWorld), the next pointer token, the heap's allocation counts and bytes, GoalManager requests in the update,
// each cat's hold point and goal stack, each Mouse's state. Every STATE_EVERY updates and at the end: a hash of
// every live actor's bytes as they are, and one with pointer tokens masked. A shortcut that skips an allocation, a
// pointer store or a random draw changes a line.
//  - The next pointer token is read without issuing one: scratchTokens returns the numbers issued inside it when
//    none of them names anything that still lives.
//  - A new pet's GUID is the one thing an adoption draws from the machine (UuidCreate); it is drawn here from a
//    fixed stream, as tests/petz/build-test-pets.mjs does, so two runs build the same bytes.
//
// Cost, per update: CPU time of the update (process.cpuUsage), whether a GoalManager request (51c260) ran in it,
// counted at the request's own automatic frame (51c450), and the time of each Mouse update by phase and state
// (state 1 is the idle state, 52ad70). The Case draw (4e40e0) and everything else are read from a CPU profile.
//
// Opt-in: PETZ_UPDATE_SESSION=1; the world fixtures are loaded only then, so the skipped file needs no assets.
// PETZ_UPDATE_SESSION_UPDATES (600) and _WARM (60: updates before the timed window, fingerprinted like the
// others). PETZ_UPDATE_SESSION_OUT=<prefix> writes <prefix>.identity.txt and <prefix>.timing.json;
// PETZ_UPDATE_SESSION_PROFILE=<file> writes a CPU profile of the timed window (sampling interval
// PETZ_UPDATE_SESSION_PROFILE_INTERVAL, 100 microseconds). Timing and profile differ from run to run; the
// identity file does not.
const enabled=process.env.PETZ_UPDATE_SESSION==='1';
const UPDATES=Number(process.env.PETZ_UPDATE_SESSION_UPDATES??600),WARM=Number(process.env.PETZ_UPDATE_SESSION_WARM??60),STATE_EVERY=Number(process.env.PETZ_UPDATE_SESSION_STATE_EVERY??50);
// The two cats: the test male cat and the second male cat (a Siamese).
const FIRST=TEST_PETS.maleCat,SECOND=TEST_PETS.secondMaleCat;

function fixedGuidStream(){
 const real=globalThis.crypto;let drawn=0;
 Object.defineProperty(globalThis,'crypto',{configurable:true,value:{get subtle(){return real.subtle;},randomUUID:()=>real.randomUUID(),
  getRandomValues(array){const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);for(let at=0;at<bytes.length;at+=32)bytes.set(createHash('sha256').update('update-session '+drawn++).digest().subarray(0,Math.min(32,bytes.length-at)),at);return array;}}});
 return()=>Object.defineProperty(globalThis,'crypto',{configurable:true,value:real});
}
const median=values=>{const sorted=[...values].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:null;};

test('two cats in the Family Room: a fingerprint of every update and its cost',{skip:!enabled&&'set PETZ_UPDATE_SESSION=1 (two adoptions and a session of several minutes)'},async context=>{
 const {observePlayerInteraction}=await import('./native-player-interaction-fixture.js'),{WORLD,POINTER,isMouse,traceWorld}=await import('./native-cat-mouse-fixture.js');
 const restoreCrypto=fixedGuidStream();
 try{await observePlayerInteraction(context,async owners=>{
  const {world,heap,actor,companionActor,step,log,actions,peerEvents}=owners,trace=traceWorld(world),registry=world.global66a810;
  assert.ok(companionActor,'the second cat is in the world');
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  const sprites=()=>heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(Boolean);
  const mice=sprites().filter(a=>isMouse(a)&&a.execution.flag3d5c===0);assert.equal(mice.length,2,'the two start-up Mice');
  // The next pointer token, without issuing one.
  const nextToken=()=>{let token=0;heap.scratchTokens(()=>{const raw=heap.registerStackStorage(new Uint8Array(4));token=heap.token(raw);heap.releaseStackStorage(raw);});return token;};
  // A request's candidate enumeration (51c450) takes its automatic frame once.
  let requests=0;const provide=world.getNativeGoalManagerCandidatesStackBytes;assert.equal(typeof provide,'function');
  world.getNativeGoalManagerCandidatesStackBytes=function(...args){requests++;return provide.apply(this,args);};
  // Each Mouse update, by phase and state before the update. A Mouse update does not yield.
  const mouseCost=new Map(),dispatch=world.dispatchWorldSpriteUpdateTask;let timing=false;
  world.dispatchWorldSpriteUpdateTask=function*(a,receiver,phase,...rest){
   if(!timing||!mice.includes(a))return yield* dispatch.call(this,a,receiver,phase,...rest);
   const key=`${phase}:${a.execution.field3d04}`,started=performance.now();
   try{return yield* dispatch.call(this,a,receiver,phase,...rest);}
   finally{const row=mouseCost.get(key)??{count:0,ms:0};row.count++;row.ms+=performance.now()-started;mouseCost.set(key,row);}
  };
  const fnv=(hash,bytes)=>{for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);return hash>>>0;};
  const actorBytes=()=>{const seen=new Set();let hash=0x811c9dc5;for(const a of sprites()){let own;try{own=heap.owner(a);}catch{continue;}if(seen.has(own))continue;seen.add(own);hash=fnv(hash,heap.bytes(own));}return `${seen.size}/${hash.toString(16)}`;};
  const pet=a=>{if(!live(a))return 'gone';const s=a.execution;return `${s.field1d0},${s.field1d4},${s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field40.field4}`).join('+')||'-'}`;};
  const state=index=>`state ${index} ${actorBytes()} masked ${trace.actors(heap).masked.toString(16)}`;
  const lines=[],times=[],wall=[],requested=[],stackBaseline=heap.stackDiagnostics();
  const session=process.env.PETZ_UPDATE_SESSION_PROFILE?new inspector.Session():null,post=(method,params)=>new Promise((resolve,reject)=>session.post(method,params??{},(error,result)=>error?reject(error):resolve(result)));
  try{
   for(let i=0;i<WARM+UPDATES;i++){
    if(i===WARM){timing=true;if(session){session.connect();await post('Profiler.enable');await post('Profiler.setSamplingInterval',{interval:Number(process.env.PETZ_UPDATE_SESSION_PROFILE_INTERVAL??100)});await post('Profiler.start');}}
    const before=requests,cpu=process.cpuUsage(),started=performance.now();
    step(`u${i}`,POINTER,false);
    const used=process.cpuUsage(cpu),elapsed=performance.now()-started;
    log.length=0;actions.length=0;peerEvents.length=0;
    assert.deepEqual(heap.stackDiagnostics(),stackBaseline,`automatic frames are released after update ${i}`);
    if(i>=WARM){times.push((used.user+used.system)/1000);wall.push(elapsed);requested.push(requests-before);}
    const d=heap.diagnostics();
    lines.push(`${i} ${trace.line()} t${nextToken().toString(16)} h${d.heapAllocations}/${d.globalAllocations}/${d.allocatedBytes} r${requests-before} ${pet(actor)} ${pet(companionActor)} m${mice.map(m=>live(m)?m.execution.field3d04:'x').join('')}`);
    if((i+1)%STATE_EVERY===0)lines.push(state(i));
   }
   if(session){const {profile}=await post('Profiler.stop');session.disconnect();writeFileSync(process.env.PETZ_UPDATE_SESSION_PROFILE,JSON.stringify(profile));}
  }finally{world.getNativeGoalManagerCandidatesStackBytes=provide;world.dispatchWorldSpriteUpdateTask=dispatch;}
  lines.push(state('end'));
  const identity=lines.join('\n')+'\n',digest=createHash('sha256').update(identity).digest('hex');
  // An update with a request against the median of its six nearest request-free updates.
  const free=times.filter((_,i)=>requested[i]===0),withRequest=times.filter((_,i)=>requested[i]>0),extra=[];
  for(let i=0;i<times.length;i++){if(requested[i]===0)continue;const near=[];for(let reach=1;near.length<6&&reach<=12;reach++)for(const j of[i-reach,i+reach])if(j>=0&&j<times.length&&requested[j]===0&&near.length<6)near.push(times[j]);if(near.length)extra.push(times[i]-median(near));}
  const mouse=Object.fromEntries([...mouseCost].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,row])=>[key,{count:row.count,ms:Number(row.ms.toFixed(3))}]));
  const summary={updates:times.length,requestUpdates:withRequest.length,requests:requested.reduce((a,b)=>a+b,0),medianRequestFreeMs:median(free),medianRequestMs:median(withRequest),medianRequestExtraMs:median(extra),over50Ms:times.filter(t=>t>50).length,over50MsWithRequest:withRequest.filter(t=>t>50).length,mouse};
  if(process.env.PETZ_UPDATE_SESSION_OUT){writeFileSync(process.env.PETZ_UPDATE_SESSION_OUT+'.identity.txt',identity);writeFileSync(process.env.PETZ_UPDATE_SESSION_OUT+'.timing.json',JSON.stringify({summary,times,wall,requested}));}
  context.diagnostic(`identity sha256 ${digest} lines ${lines.length} last ${lines.at(-2)}`);
  context.diagnostic('timing '+JSON.stringify(summary));
  assert.ok(withRequest.length>0,'the session contains GoalManager requests');
 },{...WORLD,primaryPet:FIRST,companionPet:SECOND});}
 finally{restoreCrypto();}
});
