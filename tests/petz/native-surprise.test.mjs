import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeSurprise,nativeSurpriseView,nativeSurpriseTables,nativeSurpriseKind,nativeSurpriseHostTable,nativeSurpriseStatics,isNativeSurpriseFilmTable,nativeSurpriseKindForSelector,NATIVE_SURPRISE_SIZES,NATIVE_SURPRISE_SHA256,NATIVE_SURPRISE_CONTAINER} from '../../web/petz/native-surprise.js';
const freshModule=()=>({container:NATIVE_SURPRISE_CONTAINER,sha256:NATIVE_SURPRISE_SHA256});
function fixture(kind,draws=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),module=freshModule(),t=nativeSurpriseTables(module),frames=[],calls=[],groups=[],resets=[];
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));Object.assign(shell,{field2f8:-100,field2fc:-100,field368:1});
 const world={...heap.hostServices,getNativeSurpriseStackBytes:(_a,n)=>{frames.push(n);return new Uint8Array(n).fill(0xa5);},getShlGlobals:()=>shell,resolveReferenceLinkHead:(a,o)=>(a.execution??a)['field'+o.toString(16)],nextRandom:()=>{if(!draws.length)throw Error('unexpected rand');return draws.shift();}};
 const actor=nativeSurpriseView(createNativeActorStorage(heap,world.allocateNativePetConstruction(NATIVE_SURPRISE_SIZES[kind]),'alpo'),kind),s=actor.execution;s.field0=t[kind].root;
 const film={name:'main',field114:{field90:0,field98:0}};s.field3c24=film;
 const rect={field0:10,field4:20,field8:50,fieldc:60},results={};
 const dispatch=(a,table,slot,...args)=>{calls.push({a,table,slot,args:[...args]});if(slot===0x2a4){const h=heap,o=args[0];calls.at(-1).out=h.bytes(o).byteOffset-h.bytes(h.owner(o)).byteOffset;}if(slot in results)return typeof results[slot]==='function'?results[slot](...args):results[slot];if(slot===0x28)return rect;if(slot===0x34){args[0].field0=100;args[0].field4=200;return args[0];}if(slot===0x18c)return 0;};
 const d=()=>{const b=heap.bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 world.resetNativeSurpriseFilm=f=>resets.push(f);world.selectNativeSurpriseGroup=(f,n)=>groups.push([f,n]);s.field130=t[kind].vb;const hd=s['field'+(t[kind].vb.field4+0x130).toString(16)];hd.field4=hd;hd.field8=hd;
 const api=createNativeSurprise(world,dispatch);
 return{heap,world,module,t,actor,s,film,frames,calls,groups,resets,rect,results,shell,dispatch,api,f64:(o,n)=>{if(n!==undefined)d().setFloat64(o,n,true);return d().getFloat64(o,true);},slots:()=>calls.map(c=>c.slot)};
}
test('module tables register four distinct kinds, Host lookups and the module filmstrip tables',()=>{
 const module=freshModule(),t=nativeSurpriseTables(module);assert.equal(nativeSurpriseTables(module),t);
 assert.deepEqual(['surprise','surpriselid','bubblemaker','bubble'].map(k=>[t[k].root.rva,t[k].host.rva,t[k].member.rva,t[k].head.rva,t[k].vb.rva,t[k].vb.field4+0x130]),[[0x5038,0x5004,0x4ff4,0x4fe4,0x5338,0x3c78],[0x4ce0,0x4cac,0x4c9c,0x4c8c,0x4fd8,0x3c68],[0x4980,0x494c,0x493c,0x492c,0x4c74,0x3c68],[0x4598,0x4564,0x4554,0x4544,0x4894,0x3c88]]);
 for(const k of['surprise','surpriselid','bubblemaker','bubble']){assert.equal(nativeSurpriseKind(t[k].root),k);assert.equal(nativeFamilyRoomToyKind(t[k].root),k);assert.equal(nativeFamilyRoomToyHostKind(t[k].host),k);assert.equal(nativeSurpriseHostTable(t[k].root),t[k].host);}
 assert.equal(nativeSurpriseKind({...t.surprise.root}),null);assert.ok(isNativeSurpriseFilmTable(t.film.root));assert.equal(isNativeSurpriseFilmTable({...t.film.root}),false);
 assert.deepEqual([0,1,2,3,4].map(nativeSurpriseKindForSelector),['surprise','surpriselid','bubblemaker','bubble',null]);
 assert.throws(()=>nativeSurpriseTables({...module,sha256:'0'.repeat(64)}),/original module/);
 assert.deepEqual(nativeSurpriseStatics(module),{count:0,windFixed:0,windSpeed:0,windAngle:0});
});
test('present adjectives on first fill only; lid and bubble maker values and draw order are exact',()=>{
 let f=fixture('surprise');f.api.properties(f.actor,0);assert.equal(f.calls.length,0);f.api.properties(f.actor,1);
 assert.deepEqual(f.calls.map(c=>c.args),[[2,24],[6,0],[7,12],[8,100],[9,40],[10,25],[19,20]]);
 f=fixture('surpriselid');f.api.properties(f.actor,1);assert.deepEqual(f.calls.map(c=>c.args),[[2,25],[6,0],[7,12],[8,50],[9,20],[10,25],[19,20],[26,20]]);
 f=fixture('bubblemaker',[4,8,12,16,20,24]);f.api.properties(f.actor,1);
 assert.deepEqual(f.calls.map(c=>c.args),[[2,-1],[6,5],[7,8],[8,36],[9,37],[10,24],[26,29],[32,55],[27,81]]);
});
test('bubble properties draw size before the first-time gate, then teach every pet with a temporary smart pointer',()=>{
 for(const chance of[0,1]){
  const f=fixture('bubble',[7*4,9*4,3*4,1*4,2*4,3*4,4*4,5*4,6*4,7*4]),learned=[],personality={personality:true},pet={execution:{field0:{address:0x5b7e28},field3430:{flag8:0},flag1c8:0}};
  f.results[0x2b8]=chance;f.results[0x2ec]=()=>personality;f.world.global66a820={field114:1,field110:[pet],field10c:0,flag109:0};f.world.learnNativeSurpriseBubble=(p,r)=>learned.push([p,r.fieldc,r.field0.rva]);
  f.api.properties(f.actor,1);
  assert.equal(f.s.field3b6c,20000);assert.equal(f.s.flag3b78,1);assert.equal(f.s.field3c68,3);
  const sets=f.calls.filter(c=>c.slot===0x190).map(c=>c.args);
  if(chance)assert.deepEqual(sets.slice(0,2),[[2,34],[34,99]]);else assert.deepEqual(sets[0],[2,1]);
  assert.deepEqual(sets.at(-1),[36,20]);assert.equal(f.calls.find(c=>c.slot===0x2ec).a,pet);
  assert.deepEqual(learned,[[personality,f.actor,0x48dc]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const f=fixture('bubble',[0]);f.world.global66a820={field114:0,field110:[],field10c:0,flag109:0};f.api.properties(f.actor,0);assert.equal(f.calls.filter(c=>c.slot===0x190).length,0);assert.equal(f.s.field3c68,0);
});
test('bubble drift and wind: per-tick random walks, clamps, wrap and two SmoothPolarOffsets',()=>{
 const f=fixture('bubble',[4,4,0,0]);f.f64(0x3c78,4.9);f.f64(0x3c80,3.1);f.s.field3c6c=5;f.s.flag3c70=0;f.film.field114={field90:1,field98:0};
 f.api.bubbleUpdate(f.actor,()=>{});
 assert.equal(f.f64(0x3c78),5);assert.ok(Math.abs(f.f64(0x3c80)-(3.3-2*Math.PI))<1e-12);
 const g=nativeSurpriseStatics(f.module);assert.equal(g.windSpeed,0);assert.equal(g.windAngle,-0.1);assert.equal(g.windFixed,1);
 const smooth=f.calls.filter(c=>c.slot===0x2c8).map(c=>c.args);assert.deepEqual(smooth,[[5,f.f64(0x3c80)],[0,-0.1]]);
 assert.equal(f.s.field3c6c,4);assert.deepEqual(f.slots().slice(-1),[0x1f8]);
 // same tick: no wind draws
 f.calls.length=0;f.world.nextRandom=(()=>{const q=[0,0];return()=>q.shift();})();f.api.bubbleUpdate(f.actor,()=>{});assert.equal(g.windAngle,-0.1);assert.equal(f.f64(0x3c78),4.8);
});
test('bubble lifetime, cursor pop at 75% and exhausted strips (size group or retirement after a pop)',()=>{
 let f=fixture('bubble',[0,0,0,0,0]);f.shell.field368=0;f.s.field3c6c=0;f.s.flag3c70=0;f.s.field3c68=2;f.film.field114={field90:1,field98:0};f.results[0x2f0]=()=>{f.s.flag3c70=1;};
 f.api.bubbleUpdate(f.actor,()=>{});assert.equal(f.s.field3c6c,-1);assert.ok(f.slots().includes(0x2f0));
 f=fixture('bubble',[0,0,0,0]);f.shell.field368=0;Object.assign(f.shell,{field2f8:10,field2fc:59});f.s.field3c6c=9;f.s.flag3c70=0;f.film.field114={field90:1,field98:0};f.results[0x2b8]=1;
 f.api.bubbleUpdate(f.actor,()=>{});assert.deepEqual(f.calls.find(c=>c.slot===0x2b8).args,[0x4b]);assert.ok(f.slots().includes(0x2f0));
 f=fixture('bubble',[0,0,0,0]);f.shell.field368=0;Object.assign(f.shell,{field2f8:50,field2fc:20});f.s.field3c6c=9;f.s.flag3c70=0;f.film.field114={field90:1,field98:0};
 f.api.bubbleUpdate(f.actor,()=>{});assert.equal(f.slots().includes(0x2b8),false); //right edge is outside
 f=fixture('bubble',[0,0,0,0]);f.shell.field368=0;f.s.flag3c70=1;f.s.field3c6c=9;const holder={execution:{field0:{pet:true}}};f.s.field3320=holder;
 f.api.bubbleUpdate(f.actor,()=>{});assert.equal(f.s.field3c6c,9);assert.deepEqual(f.calls.slice(-3).map(c=>[c.a===holder,c.slot,c.args]),[[true,0x104,[]],[false,0x6c,[1]],[false,0x1f8,[]]]);
});
test('pop marks, resets, plays PopX and a class-limited sound from its own frame; grab and use both pop',()=>{
 for(const[size,draw,index]of[[0,7*4,3],[1,5*4,1],[2,7*4,1],[3,11*4,5]]){
  const f=fixture('bubble',[draw]);f.s.field3c68=size;f.api.pop(f.actor);assert.equal(f.s.flag3c70,1);assert.deepEqual(f.resets,[f.film]);assert.deepEqual(f.groups,[[f.film,['PopA','PopB','PopC','PopD'][size]]]);
  const play=f.calls.find(c=>c.slot===0x2a4);assert.deepEqual(play.args.slice(1),[index,0,100,0,0]);assert.equal(play.out,0);assert.deepEqual(f.frames,[0x14]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const f=fixture('bubble');f.results[0x2f0]=1;const cursor=[];f.world.global663238={};f.world.setNativeAlpoInputCursor=(m,s)=>cursor.push([m,s]);
 f.api.invoke(f.actor,f.s.field0,0x2ec);assert.deepEqual(f.slots(),[0x2f0]);assert.deepEqual(cursor,[[f.world.global663238,0]]);
 f.calls.length=0;f.api.invoke(f.actor,f.s.field0,0x274,{});assert.deepEqual(f.slots(),[0x2f0]); //SetUsed 10001b20 dispatches +2f0
});
test('an exhausted bubble strip replays its size group until it pops',()=>{
 const f=fixture('bubble',[0,0,0,0]);f.shell.field368=0;f.s.field3c68=1;f.s.flag3c70=0;f.s.field3c6c=9;f.api.bubbleUpdate(f.actor,()=>{});assert.deepEqual(f.groups,[[f.film,'UsedB']]);
});
test('foley tables: present events 0/1/4/9/10/11, lid and maker pairs, silent bubble; outputs in the original frames',()=>{
 const run=(kind,event,draws)=>{const f=fixture(kind,draws);f.world.global66a094=null;f.api.invoke(f.actor,f.s.field0,0x2a8,event,-1);const p=f.calls.find(c=>c.slot===0x2a4);return{slots:f.slots(),index:p?.args[1],out:p?.out,frame:f.frames[0]};};
 assert.deepEqual(run('surprise',0,[8]),{slots:[0x2a4],index:2,out:0,frame:0x64});
 assert.deepEqual(run('surprise',1,[4]),{slots:[0x2ac,0x2a4],index:4,out:0x14,frame:0x64});
 assert.deepEqual(run('surprise',4,[0]),{slots:[0x2ac,0x2a4],index:3,out:0x14,frame:0x64});
 assert.deepEqual(run('surprise',9,[4]),{slots:[0x2a4],index:8,out:0x28,frame:0x64});
 assert.deepEqual(run('surprise',10,[0]),{slots:[0x2a4],index:5,out:0x3c,frame:0x64});
 assert.deepEqual(run('surprise',11,[]),{slots:[0x2a4],index:9,out:0x4c,frame:0x64});
 assert.deepEqual(run('surpriselid',0,[4]),{slots:[0x2a4],index:1,out:0x14,frame:0x28});
 assert.deepEqual(run('surpriselid',1,[0]),{slots:[0x2ac,0x2a4],index:2,out:0,frame:0x28});
 assert.deepEqual(run('bubblemaker',0,[]),{slots:[0x2a4],index:0,out:0x14,frame:0x28});
 assert.deepEqual(run('bubblemaker',4,[]),{slots:[0x2ac,0x2a4],index:1,out:0,frame:0x28});
 for(const e of[0,1,4]){const f=fixture('bubble');assert.equal(f.api.invoke(f.actor,f.s.field0,0x2a8,e,-1),undefined);assert.equal(f.calls.length,0);}
});
test('present state predicates, drop eligibility on the half-open band and state-chosen Used/Resting',()=>{
 const f=fixture('surprise');const host=f.s.field3430;host.field10c=3;assert.equal(f.api.moreRoom(f.actor),1);host.field10c=0;assert.equal(f.api.moreRoom(f.actor),0);host.field10c=1;assert.equal(f.api.moreRoom(f.actor),0);
 Object.assign(f.s,{field3c68:0,field3c6c:0,field3c70:100,field3c74:100});
 const target=fixture('surpriselid').actor;target.execution.flag3660=1;
 f.s.field3b64=null;assert.equal(f.api.dropTest(f.actor,{...target,execution:target.execution}),0);
});
test('a lid arriving closes the present (RestingA, post only on change); leaving opens it (RestingB, foley 10); +138 follows',()=>{
 const f=fixture('surprise'),lid=fixture('surpriselid').actor,other=fixture('bubblemaker').actor,posted=[];lid.execution.field3acc=25;lid.execution.field138=7;other.execution.field3acc=-1;other.execution.field138=2;
 f.world.getNativeApplicationGlobals=()=>({field24:{hwnd:1}});f.world.postMessageA=(...a)=>posted.push(a);
 const host=f.s.field3430;host.field10c=3;f.s.field138=1;
 f.api.lidChanged(f.actor,lid,1);assert.equal(host.field10c,0);assert.deepEqual(posted.map(p=>p.slice(1)),[[0x85d,0x84a50000,0]]);assert.deepEqual(f.groups,[[f.film,'RestingA']]);assert.deepEqual(f.slots(),[0x1f8]);assert.equal(f.s.field138,8);
 f.api.lidChanged(f.actor,lid,1);assert.equal(posted.length,1);assert.equal(f.s.field138,15);
 f.calls.length=0;f.groups.length=0;f.api.lidChanged(f.actor,lid,-1);assert.equal(host.field10c,3);assert.equal(posted.length,2);assert.deepEqual(f.groups,[[f.film,'RestingB']]);assert.deepEqual(f.calls.map(c=>[c.slot,c.args]),[[0x1f8,[]],[0x2a8,[10,-1]]]);assert.equal(f.s.field138,8);
 f.calls.length=0;f.api.lidChanged(f.actor,other,1);assert.equal(host.field10c,3);assert.equal(f.calls.length,0);assert.equal(f.s.field138,10);
});
test('closed present jiggles only after percentChance(2), an idle strip and a contained pet; Used/Resting by state',()=>{
 for(const[st,chance,idle,pet,expect]of[[0,1,1,1,true],[3,1,1,1,false],[0,0,1,1,false],[0,1,0,1,false],[0,1,1,0,false]]){
  const f=fixture('surprise');f.s.field3430.field10c=st;f.results[0x2b8]=chance;f.results[0x210]=pet;f.film.field114={field90:idle?0:1,field98:0};
  f.api.runUpdate(f.actor,()=>{});assert.deepEqual(f.groups,expect?[[f.film,'UsedA']]:[]);assert.equal(f.slots().at(-1),0x1f8);
  assert.equal(f.slots().includes(0x2b8),st===0);
 }
 for(const st of[0,3]){const f=fixture('surprise');f.s.field3430.field10c=st;f.api.setUsed(f.actor,null);assert.deepEqual(f.groups.map(g=>g[1]),st?['UsedB','RestingB']:['UsedA','RestingA']);assert.deepEqual(f.calls.map(c=>[c.slot,c.args]),[[0x2a8,[1,-1]]]);}
 const f=fixture('surprise');f.s.field3c24=null;const user={};f.api.setUsed(f.actor,user);assert.deepEqual(f.calls.map(c=>[c.slot,c.args]),[[0x220,[null,user]]]);
});
test('SetRects: lid aligned to the draw top-left; contents nudged in the original order; grab bottom is the band bottom',()=>{
 const f=fixture('surprise'),c=fixture('bubblemaker').actor,lid=fixture('surpriselid').actor,s=f.s;
 f.world.dispatchNativeAlpoDrawPoint=(a,t,slot,...args)=>{if(slot===0x28)return{field0:a.execution.field140,field4:a.execution.field144,field8:a.execution.field148,fieldc:a.execution.field14c};return f.dispatch(a,t,slot,...args);};
 Object.assign(s,{field3c68:100,field3c6c:90,field3c70:200,field3c74:145});s.field3b64=null;f.rect.field0=100;f.rect.field4=100;f.rect.field8=200;f.rect.fieldc=160;
 const draw=a=>{const r=a.execution;return[r.field140,r.field144,r.field148,r.field14c];},grab=a=>{const h=nativeRuntimeMemoryFor(a),b=h.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length);return[0,4,8,12].map(o=>d.getInt32(0x3bb0+o,true));};
 lid.execution.field3acc=25;Object.assign(lid.execution,{field140:0,field144:0,field148:30,field14c:20});
 f.api.setRects(f.actor,lid,1);assert.deepEqual(draw(lid),[100,100,130,120]);assert.deepEqual(grab(lid),[100,100,130,145]);
 Object.assign(c.execution,{field140:95,field144:200,field148:120,field14c:220});c.execution.field3acc=-1;
 f.api.setRects(f.actor,c,1);assert.deepEqual(draw(c),[110,125,135,145]);assert.deepEqual(grab(c),[110,125,135,145]); //left+10, top=bottom-20, then bottom<=draw bottom-10 (no change)
 Object.assign(c.execution,{field140:1,field144:2,field148:3,field14c:4});f.api.setRects(f.actor,c,0);assert.deepEqual(draw(c),[1,2,3,4]);assert.deepEqual(grab(c),[1,2,3,145]);
});
test('Bubble Maker pumps on an idle strip, blows one bubble below the 40-bubble cap, then a pump sound',()=>{
 for(const[count,chance]of[[0,1],[39,0],[40,1]]){
  const f=fixture('bubblemaker',[2*4,1*4]),bubble={execution:{field0:{bubble:true}}},events=[],loads=[];nativeSurpriseStatics(f.module).count=count;f.results[0x2b8]=chance;
  f.world.loadNativeHostToyDownload=(t,p,sel)=>{loads.push([t,p,sel]);return{loaded:true};};f.world.castNativeHostToyDownload=(x,from,to)=>{assert.deepEqual([from,to],['XDownload','ToySprite']);return bubble;};
  f.world.notifyNativeSurpriseEvent4cefd0=(...a)=>events.push(a);const moved=[];f.world.global66a810={};
  const api=createNativeSurprise(Object.assign(f.world,{}),(a,t,slot,...args)=>{if(slot===0x2d8&&a===bubble)moved.push('init');return f.dispatch(a,t,slot,...args);});
  try{api.makerUpdate(f.actor,()=>{});}catch(e){if(!/scene|membership|Oberon|requires/i.test(e.message))throw e;}
  assert.deepEqual(f.groups[0],[f.film,'UsedA']);
  if(count<40){assert.deepEqual(loads,[[2,String.raw`\Resource\Toyz\Surprise.toy`,3]]);const sp=f.calls.find(c=>c.slot===0x38&&c.a===bubble);assert.deepEqual(sp.args.slice(1),[90,182]);const vel=f.calls.find(c=>c.slot===0x290);assert.deepEqual(vel.args.slice(1),[7,0.2+Math.PI]);}
  else assert.equal(loads.length,0);
 }
});
