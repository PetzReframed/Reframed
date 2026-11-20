import test from 'node:test';
import assert from 'node:assert/strict';
import {lollipopFixture as fixture} from './oddballz-lollipop-fixture.mjs';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {tickOddballzLollipop} from '../../web/oddballz/lollipop.js';

const make=async f=>(await import('../../web/oddballz/lollipop.js')).createOddballzLollipop(f.resources,f.context);

test('nonretail Lollipop constructs its named sound owner and enters Limbo without touching retail model resources',async()=>{
 const f=fixture(false);Object.defineProperty(f.resources,'lollipop',{get(){assert.fail('retail asset read');}});
 const owner=await make(f);
 assert.deepEqual([owner.type,owner.name,owner.friction,owner.spread,owner.field7f45],[25,'lolp',.8,1.0471975511965967,.3]);
 assert.equal(owner.field7f71,8);assert.equal(owner.holder,f.limbo);assert.equal(owner.shown,0);
 assert.equal(owner.model,null);assert.equal(owner.body,undefined);assert.equal(owner.player,null);
 assert.deepEqual(owner.sound.table,{root:'STAGE\\Sounds\\',names:['first.wav']});
 assert.deepEqual(f.events,[['resolve',4],['resolve',1]]);
});

test('retail Lollipop owns one thousand-word script stack, private LNZ, working scales and configured Shelf controls',async()=>{
 const f=fixture(true),owner=await make(f),{sprite}=owner,banks=sprite.fudgers;
 assert.equal(owner.type,25);assert.equal(owner.holder,f.shelf);assert.equal(owner.z,-11000);assert.equal(owner.shown,0);assert.equal(owner.player,null);
 assert.equal(owner.bodyMode,0);assert.deepEqual(sprite.levels.map(stack=>stack.words.length),[1000]);assert.equal(sprite.layers.length,0);
 assert.equal(owner.field266b,0x7f77);assert.equal(owner.ballz.field2f6,0);assert.deepEqual(f.events[0],['resolve',1]);
 assert.equal(f.events.filter(e=>e==='rand').length,151);assert.equal(sprite.tableIndex,37);assert.equal(sprite.library,owner.library);
 assert.equal(owner.ballz.tilt,0);assert.equal(sprite.throwDeceleration,3);assert.equal(owner.field7f71,8);
 assert.deepEqual([owner.state[7],owner.state[0x15],owner.drawn[7],owner.drawn[0x15]],[113,79,0,0]);
 assert.deepEqual([banks[18].value,banks[17].value,banks[18].once,banks[17].once],[113,79,true,true]);
 assert.deepEqual(banks.slice(0,3).map(b=>[b.maxSpeed,b.steps,b.damping,b.lookahead]),[[30,3,.9,0],[20,3,.9,0],[20,3,.9,0]]);
 assert.deepEqual(banks.slice(1,3).map(b=>[b.defaultTarget,b.min,b.max]),[[0,-128,128],[-23,-128,128]]);
 assert.deepEqual(owner.sound.table.names,['first.wav']);assert.notEqual(owner.model,f.resources.lollipop.model);
 owner.model.scale=11;assert.equal(f.resources.lollipop.model.scale,113);
});

test('invalid Lollipop library fails after the script table draws and before Shelf put-away',async()=>{
 const f=fixture(true);f.resources.lollipop.scripts=Uint8Array.of(0);
 await assert.rejects(()=>make(f),/script/i);assert.equal(f.events.filter(e=>e==='rand').length,150);
 assert.deepEqual(f.events.filter(Array.isArray),[['resolve',1]],'1068:12c2 clears the initial holder before script setup');
 assert.equal(f.shelf.fieldb3,undefined);
});

test('Lollipop return sends cue 99 then cursor 0 and event 89, and a shelved model stops stepping',async()=>{
 const f=fixture(true),owner=await make(f),events=[];
 const w={stage:f.context.stage,shell:createOddballzShell(f.context.stage),random:f.context.random,
  cursor:(...args)=>events.push(['cursor',...args]),event:id=>events.push(['event',id])};
 owner.sound.admit=request=>events.push(['sound',request.id]);
 owner.was={held:1,heldRight:0,holder:null};owner.held=0;
 const counter=owner.state[33],planned=owner.sprite.planned;
 tickOddballzLollipop(owner,w);
 assert.deepEqual(events,[['sound',99],['cursor',0,0],['event',89]]);
 owner.was={held:0,heldRight:0,holder:f.shelf};tickOddballzLollipop(owner,w);
 assert.equal(events.length,3);assert.equal(owner.state[33],counter);assert.equal(owner.sprite.planned,planned);
});
