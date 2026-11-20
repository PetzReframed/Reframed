import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativeRedToyCarView,createNativeRedToyCar,NATIVE_RED_TOY_CAR as D} from '../../web/petz/native-red-toy-car.js';
import {createNativeRedToyCarGoals} from '../../web/petz/native-red-toy-car-goals.js';
import {createNativeRedToyCarUpdate,nativeRedToyCarSmartPointerTable} from '../../web/petz/native-red-toy-car-update.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
const module={container:D.container,sha256:D.sha256};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],calls=[],pushed=[],events=[],sounds=[],shell={field368:0,flag2b:0};
 const world={...heap.hostServices,getNativeSpriteHolderQueryStackBytes:(_a,n)=>new Uint8Array(n),nextRandom:()=>0,nonTestingKeyIsPressed:()=>0,getShlGlobals:()=>shell,global66acf8:{empty:true},getNativeRedToyCarStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(n);return b;},
  pushNativeRedCarGroup:(film,name)=>{pushed.push(name);film.field114.field90++;},resetNativeRedCarFilm:(film,n)=>{pushed.push('reset'+n);film.field114.field90=0;film.field114.field98=0;},notifyNativeRedCarEvent:(...a)=>events.push(a)};
 const a=nativeRedToyCarView(world.allocateNativePetConstruction(D.size)),s=a.execution,root={module,rva:D.root};s.field0=root;createNativeRedToyCar(world).beforePublish(a);
 for(const o of[0x3c68,0x3c70,0x3c74,0x3c90,0x3c98,0x3ca8])s['field'+o.toString(16)]=0;for(const o of[0x3c84,0x3c94,0x3c9c,0x3ca6,0x3cac,0x3cad])s['flag'+o.toString(16)]=0;s.field3c6c=-1;s.field3c70=-1;s.field3c38=null;for(const o of[0x3c9e,0x3ca0,0x3ca2,0x3ca4])s['field'+o.toString(16)]=0xffff;
 s.field140=100;s.field144=200;s.field148=140;s.field14c=230;heap.bytes(a)[0x3b9e]=1;
 s.field3c24={field112:0,field114:{field90:0,field98:0}};
 const data=()=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},speed=n=>n===undefined?data().getFloat64(0x3c88,true):data().setFloat64(0x3c88,n,true);
 speed(0);
 const list=()=>Array.from({length:s.field3c7c},(_,i)=>{const b=heap.bytes(s.field3c78,i*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);});
 const answers={};
 const dispatch=(actor,table,slot,...args)=>{calls.push(slot);if(answers[slot])return answers[slot](actor,table,...args);
  if(actor===a&&[0x2f0,0x2f4,0x2f8,0x2fc,0x2c,0x1e0].includes(slot))return api.invoke(actor,table,slot,...args);
  if(slot===0x2a4){sounds.push(args[1]);return args[0];}if(slot===0x21c)return actor.execution.field3c38;if(slot===0x1f8||slot===0x4c)return;
  if(slot===0x34){const out=args[0];out.field0=Math.trunc((s.field140+s.field148)/2);out.field4=Math.trunc((s.field144+s.field14c)/2);return out;}
  if(slot===0x28)return{field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  throw Error('unexpected slot 0x'+slot.toString(16));};
 const api=createNativeRedToyCarUpdate(world,dispatch);
 world.invokeNativeRedCarAreaVirtual=(_r,_t,slot,out)=>{if(slot===0xf0){out.field0=-200;out.field4=-200;out.field8=1000;out.fieldc=900;return out;}if(slot===0xbc)return 0;throw Error('area slot');};
 world.global66a820={field0:{area:true}};
 const close=()=>{createNativeRedToyCar(world).clearGoals(a);world.freeNativePetConstruction(a);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heap.diagnostics().heapAllocations,0);};
 const goals=createNativeRedToyCarGoals(world,dispatch);
 return{goals,heap,world,a,s,api,frames,calls,pushed,events,sounds,shell,speed,list,answers,close,data};
}
test('speed ramps 0.5 per update toward each goal speed; equal and unordered speeds hold',()=>{const f=fixture();
 for(const[start,target,want]of[[0,10,0.5],[9.8,10,10],[20,-10,19.5],[-9.8,-10,-10],[0.3,0,0],[-0.7,0,-0.2],[10,10,10],[NaN,0,NaN]]){f.speed(start);const changed=f.api.approach(f.a,target);assert.equal(changed,!(start===target||Number.isNaN(start)));assert.ok(Object.is(f.speed(),want)||Math.abs(f.speed()-want)<1e-12,`${start}->${target}`);}
 f.speed(-12);f.api.approach(f.a,-10);assert.equal(f.speed(),-14,'original below-reverse branch adds 10+speed');f.close();});
