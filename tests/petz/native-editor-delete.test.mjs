import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeEditorDelete,retireNativeEditorSavedArea,clearNativeEditorSavedHost} from '../../web/petz/native-editor-delete.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {NATIVE_OBERON_REFERENCE_VTABLE} from '../../web/petz/native-oberon-construction.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
const tables=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'});
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>({field378:0})},registration=createNativeAreaRegistration(world);
 const area=name=>{const a=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0x102c),'editor');a.field0=tables.root;a.field4=tables.vb??tables.vbtable;a.field1020.field0=tables.head;a.field1020.field4=a.field1020;a.field1020.field8=a.field1020;heap.bytes(a,0x32a,260).set(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));heap.bytes(a,9,256).set(Uint8Array.from(name+'\0',c=>c.charCodeAt(0)));a.fielddd4=22;return a;};
 const ref=target=>{const r={field0:NATIVE_OBERON_REFERENCE_VTABLE,fieldc:null};r.field4=r;r.field8=r;registration.assign(r,target);return r;};
 const editor=area('Playscene Editor'),target=area('Garden'),other=area('Other');editor.fielddd4=0;const name=world.allocateNativePetConstruction(7);heap.bytes(name).set(Uint8Array.from('Garden\0',c=>c.charCodeAt(0)));heap.writePointer(editor,0xdbc,name);
 const manager={field34:[ref(editor),ref(target),ref(other)],field38:3,field4:ref(editor),field14:ref(editor),field24:ref(target)};world.global66a810=manager;world.global66a800=world.global66a820=editor;
 const calls=[],api=createNativeEditorDelete(world,{owns:n=>n==='Garden.env',translate:(key,args)=>key+JSON.stringify(args??{})});world.destroyNativeEditorArea1000b610=a=>{assert.equal(a,target);calls.push('destroy');};
 return{heap,world,editor,target,other,manager,api,calls};
}
test('delete eligibility excludes new, shipped, current/pending and authoring areas',()=>{
 const f=fixture();assert.equal(f.api.canDelete(f.editor),true);assert.equal(f.api.canDelete(f.target),false);f.manager.field14.fieldc=f.target;assert.equal(f.api.canDelete(f.editor),false);f.manager.field14.fieldc=f.editor;f.target.fielddd4=0;assert.equal(f.api.canDelete(f.editor),false);f.target.fielddd4=22;f.heap.writePointer(f.editor,0xdbc,null);assert.equal(f.api.canDelete(f.editor),false);
});
test('actual initialized custom Host remains deletable after visiting it; flag8 is not current-scene membership',()=>{
 const f=fixture();let options=0;f.world.initNativeHostOptions=(_actor,host)=>{assert.equal(host,f.target);options++;};
 createNativeHostInitialization(null,f.world).init(f.target,0,0,0);
 assert.equal(options,1);assert.equal(f.target.flag8,1);assert.equal(f.target.flag109,0);assert.equal(f.manager.field24.fieldc,f.target);assert.equal(f.api.canDelete(f.editor),true);
 f.manager.field14.fieldc=f.target;assert.equal(f.api.canDelete(f.editor),false,'pending target still excluded');f.manager.field14.fieldc=f.editor;f.manager.field4.fieldc=f.target;assert.equal(f.api.canDelete(f.editor),false,'current target still excluded');
});
test('No and changed selection after confirmation never reach durable deletion',()=>{
 for(const change of[false,true]){const f=fixture(),g=f.api.removeTask(f.editor),first=g.next();assert.equal(first.value.flags,0x124);assert.equal(first.value.cancelResult,7);if(change)f.manager.field14.fieldc=f.target;assert.deepEqual(g.next(change?6:7),{value:false,done:true});assert.equal(f.manager.field38,3);assert.deepEqual(f.calls,[]);}
});
test('durable failure preserves native area, registry and editor name',()=>{
 const f=fixture(),g=f.api.removeTask(f.editor);g.next();assert.deepEqual(g.next(6).value,{kind:'editor-playscene-delete',name:'Garden.env'});assert.equal(g.next({ok:false,error:'newer copy'}).value.kind,'message-box');assert.equal(g.next(1).value,false);assert.equal(f.manager.field38,3);assert.equal(f.manager.field24.fieldc,f.target);assert.equal(f.heap.bytes(f.target).length,0x102c);assert.deepEqual(f.calls,[]);
});
test('retirement compacts intrusive registry, invalidates previous scene and frees only deleted custom allocation',()=>{
 const f=fixture();retireNativeEditorSavedArea(f.world,f.target,f.manager);assert.deepEqual(f.calls,['destroy']);assert.equal(f.manager.field38,2);assert.equal(f.manager.field34[1].fieldc,f.other);assert.equal(f.manager.field24.fieldc,null);assert.equal(f.manager.field4.fieldc,f.editor);assert.throws(()=>f.heap.bytes(f.target),/freed/);assert.equal(f.heap.bytes(f.other).length,0x102c);assert.equal(f.heap.bytes(f.editor).length,0x102c);
});
test('persisted scene without loaded owner remains eligible and deletion clears only its exact native Host keys',()=>{
 const f=fixture();f.manager.field34.splice(1,1);f.manager.field38--;assert.equal(f.api.canDelete(f.editor),true);
 const g=f.api.removeTask(f.editor);g.next();assert.equal(g.next(6).value.name,'Garden.env');g.return();
 const suffixes=['ListSize','AlpoInfo','OnceOnly','Reframed Tree State v1','Reframed Tree State v1 Size'],keys=new Map();for(const name of['Garden','Garden Other'])for(const suffix of suffixes)keys.set(`Host ${name}'s ${suffix}`,Uint8Array.of(9));keys.set('Reframed Tree Legacy Claims v1',Uint8Array.of(7));
 f.world.global6658d0=f.world.allocateNativePetConstruction(0x3000);const removed=[];
 Object.assign(f.world,{regOpenKeyExA:(_root,_path,_zero,_access,out)=>{out.field0={};return 0;},regCloseKey:()=>0,regDeleteValueA:(_handle,key)=>{removed.push(key);keys.delete(key);return 0;},regQueryValueExA:(_handle,key)=>keys.has(key)?0:2});
 clearNativeEditorSavedHost(f.world,'Garden');assert.deepEqual(removed,suffixes.map(s=>`Host Garden's ${s}`));assert.equal(keys.size,6);for(const suffix of suffixes)assert.deepEqual(keys.get(`Host Garden Other's ${suffix}`),Uint8Array.of(9));assert.deepEqual(keys.get('Reframed Tree Legacy Claims v1'),Uint8Array.of(7));
});
