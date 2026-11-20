import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory}from'../../web/shared/native-runtime-memory.js';
import {NATIVE_HAUNTED_MANSION_MODULE_SHA256}from'../../web/petz/native-haunted-mansion-construction.js';
import {createNativeHauntedMansionProps}from'../../web/petz/native-haunted-mansion-props.js';
import {createNativeKitchenPropPhases}from'../../web/petz/native-kitchen-prop-phases.js';
import {NATIVE_SPRITE_REFERENCE_LINK_VTABLE}from'../../web/petz/native-reference-link.js';
import {createNativeAlpoGrabbed}from'../../web/petz/native-alpo-grabbed.js';
// RF-858CDE71: a press on the Haunted Mansion's clock grabs a hand (Sprite_HC_MinuteHand 69d0 and
// Sprite_HC_HourHand 668c keep AlpoSprite's +3667). Their Host +0 is AlpoSprite::RunClicks 4a7070,
// which after +220 SetGrabbing asks +180 GetGrabCurs (4206a0: +366c) for the cursor; on the release
// it asks +220, +298 SetVelocity (4a89e0), +1d0/+1d4 and, in a scene, +198/+19c (4a76f0/4a7720).
const module={container:'Area/Haunted Mansion.env',sha256:NATIVE_HAUNTED_MANSION_MODULE_SHA256};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),cursors=[];
 const shell={field2f8:830,field2fc:120,field300:830,field304:120,flag2d0:0,flag2d1:0,flag2da:1,flag2db:0,field514:0,field368:100};
 const world={...heap.hostServices,nextRandom:()=>0,getShlGlobals:()=>shell,getNativeHauntedMansionPropsStackBytes:(_a,n)=>new Uint8Array(n),
  resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],resetNativeAlpoInputCursor:(m,a,b)=>cursors.push(['reset',a,b]),setNativeAlpoInputCursor:(m,n)=>cursors.push(['set',n])};
 for(const k of['global66a088','global66a098']){const r={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};r.field4=r;r.field8=r;world[k]=r;}
 const props=createNativeHauntedMansionProps(world);world.global66a338=props.make(module,'hmpendulum');world.global663238={field120:-1};world.global66a820=null;world.global66a810=null;
 return{heap,world,shell,props,cursors};}
const press=(f,hand)=>createNativeKitchenPropPhases(f.world,()=>undefined).invokeHost(hand,hand.execution.field3430.field0,0);
for(const kind of['hmminute','hmhour'])test(`a press on the ${kind} hand grabs it and sets its grab cursor (+180 GetGrabCurs 4206a0)`,()=>{
 const f=fixture(),hand=f.props.make(module,kind),s=hand.execution;[s.field140,s.field144,s.field148,s.field14c]=[815,85,845,160];
 assert.equal(s.flag3667,1);assert.equal(s.field366c,4);
 press(f,hand);
 assert.equal(s.field3c38,f.world.global66a338);assert.equal(f.world.global66a088.fieldc,hand);
 assert.deepEqual(f.cursors,[['reset',0,0],['set',4]]);assert.equal(f.shell.field514,10);
 assert.equal(f.props.invoke(hand,s.field0,0x194),undefined); //RunClicksClicked 405ce0: ret
 // The release: +220(null), the cursor back to 0, +298 SetVelocity(dx 3, dy 4) and, slower than 30,
 // the drop-target search (none here).
 Object.assign(f.shell,{flag2da:0,field2f8:833,field2fc:124});f.world.enumerateNativeAlpoInputDropTargets=(_scene,vector)=>{vector.field4=0;};
 press(f,hand);
 assert.equal(s.field3c38,null);assert.deepEqual(f.cursors.at(-1),['set',0]);
 const b=f.heap.bytes(hand),d=new DataView(b.buffer,b.byteOffset,b.length);assert.equal(d.getFloat64(0x3bd0,true),5);
});
test('a held clock hand follows the cursor through AlpoSprite +1a0 4a7780 and SetHoldPoint 4a82b0 (+40)',()=>{
 const f=fixture(),hand=f.props.make(module,'hmminute'),s=hand.execution;[s.field140,s.field144,s.field148,s.field14c]=[815,85,845,165];
 s.flag3bac=1;Object.assign(f.shell,{field2f8:900,field2fc:300});
 createNativeAlpoGrabbed(f.world).run(hand);
 // The rectangle is centred on the cursor (GetHoldPoint is its centre while no strip is loaded).
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[885,260,915,340]);assert.equal(s.flag3bcc,1);
});
// Table-driven: every mansion class answers each slot the input phase and the held update ask of
// it, through the phase router and AlpoSprite +1a0 (+198/+19c play the foley sound and +1bc/+1a4 need
// an Area: the browser check, tests/petz/check_browser_native_scene_prop_clicks.py).
const ASKED=[[0x21c],[0x28],[0x194],[0x228],[0x180],[0x18c,4],[0x1d0],[0x1d4],[0x1d8],[0x34,'out'],[0x38,'out',820,90],[0x4c,1],[0x298,'out',3,4]];
for(const kind of['hmclock','hmminute','hmhour','hmpendulum','hmdrawer','hmeyes','hmbat','hmbonez'])test(`${kind} answers every input-phase slot`,()=>{
 const f=fixture(),prop=f.props.make(module,kind),s=prop.execution,phases=createNativeKitchenPropPhases(f.world,()=>undefined);[s.field140,s.field144,s.field148,s.field14c]=[800,80,840,160];
 for(const [slot,...args] of ASKED)assert.doesNotThrow(()=>phases.virtual(prop,s.field0,slot,...args.map(x=>x==='out'?{field0:0,field4:0}:x)),`${kind} 0x${slot.toString(16)}`);
 assert.equal(phases.virtual(prop,s.field0,0x180),s.field366c);
 for(const bac of[1,0]){s.flag3bac=bac;assert.doesNotThrow(()=>createNativeAlpoGrabbed(f.world).run(prop),`${kind} +1a0 (+3bac ${bac})`);}
});