test('while the film plays driving goals bump and ramp; stopping goals only ramp',()=>{for(const[goal,target,bump]of[[0,0,0],[1,10,1],[2,-10,1],[3,20,1],[4,10,0],[5,0,0]]){const f=fixture();f.s.field3c24.field114.field90=3;f.s.flag3c84=0;f.s.field3c70=goal;f.speed(5);let bumps=0;f.answers[0x2f8]=()=>{bumps++;};f.api.goal(f.a);assert.equal(bumps,bump);assert.equal(f.speed(),5+(target>5?0.5:-0.5));assert.deepEqual(f.pushed,[]);f.close();}});
test('a finished film pulls the next goal, memmoves the vector and queues one to five Driving loops',()=>{const f=fixture();for(const g of[3,4,0])f.goals.append(f.a,g);f.world.nextRandom=()=>17*4;f.s.flag3c84=1;f.s.field3c68=2;f.answers[0x2f0]=()=>assert.fail('vector already holds goals');
 f.api.goal(f.a);assert.equal(f.s.field3c70,3);assert.deepEqual(f.list(),[4,0]);assert.deepEqual(f.pushed,['DrivingNW','DrivingNW','DrivingNW']);assert.equal(f.s.flag3c84,0);assert.ok(f.calls.includes(0x2f4),'driving goals fix alignment');f.close();});
test('arrow hold and random turn targets wrap the heading and tell the pets (event6, Empty)',()=>{for(const[hold,left,heading,rand,want]of[[0,0,3,1,0],[0,0,0,0,3],[20,1,0,null,3],[20,0,3,null,0]]){const f=fixture();if(rand!==null)f.world.nextRandom=()=>rand*4;else f.world.nextRandom=()=>assert.fail('arrow turn is deterministic');f.s.flag3c84=1;f.s.field3c90=hold;f.s.flag3c94=left;f.s.field3c68=heading;f.answers[0x2fc]=()=>0;
  const s=f.s;s.field3c7c=0;f.answers[0x2f0]=()=>{const raw=f.world.allocateNativePetConstruction(4);new DataView(f.heap.bytes(raw).buffer,f.heap.bytes(raw).byteOffset,4).setInt32(0,4,true);f.world.freeNativePetConstruction(s.field3c78);s.field3c78=raw;s.field3c7c=1;s.field3c80=1;};
  f.api.goal(f.a);assert.equal(s.field3c6c,want);assert.deepEqual(f.events,[[6,f.a,f.world.global66acf8,0]]);f.close();}});
test('turn goal at speed10 pushes the exact Turning film and arms alignment; rest and horn counts',()=>{for(const[heading,target,film]of[[0,1,'TurningSESW'],[0,3,'TurningSENE'],[1,2,'TurningSWNW'],[2,3,'TurningNWNE'],[3,0,'TurningNESE'],[3,2,'TurningNENW']]){const f=fixture();f.s.field3c70=4;f.s.field3c68=heading;f.s.field3c6c=target;f.speed(10);f.goals.append(f.a,0);f.api.goal(f.a);assert.equal(f.pushed[0],film);assert.equal(f.s.field3c68,target);assert.equal(f.s.flag3c9c,1);f.close();}
 const f=fixture();f.world.nextRandom=()=>2*4;f.s.field3c70=5;f.s.field3c68=1;f.s.flag3c84=0;f.api.goal(f.a);assert.deepEqual(f.pushed.slice(0,3),['BeepingSW','BeepingSW','BeepingSW']);f.close();});
