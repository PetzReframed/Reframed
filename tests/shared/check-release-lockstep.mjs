// Lockstep differential gate for the release build (tools/shared/build_release.py).
// Runs the test cat pair's natural observation (the cat-pair harness:
// Family Room, ordinary world updates, only platform time advancing) twice in
// one process: once on the checked source (web/) and once on the release build,
// as separate module instances (tests/petz/release-lockstep-loader.mjs). After every
// update both instances wait for each other and compare:
//   - CRT random draws: count and value hash;
//   - published frames: count and pixel hash;
//   - the goal/plan line of both pets;
//   - every live heap and global allocation: count, sizes and bytes (SHA-1);
//   - automatic stack frames still registered;
//   - primitive values of the world's own properties (native globals);
// and at the end the bytes of every native file write (the pets' saves on
// retirement). The first difference fails both runs with its location.
// Usage (see tests/petz/check_release_lockstep.py):
//   PETZ_RELEASE_WEB=<release web dir> PETZ_LOCKSTEP_UPDATES=300 \
//   node --test --test-name-pattern=lockstep tests/shared/check-release-lockstep.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {spawnSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {BUILT_PETS,buildNativePet,nativeBuiltPetAvailable,BUILT_PET_REQUIRED} from '../petz/native-built-pet-fixture.js';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const repo=new URL('../..',import.meta.url),root=fileURLToPath(repo);
const releaseDir=process.env.PETZ_RELEASE_WEB;
const updates=Number(process.env.PETZ_LOCKSTEP_UPDATES??300),stepMs=100;
const python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
const companionBreed=BUILT_PETS.femaleCat.breed;

if(releaseDir)register('../petz/release-lockstep-loader.mjs',import.meta.url,{data:{web:new URL('web/',repo).href,release:pathToFileURL(releaseDir.replace(/[\\/]*$/,'/')).href}});

// One instance's modules: '' is the checked source, '?release' the release build.
async function modules(tag){
 const t=name=>new URL('tests/petz/'+name,repo).href+tag,w=name=>new URL('web/'+(name==='browser-system-time.js'?'shared/':'petz/')+name,repo).href+tag;
 return{
  saved:await import(t('native-saved-pet-world-fixture.js')),audio:await import(t('native-adoption-audio-fixture.js')),conception:await import(t('native-pet-conception-fixture.js')),
  time:await import(w('browser-system-time.js')),update:await import(w('native-world-update.js')),uuid:await import(w('browser-uuid-platform.js')),
 };
}

// Per-update digests meet here; the first difference rejects both instances.
function createLockstep(){
 const arrived=new Map();let failure=null;
 function compare(k,a,b){
  for(const key of Object.keys(a.digest)){
   if(JSON.stringify(a.digest[key])===JSON.stringify(b.digest[key]))continue;
   let detail='';
   if(key==='heap'){const x=a.live(),y=b.live();if(x.length!==y.length)detail=` live allocations ${x.length} / ${y.length}`;else for(let i=0;i<x.length;i++){const p=x[i],q=y[i];if(p.length!==q.length){detail=` allocation ${i}: size ${p.length} / ${q.length}`;break;}const o=p.findIndex((v,j)=>v!==q[j]);if(o>=0){detail=` allocation ${i} (size 0x${p.length.toString(16)}): first byte difference at +0x${o.toString(16)} (${p[o]} / ${q[o]})`;break;}}}
   return `update ${k}: ${key} differs: ${JSON.stringify(a.digest[key]).slice(0,300)} / ${JSON.stringify(b.digest[key]).slice(0,300)}${detail}`;
  }
  return null;
 }
 // An instance that fails outside the comparison releases the other one.
 arrive.abort=error=>{failure??=`${error?.message??error}`;for(const waiting of arrived.values())waiting.reject(Error(failure));arrived.clear();};
 return arrive;
 function arrive(tag,k,digest,live){
  if(failure)return Promise.reject(Error(failure));
  const mine={tag,digest,live};const other=arrived.get(k);
  if(!other){return new Promise((resolve,reject)=>arrived.set(k,{...mine,resolve,reject}));}
  arrived.delete(k);const [a,b]=tag===''?[mine,other]:[other,mine];const difference=compare(k,a,b);
  if(difference){failure=difference;other.reject(Error(difference));return Promise.reject(Error(difference));}
  other.resolve();return Promise.resolve();
 }
}

