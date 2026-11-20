import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoGrabbed} from './native-alpo-grabbed.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';

// Scarecrow Ragdoll and Unicorn: Sprite_Chew (495910) modules from the newer SDK
// whose code matches apart from strings, the Unicorn's two drop pairs, its
// removal and its +40. Both override +40, +198, +19c, +200, +2a8, +2cc, +2e0 and +2e4; +2cc
// (10001530/10001580) is ToySprite 4ebbe0 instruction for instruction and +2a8/+2e4 live with
// the other module sound and property tables.
const MODULES=Object.freeze({
 'Toyz/Scarecrow Ragdoll.toy':Object.freeze({virtualHold:true,name:'Chew_R1',grabbed:'ScarecrowGrabbedStill',drops:[['ScarecrowDropAnim','ScarecrowRestingStill']],resting:'ScarecrowRestingStill'}),
 // rand2(0,1) picks drops[1] (A) when nonzero; original removal selects only AwayA (corrected below).
 'Toyz/Unicorn.toy':Object.freeze({virtualHold:false,name:'Chew_U1',grabbed:'unicornGrabstill',drops:[['unicornDropBanim','unicornRestBstill'],['unicornDropanim','unicornReststill']],resting:null})
});
export const NATIVE_TOY_RAGDOLL_MODULES=Object.freeze(Object.keys(MODULES));
export const NATIVE_TOY_RAGDOLL_SLOTS=Object.freeze([0x40,0x198,0x19c,0x200]);
const films=new WeakMap();
// +2e0 builds both Petz5Filmstrips with the module tables 100034a0/1000347c (destructor only).
export function nativeRagdollFilmstripTables(module){if(!Object.hasOwn(MODULES,module?.container??''))throw Error('Native ragdoll filmstrip requires a verified module.');if(!films.has(module))films.set(module,Object.freeze({root:Object.freeze({module,rva:0x34a0}),member:Object.freeze({module,rva:0x347c})}));return films.get(module);}
export const isNativeRagdollFilmstripTable=table=>!!table?.module&&films.get(table.module)?.root===table;
const nil=value=>value===null||value===0||value===undefined;

