import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteShel} from '../../web/petz/native-sprite-shel.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeToyPickup} from '../../web/petz/native-toy-pickup.js';
import {createNativeAlpoUpdatePhases} from '../../web/petz/native-alpo-update-phases.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

function jewel(world,module,groups){
 const construct=()=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);
 const actor=construct(),s=actor.execution;
 const film={fieldc:1,field112:-1,field118:0,field10:new Uint8Array(256),field114:{field90:0,field98:0,words:Array(128).fill(0)},field148:{field88:groups.length,field84:groups}};
 s.field3c24=film;s.field3b64=null;s.flag3665=0;
 const play=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),api=createNativeSpriteShel(world,createNativeToyUpdateVirtuals(world));
 const tick=()=>api.runUpdate(actor,()=>{s.flag3690=1;});
 return {world,actor,s,film,play,frames,tick,construct};
}

function dropSapphire({world,actor,s,film,play,frames,tick,construct}){
 // SetUsed has no UsedA to select. Run the pending host drop with a
 // missing GrabbedA before the next Sprite_Shel update publishes bounds.
 play.reset(film,0);film.field112=-1;play.selectNamed(film,'GrabbedA');
 assert.equal(film.field114.field90,0);
 [s.field140,s.field144,s.field148,s.field14c]=[300,400,300,400];
 const giver=construct();
 Object.assign(world,{resolveReferenceLinkHead:(a,offset)=>a.execution['field'+offset.toString(16)],global66a338:{},global66a088:{fieldc:null},global66a098:{fieldc:null},getShlGlobals:()=>({field2f8:-1000,field2fc:-1000}),notifyNativeToyPickup:()=>{}});
 const real=createNativeToyUpdateVirtuals(world),dispatch=(a,t,slot,...args)=>slot===0x2a8?undefined:slot===0x19c?createNativeToyPickup(world,dispatch).release(a,...args):real(a,t,slot,...args);
 dispatch(actor,s.field0,0x274,giver);assert.equal(s.field3c58,giver);
 s.field3b64={field10c:3};s.flag3667=1;s.flag3666=1;s.field3ad8=-1;
 createNativeAlpoUpdatePhases(actor,world,()=>{},dispatch).runInputPhase();
 assert.equal(s.field3c58,null);assert.equal(s.field3c48,giver);
 assert.ok(film.field114.field90>0,'pending drop queues DroppedA and RestingA');
 s.field3b64=null;tick();
 assert.equal(film.field112,frames.find(film,'DroppedA'));
 assert.ok(s.field148>s.field140&&s.field14c>s.field144,'host-offered Sapphire receives bounds');
}

test('authored Sapphire gains bounds on the first host drop update and plays both sparkle frames',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,nextRandom:()=>assert.fail('the drop animation needs no sparkle RNG')};
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(entry=>entry.container==='Toyz/Sapphire.toy');
 const frame=(left,top,width,height)=>({left,top,width,height});
 const bytes=authoredNativeFilmstripGroups([
  ['RestingA',[frame(-4,-5,8,10)]],
  ['DroppedA',[frame(-7,-5,14,11),frame(-6,-7,12,13)]],
  ['HiLiteA',[frame(-3,-4,6,7),frame(-5,-5,9,10)]],
 ]);
 const vector={field0:null,field4:0,field8:0};
 assert.equal(createNativeFilmstripLoading(world).parse({vector},bytes),true);
 const groups=Array.from({length:vector.field4},(_,i)=>vector.field0[i]);
 const f=jewel(world,module,groups),{s,film,frames,tick}=f;
 const size=()=>[s.field148-s.field140,s.field14c-s.field144];
 assert.equal(frames.find(film,'GrabbedA'),-1);
 dropSapphire(f);
 assert.deepEqual(size(),[14,11]);
 tick();assert.deepEqual(size(),[12,13]);
 tick();assert.deepEqual(size(),[8,10]);
 assert.equal(film.field114.field98,film.field114.field90);

 let draws=0;
 world.nextRandom=()=>{draws++;return 0;};
 tick();
 const first=frames.find(film,'HiLiteA');
 assert.deepEqual([draws,film.field112,size()],[2,first,[6,7]]);
 world.nextRandom=()=>assert.fail('the queued sparkle needs no chance draw');
 tick();assert.deepEqual([film.field112,size()],[first+1,[9,10]]);
});

