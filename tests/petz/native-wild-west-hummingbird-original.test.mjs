import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripCacheDestruction} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeWildWestHummingBird} from '../../web/petz/native-wild-west-hummingbird.js';
import {createNativeKitchenPropPhases} from '../../web/petz/native-kitchen-prop-phases.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';
const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
// Original film, complete actor bodies and shared Host routing. Alpo admission,
// movement publication and base updates are isolated from public room gameplay.
test('original Wild West HummingBird flies both ways, deactivates without deletion, relaunches and fully releases its film',{skip:!process.env.PETZ_GAME_DIR},context=>{
 const r=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json,base64;from pathlib import Path;from server.petz.assets import PeFile;p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Wild West.env');print(json.dumps(base64.b64encode(p.get('SPR','HUMMINGBIRD')).decode()))"],{encoding:'utf8',maxBuffer:1024*1024});assert.equal(r.status,0,r.stderr);const resource=new Uint8Array(Buffer.from(JSON.parse(r.stdout),'base64'));
 exerciseFlights(resource,context);
});

test('authored Wild West HummingBird parses both flight strips and relaunches after crossing the room',context=>{
 const frames=(count,left)=>Array.from({length:count},(_,index)=>({left,top:-2,width:5+index,height:4}));
 const bytes=authoredNativeFilmstripGroups([
  ['HumBirdLftAnim',frames(3,-4)],
  ['HumBirdRtAnim',frames(4,-1)],
 ]);
 const [right,left]=exerciseFlights(bytes,context);
 assert.ok(right.has(5),'rightward flight plays the third frame of HumBirdRtAnim');
 assert.ok(left.has(1),'leftward flight plays the second frame of HumBirdLftAnim');
});

function exerciseFlights(resource,context){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag18:0,flag2d:1,field38:'',field368:0,field518:{},field528:[],field52c:0,field51c:[],field520:0},positions=[],selected=new Set(),draws=[];let joins=0,initialFrame;
 const world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>shell,getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic(){},updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeWildWestHummingBirdStackBytes:(_a,n)=>{const bytes=new Uint8Array(n).fill(0xa5);if(n===0x444)initialFrame=bytes;return bytes;},mapNativeLoadInfoId:x=>x,nextRandom:()=>draws.length?draws.shift():0,
  findResource:(_m,name)=>{const key=(typeof name==='string'?name:String.fromCharCode(...name).split('\0')[0]).toUpperCase();assert.equal(key,'HUMMINGBIRD');return{bytes:resource};},sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){},registerNativeWildWestHummingBird(){},moveNativeWildWestHummingBirdHere:()=>joins++,
  invokeNativeWildWestHummingBirdVirtual(a,t,slot,...args){if(slot===0x1f4){assert.equal(args[0].field0,4000);assert.equal(args[0].backing.byteOffset-initialFrame.byteOffset,0x14);assert.equal(heap.readPointer(initialFrame,8),a);return;}if(slot===0x2b8)return 0;if(slot===0x2c){assert.ok(args[0].field8>args[0].field0);assert.ok(args[0].fieldc>args[0].field4);return;}if(slot===0x38){positions.push(args.slice(1));return args[0];}assert.equal(slot,0x1f8);}};
 initializeNativeFilmstripCache(world,heap);const api=createNativeWildWestHummingBird(world),actor=api.construct(world.allocateNativePetConstruction(0x3c7c),module),s=actor.execution;api.initialize(actor,4000,null);assert.equal(joins,0);const film=s.field3c24,play=createNativeFilmstripPlayback(world),phases=createNativeKitchenPropPhases(world);world.runNativeKitchenPropBaseUpdate=function*(){play.step(film,{});selected.add(film.field112);};
 const results=[],flightFrames=[];for(const direction of[0,4]){selected.clear();positions.length=0;draws.push(direction,36);api.launch(actor);assert.equal(s.flag3c6c,1);assert.equal(s.field3c64,191);let ticks=0;while(s.flag3c6c){assert.ok(ticks++<150);phases.invokeHost(actor,s.field3430.field0,8);}assert.equal(heap.bytes(actor).length,0x3c7c);assert.ok(positions.length>=100);assert.equal(s.field3c60,direction? -26:1060);assert.equal(s.field3c64,191);const length=positions.length;phases.invokeHost(actor,s.field3430.field0,8);assert.equal(positions.length,length);flightFrames.push(new Set(selected));results.push({direction:s.field3c68,ticks,positions:length,x:s.field3c60});}
 const frames=new Set([...flightFrames[0],...flightFrames[1]]);assert.ok(frames.size>2);assert.equal(joins,2);context.diagnostic(JSON.stringify({flights:results,frames:frames.size}));api.deleteActor(actor);const cache=getNativeFilmstripCache(world);assert.equal(cache.field4,1);assert.equal(cache.field0[0].field0,0);assert.equal(cache.field0[0].field88,0);world.getNativeFilmstripCacheDestructionStackBytes=n=>new Uint8Array(n);createNativeFilmstripCacheDestruction(world).destroy(cache);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});
 return flightFrames;
}
