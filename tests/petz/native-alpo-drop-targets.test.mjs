import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeAlpoDropTargets} from '../../web/petz/native-alpo-drop-targets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3ca4),'alpo');actor.execution.field0=NATIVE_DOOR_TABLES.root;return{heap,world,actor};}
test('direct Area parent excludes no drop target and null root preserves original null-call boundary',()=>{const{actor,world}=fixture(),api=createNativeAlpoDropTargets(world);actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};assert.equal(api.invoke(actor,actor.execution.field0,0x1bc,actor),0);actor.execution.field3b64=null;assert.equal(api.invoke(actor,actor.execution.field0,0x1bc,null),1);assert.throws(()=>api.invoke(actor,actor.execution.field0,0x1bc,actor),/original null parent/);});
test('drop geometry accepts target midpoint or current pointer only within inclusive-left exclusive-right Area bounds',()=>{const{heap,actor,world}=fixture(),target={},api=createNativeAlpoDropTargets(world);actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};let x=10;world.getShlGlobals=()=>({field2f8:30,field2fc:30});world.invokeNativeAlpoDropTargetVirtual=(a,t,slot,out)=>{if(slot===0x34){out.field0=x;out.field4=20;return out;}if(slot===0x28)return{field0:10,field4:20,field8:30,fieldc:40};throw Error('unexpected');};target.execution={field0:{}};assert.equal(api.accept(actor,target),1);x=30;assert.equal(api.accept(actor,target),0);world.getShlGlobals=()=>({field2f8:29,field2fc:39});assert.equal(api.accept(actor,target),1);actor.execution.field3b64=null;assert.equal(api.accept(actor,target),0);assert.equal(heap.stackDiagnostics().frames,0);});
test('nested Door exclusion casts real embedded parent Host and follows its live parent',()=>{const{heap,world,actor}=fixture(),parent=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3ca4),'alpo');parent.execution.field0=NATIVE_DOOR_TABLES.root;parent.execution.field3b64={field0:NATIVE_AREA_TABLES.root};actor.execution.field3b64=parent.execution.field3430;const seen=[];world.castNativeHost=(owner,host,type)=>{assert.equal(owner,parent);assert.equal(host,parent.execution.field3430);seen.push(type);return type==='Area'?null:parent;};const api=createNativeAlpoDropTargets(world);assert.equal(api.invoke(actor,actor.execution.field0,0x1bc,parent),1);assert.deepEqual(seen,['Area','AlpoSprite']);seen.length=0;assert.equal(api.invoke(actor,actor.execution.field0,0x1bc,actor),0);assert.deepEqual(seen,['Area','AlpoSprite','AlpoSprite']);assert.throws(()=>api.invoke(actor,{...actor.execution.field0},0x1bc,parent),/invokeUnknown/);});

test('Pillow cropped rectangles reject touching edges and require an Area before use',()=>{const{actor,world}=fixture(),target={execution:{field0:{}}},a={field0:0,field4:0,field8:100,fieldc:100},b={field0:0,field4:0,field8:100,fieldc:100},seen=[];actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};world.invokeNativeAlpoDropTargetVirtual=(owner,_table,slot)=>{assert.equal(slot,0x28);return owner===actor?a:b;};const api=createNativeAlpoDropTargets(world,(owner,table,slot,arg)=>seen.push([owner,slot,arg]));assert.equal(api.pillowAccept(actor,target),1);assert.deepEqual(seen,[[actor,0x274,0]]);for(const change of [{field0:100},{field8:0},{field4:100,fieldc:100},{field4:0,fieldc:25}]){const old={...b};Object.assign(b,change);assert.equal(api.pillowAccept(actor,target),0);Object.assign(b,old);}actor.execution.field3b64=null;assert.equal(api.pillowAccept(actor,target),0);assert.equal(seen.length,1);});
test('Pillow saves receiver bounds before target callback mutates the source rectangle',()=>{const{actor,world}=fixture(),target={execution:{field0:{}}},a={field0:0,field4:0,field8:100,fieldc:100};actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};world.invokeNativeAlpoDropTargetVirtual=owner=>{if(owner===actor)return a;a.field8=0;return{field0:0,field4:0,field8:100,fieldc:100};};assert.equal(createNativeAlpoDropTargets(world,()=>{}).pillowAccept(actor,target),1);});

