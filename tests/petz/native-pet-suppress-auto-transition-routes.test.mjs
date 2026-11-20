import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativePetStateBounceDock} from '../../web/petz/native-pet-state-bounce-dock.js';
import {createNativePlanNudged} from '../../web/petz/native-plan-nudged.js';

// Pet +bc is SupressNextAutoTransition (480a60: flag3015 = 1), not
// ResetAllLayeredActions (480620, Pet +b0). Callers reset the stack with
// +84(2,5), suppress, then queue an action that must start without the
// automatic transition prefix (tests/petz/test_native_pet_suppress_auto_transition_routes.py).
const pet=()=>({execution:{field0:{address:0x5b88c0},flag3015:0,field2d54:2}});

test('BounceDock +bc suppresses the next automatic transition and leaves layered actions',()=>{
 const actor=pet(),api=createNativePetStateBounceDock({});
 assert.equal(api.invoke(actor,actor.execution.field0,0xbc),undefined);
 assert.equal(actor.execution.flag3015,1);assert.equal(actor.execution.field2d54,2);
});

test('nudged plan +bc suppresses the next automatic transition and leaves layered actions',()=>{
 const actor=pet(),api=createNativePlanNudged({});
 assert.equal(api.ownerVirtual(actor,actor.execution.field0,0xbc),undefined);
 assert.equal(actor.execution.flag3015,1);assert.equal(actor.execution.field2d54,2);
});

test('action state peer reset routes Pet +bc to SupressNextAutoTransition',()=>{
 // 527ef9..527f2c: peer +84(2,5), +bc, +8b8(0x1fe). The route sits inside the
 // state body's private dispatcher, so the binding is checked at its source.
 const source=readFileSync(new URL('../../web/petz/native-pet-state-action.js',import.meta.url),'utf8');
 assert.match(source,/if\(slot===0xbc\)return createNativeStoredActions\(owner,world\)\.suppressNextAutoTransition\(\);/);
 assert.doesNotMatch(source,/resetAllLayeredActions/);
});