const hashBytes=bytes=>createHash('sha1').update(bytes).digest('hex').slice(0,16);
async function observe(context,tag,m,source,arrive,summary,pair){
 const allocations=[];
 const original=pair.primary.bytes.slice();
 const companion={name:pair.companion.name,bytes:pair.companion.bytes.slice(),definitionPath:pair.companion.definitionPath,stat:pair.companion.stat};
 const audio=m.audio.createAdoptionAudioFixture(m.audio.createAdoptionTestAudioContext(),source.sounds);
 const writes=[];
 await m.saved.runNativeSavedPetWorldFixture({source,petName:pair.primary.name,savedBytes:original,savedStat:pair.primary.stat,audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable:true,inspectSavedBytes:null,tickCount:1,familyMode:2,
  launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},companion,observeAllocation:raw=>allocations.push(raw),
  afterLiveTicks:async owners=>{
   const{world,heap,shell,filesystem,actor:father,companionActor:mother}=owners,info=mother.execution.field4b64;
   m.conception.installNativeReproductionFixturePlatform(context,owners);
   // Deterministic UUIDs, one generator per instance.
   let seed=0x2545f491;Object.assign(world,m.uuid.createBrowserUuidPlatform({crypto:{getRandomValues(bytes){for(let i=0;i<bytes.length;i++){seed=Math.imul(seed^(seed>>>15),0x2c1b3c6d)+0x297a2d39|0;bytes[i]=seed>>>24;}return bytes;}}}).hostServices);
   const stackNames=[...readFileSync(new URL('web/petz/browser-native-application.js',repo),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(x=>x[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
   for(const name of stackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
   for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
   const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
   Object.assign(world,m.time.createBrowserSystemTime({now}).hostServices,m.time.createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
   let draws=0,rng=0x811c9dc5;const nextRandom=world.nextRandom;world.nextRandom=function(...args){const value=nextRandom.apply(this,args);draws++;rng=Math.imul(rng^value,16777619)>>>0;return value;};
   let frames=0,frameHash=0x811c9dc5,last;
   Object.defineProperty(world,'lastFamilyFrame',{configurable:true,get(){return last;},set(value){last=value;frames++;const v=new Int32Array(value.buffer,value.byteOffset,value.byteLength>>2);for(let i=0;i<v.length;i++)frameHash=Math.imul(frameHash^v[i],16777619);frameHash>>>=0;}});
   const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
   const liveAllocations=()=>{for(let i=allocations.length-1;i>=0;i--)if(!live(allocations[i]))allocations.splice(i,1);return allocations;};
   const goal=a=>{if(!live(a))return 'retired';const g=a.execution.field3d50?.field14?.[0];return g?`${g.field4}/${g.field44}`:'-';};
   const globals=()=>{const out=[];for(const key of Object.keys(world).sort()){const v=world[key];if(v===null||['number','string','boolean'].includes(typeof v))out.push(key+'='+v);}return hashBytes(Buffer.from(out.join('\n')));};
   async function commitNativeWrite(intent){assert.equal(intent.kind,'write');writes.push(intent.relativePath+':'+hashBytes(intent.bytes));}
   async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
   const update=m.update.createNativeWorldUpdate(shell,world);
   for(let k=0;k<updates&&(info.field5bb90===null||info.field5bb90===0);k++){
    const t0=performance.now();await finish(update.updateTask());summary.times.push(performance.now()-t0);elapsed+=stepMs;
    const heapNow=liveAllocations(),h=createHash('sha1');for(const raw of heapNow){h.update(Uint32Array.of(raw.length));h.update(raw);}
    const digest={rng:[draws,rng],frames:[frames,frameHash],goals:[goal(father),goal(mother)],heap:[heapNow.length,h.digest('hex').slice(0,16)],stack:heap.stackDiagnostics().frames,globals:globals(),writes:writes.length};
    summary.last=digest;summary.updates=k+1;
    await arrive(tag,k,digest,liveAllocations);
    if(!live(father)||!live(mother))break;
   }
   return{commitNativeWrite,companionRetired:!live(mother),primaryRetired:!live(father)};
  }});
 summary.writes=writes;
}

test('release lockstep: checked source and release build agree update by update',async context=>{
 if(!releaseDir){context.skip('PETZ_RELEASE_WEB names the release build to compare');return;}
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)||!nativeBuiltPetAvailable()){context.skip(BUILT_PET_REQUIRED);return;}
 // The test cat pair, built through the port's adoption (tests/petz/native-built-pet-fixture.js): the female cat is
 // adopted into the male cat's home. Both instances start from the same bytes.
 const primary=await buildNativePet(BUILT_PETS.maleCat),pair={primary,companion:await buildNativePet(BUILT_PETS.femaleCat,primary)};
 const result=spawnSync(python,['-c',`import json;from tests.petz.native_saved_pet_world_inputs import payload;print(json.dumps(payload(companion=${JSON.stringify(companionBreed)})))`],{cwd:root,encoding:'utf8',maxBuffer:1024*1024*1024});assert.equal(result.status,0,result.stderr);
 const [checked,release]=[await modules(''),await modules('?release')];
 const arrive=createLockstep(),summaries={'':{times:[]},'?release':{times:[]}};
 const runs=[['',checked],['?release',release]].map(([tag,m])=>observe(context,tag,m,JSON.parse(result.stdout),arrive,summaries[tag],pair).catch(error=>{const message=`${tag===''?'checked':'release'} instance failed after ${summaries[tag].updates??0} updates: ${error?.message??error}`;arrive.abort(message);throw Error(message);}));
 const outcomes=await Promise.allSettled(runs);
 const failed=outcomes.find(o=>o.status==='rejected');if(failed)throw failed.reason;
 assert.deepEqual(summaries['?release'].writes,summaries[''].writes,'native file writes (saved pets) differ');
 const median=v=>[...v].sort((a,b)=>a-b)[v.length>>1]?.toFixed(1);
 context.diagnostic(`LOCKSTEP updates=${summaries[''].updates} identical; final ${JSON.stringify(summaries[''].last)}; writes ${summaries[''].writes.length}; median ms checked ${median(summaries[''].times)} release ${median(summaries['?release'].times)}`);
});