export function createNativeToyRagdoll(world,invokeVirtual){
 const fail=name=>{throw Error(`Native ragdoll toy requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const module=actor=>{const found=MODULES[actor.execution.field0?.module?.container];if(!found)fail('canonical Scarecrow Ragdoll or Unicorn table');return found;};
 const half=value=>Math.trunc(value/2)|0;
 const reset=(film,value)=>use('resetNativeToyFilmstrip435b00',(f,v)=>createNativeFilmstripPlayback(world).reset(f,v),film,value),select=(film,name)=>use('selectNativeToyFilmstrip4351a0',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,name); //435b00, 4351a0
 const animated=actor=>{const s=actor.execution;return !!(Number(s.flag3666)&255)&&!nil(s.field3c24)&&virtual(actor,0x18c,5)===-1;};
 // +40 recentres the draw rectangle on (x, y), then +4c(1), and returns (x, y)
 // without Alpo's hold-point offset (4a82b0). Scarecrow 10001880 (Spider Snacks'
 // bytes) reads +28 and stores through +2c 4a8040; Unicorn 100018c0 writes +140..+14c directly.
 function setPoint(actor,out,x,y){
  const s=actor.execution;
  if(module(actor).virtualHold){
   const r=virtual(actor,0x28),left=r.field0|0,top=r.field4|0,right=r.field8|0,bottom=r.fieldc|0,dx=(x-half((left+right)|0))|0,dy=(y-half((top+bottom)|0))|0;
   createNativeAlpoDrawPoint(actor,world).setDrawRect({field0:(left+dx)|0,field4:(top+dy)|0,field8:(right+dx)|0,fieldc:(bottom+dy)|0});
  }else{
   const dx=(x-half((s.field140+s.field148)|0))|0,dy=(y-half((s.field144+s.field14c)|0))|0;
   s.field140=(s.field140+dx)|0;s.field144=(s.field144+dy)|0;s.field148=(s.field148+dx)|0;s.field14c=(s.field14c+dy)|0;
  }
  virtual(actor,0x4c,1);out.field0=x;out.field4=y;return out;
 }
 // +198 (10001410): Alpo pickup 4a76f0 then ToySprite 4ebad0's tail with the module's grabbed group.
 const grabbed=(actor,name)=>createNativeToyPickup(world,dispatch).pickup(actor,nil(name)?module(actor).grabbed:name);
 // +19c (100014a0): Alpo release 4a7720, then Reset(0) and the dropped and resting
 // groups, or +208 when the toy has no animation. The Unicorn draws rand2(0,1) after Reset.
 function dropped(actor,first,second){
  const s=actor.execution,data=module(actor),pickup=createNativeToyPickup(world,dispatch);
  pickup.baseRelease(actor);
  if(!animated(actor))return virtual(actor,0x208);
  reset(s.field3c24,0);
  let pair=data.drops[0];
  if(data.drops.length>1){const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');pair=data.drops[(value>>2)%2];} //rand2 490bc0
  select(s.field3c24,nil(first)?pair[0]:first);select(s.field3c24,nil(second)?pair[1]:second);
 }
 // +200 (10001570/100015c0): ToySprite::Removed 4ebe10 with the module groups. The
 // Unicorn's ungrabbed branch resets +3c24 and pushes AwayA on its Case filmstrip +3c60.
 function removed(actor,scene,first,second){
  const data=module(actor),membership=createNativeToySceneMembership(world);
  if(data.resting)return membership.removed(actor,scene,nil(first)?data.grabbed:first,nil(second)?data.resting:second);
  const s=actor.execution;
  if(world.invokeNativeToyAlpoRemoved===undefined)membership.baseScene(actor,scene,false);else if(!nil(s.field3c2c.fieldc))call('invokeNativeToyAlpoRemoved',actor,scene,first,second); //4a7ef0
  if(nil(s.field3c24)||!(Number(s.flag3666)&255))return;
  if(virtual(actor,0x18c,4)!==-1||virtual(actor,0x18c,5)!==-1)return;
  const cursor=()=>{if(world.global66a338===undefined)fail('global66a338');return world.global66a338;};
  const holder=virtual(actor,0x21c);
  if(!nil(holder)&&(holder===cursor()||!nil(s.field3320))){
   reset(s.field3c24,0);select(s.field3c24,nil(first)?data.grabbed:first);
   if(virtual(actor,0x21c)===cursor())createNativeAlpoGrabbed(world,dispatch).run(actor); //+1a0 4a7780, imported by every ball module
   return;
  }
  reset(s.field3c24,0);select(s.field3c60,'AwayA');
  // Original 1000169c leaves the main queue empty, so Crib-to-room admission
  // cannot publish visible/grab bounds. Use the existing A rest frame without
  // a new random draw; actual drops retain their randomized A/B sequences.
  select(s.field3c24,'unicornReststill');
 }
 // +2e0 (10001110): InitToyResources 4eb900 with the fixed name and the module's
 // filmstrip tables: both filmstrips, the sound list and the event banners.
 function resources(actor){
  const name=module(actor).name,folder=`\\Art\\Sprites\\Toyz\\${name}\\`;
  filmstrip(actor,'field3c24',`${folder}${name}.spr`);filmstrip(actor,'field3c60',`${folder}${name}_Away.spr`);
  use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,`${folder}Sounds_${name}.txt`); //XSoundInit 48ba90
  const heap=nativeRuntimeMemoryFor(actor),member=actor.execution.field364c,views=createNativeHeapRecordViews(heap,heap.owner(actor));
  use('loadNativeStarterToyBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,`${folder}BEvent_${name}.txt`,views.record(0x3650,12));
 }
 function filmstrip(actor,field,path){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),strips=createNativeFilmstripLoading(world);
  const raw=call('allocateNativePetConstruction',0x150);
  if(nil(raw)){const state=call('getRawMemoryErrorState');state.code=1;state.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Filmstrip allocation failure.'),{nativeCode:state.code});}
  heap.bytes(raw).fill(0);
  try{use('constructNativePetz5Filmstrip',(r,library)=>strips.construct(r,library),raw,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
  const tables=nativeRagdollFilmstripTables(s.field0.module);raw.field0=tables.root;raw.field8=tables.member;s[field]=raw;
  use('loadNativePetz5Filmstrip',(strip,p)=>strips.load(strip,p),s[field],path);
  s[field].field112=0;
 }
 function invoke(actor,table,slot,...args){
  if(!Object.hasOwn(MODULES,table?.module?.container??''))fail('canonical module table');
  if(slot===0x40)return setPoint(actor,...args);
  if(slot===0x198)return grabbed(actor,...args);
  if(slot===0x19c)return dropped(actor,...args);
  if(slot===0x200)return removed(actor,...args);
  if(slot===0x2e0)return resources(actor);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{setPoint,grabbed,dropped,removed,resources,invoke};
}
