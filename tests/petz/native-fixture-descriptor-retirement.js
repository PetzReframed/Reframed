// The browser-safe assertions (native-fixture-assert.js): the saved-pet world fixture loads this module in a page too.
import {fixtureAssert as assert} from './native-fixture-assert.js';
import {getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry,clearNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
export function captureFixtureDescriptorOwnership({world,heap,libraries,modules,platform,unloading}) {
 const entries=()=>[getNativeGoalRegistry(world),getNativePlanRegistry(world),getNativeActionRegistry(world)].flatMap(v=>v.field4?v.field0.slice(0,v.field4):[]).filter(row=>modules.includes(row.field0?.module));
 const rows=entries().map(row=>({row,library:row.field4,owner:heap.owner(row.field4),handles:libraries.handles(row.field4)}));
 let disposed=false;
 function verify() {
  assert.equal(disposed,false,'registry disposal is terminal');
  const current=entries();assert.equal(current.length,rows.length,'descriptor count survives retry');
  for(let i=0;i<rows.length;i++)assert.equal(current[i],rows[i].row,'exact descriptor identity survives retry');
  const allowed=new Set(rows.map(r=>r.library.field4)),seen=new Set();let acquisitions=0;
  for(const r of rows){assert.equal(r.row.field4,r.library);assert.equal(heap.owner(r.library),r.owner);assert.deepEqual(libraries.handles(r.library),r.handles);}
  for(const first of allowed){if(seen.has(first))continue;acquisitions++;let link=first;
   do{assert.ok(allowed.has(link),'module ring contains only retained descriptor owners');assert.ok(!seen.has(link),'ring closes at its original link');seen.add(link);assert.equal(link.field4.field8,link);link=link.field4;}while(link!==first);
  }
  assert.equal(platform.diagnostics().outstandingModules,acquisitions,'each remaining module acquisition has an exact descriptor-only ring');
  return acquisitions;
 }
 return {verify,dispose(){verify();clearNativeBehaviorRegistries(world);for(const r of rows)assert.throws(()=>heap.bytes(r.library),/freed/);unloading.flush();assert.equal(platform.diagnostics().outstandingModules,0);disposed=true;}};
}
