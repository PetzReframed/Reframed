import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeWildWestPump} from '../../web/petz/native-wild-west-pump.js';
import {createNativePetState37} from '../../web/petz/native-pet-state37.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
// Selected State37 sip with the built male cat and original trough artwork.
// The target/state and sip-event bit after the real PopScript are selected.
// Every native virtual result is retained; no natural goal or script-event claim.
test('selected original male cat sip reaches actual Trough Drinkable and original lowering animation',{skip:!process.env.PETZ_GAME_DIR&&'Set PETZ_GAME_DIR for original evidence'},async context=>{
 await runSavedPetWorldOriginal(false,context,{tickCount:55,afterLiveTicks:async({world,heap,actor:pet})=>{
  const stackBefore=heap.stackDiagnostics();for(const name of['WildWestProps','WildWestPump'])world['getNative'+name+'StackBytes']=(_a,n)=>new Uint8Array(n).fill(0xa5);
  const r=spawnSync('.venv/Scripts/python.exe',['-c',"import json,base64,os;from pathlib import Path;from server.petz.assets import PeFile;p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Wild West.env');print(json.dumps(base64.b64encode(p.get('SPR','TRGH_X1')).decode()))"],{encoding:'utf8',maxBuffer:8*1024*1024});assert.equal(r.status,0,r.stderr);const resource=new Uint8Array(Buffer.from(JSON.parse(r.stdout),'base64'));
  const priorFind=world.findResource,priorSize=world.sizeofResource,priorLoad=world.loadResource,priorLock=world.lockResource,priorFree=world.freeResource;
  world.findResource=(m,n,...args)=>{const key=(typeof n==='string'?n:n instanceof Uint8Array?String.fromCharCode(...n).split('\0')[0]:'').toUpperCase();return key==='TRGH_X1'?{troughResource:resource}:priorFind.call(world,m,n,...args);};
  world.sizeofResource=(m,r)=>r?.troughResource?r.troughResource.length:priorSize.call(world,m,r);world.loadResource=(m,r)=>r?.troughResource?r:priorLoad.call(world,m,r);world.lockResource=r=>r?.troughResource??priorLock.call(world,r);world.freeResource=r=>r?.troughResource?0:priorFree.call(world,r);
  const api=createNativeWildWestPump(world),trough=api.construct('trough',world.allocateNativePetConstruction(0x3c84),module);api.initialize('trough',trough,world.mapNativeLoadInfoId(1000),null,null);
  const s=pet.execution,t=trough.execution,links=createNativeReferenceLink(world),play=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),saved={target:s.field4b1c,action:s.field4b30,event:s.field3068,x:s.field4b70,y:s.field4b74};
  while(t.field3c24.field114.field98<t.field3c24.field114.field90)play.step(t.field3c24,{});
  links.assign(s.field4b10,trough);s.field4b30=0x19d;s.field3068=1<<17;const state=createNativePetState37(world),point=state.invoke(pet,s.field0,0x318,{},trough);s.field4b70=point.field0;s.field4b74=point.field4;
  world.getShlGlobals().field368++;let realPop=false;const selected=createNativePetState37({...world,invokeNativeState37Virtual(a,t,slot,...args){const result=state.invoke(a,t,slot,...args);if(a===pet&&slot===0x4a0&&!result){realPop=true;s.field3068=1<<17;}return result;}});selected.execute(pet,0,0);assert.equal(realPop,true);context.diagnostic(JSON.stringify({selectedState:true,event:s.field3068,drinking:t.flag3c70,level:t.field3c68,queue:t.field3c24.field114.field90}));
  assert.equal(t.flag3c70,1);assert.equal(t.field3c24.field114.words[0],frames.find(t.field3c24,'LowerA'));assert.equal(t.field3c68,0);
  let n=0;while(t.field3c24.field114.field98<t.field3c24.field114.field90){assert.ok(n++<200);play.step(t.field3c24,{});}assert.ok(n>1);
  links.assign(s.field4b10,saved.target);s.field4b30=saved.action;s.field3068=saved.event;s.field4b70=saved.x;s.field4b74=saved.y;api.deleteActor(trough);assert.throws(()=>heap.bytes(trough));assert.deepEqual(heap.stackDiagnostics(),stackBefore);Object.assign(world,{findResource:priorFind,sizeofResource:priorSize,loadResource:priorLoad,lockResource:priorLock,freeResource:priorFree});
 }});
});