test('canonical Banner inherits Area parent exclusion and rejects forged identity',()=>{const {actor,world}=fixture(),api=createNativeAlpoDropTargets(world);actor.execution.field0=NATIVE_BANNER_SPRITE_TABLES.root;actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};assert.equal(api.invoke(actor,NATIVE_BANNER_SPRITE_TABLES.root,0x1bc,actor),0);assert.throws(()=>api.invoke(actor,{...NATIVE_BANNER_SPRITE_TABLES.root},0x1bc,actor),/invokeUnknown/);});
test('Arabia vase lids (EXE 5c53f0 and the module root 474c) inherit Alpo +1bc parent exclusion',async()=>{
 // Scene soak: a pet carrying a toy in Arabia asked a lid's +1bc.
 const {NATIVE_STATIC_VASE_LID_TABLES,nativeArabiaVaseLidTables}=await import('../../web/petz/native-arabia-vase-lid.js');
 const roots=[NATIVE_STATIC_VASE_LID_TABLES.root,nativeArabiaVaseLidTables({container:'Area/Arabia.env'}).root];
 for(const root of roots){const {actor,world}=fixture(),api=createNativeAlpoDropTargets(world);actor.execution.field0=root;actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};assert.equal(api.invoke(actor,root,0x1bc,actor),0);}
 const {actor,world}=fixture();actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};
 assert.throws(()=>createNativeAlpoDropTargets(world).invoke(actor,{...roots[1]},0x1bc,actor),/invokeUnknown/);
});
test('Kitchen windows and sinks (roots 56b0, 5a2c) inherit Alpo +1bc parent exclusion',async()=>{
 // Scene soak: a cat carrying a toy in the Kitchen asked a window's +1bc.
 const {registerNativeKitchenPropTables}=await import('../../web/petz/native-kitchen-prop-tables.js');
 const module={container:'Area/Kitchen.env'},t=rva=>Object.freeze({module,rva}),row={window:{root:t(0x56b0),host:t(0x567c)},sink:{root:t(0x5a2c),host:t(0x59f8)},film:t(0x59cc)};registerNativeKitchenPropTables(row);
 for(const root of[row.window.root,row.sink.root]){const {actor,world}=fixture(),api=createNativeAlpoDropTargets(world);actor.execution.field0=root;actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};assert.equal(api.invoke(actor,root,0x1bc,actor),0);}
});

