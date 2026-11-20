import test from'node:test';import assert from'node:assert/strict';import{fixture,prepareCabinet,saveHost,savedHost,checkpoint,loadSavedHost}from'./fixtures/tree-host-persistence.mjs';
const{treePayloadForRow,treeRestoreFor}=await import('../../web/petz/native-tree-host-payload.js');
test('actual HostSave binds newest Tree metadata to exact serialized row',()=>{const f=fixture(),{host}=prepareCabinet(f);const first=saveHost(f,host);assert.equal(first.count,1);assert.equal(treePayloadForRow(first.payload,0,first.raw,1).count,2);f.setRows(3,2);const second=saveHost(f,host);assert.deepEqual(second.raw,first.raw);assert.equal(treePayloadForRow(second.payload,0,second.raw,1).count,3);});
test('checkpoint memo sees count, state and row-byte changes with unchanged AlpoInfo',()=>{const f=fixture(),{host}=prepareCabinet(f);checkpoint(f);let prior=savedHost(f,host);for(const change of[()=>f.setRows(3,2),()=>f.heap.bytes(f.actor,0x3c76,1)[0]=65,()=>f.heap.bytes(f.s.field3c68,4,1)[0]=9]){change();checkpoint(f);const next=savedHost(f,host);assert.deepEqual(next.raw,prior.raw);assert.notDeepEqual(next.payload,prior.payload);prior=next;}checkpoint(f);assert.deepEqual(savedHost(f,host).payload,prior.payload);});

test('zero-decoration payload remains authoritative rather than absent',()=>{const f=fixture(),{host}=prepareCabinet(f);saveHost(f,host);f.setRows(0,7);const empty=saveHost(f,host);assert.ok(empty.payload);const snapshot=treePayloadForRow(empty.payload,0,empty.raw,1);assert.equal(snapshot.count,0);assert.equal(snapshot.state.length,257);assert.equal(snapshot.rows.length,0);});
for(const closing of[false,true])test(`actual parent destructor saves newest payload before child retirement, Close=${closing}`,async()=>{const{createNativeAlpoDestruction}=await import('../../web/petz/native-alpo-destruction.js');const f=fixture(),{cab,host}=prepareCabinet(f);saveHost(f,host);f.setRows(3,2);f.shell.flag2d=Number(closing);let childCalls=0;f.world.invokeNativeAlpoDestructionVirtual=(actor,table,slot,value)=>{assert.equal(actor,f.actor);assert.equal(slot,closing?0:0x6c);assert.equal(value,1);const saved=savedHost(f,host);assert.equal(treePayloadForRow(saved.payload,0,saved.raw,1).count,3);assert.equal(f.s.field3c6c,3);childCalls++;};createNativeAlpoDestruction(f.world).destroyHost(cab,host);assert.equal(childCalls,1);assert.equal(f.shell.flag2d,Number(closing));});

test('valid large Tree rows survive checkpoint memo construction and comparison without argument spread',()=>{
 const f=fixture(),{host}=prepareCabinet(f);f.setRows(16384,2); // 393216 bytes: exceeds ordinary V8 argument-list limits.
 checkpoint(f);const first=savedHost(f,host);assert.equal(treePayloadForRow(first.payload,0,first.raw,1).rows.length,393216);
 checkpoint(f);assert.deepEqual(savedHost(f,host).payload,first.payload);assert.ok(f.reuseCheckpoint.reused>0,'unchanged large snapshot uses exact memo comparison');
 f.heap.bytes(f.s.field3c68,393215,1)[0]^=1;checkpoint(f);const last=savedHost(f,host);assert.deepEqual(last.raw,first.raw);assert.notDeepEqual(last.payload,first.payload);assert.equal(treePayloadForRow(last.payload,0,last.raw,1).rows[393215],f.heap.bytes(f.s.field3c68,393215,1)[0]);
});

for(const remap of[0,10])test(`actual HostLoad supplies row payload through initialization/nested scope, remap=${remap}`,()=>{const f=fixture(),{host}=prepareCabinet(f);saveHost(f,host);let snapshot,seen;const result=loadSavedHost(f,host,{remap,onInitialize:a=>{seen=a;snapshot=treeRestoreFor(a);assert.equal(snapshot.count,2);assert.equal(a.execution.field3694,140+remap);},onNested:a=>assert.equal(treeRestoreFor(a),snapshot),onParent:a=>assert.equal(treeRestoreFor(a),undefined)});assert.equal(result.actors[0],seen);assert.equal(treeRestoreFor(seen),undefined);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('removing a saved Host list removes only its Tree payload, leaving unrelated options intact',async()=>{
 const {writeBlob,readBlob}=await import('../../web/petz/native-tree-host-options.js');
 const f=fixture(),{host}=prepareCabinet(f);saveHost(f,host);writeBlob(f.world,'Unrelated Tree Test',Uint8Array.of(17));
 const removed=saveHost(f,host,0);assert.equal(removed.count,0);assert.equal(removed.payload,null);
 assert.deepEqual(readBlob(f.world,'Unrelated Tree Test'),Uint8Array.of(17));assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('failed native Host row write cannot publish Tree migration claims or a mismatched payload',async()=>{
 const {rememberLegacyOrdinal}=await import('../../web/petz/native-tree-host-payload.js');
 const {readBlob,claimsKey}=await import('../../web/petz/native-tree-host-options.js');
 const f=fixture(),{host}=prepareCabinet(f);f.journal.transaction(()=>{saveHost(f,host);f.journal.commit();});
 const before=savedHost(f,host),durable=new Map(f.saved);rememberLegacyOrdinal(f.actor,7);f.s.field140++;f.setRows(3,2);
 const set=f.world.regSetValueExA;f.world.regSetValueExA=(h,key,...args)=>String(key).endsWith("'s AlpoInfo")?5:set(h,key,...args);
 assert.throws(()=>f.journal.transaction(()=>{saveHost(f,host);f.journal.commit();}),/Host row write verification/);
 f.world.regSetValueExA=set;
 assert.deepEqual(savedHost(f,host),before);assert.deepEqual(f.saved,durable);assert.equal(readBlob(f.world,claimsKey),null);
});
test('native initialization exception clears restore scope and original automatic storage',()=>{const f=fixture(),{host}=prepareCabinet(f);saveHost(f,host);let seen;const error=Object.assign(Error('selected init'),{nativeCode:71});assert.throws(()=>loadSavedHost(f,host,{onInitialize:a=>{seen=a;assert.equal(treeRestoreFor(a).count,2);throw error;}}),e=>e===error);assert.equal(treeRestoreFor(seen),undefined);assert.equal(f.heap.stackDiagnostics().frames,0);});
