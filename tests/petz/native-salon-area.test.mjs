import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {createNativeSalonConstruction,nativeSalonTables,NATIVE_SALON_MODULE_SHA256,isNativeSalonAreaTable}from'../../web/petz/native-salon-construction.js';
import {createNativeSalonInitialization}from'../../web/petz/native-salon-initialization.js';
import {createNativeSalonLifecycle}from'../../web/petz/native-salon-lifecycle.js';
import {nativeSalonPropTables,NATIVE_SALON_GROUPS}from'../../web/petz/native-salon-props.js';
import {createNativeClothesCloset,NATIVE_CLOTHES_CLOSET_TABLES,isNativeClothesClosetTable,registerNativeSalonClosetTables}from'../../web/petz/native-clothes-closet.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,isNativeKitchenFilmTable}from'../../web/petz/native-kitchen-prop-tables.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable,nativeSceneExtendsWorldTop,isNativeSceneLedgeTable}from'../../web/petz/native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides}from'../../web/petz/native-scene-area-virtuals.js';
import {createNativeAreaHeadDeletion}from'../../web/petz/native-area-head-deletion.js';
import {createNativeKitchenPropPhases}from'../../web/petz/native-kitchen-prop-phases.js';
// Salon.env Area_Salon: constructor 100042c0, GetSprite 100051e0, the deleting head 10005860 ->
// 100043f0/10004430; the EXE closet Sprite_CClo constructor 4e54a0.
const bytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
test('Salon closet host +4 retains inherited history and its own cooldown update',()=>{
 const f=fixture(),actor=createNativeClothesCloset(f.world).construct(f.world.allocateNativePetConstruction(0x3d34),1),s=actor.execution;
 s.flag3cc8=0;s.field3ba4=0;s.field3ba8=8;
 const raw=f.heap.bytes(s.field3d0c.field0),cooldowns=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);cooldowns.setInt32(0,3,true);
 let history=0;createNativeKitchenPropPhases(f.world,(host,slot)=>{assert.equal(host,s.field3430);assert.equal(slot,4);history++;}).invokeHost(actor,NATIVE_CLOTHES_CLOSET_TABLES.host,4);
 assert.equal(history,1);assert.equal(s.field3ba4,1);assert.equal(cooldowns.getInt32(0,true),2);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),
  getNativeSalonInitializationStackBytes:bytes,getNativeSalonLifecycleStackBytes:bytes,getNativeSalonPropsStackBytes:bytes,getNativeClothesClosetStackBytes:bytes,global66ab98:'stale'},module={container:'Area/Salon.env',sha256:NATIVE_SALON_MODULE_SHA256};
 return{heap,world,module,construct:()=>createNativeSalonConstruction(world).construct(world.allocateNativePetConstruction(0xca0),module)};}
test('Salon constructs the DownloadArea with its tables, day and night, the four weather bytes and empty sprite slots',()=>{const f=fixture(),area=f.construct(),t=nativeSalonTables(f.module);
 assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);assert.equal(area.field4,t.vb);assert.equal(area.fieldc94.field0,t.head);
 for(const k of['flag694','flag6a9','flag9bc','flag9bd','flag9be','flag9bf'])assert.equal(area[k],1,k);
 for(const o of[0xc6c,0xc70,0xc74,0xc78,0xc7c,0xc80,0xc84,0xc88,0xc8c,0xc90])assert.equal(area['field'+o.toString(16)],null,o.toString(16));
 assert.equal(area.field664,-1);assert.equal(f.world.global66ab98,null,'g_CClo cleared');assert.equal(area.flag9d8,0,'no mini-game');
 assert.ok(isNativeSalonAreaTable(t.root)&&isNativeSceneAreaTable(t.root)&&!nativeSceneExtendsWorldTop(t.root)&&isNativeSceneLedgeTable(t.ledge));assert.equal(nativeSceneOfAreaTable(t.root),'salon');});
test('Salon module identity is verified and GetSprite answers the secondary XDownload for 1..4 and nothing above',()=>{const f=fixture(),library={};
 assert.throws(()=>nativeSalonTables({container:'Area/Salon.env',sha256:'0'.repeat(64)}),/verified original module/);
 const api=createNativeSalonInitialization(f.world),t=nativeSalonTables(f.module);
 for(const s of[1,2,3,4]){const d=api.getSprite(f.module,{field308:s},library);assert.equal(d.field0,t.secondary);assert.equal(d.field4,library);}
 assert.equal(api.getSprite(f.module,{field308:5},library),null);});
