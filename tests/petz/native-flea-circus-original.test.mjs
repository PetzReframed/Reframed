import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {gameFilesAvailable,python} from './game-files.mjs';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {initializeNativeFilmstripCacheLifetime} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeFleaCircus,NATIVE_FLEA_CIRCUS as D} from '../../web/petz/native-flea-circus.js';

function performFleaAct(bytes){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),exits=[],sounds=[],shell={flag18:0,field368:20,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,...createNativeApplicationSplashCrt().hostServices,registerNativeExitHandler:f=>exits.push(f),getShlGlobals:()=>shell,nextRandom:()=>0,getRawMemoryErrorState:()=>({}),updateInitGasGuage(){},getNativeFilmstripStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n),getNativeFleaCircusStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  findResource:(_m,name,type)=>{assert.deepEqual([name.toUpperCase(),type.toUpperCase()],['FLEA_X1','SPR']);return {bytes};},
  sizeofResource:(_m,r)=>r.bytes.length,loadResource:(_m,r)=>r,lockResource:r=>r.bytes,freeResource(){}};
 initializeNativeFilmstripCacheLifetime(world,heap);
 const films=createNativeFilmstripLoading(world),play=createNativeFilmstripPlayback(world);
 const film=films.construct(world.allocateNativePetConstruction(0x150),null);
 assert.equal(films.load(film,'Flea_X1.spr'),true);
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(D.size),'alpo'),s=actor.execution;
 const rect=nativeActorRecordViews(heap,actor).record(0x140,16);
 Object.assign(rect,{field0:300,field4:400,field8:300,fieldc:400});
 s.field0={module:D};s.field3c24=film;
 const api=createNativeFleaCircus(world,(_a,_t,slot,...args)=>{assert.equal(slot,0x2a4);sounds.push(args.slice(1));});
 api.tail(actor);
 play.selectNamed(film,'RestingA');
 function tick(){
  let stepped=false;
  api.runUpdate(actor,()=>{stepped=play.step(film,rect);});
  return {stepped,group:String.fromCharCode(...film.field10.subarray(0,film.field10.indexOf(0))),
   frame:film.field112,grabbable:s.flag3667===1,bounds:[rect.field0,rect.field4,rect.field8,rect.fieldc]};
 }
 const resting=tick();
 assert.equal(resting.group,'RestingA');
 assert.equal(resting.grabbable,true);
 assert.deepEqual(sounds,[[0,0,100,0,0]]);
 shell.field368=21;

 const played=[];
 while(film.field114.field98<film.field114.field90){
  assert.ok(played.length<256,'the act queue drains');
  const row=tick();
  assert.equal(row.stepped,true);
  if(row.group==='AnimatingA')assert.equal(row.grabbable,false);
  played.push(row);
 }
 const done=tick();
 assert.equal(done.stepped,false);
 assert.equal(done.group,'RestingA');
 assert.equal(done.grabbable,true);
 assert.equal(sounds.length,1);

 s.field3c24=null;
 world.freeNativePetConstruction(actor);
 createNativeTextureBitmap(world).destroy(film,1);
 for(const exit of exits)exit();
 assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});
 assert.equal(heap.stackDiagnostics().frames,0);
 return {resting,played};
}

test('authored Flea Circus plays both acts with changing bounds and restores grabbing',()=>{
 const frame=(left,top,width,height)=>({left,top,width,height});
 const {resting,played}=performFleaAct(authoredNativeFilmstripGroups([
  ['RestingA',[frame(-3,-2,6,4)]],
  ['AnimatingA',[frame(-5,-4,10,8),frame(-2,-1,4,2),frame(-4,-3,8,6)]],
 ]));
 const act=[
  [1,false,[295,396,305,404]],
  [2,false,[298,399,302,401]],
  [3,false,[296,397,304,403]],
 ];
 assert.deepEqual(resting.bounds,[297,398,303,402]);
 assert.deepEqual(played.map(row=>row.group),[...Array(6).fill('AnimatingA'),'RestingA']);
 assert.deepEqual(played.map(row=>[row.frame,row.grabbable,row.bounds]),[...act,...act,[0,true,[297,398,303,402]]]);
});

test('original Flea Circus plays both complete 41-frame acts and restores resting grabability',{skip:!gameFilesAvailable&&'Imported Petz resources and project Python required'},context=>{
 const loaded=spawnSync(python,['-c',"import base64;from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;print(base64.b64encode(PeFile(game_file('Resource/Toyz/Flea Circus.toy')).get('SPR','FLEA_X1')).decode())"],
  {cwd:new URL('../..',import.meta.url),encoding:'utf8',maxBuffer:2*1024*1024});
 assert.equal(loaded.status,0,loaded.error?.message??loaded.stderr);
 const {played}=performFleaAct(new Uint8Array(Buffer.from(loaded.stdout.trim(),'base64')));
 const frames=played.filter(row=>row.group==='AnimatingA').map(row=>row.frame);
 const distinctActFrames=new Set(frames).size,repeatedAct=frames.filter((index,i)=>index<frames[i-1]).length;
 assert.equal(distinctActFrames,41);
 assert.ok(frames.length>=82);
 assert.equal(repeatedAct,1);
 context.diagnostic(JSON.stringify({steps:played.length,active:frames.length,distinctActFrames,repeatedAct}));
});
