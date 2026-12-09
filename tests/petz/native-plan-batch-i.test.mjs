import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanLureMouse} from '../../web/petz/native-plan-lure-mouse.js';
import {createNativePlanPutToBed} from '../../web/petz/native-plan-put-to-bed.js';
import {createNativePlanTugOnSprite} from '../../web/petz/native-plan-tug-on-sprite.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativePlanRunAwayFromSprite} from '../../web/petz/native-plan-run-away-from-sprite.js';
import {createNativePetLureMouse} from '../../web/petz/native-pet-lure-mouse.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from '../../web/petz/native-pet-utility-sprites.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

// Plans49 lureMouse, 70 putToBed, 106 tugOnSprite and 76 runAwayFromSprite
// through their owner/manager hooks, plus the Pet lure-mouse helpers.
const kinds={
 lure:{id:49,create:createNativePlanLureMouse,owner:'invokeNativeLureMousePlanVirtual',manager:'invokeNativeLureMousePlanManagerVirtual'},
 bed:{id:70,create:createNativePlanPutToBed,owner:'invokeNativePutToBedPlanVirtual',manager:'invokeNativePutToBedPlanManagerVirtual'},
 tug:{id:106,create:createNativePlanTugOnSprite,owner:'invokeNativeTugOnSpritePlanVirtual',manager:'invokeNativeTugOnSpritePlanManagerVirtual'},
 run:{id:76,create:createNativePlanRunAwayFromSprite,owner:'invokeNativeRunAwayFromSpritePlanVirtual',manager:'invokeNativeRunAwayFromSpritePlanManagerVirtual'},
};
function fixture(kind,phase,{status=1,role=0,attempts=0,progress=0,draws=[],returns={},peerGoal={field4:0x4a,field78:0},targetGoal={field4:14},shell={field2ac:0,field2b0:0,field2b4:640,field2b8:480,flag3ef:0},changeId=null,fields={}}={}){
 const k=kinds[kind],events=[],empty={tag:'empty'},manager={tag:'manager'},peerManager={tag:'peerManager'},targetManager={tag:'targetManager'};
 const helper={execution:{field0:NATIVE_UTILITY_SPRITE_VTABLES.root,field140:100,field144:200,field148:140,field14c:260}};
 const peer={execution:{field0:{address:0x5b92d8},field3d50:peerManager}},target={execution:{field0:{address:0x5b88c0},field3d50:targetManager}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field4aec:helper,field3e04:10,field3dd8:constructNativeSpriteReference({}),...fields},fudgers:{'0x20c8':{field0:0}}};helper.field130={field4:0};target.field130={field4:0};
 const plan={field4:k.id,field14:target,field24:peer,field28:role,field34:status,field38:phase,field3c:progress,field40:attempts,field58:0,field70:0,field74:0,field78:0,field7c:0};
 const name=x=>x===actor?'A':x===peer?'P':x===empty?'E':x===plan?'L':x===helper?'H':x===target?'T':x;
 const heads=new Map(),head=x=>{if(!heads.has(x)){const h={};h.field4=h;h.field8=h;heads.set(x,h);}return heads.get(x);};
 const pending=[...draws],world={global66acf8:empty,getShell:()=>shell,resolveReferenceLinkHead:x=>head(x),nextRandom:()=>pending.length?pending.shift():0,
  [k.owner]:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);if(changeId===slot)plan.field4=999;const r=returns[slot];return typeof r==='function'?r(...args):r;},
  [k.manager]:(receiver,t,slot,...args)=>{events.push(['m',receiver===manager?'own':receiver===peerManager?'peer':'target',slot,...args.map(name)]);if(slot===0xc)return receiver===peerManager?peerGoal:receiver===targetManager?targetGoal:{field14:target};}};
 return{events,actor,plan,peer,target,helper,world,run:()=>k.create(world).execute(actor,plan)};
}
const managerCalls=f=>f.events.filter(e=>e[0]==='m').map(e=>e.slice(2));