test('horn frames play beep+19 and startle pets only with horn11 outside Shell flag2b',()=>{for(const[horn,flag,event]of[[11,0,9],[11,1,6],[3,0,6]]){const f=fixture();f.s.field3c74=horn;f.shell.flag2b=flag;f.s.field3ca0=7;f.s.field3c24.field112=7;const out={};f.api.horn(f.a,out);assert.deepEqual(f.sounds,[horn+19]);assert.deepEqual(f.events,[[event,f.a,f.world.global66acf8,0]]);f.close();}});
test('engine sounds: accelerate, run, decelerate and countdown',()=>{const f=fixture(),out={};f.world.nextRandom=()=>4;f.speed(3);f.api.engine(f.a,out);assert.deepEqual([f.sounds.at(-1),f.s.field3ca8,f.s.flag3ca6],[14,16,1]);f.api.engine(f.a,out);assert.equal(f.s.field3ca8,15);f.s.field3ca8=0;f.api.engine(f.a,out);assert.deepEqual([f.sounds.at(-1),f.s.field3ca8],[16,18]);f.s.field3ca8=0;f.speed(0);f.api.engine(f.a,out);assert.deepEqual([f.sounds.at(-1),f.s.field3ca8,f.s.flag3ca6],[18,16,0]);f.s.field3ca8=0;f.api.engine(f.a,out);assert.equal(f.sounds.length,3);f.close();});
test('driving moves the draw rectangle diagonally by trunc(speed) per heading',()=>{for(const[heading,dx,dy]of[[0,8,8],[1,-8,8],[2,-8,-8],[3,8,-8]]){const f=fixture();f.s.field3c68=heading;f.speed(7.9);f.s.field3c70=4;f.s.field3c24.field114.field90=1;f.api.runUpdate(f.a,()=>{});assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[100+dx,200+dy,140+dx,230+dy]);assert.deepEqual(f.frames,[0x58]);f.close();}});
test('a wall clips the rectangle and plans reverse-turn [5,back,4], stopped, with a bump sound; arrow driving only clips',()=>{for(const hold of[0,20]){const f=fixture();f.s.field3c68=0;f.speed(10);f.s.field3c70=4;f.s.field3c24.field114.field90=1;f.s.field3c90=hold;f.world.invokeNativeRedCarAreaVirtual=(_r,_t,slot,out)=>{if(slot===0xf0){out.field0=0;out.field4=0;out.field8=145;out.fieldc=900;return out;}return 0;};let clipped=null;f.answers[0x2c]=(_a,_t,r)=>{clipped=[r.field0,r.field4,r.field8,r.fieldc];};f.world.nextRandom=()=>8;
  f.api.runUpdate(f.a,()=>{});assert.deepEqual(clipped,[105,210,145,240]);if(hold){assert.equal(f.speed(),10);assert.deepEqual(f.list(),[]);}else{assert.equal(f.speed(),0);assert.deepEqual(f.list(),[5,2,4]);assert.equal(f.s.field3c70,-1);assert.equal(f.s.flag3c84,1);assert.equal(f.sounds.at(-1),12);assert.equal(f.pushed[0],'reset0');}f.close();}});
