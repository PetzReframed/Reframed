import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gameFiles,gameFilesAvailable} from './game-files.mjs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteShel} from '../../web/petz/native-sprite-shel.js';
import {createNativeFilmstripPlayback} from '../../web/petz/native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {createNativeToyPickup} from '../../web/petz/native-toy-pickup.js';
import {createNativeAlpoUpdatePhases} from '../../web/petz/native-alpo-update-phases.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';

// Original SPR records from the named asset tree; production filmstrip stepping,
// rectangle publication and jewel sparkle selection. No host gift/browser claim.
test('all four original jewels gain bounds and play resting, held, dropped and sparkle frames',{skip:!gameFilesAvailable},()=>{
 const names=['Ruby','Diamond','Emerald','Sapphire'],files=gameFiles(...names.map(n=>`Resource/Toyz/${n}.toy`));
 for(const [index,name] of names.entries()){
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`),resource=module.resources.find(r=>r.type==='SPR'&&!r.name.endsWith('_AWAY'));
  const bytes=Buffer.from(files[index].subarray(resource.offset,resource.offset+resource.size));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),resource.sha256,name);
  const count=bytes.readUInt32LE(0),base=4+count*4,groups=[];let first=0;
  for(let i=0;i<count;i++){
   const start=base+bytes.readUInt32LE(4+i*4),length=bytes[start],frames=bytes.readUInt32LE(start+length+6),records=start+length+10;
   groups.push({field14:first,field1c:frames,field18:new Uint8Array(bytes.subarray(records,records+24*frames)),field10:new Uint8Array(bytes.subarray(start+1,start+length+2))});first+=frames;
  }
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>assert.fail('an active animation needs no sparkle RNG')};
  const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=actor.execution;
  const film={fieldc:1,field112:-1,field118:0,field10:new Uint8Array(256),field114:{field90:0,field98:0,words:Array(128).fill(0)},field148:{field88:groups.length,field84:groups}};
  s.field3c24=film;s.field3b64=null;s.flag3665=0;
  const play=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),api=createNativeSpriteShel(world,createNativeToyUpdateVirtuals(world));
  const tick=()=>api.runUpdate(actor,()=>{s.flag3690=1;});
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
   // The host's SetUsed finds no UsedA and queues a pending drop. Exercise
   // the real input phase from empty bounds and missing GrabbedA, before
   // the fixed update publishes the original DroppedA rectangle.
   play.reset(film,0);film.field112=-1;play.selectNamed(film,'GrabbedA');
   assert.equal(film.field114.field90,0);[s.field140,s.field144,s.field148,s.field14c]=[300,400,300,400];
   const giver=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);
   Object.assign(world,{resolveReferenceLinkHead:(a,offset)=>a.execution['field'+offset.toString(16)],global66a338:{},global66a088:{fieldc:null},global66a098:{fieldc:null},getShlGlobals:()=>({field2f8:-1000,field2fc:-1000}),notifyNativeToyPickup:()=>{}});
   const real=createNativeToyUpdateVirtuals(world),dispatch=(a,t,slot,...args)=>slot===0x2a8?undefined:slot===0x19c?createNativeToyPickup(world,dispatch).release(a,...args):real(a,t,slot,...args); // real release with a sound sink
   dispatch(actor,s.field0,0x274,giver);assert.equal(s.field3c58,giver);
   s.field3b64={field10c:3};s.flag3667=1;s.flag3666=1;s.field3ad8=-1;
   createNativeAlpoUpdatePhases(actor,world,()=>{},dispatch).runInputPhase();
   assert.equal(s.field3c58,null);assert.equal(s.field3c48,giver);
   assert.ok(film.field114.field90>0,'pending drop queues authored DroppedA/RestingA');
   s.field3b64=null;tick();assert.equal(film.field112,frames.find(film,'DroppedA'));
   assert.ok(s.field148>s.field140&&s.field14c>s.field144,'host-offered Sapphire receives bounds');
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