test('tugOnSprite phase 5 advances below twenty pixels from the Tug Toy or Stick to the pet mouth',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
 const world={...heap.hostServices,nextUnixTime:()=>1,nextRandom:()=>0,getNativeNullSprite:()=>null};
 const toys=createNativeAdoptionStarterToyConstruction(world),router=createNativePlanTugOnSprite(world);
 for(const [kind,name,ball] of [['tug','Tug Toy',13],['stick','Stick',0]]){
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/'+name+'.toy');
  assert.ok(module);
  for(const source of [null,module]){
   const toy=toys.construct(world.allocateNativePetConstruction(0x3cb4),kind,source);
   if(source&&kind==='tug')assert.equal(toy.execution.field0.rva,0x24dc);
   for(const distance of [19,20]){
    const f=fixture('tug',5,{returns:{0x330:1,0x540:1}});
    f.plan.field14=toy;
    Object.assign(f.actor.execution,{field140:40,field144:30});
    Object.assign(toy.execution,{field140:40+distance,field144:30});
    world.getModelBall=pet=>{assert.equal(pet,f.actor);return 7;};
    world.getFrameGeometryPose=actor=>{
     const points=[];points[actor===toy?ball:7]=[0,0,0];
     return{points,bounds:{left:0,top:0}};
    };
    const petVirtual=f.world.invokeNativeTugOnSpritePlanVirtual;
    f.world.invokeNativeTugOnSpritePlanVirtual=(actor,table,slot,...args)=>
     actor===toy?router.ownerVirtual(actor,table,slot,...args):petVirtual(actor,table,slot,...args);
    f.run();
    assert.deepEqual(managerCalls(f),distance===19?[[0x68,'L',8]]:[]);
   }
  }
 }
});

