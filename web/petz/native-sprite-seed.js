import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeSpriteBowlEatOffset} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {nativeLegacySeedProfile} from './native-legacy-exotic-seeds.js';
import {nativeLegacySunflowerSeedProfile} from './native-legacy-sunflower-seeds.js';

// Sprite_Seed, EXE 4a1cd0..4a26f9 (tables 5b2ae8/5b2ab4/5b2aa4/5b2a94), the seed
// a flower Seeds box (Sprite_SBox) hands out. Each module keeps only its
// destructor, +2e0 resources and +2e4 adjectives (10001110, 10001240).
// Fields: byte3c68 still a seed, 3c6c variety (0..2), byte3c70 live (rooted),
// 3c74 stage count (5), 3c78 stage (5 sprout .. 0 full bloom), 3c7c grown
// percent, 3c80 rush, 3c84 timer, 3c88 bite size (10).
const pick=list=>Object.freeze(list); //18 rows each: stage + variety * 6
const USED=pick('ABC'.split('').flatMap(v=>'ABCDEF'.split('').map(s=>`Used${v}${s}`))); //646a4c
const BLOOM=pick(USED.map(n=>n.endsWith('A')?n.replace('Used','Bloom'):n)); //646a94: stage 0 is BloomxA
// Correct original646adc's two missing variety-A names: PlantedDE/DF -> PlantedAE/AF.
// Original asset evidence and compatibility impact are recorded in petz/world/bugs/original/seed-plants-request-missing-animation-groups.md.
const PLANTED=pick(USED.map(n=>n.replace('Used','Planted')));
export const NATIVE_SPRITE_SEED_GROUPS=Object.freeze({used:USED,bloom:BLOOM,planted:PLANTED});
// P5 constants: row stage+variety*6, timers 160+rand%1280 (constructor),
// 1280+rand%160 (rooting, drop, growth, restore) and 320+rand%80 (rushed);
// SetLive clears byte 3669 and region 2 may carry a custom +2c test. Legacy
// Exotic (P4 module) and Sunflower (P3 EXE) seeds supply explicit profiles.
const P5=Object.freeze({width:6,used:USED,bloom:BLOOM,planted:PLANTED,seedTimer:Object.freeze([160,1280]),grow:Object.freeze([1280,160]),rush:Object.freeze([320,80]),live3669:true,pot:null,customRegion:true,matureStill:false});
const profiles=new WeakMap();
const profileOf=table=>{const legacy=nativeLegacySeedProfile(table?.module)??nativeLegacySunflowerSeedProfile(table?.module);if(!legacy)return P5;if(!profiles.has(legacy))profiles.set(legacy,Object.freeze({...P5,...legacy}));return profiles.get(legacy);};
export const NATIVE_SPRITE_SEED_SLOTS=Object.freeze([0x198,0x19c,0x200,0x250,0x254,0x258,0x25c,0x260,0x274,0x2ec,0x2f0,0x2f4,0x2f8]);
// Module seed +2e4 10001240 (Daisy/Tulip/Rose share bytes; Carnation/Violet add17=5): rows are
// (adjective, value) then (adjective, base, rand modulus), written only on the first call.
const ADJECTIVES=Object.freeze([[2,31],[6,3],[7,27],[8,10,11],[9,10,11],[10,28,11],[11,25,11],[12,1],[26,15,11],[28,100]]);
const nil=value=>value===null||value===0||value===undefined;
export function createNativeSpriteSeed(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_Seed requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const timer=([base,mod])=>(random()%mod)+base;
 const delay=(rush,p)=>timer(rush!==0?p.rush:p.grow);
 const ready=film=>{const stack=film.field114;return (stack.field90|0)<=(stack.field98|0);};
 const push=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name); //PushGroup 4351a0
 const pf=actor=>profileOf(actor.execution.field0);
 const row=(s,p)=>(s.field3c78+Math.imul(s.field3c6c,p.width))|0;
 const name=(list,s,p)=>{const value=list[row(s,p)];if(value===undefined)fail(`reached group row ${row(s,p)}`);return value;};
 // C2/V1 lack all three Bloom groups; Carrot fixes its variety to A and lacks BloomAA.
 // Their mature planted stills preserve full growth, as in Tulip's identical Bloom/Planted frames.
 const growthGroup=(s,module,p)=>name(s.field3c78===0&&(p.matureStill||module.container==='Toyz/Carnation Seeds.toy'||module.container==='Toyz/Violet Seeds.toy'||module.container==='Toyz/Carrot Seeds.toy')?p.planted:p.bloom,s,p);
 const percent=s=>{if(s.field3c74===0)fail('nonfaulting IDIV');return Math.trunc(Math.imul((s.field3c74-s.field3c78)|0,100)/s.field3c74)|0;};
 const seed=actor=>{if(nativeFamilyRoomToyKind(actor.execution.field0)!=='seed')fail('canonical seed module table');return actor.execution;};
 // Constructor tail 4a1d5e..4a1e0e, after the EXE tables: two draws.
 function construct(actor,module=null){
  const s=actor.execution;s.flag365e=1;s.flag3661=1;s.flag3662=1;s.flag366a=0;s.field366c=4;
  const variety=random();s.flag3c68=1;s.flag3c70=0;s.field3c74=5;s.field3c78=5;s.field3c7c=1;s.field3c80=0;s.field3c6c=variety%3;
  const timer=random(),[base,mod]=profileOf({module}).seedTimer;s.field3c88=10;s.field3c84=(timer%mod)+base;return actor;
 }
 // Module +2e0 10001110: the seed filmstrip, its away filmstrip and the banner list.
 function resources(actor){
  const data=createNativeSpriteTreatBox(world).seedModule(actor),box=createNativeSpriteTreatBox(world);
  box.filmstrip(actor,'field3c24',data.film);box.filmstrip(actor,'field3c60',data.away);box.banner(actor,data.banner);
 }
 // Module +2e4 10001240, then Sprite_Seed::InitToyExtraCode 4a1f00: a seed that is not
 // new (a restored one) comes back live at stage 1 (80 percent grown).
 function adjectives(actor,first,host,table=actor.execution.field0){
  if(nativeFamilyRoomToyKind(table)!=='seed')fail('canonical seed module table');
  const s=actor.execution,initial=Number(first)&255,extra=table.module.container==='Toyz/Carnation Seeds.toy'||table.module.container==='Toyz/Violet Seeds.toy';
  if(initial!==0){
   for(const r of ADJECTIVES.slice(0,3))virtual(actor,0x190,r[0],r[1]);
   const rand=world.nextRandom;if(typeof rand!=='function')fail('MSVCRT rand');
   for(const r of ADJECTIVES.slice(3)){
    if(r.length===2)virtual(actor,0x190,r[0],r[1]);
    else{const captured=s.field0,value=rand.call(world);if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');dispatch(actor,captured,0x190,r[0],r[1]+((value>>2)%r[2]));}
    if(r[0]===12&&extra)virtual(actor,0x190,17,5);
   }
   return; // Imported Sprite_Seed4a1f00 returns immediately for a new seed.
  }
  const p=profileOf(table);virtual(actor,0x2f0);s.field3c78=1;s.field3c80=0;s.field3c7c=Math.trunc(((Math.imul(s.field3c74,100)-100)|0)/s.field3c74)|0;
  s.field3c84=timer(p.grow);push(s.field3c24,growthGroup(s,table.module,p));
 }
 // SetLive 4a24c0 and SetDead 4a2520.
 function setLive(actor){const s=actor.execution;s.flag3661=0;s.flag3662=0;s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;s.flag366a=1;s.flag3665=0;s.flag3667=0;s.field366c=5;s.flag3c68=0;s.flag3c70=1;if(pf(actor).live3669)s.flag3669=0;}
 function setDead(actor){const s=actor.execution;s.flag3665=1;s.flag366a=0;s.flag3c70=0;}
 // SetRush 4a23f0: the Watering Can and the mist call it with 3.
 function setRush(actor,count){
  const s=actor.execution,p=pf(actor);
  if((s.flag3c70&255)&&ready(s.field3c24))push(s.field3c24,name(p.used,s,p));
  s.field3c80=count<=s.field3c78?count:s.field3c78;
  const next=delay(s.field3c80,p);if(next<=s.field3c84)s.field3c84=next;return s.field3c80;
 }
 // Eat 4a2540: one bite of 10 shrinks the plant a stage; true once nothing is left.
 function eat(actor){
  const s=actor.execution,p=pf(actor);let done=0,stage=s.field3c74;
  if(stage!==0){
   const left=Math.max((s.field3c7c-s.field3c88)|0,0);s.field3c7c=left;
   if(left!==0){const step=Math.trunc(100/stage);if(step===0)fail('nonfaulting IDIV at 4a2586');stage=(stage-Math.trunc(left/step)-1)|0;}
   done=Number(left===0);s.field3c78=stage;
  }
  s.field3c84=delay(s.field3c80,p);
  if(ready(s.field3c24))push(s.field3c24,name(p.used,s,p));
  return done;
 }
 // SetUsed 4a2360: a live plant shows its Used then Planted group; anything else plays foley 1.
 function setUsed(actor){
  const s=actor.execution,p=pf(actor);
  if((s.flag3c70&255)&&ready(s.field3c24)){push(s.field3c24,name(p.used,s,p));push(s.field3c24,name(p.planted,s,p));return;}
  return virtual(actor,0x2a8,1,-1);
 }
 // RunClicksGrabbed 4a22c0: picking a plant kills it (SetDead) and shows the B groups.
 function grabbed(actor){const s=actor.execution;if(!(s.flag3c68&255)){virtual(actor,0x2f4);return createNativeToyPickup(world,dispatch).pickup(actor,'GrabbedB');}return createNativeToyPickup(world,dispatch).pickup(actor,'GrabbedA');}
 // RunClicksDropped 4a2300: a dropped seed restarts its rooting timer.
 function dropped(actor){const s=actor.execution;if(!(s.flag3c68&255))return createNativeToyPickup(world,dispatch).release(actor,'DroppedB','RestingB');s.field3c84=timer(pf(actor).grow);return createNativeToyPickup(world,dispatch).release(actor,'DroppedA','RestingA');}
 // RemInHostExtraCode 4a26a0.
 function removed(actor,host){const s=actor.execution,isSeed=!!(s.flag3c68&255);return createNativeToySceneMembership(world).removed(actor,host,isSeed?'GrabbedA':'GrabbedB',isSeed?'RestingA':(s.flag3c70&255)?name(pf(actor).planted,s,pf(actor)):'RestingB');}
 // Region 2 (Area +b0, 4ad510) holds where a seed may root: its custom test (+2c, the
 // Playscene Editor's tiles) or a point inside the bounds and one of its rectangles (4a2c70).
 function plantable(area,point,custom=true){
  // The editor's private Playpen has no authored soil. Its full client is
  // growable, including any space revealed when the window is resized.
  if(world.nativeAssetTrial&&area===world.global66a820&&isNativePlaypenAreaTable(area.field0)){
   const {left,top,right,bottom}=world.getShlGlobals().field2ac;
   return Number(point.field0>=left&&point.field0<right&&point.field4>=top&&point.field4<bottom);
  }
  const region=createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,2);
  if(custom&&!nil(region.field2c))return Number(world.invokeNativeSeedRegionTest===undefined?createNativeAreaPermissions(world).modifier(region.field2c,region.field2c.field0,4,region.field30,point):call('invokeNativeSeedRegionTest',region.field2c,region.field30,point))&255; // +4: the Editor's 1000e4e0
  if(point.field0<region.field1c||point.field0>=region.field24||point.field4<region.field20||point.field4>=region.field28)return 0;
  const heap=nativeRuntimeMemoryFor(area);
  for(let i=0;i<(region.field4|0);i++){const b=heap.bytes(region.field0,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);if(point.field0>=d.getInt32(0,true)&&point.field0<d.getInt32(8,true)&&point.field4>=d.getInt32(4,true)&&point.field4<d.getInt32(12,true))return 1;}
  return 0;
 }
 // Exotic RunAlways 10001600..1000167c: __RTDynamicCast(parent, Host, AlpoSprite),
 // GetIsToyz (+20), then adjective 2 compared with 81 and again with 82. That
 // pot also replaces the Area and region-2 tests. P5 has no such test (pot null).
 // Getters are pure, so evaluating only while a seed checks its parent is exact.
 function potted(s,p){
  const host=s.field3b64;if(!p.pot||nil(host)||!nil(castNativeStartupArea(host,world)))return 0;
  const heap=nativeRuntimeMemoryFor(host),raw=heap?.owner(host),owner=raw&&createNativeActorStorage(heap,raw),table=owner?.execution?.field0;
  if(!nativeFamilyRoomToyKind(table))return 0; //only toy classes answer GetIsToyz; no stock writer assigns 81/82
  return Number(dispatch(owner,table,0x18c,2)===p.pot[0]||dispatch(owner,table,0x18c,2)===p.pot[1]);
 }
 // RunAlways 4a1f90 (Host +4), after AlpoSprite::RunAlways. A loose seed lying in an
 // Area counts down and, once its timer is spent, roots where region 2 allows. A live
 // plant counts down and grows a stage per timer (fast while rushed), and only a full
 // bloom can be grabbed. A plant not being held sorts at depth -10000.
 function afterHistory(actor){
  const s=seed(actor),module=s.field0.module,p=profileOf(s.field0),held=()=>virtual(actor,0x21c);let pot=0;
  if((s.flag3c68&255)&&((!nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world)))||(pot=potted(s,p)))&&nil(held())){
   s.field3c84=Math.max((s.field3c84-1)|0,0);
   if(s.field3c84===0){
    const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8));let rooted;
    try{const point=virtual(actor,0x34,createNativeHeapRecordViews(heap,raw).record(0,8));rooted=plantable(world.global66a820,{field0:point.field0|0,field4:point.field4|0},p.customRegion)||pot;heap.releaseStackStorage(raw);}
    catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
    if(rooted){virtual(actor,0x2f0);s.field3c78=s.field3c74;s.field3c7c=percent(s);s.field3c80=0;s.field3c84=timer(p.grow);push(s.field3c24,growthGroup(s,module,p));}
   }
  }
  if(s.flag3c70&255){
   s.field3c84=Math.max((s.field3c84-1)|0,0);
   if(s.field3c78!==0&&s.field3c84===0){
    s.field3c78=Math.max((s.field3c78-1)|0,0);s.field3c7c=percent(s);
    s.field3c84=delay(s.field3c80,p);s.field3c80=Math.max((s.field3c80-1)|0,0);
    push(s.field3c24,growthGroup(s,module,p));
   }
   s.flag3667=Number(s.field3c78===0); //+218 SetGrabable 420950
  }
  if(nil(held()))s.field3b6c=(s.flag3c70&255)?-10000:0;
 }
 function invoke(actor,table,slot,...args){
  const s=seed(actor);
  if(slot===0x198)return grabbed(actor);
  if(slot===0x19c)return dropped(actor);
  if(slot===0x200)return removed(actor,args[0]);
  if(slot===0x250)return s.field3c7c; //GetEatenSize 49e3b0
  if(slot===0x254)return eat(actor);
  if(slot===0x258)return nativeSpriteBowlEatOffset(...args); //4a2630
  if(slot===0x25c)return s.field3c88; //4a1e30
  if(slot===0x260||slot===0x2ec)return s.flag3c70&255; //GetRooted 4a2690, GetLive 4a1e20
  if(slot===0x274)return setUsed(actor);
  if(slot===0x2f0)return setLive(actor);
  if(slot===0x2f4)return setDead(actor);
  if(slot===0x2f8)return setRush(actor,args[0]|0);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{construct,resources,adjectives,setLive,setDead,setRush,eat,setUsed,grabbed,dropped,removed,plantable,afterHistory,invoke};
}