test('remaining Wild West prop roots retain source Alpo exclusion with actual Gopher ownership',async()=>{
 const [{createNativeWildWestGopher},{nativeWildWestPropTables},{nativeWildWestPosterTables},{nativeWildWestHummingBirdTables}]=await Promise.all([import('../../web/petz/native-wild-west-gopher.js'),import('../../web/petz/native-wild-west-props.js'),import('../../web/petz/native-wild-west-poster.js'),import('../../web/petz/native-wild-west-hummingbird.js')]);
 const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'},heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeWildWestGopherStackBytes:(_a,n)=>new Uint8Array(n),getShlGlobals:()=>({flag2d:1,field2f8:100,field2fc:100}),global66a094:null,global66a810:{field4c:null,field50:0}},gopher=createNativeWildWestGopher(world),actor=gopher.construct(world.allocateNativePetConstruction(0x3c74),module),original=actor.execution.field0,s=actor.execution,api=createNativeAlpoDropTargets(world),props=nativeWildWestPropTables(module);
 const roots=[original,props.prop.root,props.door.root,nativeWildWestPosterTables(module).root,nativeWildWestHummingBirdTables(module).root];s.field3b64={field0:NATIVE_AREA_TABLES.root};Object.assign(s,{field140:10,field144:20,field148:30,field14c:40});
 for(const root of roots){s.field0=root;assert.equal(api.invoke(actor,root,0x1bc,actor),0);assert.equal(api.invoke(actor,root,0x1a4,actor),1);assert.throws(()=>api.invoke(actor,{...root},0x1bc,actor),/invokeUnknown/);assert.throws(()=>api.invoke(actor,{...root},0x1a4,actor),/invokeUnknown/);}
 s.field0=original;s.field3b64=null;gopher.deleteActor(actor);assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('the South Seas ship and the Beach clouds, plane and wave inherit Alpo +1bc/+1a4 (4a7bb0, 4a7890)',async()=>{
 // Scene observation: a Treasure Chest dropped in the South Seas asked the ship's +1bc. Each root's
 // +1a4 and +1bc are import thunks to AlpoSprite::GetDropTest 4a7890 and GetIsInside 4a7bb0.
 const {registerNativeScenePropTables}=await import('../../web/petz/native-kitchen-prop-tables.js');
 const t=(container,rva)=>Object.freeze({module:{container},rva}),rows=[['ssship','Area/South Seas.env',0x4640,0x460c],['bhcloud','Area/Beach.env',0x668c,0x6658],['bhplane','Area/Beach.env',0x6a18,0x69e4],['bhwave','Area/Beach.env',0x6ee8,0x6eb4]];
 for(const[kind,container,root,host]of rows){const r=t(container,root);registerNativeScenePropTables(kind,r,t(container,host));
  const {actor,world}=fixture(),api=createNativeAlpoDropTargets(world);actor.execution.field0=r;actor.execution.field3b64={field0:NATIVE_AREA_TABLES.root};assert.equal(api.invoke(actor,r,0x1bc,actor),0,kind);}
});
// Static audit (local/prop-drop-audit): each root below keeps AlpoSprite's +1bc GetIsInside 4a7bb0
// and +1a4 GetDropTest 4a7890 (tests/petz/test_native_scene_prop_drop_slots.py), and every one is a
// candidate of the drop-target search 4a7070 while it is in the current Area.
const auditFixture=root=>{const {actor,world}=fixture();Object.assign(actor.execution,{field0:root,field3b64:{field0:NATIVE_AREA_TABLES.root},field140:10,field144:20,field148:30,field14c:40});world.getShlGlobals=()=>({field2f8:100,field2fc:100});return {actor,api:createNativeAlpoDropTargets(world)};};
function assertAlpoDropSlots(root,label){
 const {actor,api}=auditFixture(root);
 assert.equal(api.invoke(actor,root,0x1bc,actor),0,`${label} +1bc`);assert.equal(api.invoke(actor,root,0x1a4,actor),1,`${label} +1a4`);
 assert.throws(()=>api.invoke(actor,{...root},0x1bc,actor),/invokeUnknown/,`${label} forged +1bc`);
}
test('AsianTemple, Fantasy Castle and Haunted Mansion props and the Haunted Box ghost inherit Alpo +1bc/+1a4',async()=>{
 const {registerNativeScenePropTables}=await import('../../web/petz/native-kitchen-prop-tables.js');
 const t=(container,rva)=>Object.freeze({module:{container},rva});
 const rows=[['atmonkey','Area/AsianTemple.env',0x45f0],['atweather','Area/AsianTemple.env',0x496c],['atcloudy','Area/AsianTemple.env',0x4cb0],
  ['fcknight','Area/Fantasy Castle.env',0x4600],['fcarm','Area/Fantasy Castle.env',0x4978],['fcarmor','Area/Fantasy Castle.env',0x4cc0],['fcbook','Area/Fantasy Castle.env',0x500c],
  ['hmeyes','Area/Haunted Mansion.env',0x5600],['hmbat','Area/Haunted Mansion.env',0x5974],['hmbonez','Area/Haunted Mansion.env',0x5cb8],['hmdrawer','Area/Haunted Mansion.env',0x6004],
  ['hmpendulum','Area/Haunted Mansion.env',0x6348],['hmhour','Area/Haunted Mansion.env',0x668c],['hmminute','Area/Haunted Mansion.env',0x69d0],['hmclock','Area/Haunted Mansion.env',0x6d14],
  ['hmghost','Toyz/Haunted Box.toy',0x65f8]];
 for(const[kind,container,root]of rows){const r=t(container,root);registerNativeScenePropTables(kind,r,t(container,root-0x34));assertAlpoDropSlots(r,kind);}
});
test('the Nursery window and mobile inherit Alpo +1bc/+1a4',async()=>{
 const [{nativeNurseryPropTables},{NATIVE_NURSERY_MODULE_SHA256}]=await Promise.all([import('../../web/petz/native-nursery-prop-construction.js'),import('../../web/petz/native-nursery-construction.js')]);
 const t=nativeNurseryPropTables({container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256});
 for(const kind of['window','mobile'])assertAlpoDropSlots(t[kind].root,kind);
});
test('every mini-game host and child table inherits Alpo +1bc/+1a4',async()=>{
 const names=['mr-bonez','mr-knight','obstacle-course','prairie-dog-storage','scarab-crunch','smoke','mr-bonez-children','mr-knight-children','obstacle-course-children','prairie-dog-children-storage','scarab-crunch-children-storage'];
 const modules=await Promise.all(names.map(n=>import(`../../web/native-mini-game-${n}.js`)));
 const roots=[];for(const m of modules)for(const[name,value]of Object.entries(m)){if(!/^NATIVE_.*TABLES$/.test(name))continue;if(value.root)roots.push([name,value.root]);else for(const[k,row]of Object.entries(value))if(row?.root)roots.push([`${name}.${k}`,row.root]);}
 assert.equal(roots.length,38);
 for(const[label,root]of roots)assertAlpoDropSlots(root,label);
});
test('an obstacle course child answers +1a4 for a dropped toy through the toy\'s own +34 (GetDropTest 4a7890)',async()=>{
 // The toy dispatcher hands obstacle course children to their module, which asks AlpoSprite's
 // GetDropTest; that body reads the dropped toy's midpoint through the toy's own table.
 const [{NATIVE_OBSTACLE_COURSE_CHILD_TABLES,nativeObstacleCourseChildView},{createNativeToyUpdateVirtuals},{registerNativeExeFamilyRoomToy}]=await Promise.all([import('../../web/petz/native-mini-game-obstacle-course-children.js'),import('../../web/petz/native-toy-update-virtuals.js'),import('../../web/petz/native-family-room-toy-construction.js')]);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>({field2f8:500,field2fc:500})},T=NATIVE_OBSTACLE_COURSE_CHILD_TABLES.button;
 const button=nativeObstacleCourseChildView(world.allocateNativePetConstruction(T.size),'button');Object.assign(button.execution,{field0:T.root,field3b64:{field0:NATIVE_AREA_TABLES.root},field140:10,field144:20,field148:30,field14c:40});
 const toyTables={root:Object.freeze({address:0x7f0000}),host:Object.freeze({address:0x7f0010}),member:Object.freeze({address:0x7f0020})};registerNativeExeFamilyRoomToy(toyTables,'ball');
 const toy=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3ca4),'alpo');Object.assign(toy.execution,{field0:toyTables.root,field140:12,field144:22,field148:20,field14c:30});
 const dispatch=createNativeToyUpdateVirtuals(world);
 assert.equal(dispatch(button,T.root,0x1bc,toy),0);assert.equal(dispatch(button,T.root,0x1a4,toy),1);
 Object.assign(toy.execution,{field140:100,field148:120});assert.equal(dispatch(button,T.root,0x1a4,toy),0);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('the Enchanted Box and the Haunted Box (roots 65a8, 696c) inherit Alpo +1bc/+1a4',async()=>{
 // Browser real-input drop in the Haunted Mansion: a dropped toy asked the Haunted Box's +1bc.
 const [{nativeEnchantedBoxTables},{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}]=await Promise.all([import('../../web/petz/native-enchanted-box-construction.js'),import('../../web/petz/native-enchanted-box-resource-inventory.js')]);
 for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){const row=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container);assertAlpoDropSlots(nativeEnchantedBoxTables({container,sha256:row.sha256}).root,container);}
});
test('the Adoption Center\'s Sprite_Adpt (EXE 5b9e98, ENV 5e34) and its board managers (ENV 5638, 59a8) inherit Alpo +1bc/+1a4',async()=>{
 // Browser real-input drop in the Adoption Center: a released Rubber Star Ball asked the
 // BigBoardManager's +1bc. Each root keeps GetIsInside 4a7bb0 and GetDropTest 4a7890.
 const [{createNativeAdoptionBackgroundConstruction},{constructNativeAdoptionEnvironmentSprite,NATIVE_ADOPTION_SPRITE_TABLES}]=await Promise.all([import('../../web/petz/native-adoption-background-construction.js'),import('../../web/petz/native-adoption-sprite-construction.js')]);
 const {heap,world}=fixture(),alloc=n=>world.allocateNativePetConstruction(n),module={container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'};
 const rows=[['Sprite_Adpt EXE',NATIVE_ADOPTION_SPRITE_TABLES.root],['Sprite_Adpt ENV',constructNativeAdoptionEnvironmentSprite(heap,alloc(0x3d2c),world,module).execution.field0]];
 for(const kind of['post','background'])rows.push([kind,createNativeAdoptionBackgroundConstruction(world).construct(alloc(0x3c84),module,kind).execution.field0]);
 assert.deepEqual(rows.slice(1).map(([,t])=>t.rva),[0x5e34,0x5638,0x59a8]);
 // The dropped sprite is a separate actor (the real one is a toy) whose +34 GetDrawPoint 48d490 is
 // routed; the board managers are never dropped, so only their +28 GetDrawRect is asked.
 for(const[label,root]of rows){const {actor,api}=auditFixture(root),dropped=fixture().actor;Object.assign(dropped.execution,{field0:NATIVE_ADOPTION_SPRITE_TABLES.root,field140:10,field144:20,field148:30,field14c:40});
  assert.equal(api.invoke(actor,root,0x1bc,dropped),0,`${label} +1bc`);assert.equal(api.invoke(actor,root,0x1a4,dropped),1,`${label} +1a4`);
  assert.throws(()=>api.invoke(actor,{...root},0x1bc,dropped),/invokeUnknown/,`${label} forged +1bc`);}
});
