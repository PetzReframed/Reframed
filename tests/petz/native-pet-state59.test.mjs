import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState59} from '../../web/petz/native-pet-state59.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// State59 tug 57bb40..57c39f with hooked owner virtuals; references, fudgers,
// device rate and stack frames are real.
function fixture({cursorTug=true,draws=[396]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],ioctl=[];
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);for(const o of[0x4aa0,0x3b7c,0x4b10])constructNativeSpriteReference(a.execution['field'+o.toString(16)]);return a;};
 const actor=make(),peer=make(),toy=make(),cursor=make(),s=actor.execution;
 const controller={field0:{handle:1},field4:0,fieldc:100},sh={field2cc:controller,flag2da:0,flag2db:0,field2f8:0,field2fc:0,field300:0,field304:0};
 s.field4b1c=cursorTug?cursor:peer;s.field330c=toy;peer.execution.field330c=toy;s.field3d50={field0:{address:0x1234}};
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),global66a338:cursor,getShell:()=>sh,nextRandom:()=>draws.length>1?draws.shift():draws[0],
  callNativePetManagerVirtual:(m,slot,...args)=>events.push(['manager',slot,...args]),deviceIoControl:(h,code)=>{ioctl.push(code);return 1;},
  invokeNativeState59Virtual:(a,t,slot,...args)=>{const who=a===actor?'own':a===toy?'toy':a===peer?'peer':'other';events.push([who,slot,...args.map(x=>x===toy?'toy':x===peer?'peer':x===cursor?'cursor':x===actor?'self':typeof x==='object'&&x?'obj':x)]);
   if(slot===0x318){args[0].field0=a===actor?100:0;args[0].field4=50;return args[0];}if(slot===0x374)return 10;if(slot===0x4a0)return world.pending??1;if(slot===0x37c)return world.angle??0;if(slot===0x8d8)return 0;if(slot===0x410)return world.chance??0;if(slot===0x26c)return world.isPet??0;if(slot===0x8b4)return 99;return 0;}};
 return{heap,actor,peer,toy,cursor,s,world,events,ioctl,controller,api:createNativePetState59(world)};
}
const own=(f,slot)=>f.events.filter(e=>e[0]==='own'&&e[1]===slot);
test('cursor-tug entry disables goals, takes the held toy, sets force feedback 0.3 and requests 0x61 then 0xcb',()=>{
 const f=fixture();f.api.execute(f.actor,1,0);
 assert.deepEqual(f.events[0],['manager',0x2c,0]);assert.equal(f.s.field4aa0.fieldc,f.toy);assert.equal(f.s.flag4984,1);assert.deepEqual(f.ioctl,[3]);
 assert.deepEqual(f.events.filter(e=>e[1]===0x8b8),[['own',0x8b8,0x61],['own',0x8b8,0xcb]]);assert.deepEqual(own(f,0x820)[0],['own',0x820,0x26]);
 assert.deepEqual([f.s.field4970,f.s.field4974,f.s.field4978,f.s.field497c,f.s.field4980,f.s.field4b30],[100,50,100,50,10,0xcb]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('exit restores force feedback and calls +620(0) unless the next state is 56, 58 or 60',()=>{
 for(const next of[0x38,0x3a,0x3c,4]){const f=fixture();f.s.flag4984=1;f.s.field3d08=next;f.api.execute(f.actor,0,1);
  assert.deepEqual(f.ioctl,[3,7]);assert.equal(f.s.field3b8c,-1);assert.equal(f.s.flag214,1);assert.deepEqual(own(f,0x620),next===4?[['own',0x620,0]]:[]);}
});
test('a held tug within 10 ends through +620(1); a pending script returns first',()=>{
 const f=fixture({cursorTug:false});f.world.pending=0;f.peer.execution.field3d04=1;f.s.field4978=100;f.s.field497c=50;f.api.execute(f.actor,0,0);
 assert.deepEqual(own(f,0x620),[['own',0x620,1]]);
 const g=fixture();g.api.execute(g.actor,0,0);assert.equal(own(g,0x620).length,0);
});
test('cursor follow steps the facing toward the drag angle by at most2 and aims fudger +1e0',()=>{
 const f=fixture();f.world.pending=0;f.sh=undefined;f.world.getShell=()=>({field2cc:f.controller,flag2da:1,flag2db:0,field2f8:0,field2fc:0,field300:0,field304:0});
 f.s.flag4984=1;f.s.field4980=10;f.s.field4978=90;f.s.field497c=50;f.world.angle=80;f.links=null;f.api.execute(f.actor,0,0);
 assert.equal(f.s.field4980,12);assert.equal(f.actor.fudgers['0x1e0'].field10,12);assert.deepEqual([f.s.field4978,f.s.field497c],[100,50]);assert.equal(f.s.flag214,0);
});
test('completed scripts against a pet can hand the toy over through +61c on a 25% roll',()=>{
 const f=fixture({cursorTug:false,draws:[396,0]});f.world.pending=0;f.world.isPet=1;f.peer.execution.field3d04=0x3a;f.s.field4978=100;f.s.field497c=50;f.s.field4980=10;f.world.angle=10;f.s.field4aa0.fieldc=f.toy;
 f.world.invokeNativeState59Virtual=((base)=>(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=1;return 0;}return base(a,t,slot,...args);})(f.world.invokeNativeState59Virtual);
 f.api.execute(f.actor,0,0);assert.deepEqual(own(f,0x61c),[['own',0x61c,'toy']]);
});
test('+624 shifts the pet draw rectangle by the toy offset unless the hold keeps it within5',()=>{
 for(const [qx,expected] of[[103,[0,0]],[110,[10,0]]]){const f=fixture({cursorTug:false});let rect;
  f.world.invokeNativeState59Virtual=(a,t,slot,...args)=>{if(slot===0xe8)return 3;if(slot===0xf8){args[0].field0=100;args[0].field4=50;return args[0];}if(slot===0x328){Object.assign(args[0],{field0:0,field4:0,field8:20,fieldc:20});rect=args[0];return args[0];}
   if(slot===0x18c)return 0;if(slot===0x318){args[0].field0=qx;args[0].field4=50;return args[0];}if(slot===0x8b4)return f.s.field302c;if(slot===0x2c){rect={field0:args[0].field0,field4:args[0].field4};return;}return 0;};
  f.s.field302c=7;f.peer.execution.field4b30=0;f.api.follow(f.actor,f.toy);
  assert.deepEqual([rect.field0,rect.field4],qx===103?[0,0]:expected);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
