import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetWrestleHelpers} from '../../web/petz/native-pet-wrestle-helpers.js';
import {createNativePetCatFightHelpers} from '../../web/petz/native-pet-cat-fight-helpers.js';
for(const[make,slot,flag]of[[createNativePetWrestleHelpers,0x62c,'flag4985'],[createNativePetCatFightHelpers,0x4c0,'flag4998']])test(`combat helper${slot.toString(16)} retains cleared active flag and reset before pending manager`,()=>{const events=[],actor={execution:{field0:{address:0x5b88c0},[flag]:1}},manager={field0:{address:0x5bf1ec}};actor.execution.field3d50=manager;const world={invokeNativeWrestleVirtual(a,t,s){if(s===0x100)return null;if(s===0x84){events.push('reset');return;}assert.fail('unexpected '+s);},invokeNativeCatMomentPlanManagerVirtual:function*(m,t,s,result){assert.equal(m,manager);assert.equal(s,0x5c);assert.equal(result,3);events.push('manager');yield 'save';}};
 // Keep the selected completion helper real; isolate only its held-query/reset child services.
 world.invokeNativeCatFightVirtual=(a,t,s)=>{if(s===0x100)return null;if(s===0x26c)return 0;if(s===0x84){events.push('reset');return;}assert.fail('unexpected cat child '+s);};
 const api=make(world),task=api.endTask(actor,1);
 // The real end helper reaches the real CatMoment task adapter and forwards its pending manager override.
 const first=task.next();assert.equal(first.value,'save');assert.equal(actor.execution[flag],0);assert.deepEqual(events,['reset','manager']);assert.equal(task.next().done,true);assert.deepEqual(events,['reset','manager']);});
