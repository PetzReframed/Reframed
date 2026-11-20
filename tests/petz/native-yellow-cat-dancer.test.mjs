import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/yellow-cat-dancer-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeHeapRecordViews}=await import('../../web/petz/native-actor-storage.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeYellowCatDancer,isNativePomPomFilmstripTable,nativePomPomFilmstripTables,NATIVE_YELLOW_CAT_DANCER_SLOTS,NATIVE_POM_POM_SLOTS}=await import('../../web/petz/native-yellow-cat-dancer.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Yellow Cat Dancer.toy');
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),draws=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),nextRandom:()=>draws.length?draws.shift():0};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10028;
 draws.push(0);const wand=factory.getSprite(module,info,null);info.field308=1;const pom=factory.getSprite(module,info,null);
 const w=wand.execution,p=pom.execution;w.field3c68=pom;
 const data=a=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},get=(a,o)=>data(a).getFloat64(o,true),set=(a,o,v)=>data(a).setFloat64(o,v,true);
 const place=(a,x,y,half=10)=>{const s=a.execution;s.field140=x-half;s.field148=x+half;s.field144=y-half;s.field14c=y+half;};
 const calls=[],events=[];world.notifyNativeYellowCatDancerEvent=(...a)=>events.push(a);
 const rect=a=>createNativeHeapRecordViews(heap,heap.owner(a)).record(0x140,16);
 let api;const dispatch=(a,t,slot,...args)=>{calls.push({a,t,slot,args:[...args]});
  if(slot===0x34){const s=a.execution;args[0].field0=(s.field140+s.field148)>>1;args[0].field4=(s.field144+s.field14c)>>1;return args[0];}
  if(slot===0x38){place(a,args[1],args[2]);return args[0];}
  if(slot===0x21c)return a.execution.field3c38;
  if(slot===0x1d4)return a.execution.field3c38===null&&a.execution.field3c48!==null?1:0;
  if(slot===0x28)return rect(a);
  if(slot===0x48){calls.at(-1).rect=[args[0].field0,args[0].field4,args[0].field8,args[0].fieldc];return;}
  if(slot===0x274||slot===0x2a8&&a===pom)return api.invoke(a,t,slot,...args);
  if(slot===0x190){a.execution['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];return;}
 };
 api=createNativeYellowCatDancer(world,dispatch);w.field3c38=null;w.field3c48=null;p.field3c38=null;p.field3c48=null;w.field3320=null;
 return{heap,world,draws,wand,pom,w,p,get,set,place,calls,events,dispatch,api,slots:n=>calls.filter(c=>c.slot===n)};
}
test('slot sets are the Sprite_Danc/Sprite_PPom and module bodies the port owns',()=>{assert.deepEqual(NATIVE_YELLOW_CAT_DANCER_SLOTS,[0x6c,0x198,0x19c,0x1fc,0x200,0x2a8,0x2ec,0x2f0]);assert.deepEqual(NATIVE_POM_POM_SLOTS,[0x274,0x2a8,0x2ec,0x2f0]);const t=nativePomPomFilmstripTables(module);assert.equal(t.root.rva,0x34e0);assert.equal(t.member.rva,0x34bc);assert.ok(isNativePomPomFilmstripTable(t.root));assert.equal(isNativePomPomFilmstripTable({...t.root}),false);});
test('module +2e4 adjectives: captured root before each draw, first-fill only, wand point always set, InitToyExtraCode +138',()=>{
 for(const first of[0,1]){const f=fixture();f.draws.push(...[1,2,3,4,5,6].map(n=>n*4));f.w.field3cb0=0;f.w.field3cb4=0;f.w.field138=0;f.api.properties(f.wand,first);
  const rows=f.slots(0x190).map(c=>c.args);assert.deepEqual(rows,first?[[2,11],[6,4],[7,8],[8,56],[9,47],[10,30],[19,39],[26,20],[27,96]]:[]);assert.equal(f.w.field3cb0,-1);assert.equal(f.w.field3cb4,-15);assert.equal(f.w.field138,1);}
 const f=fixture();f.draws.push(...[1,2,3,4,5,6,7,8].map(n=>n*4));f.api.pomProperties(f.pom,1);assert.deepEqual(f.slots(0x190).map(c=>c.args),[[2,12],[4,100],[6,5],[7,10],[8,6],[9,7],[10,32],[19,39],[23,60],[26,81],[27,97]]);assert.equal(f.p.field138,1);
});
test('event-1 foley: wand surface sound then 3..5, Pom-Pom 0..2, both through the root read before rand; other events use AlpoSprite',()=>{
 for(const [dancer,draw,index] of[[true,7*4,4],[false,8*4,2]]){const f=fixture(),actor=dancer?f.wand:f.pom,root=actor.execution.field0,other={other:true};f.world.nextRandom=()=>{actor.execution.field0=other;return draw;};
  (dancer?f.api.foley:f.api.pomFoley)(actor,1,-1);actor.execution.field0=root;const sounds=f.slots(0x2a4);assert.equal(sounds.length,1);assert.equal(sounds[0].t,root);assert.deepEqual(sounds[0].args.slice(1),[index,0,100,0,0]);assert.equal(f.slots(0x2ac).length,dancer?1:0);if(dancer)assert.ok(f.calls.indexOf(f.slots(0x2ac)[0])<f.calls.indexOf(sounds[0]));assert.equal(f.heap.stackDiagnostics().frames,0);}
 const f=fixture(),seen=[];f.world.playNativeYellowCatDancerBaseFoley=(...a)=>seen.push(a);f.api.foley(f.wand,0,-1);f.api.pomFoley(f.pom,3,2);assert.deepEqual(seen.map(a=>a.slice(1)),[[0,-1],[3,2]]);
});
test('wand events follow ToySprite input: grabbed 2 by holder, dropped 3 below speed 30 else 5 by dropper, all for the Pom-Pom',()=>{
 const f=fixture(),cursor={cursor:true},dropper={dropper:true},order=[];f.world.notifyNativeToyPickup=(...a)=>order.push(['toy',...a]);f.world.notifyNativeYellowCatDancerEvent=(...a)=>order.push(['pom',...a]);f.w.flag3666=0;f.w.field3654=0;
 f.w.field3c38=cursor;f.api.grabbed(f.wand,null);assert.deepEqual(order.map(e=>e.slice(0,4)),[['toy',2,f.wand,cursor],['pom',2,f.pom,cursor]]);
 for(const [speed,event] of[[29.9,3],[30,5],[NaN,3]]){order.length=0;f.w.field3c38=null;f.w.field3c48=dropper;f.set(f.wand,0x3bd0,speed);f.api.dropped(f.wand,null,null);assert.deepEqual(order.at(-1).slice(0,4),['pom',event,f.pom,dropper]);}
});
test('free spring: a third of the way to the target, damped 0.9; the Pom-Pom moves and is used, dirty rect is the union',()=>{
 const f=fixture();f.place(f.wand,200,300,8);f.place(f.pom,260,240,6);f.set(f.wand,0x3ca8,0);f.set(f.wand,0x3c70,260);f.set(f.wand,0x3c78,240);f.set(f.wand,0x3c88,0);f.set(f.wand,0x3c80,0);
 f.api.runUpdate(f.wand,()=>{});
 assert.equal(f.get(f.wand,0x3c98),260);assert.equal(f.get(f.wand,0x3ca0),210);assert.equal(f.get(f.wand,0x3ca8),0,'phase holds while the Pom-Pom is free');
 const pull=Math.sqrt(Math.fround(900))*Math.fround(1/3),vx=Math.cos(-Math.PI/2)*pull,vy=Math.sin(-Math.PI/2)*pull;
 assert.equal(f.get(f.wand,0x3c88),Math.sqrt(vy*vy+vx*vx)*0.9);assert.equal(f.get(f.wand,0x3c80),Math.atan2(Math.fround(vy),Math.fround(vx)));assert.equal(f.get(f.wand,0x3c70),260);assert.equal(f.get(f.wand,0x3c78),240);
 const set=f.slots(0x38).find(c=>c.a===f.pom);assert.deepEqual(set.args.slice(1),[260,240]);assert.equal(f.heap.bytes(f.pom)[0x3c68],1,'SetUsed 4990c0');assert.deepEqual(f.slots(0x4c).map(c=>c.args),[[1]]);
 const dirty=f.slots(0x48)[0];assert.deepEqual([...dirty.rect,dirty.args[1]],[192,230,270,308,0],'after the Pom-Pom SetDrawPoint');assert.equal(f.calls.at(-1).slot,0x1f8);
 f.api.runUpdate(f.wand,()=>{});const speed=Math.sqrt(vy*vy+vx*vx)*0.9;assert.ok(Math.abs(f.get(f.wand,0x3c78)-(240-speed))<1e-9,'next update integrates the velocity');assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.heap.diagnostics().heapAllocations);
});
test('the wire reach is the 120 by 40 ellipse about the point 90 above the wand; a taut free Pom-Pom is pulled in and slowed by 0.75',()=>{
 for(const [x,y,ex,ey] of[[400,210,320,210],[200,300,200,250]]){const f=fixture();f.place(f.wand,200,300);f.place(f.pom,x,y);f.set(f.wand,0x3ca8,0);f.set(f.wand,0x3c70,x);f.set(f.wand,0x3c78,y);f.set(f.wand,0x3c88,8);f.set(f.wand,0x3c80,Math.PI/2*(y>210?1:0));
  const before={x:Math.cos(f.get(f.wand,0x3c80))*8+x,y:Math.sin(f.get(f.wand,0x3c80))*8+y};f.api.swing(f.wand,createNativeHeapRecordViews(f.heap,f.heap.registerStackStorage(new Uint8Array(0x70))));
  const theta=Math.atan2(before.y-210,before.x-200),c=Math.cos(theta),n=Math.sin(theta),reach=Math.sqrt(n*40*(n*40)+c*120*(c*120));
  assert.equal(f.get(f.wand,0x3c70),c*reach+200);assert.equal(f.get(f.wand,0x3c78),n*reach+210);assert.ok(Math.abs(f.get(f.wand,0x3c70)-ex)<1e-9&&Math.abs(f.get(f.wand,0x3c78)-ey)<1e-9);assert.equal(f.slots(0x38).filter(c=>c.a===f.wand).length,0);}
});
test('a held taut Pom-Pom advances the phase, drags the wand by the excess (AddVelocity, SetDrawPoint +90) and releases a controlling pet',()=>{
 const f=fixture(),cursor={cursor:true},pet={execution:{field0:{address:0x5b7e28}}},detached=[];f.world.invokeNativeScriptSpriteAttachmentVirtual=(...a)=>detached.push(a.slice(2));
 f.place(f.wand,200,300);f.place(f.pom,400,210);f.p.field3c38=cursor;f.w.field3320=pet;f.set(f.wand,0x3ca8,3.0);f.set(f.wand,0x3c88,5);f.set(f.wand,0x3bd0,0);f.set(f.wand,0x3bd8,0);
 f.api.runUpdate(f.wand,()=>{});
 assert.equal(f.get(f.wand,0x3ca8),3.0+0.21-2*Math.PI,'wraps above pi by 2pi');assert.equal(f.get(f.wand,0x3c98),Math.cos(3.0+0.21-2*Math.PI)*60+200);
 assert.equal(f.get(f.wand,0x3bd0),80,'AddVelocity 4a8c10 then SetVelocity 4a8a80');assert.equal(f.get(f.wand,0x3bd8),0);
 assert.deepEqual(f.slots(0x38).filter(c=>c.a===f.wand).map(c=>c.args.slice(1)),[[280,300]]);assert.deepEqual(detached,[[0x3a0,-1,666]]);
 assert.equal(f.get(f.wand,0x3c70)>=0,true);assert.equal(f.heap.stackDiagnostics().frames,0);
 const g=fixture(),ended=[];g.world.endNativeYellowCatDancerControl=c=>ended.push(c);g.place(g.wand,200,300);g.place(g.pom,400,210);g.p.field3c38=cursor;g.w.field3320=g.pom;g.api.runUpdate(g.wand,()=>{});assert.deepEqual(ended,[g.pom],'a non-character controller gets EndControlSprite 47f3a0');
});
test('a dropped Pom-Pom hands its own speed and angle to the wire; below 0.25 the motion stops without SetUsed',()=>{
 const f=fixture();f.place(f.wand,200,300);f.place(f.pom,260,210);f.p.field3c48={dropper:true};f.set(f.pom,0x3bd0,4);f.set(f.pom,0x3bd8,Math.PI);f.set(f.wand,0x3ca8,0);f.set(f.wand,0x3c70,260);f.set(f.wand,0x3c78,210);
 f.api.runUpdate(f.wand,()=>{});assert.equal(f.get(f.wand,0x3c70),Math.cos(Math.PI)*4+260);
 const g=fixture();g.place(g.wand,200,300);g.place(g.pom,260,210);g.set(g.wand,0x3ca8,0);g.set(g.wand,0x3c70,260);g.set(g.wand,0x3c78,210);g.set(g.wand,0x3c88,0);g.heap.bytes(g.pom)[0x3c68]=0;g.api.runUpdate(g.wand,()=>{});
 assert.equal(g.get(g.wand,0x3c88),0);assert.equal(g.slots(0x38).length,0);assert.equal(g.slots(0x4c).length,0);assert.equal(g.heap.bytes(g.pom)[0x3c68],0);assert.equal(g.slots(0x48).length,1);
});
test('Host update allocates the PetzNew(0) temporary around the base; native failure frees it; no Pom-Pom skips the wire',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations,error=Object.assign(Error('base'),{nativeCode:9});
 assert.throws(()=>f.api.runUpdate(f.wand,()=>{assert.equal(f.heap.diagnostics().heapAllocations,before+1);throw error;}),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.w.field3c68=null;f.calls.length=0;f.api.runUpdate(f.wand,()=>{});assert.deepEqual(f.calls.map(c=>c.slot),[0x1f8]);
});
test('Pom-Pom update: a finished film with the used byte pushes UsedA and one in five plays event 1; +3666 always cleared',()=>{
 for(const [draw,sound] of[[5*4,true],[4,false]]){const f=fixture(),groups=[];f.world.selectNativePomPomGroup=(film,name)=>groups.push(name);f.p.field3c24={field114:{field90:2,field98:2}};f.heap.bytes(f.pom)[0x3c68]=1;f.heap.bytes(f.pom)[0x3666]=1;f.world.nextRandom=()=>draw;
  f.api.pomUpdate(f.pom,()=>{});assert.deepEqual(groups,['UsedA']);assert.equal(f.slots(0x2a8).length,Number(sound));assert.equal(f.heap.bytes(f.pom)[0x3c68],0);assert.equal(f.heap.bytes(f.pom)[0x3666],0);assert.equal(f.calls.at(-1).slot,0x1f8);}
 const f=fixture(),groups=[];f.world.selectNativePomPomGroup=(film,name)=>groups.push(name);f.p.field3c24={field114:{field90:3,field98:2}};f.heap.bytes(f.pom)[0x3c68]=1;f.api.pomUpdate(f.pom,()=>{});assert.deepEqual(groups,[]);assert.equal(f.heap.bytes(f.pom)[0x3c68],1);
 f.world.playNativeYellowCatDancerBaseFoley=()=>{};f.api.invoke(f.pom,f.p.field0,0x2ec);f.api.invoke(f.pom,f.p.field0,0x2f0);assert.deepEqual(f.slots(0x2a8).map(c=>c.args.slice(0,2)),[[0,-1],[1,-1]],'4990a0/4990b0 replay foley 0 and 1');
});
test('Case events and the wand Host open state: 1 into the Case after a drop, 0 out of it while held; Pom-Pom reset 90 above',()=>{
 const f=fixture(),caseActor={execution:{field3430:{case:true}}},app={field24:77},posts=[];f.world.getNativeApplicationGlobals=()=>app;f.world.postMessageA=(...a)=>posts.push(a);
 f.world.getNativeYellowCatDancerCaseReference=f.world.getPetStartupCaseReference=()=>{const r={fieldc:caseActor};r.field4=r;r.field8=r;return r;};f.w.flag3666=0;const toyEvents=[];f.world.notifyNativeToySceneEvent=(...a)=>toyEvents.push(a);
 f.w.field3430.flag8=1;f.w.field3430.field10c=3;f.w.field3b64={field10c:0};f.w.field3c48={dropper:true};f.api.added(f.wand,caseActor.execution.field3430);
 assert.deepEqual(f.events.map(e=>e.slice(0,3)),[[1,f.pom,f.w.field3c48]]);assert.equal(f.w.field3430.field10c,0);assert.deepEqual(posts,[[77,0x85d,0x84a50000,0]]);
 f.events.length=0;posts.length=0;f.place(f.wand,300,400);f.w.field3c38={cursor:true};f.world.isNativeYellowCatDancerAlpoHost=()=>true;const parent={field10c:0,...caseActor.execution.field3430};
 f.api.removed(f.wand,caseActor.execution.field3430,0,0);assert.deepEqual(f.events.map(e=>e.slice(0,3)),[[0,f.pom,f.w.field3c38]]);assert.equal(f.get(f.wand,0x3c70),300);assert.equal(f.get(f.wand,0x3c78),310);
 assert.deepEqual(f.slots(0x38).filter(c=>c.a===f.pom).map(c=>c.args.slice(1)),[[300,310]]);assert.equal(f.w.field3430.field10c,3);assert.equal(posts.length,1);void parent;assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('SetShouldIBeDeleted 499cc0 forwards to the Pom-Pom, then the wand; GetPPom returns it',()=>{const f=fixture();f.w.flag1c8=0;f.p.flag1c8=0;assert.equal(f.api.invoke(f.wand,f.w.field0,0x6c,1),1);assert.equal(f.p.flag1c8,1);assert.equal(f.w.flag1c8,1);assert.equal(f.api.invoke(f.wand,f.w.field0,0x2ec),f.pom);f.w.field3c68=null;assert.equal(f.api.setDeleted(f.wand,0),0);});
function port(f,width=40,height=40){const stride=width*3,bits=f.heap.registerStaticStorage(new Uint8Array(stride*height)),raw=f.heap.registerStaticStorage(new Uint8Array(0xa0)),v=createNativeHeapRecordViews(f.heap,raw);v.pointers.add(0);v.pointers.add(0x94);const r=v.record(0,0xa0);r.field0={address:0x5aa34c};r.fieldc=0;r.field10=0;r.field14=width;r.field18=height;r.field1c=stride;r.field94=bits;
 const palette=new Uint8Array(1024);palette.set([1,2,3],0xf4*4);const map=new Uint8Array(256).map((_,i)=>i);f.world.global662cd8=palette;f.world.global663388=map;return{surface:raw,bits:f.heap.bytes(bits),stride,height};}
const dots=(p)=>{const out=[];for(let o=0;o<p.bits.length;o+=3)if(p.bits[o]===1&&p.bits[o+1]===2&&p.bits[o+2]===3)out.push([(o%p.stride)/3,p.height-1-Math.floor(o/p.stride)]);return out.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);};
test('XDrawCurveHack: every fourth step a 2x2 dot at bottom-up rows H-y and H-y+1 (whisker rows y-1, y-2); vertical and near-level quarter ellipses',()=>{
 const f=fixture(),p=port(f);f.api.curve(p.surface,{field0:10,field4:20},{field0:10,field4:10},0xf4);
 assert.deepEqual(dots(p),[[10,12],[11,12],[10,13],[11,13],[10,16],[11,16],[10,17],[11,17]]); //steps 4 and 8 of 10: y=14, 18
 const g=fixture(),q=port(g);g.api.curve(q.surface,{field0:10,field4:21},{field0:20,field4:20},0xff);
 assert.deepEqual(dots(q),[[12,18],[13,18],[16,18],[17,18],[12,19],[13,19],[16,19],[17,19]]); //region 1 steps 4 and 8 at y=20, leftwards from x=20
 const h=fixture(),r=port(h);h.api.curve(r.surface,{field0:10,field4:20},{field0:20,field4:20},0xf4);assert.deepEqual(dots(r),[],'a level wire draws nothing');
});
test('XDrawCurveHack drops only bytes past the end of the bits (the original overruns the top-right dot by up to four)',()=>{
 const f=fixture(),p=port(f,4,6);f.api.curve(p.surface,{field0:3,field4:7},{field0:3,field4:2},0xf4);assert.ok(dots(p).length>0);assert.equal(p.bits.length,4*3*6);
});
test('Draw: base Alpo draw, wire with the lower point first from the bounds centre plus +3cb0/+3cb4, a level wire nudged, then the Pom-Pom stacked',()=>{
 // bounds centre (120,191) + (-1,-15) = (119,176). Dots fall 1..2 rows above their nominal y.
 for(const [py,x,ys] of[[300,123,[172,176]],[100,246,[96,100]],[176,246,[174,175]]]){const f=fixture(),order=[];f.world.drawNativeYellowCatDancerBase=(...a)=>order.push(['base',a[0]]);f.world.drawNativePomPomStacked=(pom,d,flags)=>order.push(['pom',pom,flags]);
  f.w.field3cb0=-1;f.w.field3cb4=-15;f.set(f.wand,0x3c70,250.7);f.set(f.wand,0x3c78,py);const p=port(f,400,400);f.api.draw(f.wand,{},{field0:100,field4:180,field8:141,fieldc:203},p.surface,0);
  assert.deepEqual(order[0],['base',f.wand]);assert.deepEqual(order.at(-1),['pom',f.pom,0]);const lit=dots(p);assert.ok(lit.some(([dx,dy])=>dx===x&&dy>=ys[0]&&dy<=ys[1]),`first dot beside the upper end for py=${py}`);}
 const f=fixture();f.w.field3c68=null;const order=[];f.world.drawNativeYellowCatDancerBase=()=>order.push('base');f.api.draw(f.wand,{},{field0:0,field4:0,field8:0,fieldc:0},null,0);assert.deepEqual(order,['base']);
});
