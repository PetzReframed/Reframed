import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeBannerSpriteConstruction,NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetSocialObjects} from '../../web/petz/native-pet-social-objects.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
test('GetAllToys selects toy type regardless of color and excludes white non-toys',()=>{
 const f=fixture(),brown=f.actor({0:6,2:23,6:9}),white=f.actor({0:6,2:23,6:0}),nonToy=f.actor({0:0,2:1,6:0});
 f.scene.field110=[brown,white,nonToy];f.scene.field114=3;
 assert.equal(f.api.query(null,0,null,f.output,0,0),2);
 assert.ok(f.vectors.refAt(f.output.field0,0).fieldc===brown,'brown scratching post is a toy');
 assert.ok(f.vectors.refAt(f.output.field0,1).fieldc===white,'white scratching post is a toy');
 assert.ok(nonToy.head.field4===nonToy.head,'white non-toy is excluded');
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},output={field0:world.allocateNativePetConstruction(1),field4:0,field8:0},scene={field110:[],field114:0,flag109:0};world.global66a820=scene;world.resolveReferenceLinkHead=a=>a.head;world.invokeNativePetCandidateActorVirtual=(a,t,slot,index)=>slot===0x68?0:a.adjectives[index]??0;world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>slot===0x68?0:Number(a.pet&&slot===0x10);function actor(adj={},pet=false){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return{field130:{field4:0},head,adjectives:{0:6,...adj},pet,execution:{field0:{address:123},field3430:{field110:[],field114:0,flag109:0}}};}return{heap,world,scene,output,actor,api:createNativePetSocialObjects(world),vectors:createNativeSocialCandidateQuery(world)};}
test('real composite scene filter excludes adjective values and retains only final owning rows',()=>{const f=fixture(),a=f.actor({2:1}),b=f.actor({2:16}),c=f.actor({2:33});f.scene.field110=[a,b,c];f.scene.field114=3;assert.equal(f.api.query(null,0,null,f.output,1,0),1);assert.equal(f.vectors.refAt(f.output.field0,0).fieldc,a);assert.equal(a.head.field4.fieldc,a);assert.equal(a.head.field4.field4,a.head);assert.equal(b.head.field4,b.head);assert.equal(c.head.field4,c.head);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.heap.diagnostics().heapAllocations,1);});
test('parent scope queries only its Host; append flag retains existing owner and clear destroys it',()=>{const f=fixture(),parent=f.actor(),a=f.actor({2:1}),b=f.actor({2:2});parent.execution.field3430.field110=[a];parent.execution.field3430.field114=1;assert.equal(f.api.query(null,0,parent,f.output,0,0),1);parent.execution.field3430.field110=[b];assert.equal(f.api.query(null,0,parent,f.output,0,1),2);assert.equal(f.vectors.refAt(f.output.field0,0).fieldc,a);assert.equal(f.vectors.refAt(f.output.field0,1).fieldc,b);assert.equal(f.api.query(null,0,parent,f.output,0,0),1);assert.equal(a.head.field4,a.head);assert.equal(f.vectors.refAt(f.output.field0,0).fieldc,b);});

test('current-scene pet query appends its real Host children and retires character-reference snapshot',()=>{const f=fixture(),pet=f.actor({2:16},true),toy=f.actor({2:1});pet.execution.field3430.field110=[toy];pet.execution.field3430.field114=1;f.scene.field110=[pet];f.scene.field114=1;assert.equal(f.api.query(null,0,null,f.output,0,0),1);assert.equal(f.vectors.refAt(f.output.field0,0).fieldc,toy);assert.equal(pet.head.field4,pet.head);assert.equal(toy.head.field4.field4,toy.head);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.heap.diagnostics().heapAllocations,1);});