async function jewelStrips(names){
 if(process.env.PETZ_VERIFY_RETAIL!=='1'){
  return names.map((name,index)=>{
   const frame=(width,height)=>({left:-3-index,top:-6,width:width+index,height});
   const groups=[['RestingA',[frame(8,9)]],['DroppedA',[frame(9,11),frame(11,8)]],['HiLiteA',[frame(8,10),frame(10,12)]]];
   if(name!=='Sapphire')groups.push(['GrabbedA',[frame(10,9)]]);
   return authoredNativeFilmstripGroups(groups);
  });
 }
 const paths=names.map(name=>`Resource/Toyz/${name}.toy`);
 const {readFile}=await import('node:fs/promises');
 const {join}=await import('node:path');
 const files=process.env.PETZ_GAME_DIR
  ? await Promise.all(paths.map(path=>readFile(join(process.env.PETZ_GAME_DIR,path))))
  : (await import('./game-files.mjs')).gameFiles(...paths);
 return names.map((name,index)=>{
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`);
  const resource=module.resources.find(r=>r.type==='SPR'&&!r.name.endsWith('_AWAY'));
  const bytes=files[index].subarray(resource.offset,resource.offset+resource.size);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),resource.sha256,name);
  return bytes;
 });
}

test('all four jewels gain bounds and play resting, held, dropped and sparkle frames',async()=>{
 const names=['Ruby','Diamond','Emerald','Sapphire'],strips=await jewelStrips(names);
 for(const [index,name] of names.entries()){
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`);
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>assert.fail('an active animation needs no sparkle RNG')};
  const vector={field0:null,field4:0,field8:0};
  assert.equal(createNativeFilmstripLoading(world).parse({vector},strips[index]),true,name);
  const groups=Array.from({length:vector.field4},(_,i)=>vector.field0[i]);
  const f=jewel(world,module,groups),{s,film,play,frames,tick}=f;
  for(const group of ['RestingA','GrabbedA','DroppedA']){
   play.reset(film,0);play.selectNamed(film,group);
   if(!film.field114.field90){assert.equal(name,'Sapphire');assert.equal(group,'GrabbedA');assert.ok(s.field148>s.field140&&s.field14c>s.field144,'missing held group keeps the visible resting frame');continue;}
   [s.field140,s.field144,s.field148,s.field14c]=[300,400,300,400];
   while(film.field114.field98<film.field114.field90){
    const before=film.field114.field98;tick();assert.ok(film.field114.field98>before);
    const rect=frames.rectangle(film,{},film.field112);
    assert.ok(s.field148>s.field140&&s.field14c>s.field144,`${name} ${group} gains visible bounds`);
    assert.deepEqual([s.field148-s.field140,s.field14c-s.field144],[rect.field8-rect.field0,rect.fieldc-rect.field4]);
   }
  }
  if(name==='Sapphire'){
   dropSapphire(f);
   while(film.field114.field98<film.field114.field90)tick();
  }
  // Both original percentage draws succeed. The newly queued sparkle must step
  // in this same update, then advance to completion without more chance draws.
  let draws=0;world.nextRandom=()=>{draws++;return 0;};tick();
  const spark=groups.find(g=>String.fromCharCode(...g.field10).replace(/\0.*$/,'')==='HiLiteA');
  assert.ok(spark);assert.equal(draws,2);assert.equal(film.field112,spark.field14);
  const seen=new Set([film.field112]);world.nextRandom=()=>assert.fail('sparkle still playing');
  while(film.field114.field98<film.field114.field90){tick();seen.add(film.field112);}
  assert.equal(seen.size,spark.field1c);assert.ok(seen.size>1,`${name} sparkle animates`);
 }
});
