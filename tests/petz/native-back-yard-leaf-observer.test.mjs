import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
const source=readFileSync(new URL('./native-back-yard-leaf-observer.mjs',import.meta.url),'utf8');const isolated='const nativeRuntimeMemoryFor=a=>a.heap;const nativeBackYardTables=m=>m.tables;\n'+source.replace(/^import .*;$/mg,'');const m=await import('data:text/javascript,'+encodeURIComponent(isolated));
const probe=()=>({rows:[],snapshot:()=>({tick:1}),shell:{field2ac:{left:0,top:0,right:100,bottom:100}},retained:[]});
test('original result/throw forwarded once and no false completion',()=>{let n=0;const p=probe(),result={};assert.equal(m.observe(p,'play',()=>{n++;return result;},3),result);assert.equal(n,1);assert(p.rows[0].completed);const error=Error('native');assert.throws(()=>m.observe(p,'play',()=>{throw error},2),e=>e===error);assert(!p.rows[1].completed);assert.match(p.nativeFault,/native/);});
test('metadata failure and overflow cannot suppress original call',()=>{const p=probe();p.snapshot=()=>{throw Error('metadata')};let n=0;assert.equal(m.observe(p,'play',()=>++n,2),1);assert.match(p.error,/metadata/);const q=probe();q.rows.length=5000;assert.equal(m.observe(q,'play',()=>++n,2),2);assert(q.overflow);});

test('first actual leaf owner selects once; other leaf does not stitch and same owner restart invalidates',()=>{
 const tables={root:{},leaf:{}},module={tables},area={field0:tables.root};area.field0.module=module;const shell={field368:1,field2ac:{left:0,top:0,right:100,bottom:100}};
 const heap={owner:a=>a.owner,bytes:a=>new Uint8Array(1)};
 const leaf=()=>({heap,owner:{},execution:{field0:tables.leaf,field3b64:area,field140:0,field144:0,field148:10,field14c:10,field3c24:{owner:{},field112:0,field114:{field90:0,field98:0}}}});
 [area.fieldc70,area.fieldc74,area.fieldc78]=[leaf(),leaf(),leaf()];const world={global66a820:area,getShlGlobals:()=>shell};m.install({owners:{world,heap}});
 let calls=0;const result={};assert.equal(m.leafCall(world,area.fieldc74,'play',()=>{calls++;return result;},3),result);assert.equal(calls,1);
 m.leafCall(world,area.fieldc70,'play',()=>{calls++;},4);assert.equal(m.read().rows.length,1);assert.equal(m.read().ambiguous,false);
 m.leafCall(world,area.fieldc74,'play',()=>{calls++;},2);assert.equal(m.read().ambiguous,true);assert.equal(calls,3);m.remove();
});
