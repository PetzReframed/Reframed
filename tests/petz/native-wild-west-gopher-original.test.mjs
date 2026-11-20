import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeWildWestGopher} from '../../web/petz/native-wild-west-gopher.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
// Isolated original artwork acceptance. Native admission/dirty propagation and
// probability results are selected endpoints; this does not claim mini-game play.
test('original gopher overlay arrival and both selected idle films use actual loader/playback and cleanup',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const p=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Petz 5 Rez.dll');print(json.dumps(base64.b64encode(p.get('SPR','PRARIEDOGHOST')).decode()))"],{encoding:'utf8',maxBuffer:8*1024*1024});assert.equal(p.status,0,p.stderr);const resource=new Uint8Array(Buffer.from(JSON.parse(p.stdout),'base64'));
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag18:0,flag2d:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0},bounds={};let chosen=0;
 const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeWildWestGopherStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),mapNativeLoadInfoId:x=>x,
  findResource:(_module,name)=>{const key=typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0];assert.equal(key.toUpperCase(),'PRARIEDOGHOST');return{bytes:resource};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},registerNativeWildWestGopher(){},moveNativeWildWestGopherHere(){},
  invokeNativeWildWestGopherVirtual(_a,_t,slot,...args){if(slot===0x1f4){assert.equal(args[0].field0,4000);assert.equal(args[1],4);}else if(slot===0x2c){for(const k of['field0','field4','field8','fieldc'])bounds[k]=args[0][k];}else if(slot===0x28)return bounds;else if(slot===0x2b8)return args[0]===50?chosen:1;else assert.ok([0x48,0x1f8].includes(slot));}};
 initializeNativeFilmstripCache(world,heap);const api=createNativeWildWestGopher(world),actor=api.construct(world.allocateNativePetConstruction(0x3c74),module);api.initialize(actor,4000,null);const s=actor.execution,film=s.field3c24,shared=film.field148,frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),phases=createNativeKitchenPropPhases(world);
 assert.ok(bounds.field8>bounds.field0&&bounds.fieldc>bounds.field4);assert.ok(frames.find(film,'PDArriveanim')>=0);const visited=new Set();let steps=0;
 const drain=()=>{while(film.field114.field90>film.field114.field98){assert.ok(steps<1000);if(playback.step(film,bounds)){visited.add(film.field112);steps++;}}};drain();
 world.runNativeKitchenPropBaseUpdate=()=>{};for(const [gate,name]of[[0,'PDIdle00anim'],[1,'PDIdle01anim']]){chosen=gate;phases.invokeHost(actor,s.field3430.field0,8);assert.equal(film.field114.words[0],frames.find(film,name));assert.ok(film.field114.field90>0);drain();}
 assert.ok(visited.size>10);context.diagnostic(JSON.stringify({selectedIdleGates:true,steps,frames:visited.size,bounds}));api.deleteActor(actor);assert.equal(shared.field0,0);assert.equal(shared.field88,0);assert.throws(()=>heap.bytes(actor));assert.equal(heap.stackDiagnostics().frames,0);
});
