import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Execute the exact injected closure, not a rewritten model of its guards.
const source=readFileSync(new URL('./native_nested_pet_save_source.py',import.meta.url),'utf8');
const hook=source.match(/hook="""([\s\S]*?)"""/)[1];
function fixture({paused=true,held=null,children=0}={}){
 const calls=[],world={global66a094:held,global66a338:{execution:{field3430:{field114:children}}},getShlGlobals:()=>({field368:42})};
 const env={nativeTasks:{runWhenIdle:async f=>{calls.push('idle');return f();}},debugPause:{paused,run:async f=>{calls.push('pause');return f();}},state:'initialized',saveBoundary:{saving:false,run:async f=>{calls.push('boundary');return f();}},heap:{stackDiagnostics:()=>({frames:0})},input:{buttonDown:()=>false},world,persistence:{},inspectNestedPet:()=>{calls.push('inspect');return{pet:1,host:2,parent:3};},saveActiveBrowserPets:async()=>{calls.push('save');return{saved:1,failed:0,error:null};}};
 return{calls,run:Function(...Object.keys(env),hook+';return saveNestedForTest;')(...Object.values(env))};
}
for(const [name,options]of [['unpaused',{paused:false}],['held',{held:{}}],['cursor children',{children:1}]])test(name+' rejects before native save',async()=>{
 const f=fixture(options);await assert.rejects(f.run(3002));assert.deepEqual(f.calls,['idle','pause']);
});
test('safe exact closure enters save boundary once and rejects a second attempt',async()=>{
 const f=fixture();const r=await f.run(3002);assert.equal(r.result.saved,1);assert.equal(r.tickBefore,r.tickAfter);
 assert.deepEqual(f.calls,['idle','pause','inspect','boundary','save','inspect']);
 await assert.rejects(f.run(3002),/Only one/);assert.equal(f.calls.filter(x=>x==='save').length,1);
});
