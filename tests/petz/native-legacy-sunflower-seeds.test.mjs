import {register} from 'node:module';register('./fixtures/legacy-sunflower-seeds-candidate/loader.mjs',import.meta.url);
import test from 'node:test';import assert from 'node:assert/strict';
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeSpriteSeed}=await import('../../web/petz/native-sprite-seed.js');
const {createNativeSpriteTreatBox,nativeTreatFilmstripTables,NATIVE_SPRITE_SEED_BOX_MODULES}=await import('../../web/petz/native-sprite-treat-box.js');
const {NATIVE_LEGACY_SUNFLOWER_SEEDS,nativeLegacySunflowerSeedProfile}=await import('../../web/petz/native-legacy-sunflower-seeds.js');
const {nativeLegacyToyLoadInfoId}=await import('../../web/petz/native-legacy-toy-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const r=n=>n*4;
const module=(()=>{const m=inventory.find(x=>x.container==='Toyz/Sunflower Seeds.toy');assert.ok(m,'Use the Sunflower Seeds candidate loader');return{container:m.container,sha256:m.sha256};})();
function fixture(rolls=[0]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),pushes=[],used=[];
 const world={...heap.hostServices,getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1,field368:0}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},global66a820:{field0:{address:1}},
  nextRandom:()=>{const v=rolls.length>1?rolls.shift():rolls[0];used.push(v);return v;},selectNativeToyFilmstrip4351a0:(_film,name)=>pushes.push(name)};
 const construct=second=>{const a=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(second?0x3c9c:0x3c84),module,second);a.execution.field3c24={field114:{field90:0,field98:0},field112:0};return a;};
 return{heap,world,pushes,used,rolls,construct};
}
const seedApi=(f,seed)=>{const s=seed.execution,api=createNativeSpriteSeed(f.world,(a,t,slot,...args)=>{if(slot===0x190){s[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];return;}if(slot===0x21c)return s.field3c38;if(slot===0x2f0)return api.setLive(a);if(slot===0x2f4)return api.setDead(a);if(slot===0x34){args[0].field0=100;args[0].field4=100;return args[0];}if(slot===0x2a8)return f.pushes.push('foley'+args[0]);assert.fail('slot '+slot.toString(16));});return api;};

test('candidate factory builds compatible P5 owners for the P3 classes with original tables and P3 constructor timer',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),draws=[r(2),r(1000)],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),nextRandom:()=>draws.shift()},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const m=inventory.find(x=>x.container===module.container);assert.equal(nativeLegacyToyLoadInfoId(m,0,'Sprite_SBox_S1',11013),11013);assert.equal(nativeLegacyToyLoadInfoId(m,1,'Sprite_Seed_S1',11012),11012);
 info.field0=11013;const box=factory.getSprite(m,info,null),b=box.execution;assert.equal(heap.bytes(box).length,0x3c84);assert.equal(nativeFamilyRoomToyKind(b.field0),'tbox');assert.deepEqual([b.field0.rva,b.field3430.field0.rva,b.field364c.field0.rva,b.field3c78.field0.rva,b.field130.rva],[0x3844,0x380c,0x37fc,0x37ec,0x3b38]);
 info.field308=1;info.field0=11012;const seed=factory.getSprite(m,info,null),s=seed.execution;assert.equal(heap.bytes(seed).length,0x3c9c);assert.equal(nativeFamilyRoomToyKind(s.field0),'seed');assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c90.field0.rva,s.field130.rva],[0x34e4,0x34ac,0x349c,0x348c,0x37e0]);
 // P3 Sprite_Seed 4fbb20: variety rand%3, rooting timer 112+rand%896, no module tail.
 assert.equal(draws.length,0);assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c6c,s.field3c74,s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.field3c88],[1,0,2,5,5,1,0,(1000%896)+112,10]);
 for(const selector of[2,3,4]){info.field308=selector;const aux=factory.getSprite(m,info,null);assert.equal(aux.field0.rva,0x347c);world.freeNativePetConstruction(aux);}
 assert.deepEqual([nativeTreatFilmstripTables(m).root.rva,nativeTreatFilmstripTables(m).member.rva],[0x346c,0x344c]);
 const art=createNativeSpriteTreatBox(world).seedModule(seed);assert.deepEqual([art.film,art.away,art.banner],[NATIVE_LEGACY_SUNFLOWER_SEEDS.art.film,NATIVE_LEGACY_SUNFLOWER_SEEDS.art.away,NATIVE_LEGACY_SUNFLOWER_SEEDS.art.banner]);
 assert.ok(nativeLegacySunflowerSeedProfile(m));assert.equal(nativeLegacySunflowerSeedProfile({...m,sha256:'0'.repeat(64)}),null);assert.ok(!NATIVE_SPRITE_SEED_BOX_MODULES.includes(module.container));
});

test('restoration, rooting without a custom region test, growth, rush and the corrected groups follow P3',()=>{
 const g=fixture([r(7)]),restored=g.construct(true),rs=restored.execution,rapi=seedApi(g,restored);rs.field3c6c=1;rs.flag3669=1;g.pushes.length=0;g.used.length=0;
 rapi.adjectives(restored,0,null);assert.deepEqual([rs.flag3c68,rs.flag3c70,rs.field3c78,rs.field3c7c,rs.field3c80,rs.field3c84,rs.flag3669],[0,1,1,80,0,896+7,1]);assert.deepEqual(g.pushes,['UsedBB']);assert.equal(g.used.length,1);
 const f=fixture(),seed=f.construct(true),s=seed.execution,area=f.world.allocateNativePetConstruction(8),rect=f.world.allocateNativePetConstruction(16),d=new DataView(f.heap.bytes(rect).buffer,f.heap.bytes(rect).byteOffset,16);[90,90,110,110].forEach((v,i)=>d.setInt32(i*4,v,true));area.field0={address:0x77};
 Object.assign(f.world,{castNativeAreaHost:h=>h===area?area:null,global66a820:area,invokeUnknownNativeAreaPermissionVirtual:()=>({field2c:{custom:true},field30:0,field1c:0,field20:0,field24:500,field28:500,field0:rect,field4:1}),invokeNativeSeedRegionTest:()=>assert.fail('P3 RunAlways has no custom region test')});
 const api=seedApi(f,seed);s.field3c6c=0;s.field3b64=area;s.field3c38=null;s.field3c84=1;f.rolls.splice(0,f.rolls.length,r(20));f.pushes.length=0;api.afterHistory(seed);
 assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c78,s.field3c7c,s.field3c84,s.field3b6c],[0,1,5,0,896+20-1,-10000]);assert.deepEqual(f.pushes,['UsedAF']);
 f.rolls.splice(0,f.rolls.length,r(9));assert.equal(api.setRush(seed,3),3);assert.equal(s.field3c84,224+9);
 for(const [stage,suffix]of[[4,'AE'],[5,'AF']]){s.field3c78=stage;f.pushes.length=0;api.setUsed(seed);assert.deepEqual(f.pushes,['Used'+suffix,'Planted'+suffix]);}
 for(let v=0;v<3;v++){s.field3c6c=v;s.field3c78=1;s.field3c84=1;s.field3c80=0;f.rolls.splice(0,f.rolls.length,r(1));f.pushes.length=0;api.afterHistory(seed);assert.deepEqual([s.field3c78,s.field3c7c,s.field3c84,s.flag3667],[0,100,896+1,1]);assert.deepEqual(f.pushes,['Planted'+'ABC'[v]+'A']);}
});