test('lureMouse phase0 fails without a reachable lair, otherwise plays action146 toward the utility target',()=>{
 const none=fixture('lure',0,{returns:{0x934:0}});none.run();assert.deepEqual(managerCalls(none),[[0x58]]);
 const f=fixture('lure',0,{returns:{0x934:1}});f.run();assert.deepEqual(f.events.find(e=>e[1]===0x6e0),['A',0x6e0,0x92,0,'T','H',1]);
});
test('lureMouse phase4 records the approach point in plan+70, keeps the utility centre and approaches from the near side',()=>{
 const f=fixture('lure',4,{returns:{0x93c:p=>{p.field0=90;p.field4=280;return 1;},0x934:1}});f.run();
 assert.deepEqual([f.plan.field70,f.plan.field74,f.plan.field78,f.plan.field7c],[90,280,120,230]);
 assert.deepEqual([f.actor.execution.field3d60,f.actor.execution.field3d64,f.actor.execution.flag3d71],[-96,-32,0]);
 assert.deepEqual(f.events.filter(e=>[0x93c,0x934,0x740,0x6b4,0x3c8].includes(e[1])).map(e=>e[1]),[0x93c,0x934,0x740,0x6b4,0x3c8]);
 const right=fixture('lure',4,{returns:{0x93c:p=>{p.field0=150;return 1;},0x934:1}});right.run();assert.deepEqual([right.actor.execution.field3d60,right.actor.execution.field3d64],[32,96]);
 const busy=fixture('lure',4,{shell:{flag3ef:1}});busy.run();assert.deepEqual(managerCalls(busy),[[0x68,'L',56]]);
 const blocked=fixture('lure',4,{returns:{0x93c:0}});blocked.run();assert.deepEqual(managerCalls(blocked),[[0x58]]);assert.ok(!blocked.events.some(e=>e[1]===0x934));
});
test('lureMouse phases25/26 retry until the mapped need bound; phase22 counts four misses; remainder1 restores the lure point',()=>{
 const settled=fixture('lure',25,{returns:{0x938:1}});settled.run();assert.deepEqual(managerCalls(settled),[[0x68,'L',28]]);
 const retry=fixture('lure',25,{attempts:3,returns:{0x938:0,0x40c:4}});retry.run();assert.deepEqual(managerCalls(retry),[[0x68,'L',24]]);assert.deepEqual(retry.events.find(e=>e[1]===0x40c),['A',0x40c,1,45,15]);
 const done=fixture('lure',26,{attempts:4,returns:{0x40c:4}});done.run();assert.deepEqual(managerCalls(done),[[0x58]]);
 const miss=fixture('lure',22,{returns:{0x328:out=>Object.assign(out,{field0:200,field8:300})}});miss.plan.field70=100;miss.run();assert.equal(miss.plan.field58,1);assert.deepEqual(managerCalls(miss),[[0x68,'L',20]]);
 const tail=fixture('lure',1,{returns:{0x938:1}});tail.plan.field78=111;tail.plan.field7c=222;const placed=[];tail.world.invokeNativeLureMouseSpriteVirtual=(h,t,slot,out,x,y)=>{placed.push([slot,x,y]);};tail.run();assert.deepEqual(placed,[[0x38,111,222]]);assert.deepEqual(tail.events.find(e=>e[1]===0x938),['A',0x938,1]);assert.deepEqual(managerCalls(tail),[[0xc],[0x54]]);
});
test('putToBed role0 jumps to24; role1 inserts Goal74 with both pet references and the current priority',async()=>{
 const other=fixture('bed',3,{status:0,role:0});other.run();assert.deepEqual(managerCalls(other),[[0x68,'L',24]]);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map();
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const actor=make(),own={tag:'own'},peerManager={tag:'peerManager'},peer={execution:{field0:{address:0x5b92d8},field3d50:peerManager}},inserted=[];actor.execution.field3d50=own;
 const plan={field4:70,field14:null,field24:peer,field28:1,field34:0,field38:3,field40:0};
 const world={...heap.hostServices,global66acf8:null,resolveReferenceLinkHead:a=>heads.get(a),invokeNativePutToBedPlanVirtual:()=>0,
  invokeNativePutToBedPlanManagerVirtual:(receiver,t,slot,...args)=>{if(receiver===own&&slot===0xc)return{field38:61};if(receiver===peerManager&&slot===0xc)return{field4:0x4a};if(receiver===peerManager&&slot===0x10){const g=args[0];inserted.push([g.field4,g.field38,g.field8.fieldc===actor,g.field18.fieldc===actor,g.field28,g.field2c,g.field30]);return;}inserted.push([slot,...args.slice(1)]);}};
 createNativePlanPutToBed(world).execute(actor,plan);
 assert.deepEqual(inserted[0],[0x4a,61,true,true,0,0,0]);assert.equal(plan.field34,1);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heads.get(actor).field4,heads.get(actor));
});
test('putToBed phase4 docks with ball28 and phase8 holds the target on the peer; phase12 picks the bedtime script',()=>{
 const dock=fixture('bed',4,{draws:[4*5],returns:{0xe8:7}});dock.run();
 assert.deepEqual([dock.plan.field4c,dock.actor.execution.field3cb0,dock.actor.execution.field3c80,dock.actor.execution.field3c70],[0,7,0x25,20]);
 assert.deepEqual(dock.events.filter(e=>[0x744,0xe8,0x654].includes(e[1])),[['A',0x744],['A',0xe8,0x1c],['A',0x654,'T',-1]]);
 const usual=fixture('bed',12,{draws:[4*7]});usual.run();assert.deepEqual(usual.events.find(e=>e[1]===0x6e4),['A',0x6e4,0x163,0x164,0,'P']);
 const rare=fixture('bed',12,{draws:[0],returns:{0x47c:0}});rare.run();assert.deepEqual(rare.events.filter(e=>e[1]===0x47c).map(e=>e[0]),['P','A']);assert.deepEqual(rare.events.find(e=>e[1]===0x6e4),['A',0x6e4,0x161,0x162,0,'P']);
 const infant=fixture('bed',12,{draws:[0],returns:{0x47c:1}});infant.run();assert.deepEqual(infant.events.find(e=>e[1]===0x6e4).slice(2,4),[0x163,0x164]);
});
test('putToBed phase25 waits for the peer, remainder1 needs the peer in Goal74, remainder3 stands the peer up',()=>{
 const asleep=fixture('bed',25,{peerGoal:{field4:0x4a,field78:12}});asleep.run();assert.deepEqual(managerCalls(asleep).at(-1),[0x68,'L',12]);
 const late=fixture('bed',25,{attempts:11,peerGoal:{field4:0x4a,field78:0}});late.run();assert.deepEqual(managerCalls(late).at(-1),[0x58]);
 const lost=fixture('bed',9,{peerGoal:{field4:3}});lost.run();assert.deepEqual(managerCalls(lost).at(-1),[0x58]);
 const away=fixture('bed',5,{role:1,returns:{0x73c:null}});away.run();assert.deepEqual(managerCalls(away).at(-1),[0x58]);
 const three=fixture('bed',3);three.run();assert.deepEqual(three.events.filter(e=>e[1]===0x84),[['P',0x84,0,5]]);assert.deepEqual(managerCalls(three).at(-1),[0x58]);
});
test('tugOnSprite status0 starts at44 for a target-type peer and phase5 always passes the +304 buffer address',()=>{
 const peer=fixture('tug',3,{status:0,returns:{0x26c:1}});peer.run();assert.equal(peer.plan.field58,0);assert.deepEqual(managerCalls(peer),[[0x68,'L',44]]);
 const pet=fixture('tug',5,{returns:{0x330:1,0x540:1}});const api=createNativePlanTugOnSprite({});assert.equal(api.ownerVirtual(pet.target,pet.target.execution.field0,0x304,pet.actor),0x66b488);
 const pass=fixture('tug',5,{returns:{0x330:1,0x540:1,0x304:0x66b488}});pass.run();assert.ok(!managerCalls(pass).some(c=>c[0]===0x68));
 const hold=fixture('tug',5,{returns:{0x330:1,0x540:0}});hold.run();assert.deepEqual(managerCalls(hold),[[0x68,'L',0]]);
 const drop=fixture('tug',5,{returns:{0x330:0}});drop.run();assert.deepEqual(managerCalls(drop),[[0x58]]);
});
test('tugOnSprite phase48 faces away from the near edge before calling the peer; phases52-54 count retries',()=>{
 const turn=fixture('tug',48,{returns:{0x328:out=>Object.assign(out,{field8:635}),0x374:0}});turn.run();
 assert.deepEqual(turn.events.filter(e=>[0x65c,0x6c0].includes(e[1])),[['A',0x65c,64],['A',0x6c0,'P']]);assert.equal(turn.actor.execution.field303c,4);
 const facing=fixture('tug',48,{returns:{0x328:out=>Object.assign(out,{field8:100}),0x374:-50}});facing.run();assert.deepEqual(managerCalls(facing),[[0x68,'L',52]]);
 const call=fixture('tug',52);call.run();assert.deepEqual(call.events.filter(e=>[0x790,0x720].includes(e[1])),[['P',0x790,0x21,'E','A'],['A',0x720,'P',0x10a,0]]);
 const retry=fixture('tug',54);retry.run();assert.equal(retry.plan.field58,1);assert.deepEqual(managerCalls(retry),[[0x68,'L',52]]);
});
test('runAwayFromSprite phase0 sets the fear action and flees nearby; phase4 runs to the opposite corner',()=>{
 const near=fixture('run',0,{returns:{0x18c:0,0x314:5},draws:[4*1]});near.run();assert.equal(near.plan.fieldb8,0x1c);assert.deepEqual(managerCalls(near),[[0x68,'L',4]]);
 const stare=fixture('run',0,{returns:{0x18c:1,0x314:40},draws:[4*70]});stare.run();assert.equal(stare.plan.fieldb8,1);assert.deepEqual(stare.events.find(e=>e[1]===0x6e0),['A',0x6e0,0x1dc,0,'T','P',1]);
 const corner=fixture('run',4,{role:1,returns:{0x548:(t,out)=>Object.assign(out,{field0:600,field4:400}),0x18c:1}});corner.run();assert.equal(corner.actor.execution.field3dd8.fieldc,corner.target);
 assert.deepEqual([corner.actor.execution.field3d84,corner.actor.execution.field3d80],[8,0x21]);assert.deepEqual(corner.events.filter(e=>[0x84,0x6b4,0x8b8].includes(e[1])),[['A',0x84,0,5],['A',0x6b4,600,400],['A',0x8b8,0x60]]);
});
test('runAwayFromSprite remainder1 finishes unless the target is still a pet in Goal14; status0 pauses when held by itself',()=>{
 const held=fixture('run',3,{status:0,returns:{0x33c:'A-self'}});held.world.invokeNativeRunAwayFromSpritePlanVirtual=(a,t,slot,...args)=>{held.events.push([slot,...args]);return slot===0x33c?held.actor:undefined;};held.run();assert.deepEqual(held.events.filter(e=>e[0]===0x3a0),[[0x3a0,-1,666]]);
 const safe=fixture('run',1,{progress:11,returns:{0x314:40,0x358:0,0x26c:1},targetGoal:{field4:14}});safe.run();assert.ok(!managerCalls(safe).some(c=>c[0]===0x54));
 const gone=fixture('run',1,{progress:11,returns:{0x314:40,0x358:0,0x26c:1},targetGoal:{field4:9}});gone.run();assert.deepEqual(managerCalls(gone).slice(-2),[[0xc],[0x54]]);
});
test('Pet lure helpers: +93c picks a side with room, +40c maps the need with the IsPet guard, +934 lights a reachable lair',()=>{
 const helper={execution:{field0:NATIVE_UTILITY_SPRITE_VTABLES.root,field140:100,field144:200,field148:140,field14c:260}},actor={execution:{field0:{address:0x5b88c0},field4aec:helper,field3e04:10}};
 const draws=[4*1],shell={field2ac:0,field2b0:0,field2b4:640,field2b8:480},world={getShell:()=>shell,nextRandom:()=>draws.shift()??0},lure=createNativePetLureMouse(world),out={};
 assert.equal(lure.approachPoint(actor,out),1);assert.deepEqual(out,{field0:90,field4:280});
 helper.execution.field140=600;helper.execution.field148=620;assert.equal(lure.approachPoint(actor,out),1);assert.equal(out.field0,580);
 helper.execution.field140=0;helper.execution.field148=20;assert.equal(lure.approachPoint(actor,out),1);assert.equal(out.field0,40);
 shell.field2b4=40;assert.equal(lure.approachPoint(actor,out),0);
 const child=(slot,...args)=>slot===0x10?1:slot===0x72c?(assert.deepEqual(args,[actor,1]),20):0;
 assert.equal(lure.invoke(actor,actor.execution.field0,0x40c,child,1,45,15),39);assert.equal(lure.invoke(actor,actor.execution.field0,0x40c,()=>0,1,45,15),0);
 const lair=(l,r)=>({execution:{field0:NATIVE_LAIR_TABLES.root,field140:l,field144:200,field148:r,field14c:260}}),placed=[],area={field0:NATIVE_AREA_TABLES.root,field680:[lair(700,760),lair(100,140)],field684:2};
 const lairWorld={getShell:()=>lairShell,nextRandom:()=>lairDraws.shift()??0,global66a820:area,invokeNativeLureMouseSpriteVirtual:(h,t,slot,o,x,y)=>{placed.push([slot,x,y]);}},lairShell={flag2b:0,field2ac:0,field2b0:0,field2b4:640,field2b8:480},lairDraws=[4*1,4*0];
 const lairs=createNativePetLureMouse(lairWorld);assert.equal(lairs.chooseLair(actor),1);assert.deepEqual(placed,[[0x38,120,1]]);
 assert.equal(lairs.chooseLair(actor),0);assert.equal(placed.length,1);
 lairShell.flag2b=1;assert.equal(lairs.chooseLair(actor),0);lairShell.flag2b=0;area.field684=0;assert.equal(lairs.chooseLair(actor),0);
});
test('Pet+938 reports a scene mouse outside the allowed states and frees its query vector',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),mouse=state=>({execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag1c8:0,field3d04:state}});
 const run=(states,allow)=>{const scene={field110:states.map(mouse),field114:states.length,field10c:0},world={...heap.hostServices,global66a820:scene};return createNativePetLureMouse(world).miceBusy({},allow);};
 const before=heap.diagnostics();
 assert.equal(run([1,1],0),0);assert.equal(run([1,2],0),1);assert.equal(run([1,2],1),0);assert.equal(run([3],1),1);assert.equal(run([],0),0);
 assert.deepEqual(heap.diagnostics(),before);
});

test('lureMouse phase4 follows the room choice instead of the legacy global cover byte',()=>{
 const open=fixture('lure',4,{shell:{flag3ef:1},returns:{0x93c:()=>0}});
 open.world.nativeSceneOptions={mouseHolesClosed:()=>false};open.run();
 assert.deepEqual(managerCalls(open),[[0x58]]);
 const closed=fixture('lure',4,{shell:{flag3ef:0}});
 closed.world.nativeSceneOptions={mouseHolesClosed:()=>true};closed.run();
 assert.deepEqual(managerCalls(closed),[[0x68,'L',56]]);
});
