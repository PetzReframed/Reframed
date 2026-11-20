import {register} from 'node:module';register('./fixtures/legacy-exotic-seeds-candidate/loader.mjs',import.meta.url);
import test from 'node:test';import assert from 'node:assert/strict';
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeSpriteSeed}=await import('../../web/petz/native-sprite-seed.js');
const {createNativeSpriteTreatBox,nativeTreatFilmstripTables,NATIVE_SPRITE_SEED_BOX_MODULES}=await import('../../web/petz/native-sprite-treat-box.js');
const {NATIVE_LEGACY_EXOTIC_SEEDS,NATIVE_LEGACY_EXOTIC_SEED_PROFILE,nativeLegacySeedProfile}=await import('../../web/petz/native-legacy-exotic-seeds.js');
const {nativeLegacyToyLoadInfoId}=await import('../../web/petz/native-legacy-toy-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const r=n=>n*4; //(rand>>2) yields n
const row=name=>{const m=inventory.find(x=>x.container===`Toyz/${name}.toy`);assert.ok(m,'Use the Exotic Seeds candidate loader');return m;};
function fixture(rolls=[0]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),pushes=[],used=[];
 const world={...heap.hostServices,getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1,field368:0}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},global66a820:{field0:{address:1}},
  nextRandom:()=>{const v=rolls.length>1?rolls.shift():rolls[0];used.push(v);return v;},selectNativeToyFilmstrip4351a0:(_film,name)=>pushes.push(name)};
 const construct=(name,second)=>{const m=row(name),a=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(second?0x3c9c:0x3c84),{container:m.container,sha256:m.sha256},second);a.execution.field3c24={field114:{field90:0,field98:0},field112:0};return a;};
 return{heap,world,pushes,used,rolls,construct};
}
// Explicit dispatcher for the seed's own virtual calls (SetAdj, holder, SetLive, draw point, foley).
const seedApi=(f,seed,extra=()=>undefined)=>{const s=seed.execution,api=createNativeSpriteSeed(f.world,(a,t,slot,...args)=>{const x=extra(a,t,slot,...args);if(x!==undefined)return x;if(a!==seed)assert.fail('unexpected receiver slot '+slot.toString(16));if(slot===0x190){s[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];return;}if(slot===0x21c)return s.field3c38;if(slot===0x2f0)return api.setLive(a);if(slot===0x2f4)return api.setDead(a);if(slot===0x34){args[0].field0=100;args[0].field4=100;return args[0];}if(slot===0x2a8)return f.pushes.push('foley'+args[0]);assert.fail('slot '+slot.toString(16));});return api;};

test('candidate factory builds compatible P5 SBox/Seed owners with the original module tables and selectors',()=>{
 for(const [name,code,ids]of[['Exotic Seeds I','E1',[10185,14001,10186]],['Exotic Seeds II','E2',[10187,10187,10188]]]){
  const m=row(name),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),draws=[r(2),r(900),r(1000)],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),nextRandom:()=>draws.shift()},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
  assert.equal(nativeLegacyToyLoadInfoId(m,0,'Sprite_FlowerBox_'+code,ids[0]),ids[1]);assert.equal(nativeLegacyToyLoadInfoId(m,1,'Sprite_Flower_'+code,ids[2]),ids[2]);
  info.field0=ids[1];const box=factory.getSprite(m,info,null),b=box.execution;assert.equal(heap.bytes(box).length,0x3c84);assert.equal(nativeFamilyRoomToyKind(b.field0),'tbox');assert.equal(b.field0.rva,0x3838);assert.equal(b.field3430.field0.rva,0x3804);assert.equal(b.field364c.field0.rva,0x37f4);assert.equal(b.field3c78.field0.rva,0x37e4);assert.equal(b.field130.rva,0x3b38);assert.equal(b.field130.field4,0x3c78-0x130);
  assert.deepEqual([b.flag365c,b.flag365d,b.flag365e,b.flag3660,b.field366c,b.field3c68,b.field3c6c,b.field3c70,b.field3c74],[1,1,1,1,5,0,0,0,0]);
  info.field308=1;info.field0=ids[2];const seed=factory.getSprite(m,info,null),s=seed.execution;assert.equal(heap.bytes(seed).length,0x3c9c);assert.equal(nativeFamilyRoomToyKind(s.field0),'seed');assert.equal(s.field0.rva,0x3498);assert.equal(s.field3430.field0.rva,0x3464);assert.equal(s.field364c.field0.rva,0x3454);assert.equal(s.field3c90.field0.rva,0x3444);assert.equal(s.field130.rva,0x37cc);assert.equal(s.field130.field4,0x3c90-0x130);
  // P4 Sprite_Seed 49d800 draws variety and a timer; module 100014c0 overwrites both and draws once more.
  assert.equal(draws.length,0);assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c6c,s.field3c74,s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.field3c88],[1,0,0,2,2,1,0,(1000%896)+112,10]);
  assert.deepEqual([s.flag365c,s.flag365e,s.flag3661,s.flag3662,s.flag366a,s.field366c],[1,1,1,1,0,4]);
  for(const selector of[2,3,4]){info.field308=selector;const aux=factory.getSprite(m,info,null);assert.equal(heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x37d8);assert.equal(factory.castDownload(aux),null);world.freeNativePetConstruction(aux);}
  assert.equal(nativeTreatFilmstripTables(m).root.rva,0x37bc);assert.equal(nativeTreatFilmstripTables(m).member.rva,0x379c);
  const art=createNativeSpriteTreatBox(world).seedModule(seed),folder=`\\Art\\Sprites\\Toyz\\FlowerBox_${code}\\`;assert.deepEqual([art.film,art.away,art.banner],[`${folder}Flower_${code}.spr`,`${folder}Flower_${code}_Away.spr`,`${folder}BEvent_Flower_${code}.txt`]);
  assert.equal(nativeLegacySeedProfile(m),NATIVE_LEGACY_EXOTIC_SEED_PROFILE);assert.equal(nativeLegacySeedProfile({...m,sha256:'0'.repeat(64)}),null);
 }
 assert.ok(!NATIVE_SPRITE_SEED_BOX_MODULES.some(x=>x.includes('Exotic')),'stock seed-box list stays unchanged');assert.equal(NATIVE_LEGACY_EXOTIC_SEEDS.modules.length,2);
});