test('native predicate exception retires all nested scratch allocations while preserving caller output',()=>{const f=fixture(),a=f.actor({2:1});f.scene.field110=[a];f.scene.field114=1;const output=f.output.field0;f.world.invokeNativePetCandidateActorVirtual=()=>{throw {nativeCode:7};};assert.throws(()=>f.api.query(null,0,null,f.output,0,0),e=>e.nativeCode===7);assert.equal(f.output.field0,output);assert.equal(f.output.field4,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(a.head.field4,a.head);});

test('default canonical actor screening uses captured table and live scalar storage, rejecting unknown tables',()=>{const f=fixture(),a=f.actor();delete f.world.invokeNativePetCandidateActorVirtual;const captured={address:0x5b7e28};a.execution.field0={address:777};a.execution.flag1c8=1;a.execution.field3acc=28;assert.equal(f.api.actorVirtual(a,captured,0x68),1);assert.equal(f.api.actorVirtual(a,captured,0x18c,2),28);assert.throws(()=>f.api.actorVirtual(a,a.execution.field0,0x18c,2),/invokeUnknownNativePetCandidateActorVirtual/);});

test('compound toy filter reads each live adjective through its actor virtual',()=>{
 const world={},api=createNativePetSocialObjects(world),table=NATIVE_MOUSE_SPRITE_TABLES.root;
 const actor={execution:{get field3ac4(){this.field3acc=33;return 6;},field3acc:16,field3ae4:99,field3ac8:7}};
 const read=index=>api.actorVirtual(actor,table,0x18c,index);
 assert.equal(read(2),16);
 assert.equal(read(0),6);
 assert.equal(read(2),33);
 assert.equal(read(8),99);
 assert.equal(read(1),7);
 assert.equal(read({valueOf(){return 2;}}),33);
 world.invokeNativePetCandidateActorVirtual=(_actor,_table,_slot,index)=>index+100;
 assert.equal(read(8),108);
});
test('actual Mouse and Banner adjective lookup retains owned scalar storage and live unavailable byte',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global647d28:new Uint8Array(576)},api=createNativePetSocialObjects(world);
 for(const [constructor,size,table]of [[createNativeMouseSpriteConstruction,0x3dd4,NATIVE_MOUSE_SPRITE_TABLES.root],[createNativeBannerSpriteConstruction,0x3ec4,NATIVE_BANNER_SPRITE_TABLES.root]]){
  const actor=constructor(world).construct(world.allocateNativePetConstruction(size));actor.execution.field3ae0=37;actor.execution.flag1c8=1;
  assert.equal(api.actorVirtual(actor,table,0x18c,7),37);assert.equal(api.actorVirtual(actor,table,0x68),1);
  actor.execution.flag1c8=0;assert.equal(api.actorVirtual(actor,table,0x68),0);
  assert.throws(()=>api.actorVirtual(actor,{address:table.address},0x18c,7),/invokeUnknownNativePetCandidateActorVirtual/);
 }
});
test('Nursery props and the Enchanted Box answer +68/+18c through the shared XSprite/AlpoSprite bodies',async()=>{
 const {nativeNurseryPropTables}=await import('../../web/petz/native-nursery-prop-construction.js'),{NATIVE_NURSERY_MODULE_SHA256}=await import('../../web/petz/native-nursery-construction.js');
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const {createNativePetSocialObjects}=await import('../../web/petz/native-pet-social-objects.js');
 const nursery=nativeNurseryPropTables({container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256}),box=nativeEnchantedBoxTables({container:NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0].container,sha256:NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0].sha256});
 const api=createNativePetSocialObjects({invokeUnknownNativePetCandidateActorVirtual:()=>assert.fail('unknown candidate table')});
 for(const table of[nursery.window.root,nursery.mobile.root,box.root]){const actor={execution:{field0:table,flag1c8:1,field3acc:7}};assert.equal(api.actorVirtual(actor,table,0x68),1);assert.equal(api.actorVirtual(actor,table,0x18c,2),7);}
});
test('a held pet answers +18c through AlpoSprite::GetAdjValue (4206c0), as pet update reads for a carried newborn',async()=>{
 const {createNativePetSocialObjects}=await import('../../web/petz/native-pet-social-objects.js');
 const api=createNativePetSocialObjects({invokeUnknownNativePetCandidateActorVirtual:()=>assert.fail('unknown candidate table')});
 for(const address of[0x5b88c0,0x5b92d8]){const table={address},pet={execution:{field0:table,field3ac4:6,field3ad8:100}};assert.equal(api.actorVirtual(pet,table,0x18c,0),6);assert.equal(api.actorVirtual(pet,table,0x18c,5),100);}
});
test('Hart announcement answers +68/+18c through the shared Alpo bodies (420c90/4206c0)',async()=>{
 const {NATIVE_HART_TABLES}=await import('../../web/petz/native-hart-construction.js');const {createNativePetSocialObjects:create}=await import('../../web/petz/native-pet-social-objects.js');
 const hart={execution:{field0:NATIVE_HART_TABLES.root,flag1c8:1,field3acc:7}},api=create({invokeUnknownNativePetCandidateActorVirtual:()=>{throw Error('unrouted Hart');}});
 assert.equal(api.actorVirtual(hart,NATIVE_HART_TABLES.root,0x68),1);assert.equal(api.actorVirtual(hart,NATIVE_HART_TABLES.root,0x18c,2),7);
});
test('Editor outlines answer +68/+18c through the shared XSprite/AlpoSprite bodies (Editor.env imports 4883/4111)',async()=>{
 const {nativeEditorOutlineTables}=await import('../../web/petz/native-editor-outline.js'),{createNativePetSocialObjects:create}=await import('../../web/petz/native-pet-social-objects.js');
 const tables=nativeEditorOutlineTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}),api=create({invokeUnknownNativePetCandidateActorVirtual:()=>assert.fail('unknown candidate table')});
 for(const kind of['outline','horizon','above','mousehole']){const table=tables[kind].root,actor={execution:{field0:table,flag1c8:1,field3acc:7}};assert.equal(api.actorVirtual(actor,table,0x68),1);assert.equal(api.actorVirtual(actor,table,0x18c,2),7);}
});