test('Salon slot routing: its own nine slots, Host::RunClicks kept, +e4/+e8 false, the root ends at +134',()=>{const f=fixture(),t=nativeSalonTables(f.module),v=createNativeSceneAreaVirtuals(f.world);
 for(const slot of[0x8,0x1c,0x30,0x78,0x7c,0x8c,0x90,0xcc,0xf4])assert.ok(nativeSceneAreaOverrides(t.root,slot),slot.toString(16));
 for(const slot of[0x0,0xf0,0xf8,0x138,0x13c])assert.ok(!nativeSceneAreaOverrides(t.root,slot),slot.toString(16));
 assert.equal(v.flags(t.root,0xe4),0);assert.equal(v.flags(t.root,0xe8),0);
 assert.equal(createNativeSalonLifecycle(f.world).invoke(f.construct(),t.root,0xcc),1);});
test('Salon prop and closet tables join the scene prop registry by kind',()=>{const f=fixture(),t=nativeSalonPropTables(f.module);registerNativeSalonClosetTables(f.module);
 for(const [name,kind] of Object.entries({weather:'salonweather',door:'salondoor',cloudy:'saloncloudy',tub:'salontub',handle:'salonhandle',bubbles:'salonbubbles',suds:'salonsuds',head:'salonhead'})){assert.equal(nativeKitchenPropKind(t[name]),kind);assert.equal(nativeKitchenPropHostKind(t[name+'Host']),kind);}
 assert.ok(isNativeKitchenFilmTable(t.film));assert.ok(isNativeClothesClosetTable(t.closet)&&isNativeClothesClosetTable(NATIVE_CLOTHES_CLOSET_TABLES.root));
 assert.equal(nativeKitchenPropHostKind(NATIVE_CLOTHES_CLOSET_TABLES.host),'salonclosetcase');
 assert.deepEqual(NATIVE_SALON_GROUPS.salonhead,['CycleA','DripA','EndA','StartA']);});
test('the clothes closet constructor: EXE tables, seven calloc vectors, the refresh flag, 5 columns of 3, 15 cells and cooldowns',()=>{const f=fixture(),closets=createNativeClothesCloset(f.world),raw=f.world.allocateNativePetConstruction(0x3d34),closet=closets.construct(raw,1),s=closet.execution,t=NATIVE_CLOTHES_CLOSET_TABLES;
 assert.equal(s.field0,t.root);assert.equal(s.field3430.field0,t.host);assert.equal(s.field364c.field0,t.member);assert.equal(s.field3d28.field0,t.head);assert.equal(s.field130,t.vb);assert.equal(s.field3434,t.hostVb);
 assert.equal(s.flag3cc8,1);assert.equal(s.field3cf0,5);assert.equal(s.field3cf4,3);assert.equal(s.field3ccc,0);
 assert.equal(s.field3d00.field4,15);assert.equal(s.field3d0c.field4,15);for(const o of[0x3c98,0x3ca4,0x3cb0,0x3cbc,0x3d18])assert.equal(s['field'+o.toString(16)].field4,0);
 for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])assert.equal(f.heap.bytes(raw,o,1)[0],0,o.toString(16));});
test('the Salon deleting head deletes Snow, Rain, the cloud, the shower parts, the Sponge and Towel, then g_CClo, which it clears',()=>{const f=fixture(),area=f.construct(),deleted=[],t=nativeSalonTables(f.module);
 const sprite=name=>({execution:{field0:{name}}});
 for(const [o,name] of[[0xc84,'snow'],[0xc88,'rain'],[0xc8c,'cloud'],[0xc6c,'sponge'],[0xc70,'towel']])area['field'+o.toString(16)]=sprite(name);
 f.world.global66ab98=sprite('closet');f.world.invokeNativeDerivedAreaOwnedVirtual=(target,table,slot,flags)=>{deleted.push([table.name,slot,flags]);};
 f.world.destroyNativeAreaDownload4afee0=()=>deleted.push(['download']);f.world.global66aac0={fieldc:null};
 createNativeAreaHeadDeletion(f.world).invoke(area,area.fieldc94,t.head,8,0);
 assert.deepEqual(deleted,[['snow',0,1],['rain',0,1],['cloud',0,1],['sponge',0,1],['towel',0,1],['closet',0,1],['download']]);
 assert.equal(f.world.global66ab98,null);for(const o of[0xc84,0xc88,0xc8c,0xc6c,0xc70])assert.equal(area['field'+o.toString(16)],null);});