test('flower adjectives match the module body; restoration resumes stage1 with the legacy timer and group',()=>{
 const f=fixture(),seed=f.construct('Exotic Seeds I',true),s=seed.execution,api=seedApi(f,seed);
 f.rolls.splice(0,f.rolls.length,r(3),r(4),r(5),r(6),r(7));api.adjectives(seed,1,null);
 const adj=i=>s[`field${(0x3ac4+i*4).toString(16)}`];assert.deepEqual([adj(2),adj(6),adj(7),adj(8),adj(9),adj(10),adj(11),adj(12),adj(17),adj(26),adj(28)],[31,3,27,13,14,33,31,1,adj(17),22,100]);
 const g=fixture([r(7)]),restored=g.construct('Exotic Seeds II',true),rs=restored.execution,rapi=seedApi(g,restored);rs.flag3669=1;g.pushes.length=0;g.used.length=0;
 rapi.adjectives(restored,0,null);
 assert.deepEqual([rs.flag3c68,rs.flag3c70,rs.field3c78,rs.field3c7c,rs.field3c80,rs.field3c84,rs.flag3669],[0,1,1,50,0,896+7,1]);assert.deepEqual(g.pushes,['UsedAB']);assert.equal(g.used.length,1);
});

test('rooting, growth, rushes, eating, use and picking follow the legacy profile',()=>{
 const f=fixture(),seed=f.construct('Exotic Seeds I',true),s=seed.execution,area={field0:{address:0x77}},region={field2c:{test:true},field30:5};let plantable=1;
 Object.assign(f.world,{castNativeAreaHost:h=>h===area?area:null,global66a820:area,invokeUnknownNativeAreaPermissionVirtual:(a,t,slot,index)=>{assert.deepEqual([a,t,slot,index],[area,area.field0,0xb0,2]);return region;},invokeNativeSeedRegionTest:(test,arg,point)=>{assert.equal(test,region.field2c);assert.equal(arg,5);assert.deepEqual([point.field0,point.field4],[100,100]);return plantable;}});
 const api=seedApi(f,seed);s.field3b64=area;s.field3c38=null;s.field3c84=2;s.flag3669=1;
 api.afterHistory(seed);assert.equal(s.field3c84,1);assert.equal(s.flag3c68,1);
 f.rolls.splice(0,f.rolls.length,r(20));api.afterHistory(seed);
 assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.flag3669,s.field3b6c],[0,1,2,0,0,(896+20)-1,1,-10000]);assert.deepEqual(f.pushes,['UsedAC']);
 // SetRush keeps the shorter rushed timer (224+rand%56) and never exceeds the stages left.
 f.rolls.splice(0,f.rolls.length,r(9));f.pushes.length=0;assert.equal(api.invoke(seed,s.field0,0x2f8,3),2);assert.deepEqual([s.field3c80,s.field3c84],[2,224+9]);assert.deepEqual(f.pushes,['UsedAC']);
 s.field3c84=1;f.rolls.splice(0,f.rolls.length,r(11));f.pushes.length=0;api.afterHistory(seed);
 assert.deepEqual([s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.flag3667],[1,50,1,224+11,0]);assert.deepEqual(f.pushes,['UsedAB']);
 s.field3c84=1;f.rolls.splice(0,f.rolls.length,r(12));f.pushes.length=0;api.afterHistory(seed);
 assert.deepEqual([s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.flag3667,s.field3b6c],[0,100,0,224+12,1,-10000]);assert.deepEqual(f.pushes,['BloomAA']);
 f.pushes.length=0;api.setUsed(seed);assert.deepEqual(f.pushes,['UsedAA','PlantedAA']);
 f.rolls.splice(0,f.rolls.length,r(3));f.pushes.length=0;assert.equal(api.eat(seed),0);assert.deepEqual([s.field3c7c,s.field3c78,s.field3c84],[90,0,896+3]);assert.deepEqual(f.pushes,['UsedAA']);
 s.field3c7c=40;assert.equal(api.eat(seed),0);assert.equal(s.field3c78,1);s.field3c7c=10;assert.equal(api.eat(seed),1);assert.deepEqual([s.field3c7c,s.field3c78],[0,2]);
 assert.deepEqual(api.invoke(seed,s.field0,0x258,{},200),{field0:-12,field4:-5});assert.equal(api.invoke(seed,s.field0,0x25c),10);assert.equal(api.invoke(seed,s.field0,0x260),1);
 api.setDead(seed);assert.deepEqual([s.flag3665,s.flag366a,s.flag3c70],[1,0,0]);
 // A region miss leaves the seed unrooted; its spent timer retests every update without drawing.
 const g=fixture([r(40)]),loose=g.construct('Exotic Seeds I',true),ls=loose.execution;for(const k of['castNativeAreaHost','global66a820','invokeUnknownNativeAreaPermissionVirtual','invokeNativeSeedRegionTest'])g.world[k]=f.world[k];plantable=0;g.used.length=0;
 const lapi=seedApi(g,loose);ls.field3b64=area;ls.field3c38=null;ls.field3c84=1;lapi.afterHistory(loose);lapi.afterHistory(loose);assert.deepEqual([ls.flag3c68,ls.flag3c70,ls.field3c84],[1,0,0]);assert.equal(g.used.length,0);
});

