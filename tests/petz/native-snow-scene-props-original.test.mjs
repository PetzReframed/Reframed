import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeSnowSceneProps} from '../../web/petz/native-snow-scene-props.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';

const module={container:'Area/Snow Scene.env',sha256:'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'};
// Component acceptance: actual original SPR loading, prop bodies and ownership.
// Area admission/Alpo initialization are isolated; this does not claim natural
// day/night selection or public room entry. Day and night are explicit cases.
test('original SnowLites and Smoke initialize native films, replay actual groups and retire sprite owners',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const result=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Snow Scene.env');print(json.dumps({n:base64.b64encode(p.get('SPR',n)).decode() for n in ['SNOWLITESNIGHT','SNOWSMOKE']}))"],{encoding:'utf8',maxBuffer:4*1024*1024});assert.equal(result.status,0,result.stderr);
 const payload=JSON.parse(result.stdout),resources=Object.fromEntries(Object.entries(payload).map(([k,v])=>[k,new Uint8Array(Buffer.from(v,'base64'))]));
 for(const [kind,night]of[['lights',0],['smoke',0],['smoke',1]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag18:0,flag2d:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0},bounds={field0:0,field4:0,field8:0,fieldc:0},events=[];
  const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeSnowScenePropsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),mapNativeLoadInfoId:x=>x,
   findResource:(_module,name)=>{const key=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0];assert.ok(resources[key.toUpperCase()],key);return{bytes:resources[key.toUpperCase()]};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},nextRandom:()=>assert.fail('these original prop bodies do not draw random numbers'),registerNativeSnowSceneProp:()=>events.push('register'),moveNativeSnowScenePropHere:()=>events.push('here'),
   invokeNativeSnowScenePropVirtual(_a,_t,slot,...args){if(slot===0x1f4){assert.equal(args[0].field0,4000);assert.equal(args[1],4);}else if(slot===0x2c){for(const key of['field0','field4','field8','fieldc'])bounds[key]=args[0][key];}else assert.equal(slot,0x1f8);}};
  initializeNativeFilmstripCache(world,heap);const api=createNativeSnowSceneProps(world),actor=api.construct(kind,world.allocateNativePetConstruction(0x3c74),module);actor.execution.flag3c60=night;api.initialize(actor,4000,null);
  const film=actor.execution.field3c24,shared=film.field148,frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),name=kind==='lights'?'snowscenelites':night?'SmokeNight':'SmokeDay',first=frames.find(film,name),count=film.field114.field90;
  assert.ok(first>=0);assert.ok(count>0);assert.equal(film.field112,0);assert.ok(bounds.field8>bounds.field0&&bounds.fieldc>bounds.field4);assert.deepEqual(events,['register','here']);
  const seen=[];while(playback.step(film,bounds)){seen.push(film.field112);assert.ok(seen.length<1000);}assert.equal(seen.length,count);assert.equal(seen[0],first);
  const phases=createNativeKitchenPropPhases(world);world.runNativeKitchenPropBaseUpdate=()=>{assert.equal(kind,'lights');playback.step(film,bounds);};shell.field368=3;phases.invokeHost(actor,actor.execution.field3430.field0,8);assert.equal(film.field114.field90,count);assert.equal(film.field114.field98,kind==='lights'?1:0);
  context.diagnostic(JSON.stringify({kind,night,group:name,first,count,bounds}));api.deleteActor(actor,1);assert.equal(shared.field0,0);assert.equal(shared.field88,0);assert.throws(()=>heap.bytes(actor));assert.equal(heap.stackDiagnostics().frames,0);
 }
});
