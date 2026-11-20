import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';

test('South Seas gift uses the original pickup direction, mode and action through the real attachment body',async()=>{
 // Isolate the private gift entry without replacing its call or arguments.
 // Resource/geometry/scene collaborators are synthetic; +394 and its argument
 // effects through the downstream ScriptSprite +fc are the real implementation.
 const source=await readFile(new URL('../../web/petz/native-south-seas-lifecycle.js',import.meta.url),'utf8');
 const matches=[...source.matchAll(/function giveGift\(host,path\)\{[\s\S]*?return toy;\}/g)];
 assert.equal(matches.length,1);
 const host={execution:{field0:{address:0x5b7e28},field3430:{}}},toy={execution:{field0:{}}},calls=[],world={global66a338:{},global66a810:{}};
 const pickup=createNativePetPickupAttachment(world);
 world.invokeNativePickupAttachmentVirtual=(actor,table,slot,...args)=>{
  if(slot===0x394)return pickup.attach(actor,...args);
  if(slot===0x358||slot===0x350||slot===0x270||slot===0x10||slot===0x1c)return 0;
  if(slot===0x18c)return 0;
  if(slot===0x214)return 1;
  if([0x3a0,0x104,0x220,0x280].includes(slot))return;
  if(slot===0xfc){calls.push(['attach',...args]);return;}
  assert.fail('Unexpected attachment virtual '+slot.toString(16));
 };
 world.moveNativePickupAttachmentToArea=(manager,target,parent,index)=>{assert.equal(manager,world.global66a810);assert.equal(target,toy);assert.equal(parent,host.execution.field3430);assert.equal(index,0);calls.push(['parent']);};
 const make=Function('loadToy','nativeRuntimeMemoryFor','world','nil','toyVirtual','here','createNativeFrameConstraints','createNativePetPickupAttachment','createNativeToyUpdateVirtuals',matches[0][0]+';return giveGift;');
 const giveGift=make((_heap,path)=>{assert.equal(path,'Ruby');return toy;},()=>({}),world,x=>x==null||x===0,
  (target,slot,...args)=>{assert.equal(target,toy);assert.equal(slot,0x2d8);assert.deepEqual(args,[1,0]);calls.push(['init']);},
  target=>{assert.equal(target,toy);calls.push(['area']);},
  ()=>({invoke:(actor,table,slot,...args)=>{assert.equal(actor,host);assert.equal(table,host.execution.field0);assert.equal(slot,0xe8);assert.deepEqual(args,[3]);return 7;}}),createNativePetPickupAttachment,
  ()=>((target,table,slot,owner)=>{assert.equal(target,toy);assert.equal(slot,0x274);assert.equal(owner,host);calls.push(['used']);}));
 assert.equal(giveGift(host,'Ruby'),toy);
 assert.deepEqual(calls,[['init'],['area'],['attach',toy,0,0,7,-1],['parent'],['used']]);
});