test('a type-81/82 toy parent roots a seed without an Area; ordinary and stock-seed parents never ask',()=>{
 for(const type of[81,82,30]){
  const f=fixture([r(5)]),seed=f.construct('Exotic Seeds I',true),pot=f.construct('Exotic Seeds I',false),s=seed.execution,asked=[];
  Object.assign(f.world,{invokeUnknownNativeAreaPermissionVirtual:()=>({field2c:{},field30:0}),invokeNativeSeedRegionTest:()=>0});
  const api=seedApi(f,seed,(a,t,slot,index)=>{if(a===pot){assert.equal(slot,0x18c);assert.equal(index,2);asked.push(t);return type;}});
  s.field3b64=pot.execution.field3430;s.field3c38=null;s.field3c84=1;f.used.length=0;api.afterHistory(seed);
  if(type===30){assert.deepEqual([s.flag3c68,s.field3c84],[1,1]);assert.equal(asked.length,2);}
  else{assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c78,s.field3c84],[0,1,2,896+5-1]);assert.equal(asked.length,type===81?1:2);assert.deepEqual(f.pushes,['UsedAC']);}
  assert.ok(asked.every(t=>t===pot.execution.field0));
 }
 const f=fixture([r(5)]),daisy=f.construct('Exotic Seeds I',false),stock=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c9c),(m=>({container:m.container,sha256:m.sha256}))(inventory.find(x=>x.container==='Toyz/Daisy Seeds.toy')),true),ss=stock.execution;
 ss.field3c24={field114:{field90:0,field98:0}};ss.field3b64=daisy.execution.field3430;ss.field3c38=null;ss.field3c84=1;
 seedApi(f,stock,(a)=>{if(a===daisy)assert.fail('P5 Sprite_Seed has no pot test');}).afterHistory(stock);assert.deepEqual([ss.flag3c68,ss.field3c84],[1,1]);
});

test('Exotic FixRects keeps inner heights 15/36 and compares the P4 g_Case pointer directly',()=>{
 for(const inCase of[true,false]){
  const f=fixture(),box=f.construct('Exotic Seeds I',false),b=box.execution,parent=f.construct('Exotic Seeds II',false),host=parent.execution.field3430;
  Object.assign(f.world,{global66ab54:inCase?parent:box,castNativeHost:(o,h,t)=>{assert.equal(o,parent);assert.equal(h,host);assert.equal(t,'AlpoSprite');return o;},resolveReferenceLinkHead:()=>assert.fail('P4 module creates no temporary g_Case reference')});
  b.field3b64=host;b.flag3bcc=1;const api=createNativeSpriteTreatBox(f.world,(a,t,slot)=>{assert.equal(a,box);assert.equal(slot,0x28);return{field0:40,field4:60,field8:100,fieldc:140};});
  api.fixRects(box,0);assert.deepEqual([b.field3c68,b.field3c6c,b.field3c70,b.field3c74,b.flag3bcc],[40,60,100,60+(inCase?15:36),0]);
 }
});