test('a held car skips goals but keeps horn, engine and filmstrip update',()=>{const f=fixture();f.answers[0x21c]=()=>({holder:true});f.answers[0x2fc]=()=>assert.fail('held car does not read keys');const order=[];f.api.runUpdate(f.a,()=>order.push('base'));assert.deepEqual(order,['base']);assert.equal(f.calls.at(-1),0x1f8);assert.ok(!f.calls.includes(0x2f0));f.close();});
function sprite(f,kind){const raw=f.world.allocateNativePetConstruction(0x3c74);f.heap.bytes(raw).fill(0);const t=createNativeActorStorage(f.heap,raw,'alpo');t.execution.field0={kind};return t;}
test('BumpLove cooldown, toy kick with AddVelocity(2*speed, heading+rand2) and the reverse plan',()=>{const f=fixture(),toy=sprite(f,'toy'),used=[];f.speed(5);f.s.field3c68=0;
 f.world.queryNativeRedCarHostList=(scene,vector,match,flags)=>{assert.equal(scene,f.world.global66a820);assert.equal(flags,8);assert.equal(new DataView(f.heap.bytes(match).buffer,f.heap.bytes(match).byteOffset,16).getInt32(12,true),0);f.world.freeNativePetConstruction(vector.field0);f.heap.writePointer(vector.field0=f.world.allocateNativePetConstruction(8),0,f.a);f.heap.writePointer(vector.field0,4,toy);vector.field4=2;vector.field8=2;return 2;};
 f.world.invokeNativeRedCarSpriteVirtual=(sp,_t,slot,...args)=>{assert.equal(sp,toy);if(slot===0x28)return{field0:110,field4:205,field8:160,fieldc:260};if(slot===0x10)return 0;if(slot===0x20)return 1;if(slot===0x18c){assert.equal(args[0],8);return 40;}if(slot===0x260)return 0;if(slot===0x274){used.push(args[0]);return;}throw Error('sprite slot '+slot);};
 const holders=[];f.world.findNativeRedCarSpriteHolder=x=>{holders.push(x);return null;};const r=[60*4,4];f.world.nextRandom=()=>r.shift();f.s.field3c98=1;f.api.bumpLove(f.a);assert.equal(f.s.field3c98,0);assert.deepEqual(f.sounds,[]);
 f.api.bumpLove(f.a);const d=f.heap.bytes(toy),v=new DataView(d.buffer,d.byteOffset,d.length);assert.ok(Math.abs(v.getFloat64(0x3bd0,true)-10)<1e-9);assert.ok(Math.abs(v.getFloat64(0x3bd8,true)-(Math.PI*0.25+0.1))<1e-6);
 assert.deepEqual(used,[f.a]);assert.deepEqual(holders,[toy]);assert.deepEqual(f.list(),[5,2,4]);assert.equal(f.speed(),0);assert.equal(f.s.field3c98,20);assert.deepEqual(f.sounds,[11]);assert.deepEqual(f.frames,[0x40,0x40,8,8,8]);f.world.freeNativePetConstruction(toy);f.close();});
test('BumpLove honks at sleeping pets every 20 ticks, else pushes event 0x26 toward a found peer on a 40% chance; Shell flag2b silences both',()=>{for(const[honk,asleep,flag,tick,want]of[[1,0,0,20,'honk'],[0,1,0,40,'honk'],[0,0,0,40,'peer'],[1,0,1,20,'none'],[0,0,0,21,'none']]){const f=fixture(),pet=sprite(f,'pet'),peer=sprite(f,'peer'),pushedEvents=[];f.s.flag3cac=honk;f.shell.field368=tick;f.shell.flag2b=flag;
  f.world.queryNativeRedCarHostList=(_s,vector)=>{f.world.freeNativePetConstruction(vector.field0);f.heap.writePointer(vector.field0=f.world.allocateNativePetConstruction(4),0,pet);vector.field4=1;vector.field8=1;return 1;};
  f.world.invokeNativeRedCarSpriteVirtual=(sp,_t,slot,...args)=>{if(slot===0x28)return{field0:100,field4:200,field8:140,fieldc:280};if(slot===0x10)return 1;if(slot===0x20)return 0;if(slot===0x310)return asleep;if(slot===0x424){const link=args[0];assert.equal(link.field0,nativeRedToyCarSmartPointerTable(module));assert.equal(link.field4,link);assert.equal(args[1],-1);link.fieldc=peer;return 1;}if(slot===0x790){pushedEvents.push(args);return;}throw Error('pet slot '+slot);};
  f.answers[0x2b8]=(_a,_t,n)=>{assert.equal(n,40);return 1;};f.world.nextRandom=()=>0;
  f.api.bumpLove(f.a);
  if(want==='honk'){assert.deepEqual(f.sounds,[30,10]);assert.deepEqual(f.events,[[9,f.a,f.world.global66acf8,0]]);assert.deepEqual(pushedEvents,[]);}
  else if(want==='peer'){assert.deepEqual(f.sounds,[10]);assert.deepEqual(pushedEvents,[[0x26,f.world.global66acf8,peer]]);}
  else{assert.deepEqual(f.sounds,[10]);assert.deepEqual(pushedEvents,[]);}
  for(const x of[pet,peer])f.world.freeNativePetConstruction(x);f.close();}});
