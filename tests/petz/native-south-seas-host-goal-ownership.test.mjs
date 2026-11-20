// Actual heap attachment and native GoalToken/manager insertion. Loading, empty-manager
// clearing and owner-policy virtuals are explicit seams; no reference operation is mocked.
import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
import{createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import{createNativeMouseSpriteConstruction}from'../../web/petz/native-mouse-sprite-construction.js';
import{createNativeScriptAttachmentCore}from'../../web/petz/native-script-attachment-core.js';
import{createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE}from'../../web/petz/native-reference-link.js';
import{createNativeGoalTokens}from'../../web/petz/native-petting-cleanup.js';
import{createNativeGoalInsertion}from'../../web/petz/native-goal-insertion.js';
import{createNativePetManagers}from'../../web/petz/native-pet-managers.js';
test('actual South Seas makeHost leaves only owned references after GoalToken consumed arguments',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>0,getNativeRegionAddStackBytes:n=>new Uint8Array(n),global66ab54:null,global66a810:{field4:{fieldc:null}},global66a820:{field114:0,field110:[]}};
 const make=()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),host=make(),toy=make(),cursor=make();world.global66a338=cursor;world.global66acf8=cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const links=createNativeReferenceLink(world),core=createNativeScriptAttachmentCore(world);core.ballAttach(host,toy,0,7);
 world.callNativePetGoalOwnerVirtual=(_owner,slot)=>{assert.ok([0x310,0x2e4,0x2e0].includes(slot));return slot===0x310?false:undefined;};
 const gm={};const managers=createNativePetManagers(host,world);managers.constructGoalManager(gm);managers.initGoalManager(gm);host.execution.field3d50=gm;
 const area={field0:{module:{}},flagc84:0,fieldc6c:{fieldc:null}};const source=readFileSync(new URL('../../web/petz/native-south-seas-lifecycle.js',import.meta.url),'utf8');const start=source.indexOf(' function makeHost(area){'),end=source.indexOf(' // 100022c5',start);assert.ok(start>0&&end>start);
 const body=source.slice(start,end);const fn=Function('invoke','assign','rand','giveGift','createNativePetAreaExit','nativeSouthSeasTables','createNativeGoalTokens','createNativeGoalInsertion','links','world',"const nil=x=>x===null||x===0,HOST=[],GIFTS=['DoubloonB'];"+body+';return makeHost;')(()=>host,(r,a)=>r.fieldc=a,()=>0,()=>toy,()=>({invoke:()=>{assert.equal(gm.field14[0].field4,-1);}}),()=>({hostLink:NATIVE_SPRITE_REFERENCE_LINK_VTABLE}),createNativeGoalTokens,createNativeGoalInsertion,links,world);
 fn(area);assert.equal(gm.field14[0].field4,42);const cursorHead=world.resolveReferenceLinkHead(cursor,cursor.execution.field130.field4+0x130),storedSecond=gm.field14[0].field18;assert.ok(cursorHead.field4===storedSecond,'cursor ring contains only stored second argument');assert.ok(cursorHead.field8===storedSecond,'cursor previous contains only stored second argument');assert.ok(storedSecond.field4===cursorHead,'cursor next reciprocal');assert.ok(storedSecond.field8===cursorHead,'cursor previous reciprocal');const head=world.resolveReferenceLinkHead(toy,toy.execution.field130.field4+0x130),seen=new Set();for(let r=head.field4;r!==head;r=r.field4){assert.ok(!seen.has(r),'ring closes');seen.add(r);assert.ok(r.field4.field8===r,'next reciprocal');assert.ok(r.field8.field4===r,'previous reciprocal');}
 assert.equal(seen.size,2,'only attachment and stored goal own gift');assert.ok(seen.has(gm.field14[0].field8));core.clearBall(host);assert.equal(head.field4,gm.field14[0].field8);assert.equal(head.field8,gm.field14[0].field8);
});
