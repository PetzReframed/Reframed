import {withTreeRestore,legacyOrdinalFor,encodeLegacyClaims} from '../../web/petz/native-tree-host-payload.js';
import {claimsKey} from '../../web/petz/native-tree-host-options.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeXmasTree,nativeXmasTreeView} from '../../web/petz/native-xmas-tree.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),nextRandom:()=>0},owned=[],calls=[];
 const allocate=n=>{const raw=world.allocateNativePetConstruction(n);owned.push(raw);return raw;};
 const actor=nativeXmasTreeView(allocate(0x3d84)),s=actor.execution,root={name:'tree'},rectangle={field0:100,field4:20,field8:300,fieldc:300};s.field0=root;s.field3c68=null;s.field3c6c=0;s.field3c70=0;s.flag3c74=0;s.flag3c75=0;
 const children=[];
 const child=(id,x=130,y=140)=>{const a=createNativeActorStorage(heap,allocate(0x3c7c),'alpo');a.execution.field0={name:'child'+id};a.execution.field3694=id;a.point={x,y};children.push(a);return a;};
 const rows=items=>{s.field3c68=allocate(items.length*24);s.field3c6c=items.length;s.field3c70=items.length;const b=heap.bytes(s.field3c68),d=new DataView(b.buffer,b.byteOffset,b.length);b.fill(0);items.forEach((a,i)=>{d.setUint16(i*24+2,a.execution.field3694,true);heap.writePointer(s.field3c68,i*24+12,a);});};
 const row=i=>{const views=createNativeHeapRecordViews(heap,s.field3c68);views.pointers.add(i*24+12);return views.record(i*24,24);};
 const registry=()=>{const list=allocate(children.length*4);children.forEach((a,i)=>heap.writePointer(list,i*4,a));world.global66a810={field4c:list,field50:children.length};};
 const dispatch=(a,t,slot,...args)=>{calls.push({a,t,slot,args});if(slot===0x28)return rectangle;if(slot===0x34){args[0].field0=a===actor?200:a.point.x;args[0].field4=a===actor?300:a.point.y;return args[0];}};
 const close=()=>{for(const raw of owned.reverse())world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);};
 return{heap,world,actor,s,root,rectangle,child,rows,row,registry,calls,dispatch,close,allocate,owned,api:()=>createNativeXmasTree(world,dispatch)};
}

test('Tree projection survives raw pointer roundtrip without initializing its 257-byte saved state',()=>{
 const f=fixture(),raw=f.heap.owner(f.actor),pointer=f.allocate(4);f.heap.writePointer(pointer,0,f.actor);const restored=f.heap.readPointer(pointer,0);assert.equal(nativeXmasTreeView(restored),f.actor);assert.equal(raw.execution,f.s);assert.equal(f.heap.bytes(f.actor,0x3c76,1)[0],0xa5);f.close();
});

test('Tree constructor keeps canonical saved-this, publishes only after vector allocation and unwinds native failure',()=>{
 for(const failure of[null,'base','vector']){
  const f=fixture(),error=Object.assign(Error('construction'),{nativeCode:17}),baseRoot={},tables={root:{own:1},host:{},member:{},head:{},vb:{field4:0x3d78-0x130},hostVb:{field4:0x3d78-0x3434}},allocate=f.world.allocateNativePetConstruction;let automatic,destroyed=0;
  f.world.getNativeXmasTreeStackBytes=(_a,n)=>{assert.equal(n,8);automatic=new Uint8Array(n);return automatic;};f.world.allocateNativePetConstruction=n=>{assert.equal(n,0);assert.equal(f.s.field0,baseRoot);assert.equal(f.s.field3c68,null);assert.equal(f.s.field3c6c,0);assert.equal(f.s.field3c70,0);if(failure==='vector')throw error;const p=allocate(n);f.owned.push(p);return p;};
  const base=(a,vb)=>{assert.equal(a,f.actor);assert.equal(vb,0);assert.equal(f.heap.readPointer(automatic,4),a);assert.equal(new DataView(automatic.buffer).getUint32(0,true),1);assert.equal(f.s.field3d78.field4,f.s.field3d78);assert.equal(f.s.field3d78.field8,f.s.field3d78);if(failure==='base')throw error;f.s.field0=baseRoot;};
  const run=()=>f.api().construct(f.actor,tables,base,a=>{assert.equal(a,f.actor);assert.equal(f.s.field3d78.field0.address,0x5a76d0);destroyed++;});
  if(failure){assert.throws(run,e=>e===error);assert.equal(destroyed,failure==='vector'?1:0);assert.equal(f.s.field3d78.field0.address,0x5a76ac);}else{assert.equal(run(),f.actor);assert.equal(f.s.field0,tables.root);assert.equal(f.s.field3d78.field0,tables.head);assert.equal(f.s.flag366a,1);assert.equal(f.s.flag365c,0);assert.equal(f.s.flag3c74,0);assert.equal(f.s.flag3c75,0);assert.equal(f.heap.bytes(f.actor,0x3c76,1)[0],0xa5);}
  assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
 }
});
test('Tree properties capture RNG once and each root before RNG, retaining the native AND5 trait',()=>{
 const f=fixture();let n=0;const roots=[];f.world.nextRandom=()=>{roots.push(f.s.field0);f.s.field0={changed:++n};f.world.nextRandom=()=>{throw Error('replacement RNG');};return n*4;};f.api().properties(f.actor,1);
 assert.deepEqual(f.calls.filter(c=>c.slot===0x190).map(c=>c.args),[[2,44],[6,3],[7,12],[8,100],[9,6],[10,32],[28,0],[26,19]]);
 assert.deepEqual(f.calls.slice(4,8).map(c=>c.t),roots);assert.equal(f.calls.at(-1).slot,0x2ec);assert.equal(f.calls.at(-1).t,f.s.field0);
 f.calls.length=0;f.api().properties(f.actor,0);assert.deepEqual(f.calls.map(c=>c.slot),[0x2ec]);f.close();
});

test('native Tree recreation loads the correct secondary, restores its styles and moves it through two live Area lookups',()=>{
 for(const light of[false,true])for(const chance of[0,1]){
  const f=fixture(),child=f.child(74),replacement=f.child(75),out=f.allocate(24),firstManager={},secondManager={},lastManager={},area={},trace=[];f.rows([child]);f.row(0).field4=7;f.row(0).field8=3;new DataView(f.heap.bytes(f.s.field3c68).buffer).setUint16(0,+light,true);f.heap.bytes(f.actor,0x3c76,5).set([83,110,111,119,0]);f.world.global66a810=firstManager;
  f.world.loadNativeHostToyDownload=(type,path,selector)=>{trace.push(['load',type,path,selector]);assert.equal(f.heap.stackDiagnostics().frames,0);return child;};
  f.world.castNativeHostToyDownload=(value,from,to)=>{assert.equal(value,child);assert.equal(from,'XDownload');assert.equal(to,'ToySprite');return child;};
  let lookups=0;f.world.findNativeArea4ced30=(manager,name)=>{assert.equal(manager,lookups===0?firstManager:secondManager);assert.equal(String.fromCharCode(...name.subarray(0,4)),'Snow');f.world.global66a810=lookups++===0?secondManager:lastManager;return area;};
  f.world.moveNativeXmasTreeChild=(manager,a,h,index)=>{assert.equal(manager,secondManager);assert.equal(a,child);assert.equal(h,area);assert.equal(index,-1);};
  const api=createNativeXmasTree(f.world,(a,t,slot,...args)=>{f.dispatch(a,t,slot,...args);if(slot===0x2ec)f.row(0).field8=9;if(slot===0x2b8)return chance;if(slot===0x174)f.row(0).fieldc=replacement;});api.recreate(f.actor,out,0);
  assert.deepEqual(trace,[['load',2,`\\Resource\\Toyz\\Xmas ${light?'Light':'Ornament'} Box.toy`,1]]);assert.equal(lookups,2);assert.equal(f.heap.bytes(child,0x3c6c,1)[0],1);if(light)assert.equal(new DataView(f.heap.bytes(child,0x3c70,4).buffer,f.heap.bytes(child,0x3c70,4).byteOffset,4).getInt32(0,true),chance?0:-1);
  assert.deepEqual(f.calls.map(c=>[c.a===f.actor?'tree':c.a===child?'child':'replacement',c.slot,...c.args]),[['child',0x2ec,7],...(light?[['child',0x2f4,9]]:[]),['child',0x2d8,1,0],...(light?[['tree',0x2b8,50]]:[]),['child',0x174,0],['replacement',0x190,28,0],['replacement',0x190,8,100],['replacement',0x190,4,100]]);
  assert.deepEqual(f.heap.bytes(out),f.heap.bytes(f.s.field3c68));assert.equal(new DataView(f.heap.bytes(out).buffer).getUint16(2,true),74);f.close();
 }
});
test('Tree decoration hit area uses five half-open bands and the original 56-byte automatic frame',()=>{
 const f=fixture(),api=createNativeXmasTree(f.world,(...args)=>{assert.equal(f.heap.stackDiagnostics().bytes,56);return f.dispatch(...args);});
 for(const[x,y,inside]of[[150,74,1],[149,74,0],[129,135,1],[128,135,0],[105,170,1],[104,170,0],[250,135,1],[271,170,1],[295,170,0],[200,280,0],[200,279,1]])assert.equal(api.pointInside(f.actor,x,y),inside,`${x},${y}`);f.close();
});
test('moving an ornament uses registry geometry then reloads each row child after native callbacks',()=>{
 const f=fixture(),a=f.child(12),b=f.child(13);f.rows([a]);f.registry();let replaced=false;
 const api=createNativeXmasTree(f.world,(actor,t,slot,...args)=>{if(actor===a&&slot===0x174){f.row(0).fieldc=b;replaced=true;}return f.dispatch(actor,t,slot,...args);});
 assert.equal(api.moveOrnament(f.actor,12),1);assert.equal(replaced,true);assert.deepEqual([f.row(0).field10,f.row(0).field14],[70,160]);assert.deepEqual(f.calls.slice(2).map(c=>[c.a===a?'a':'b',c.slot,...c.args]),[['a',0x174,0],['b',0x17c,0],['b',0x190,4,100],['b',0x190,8,100],['b',0x190,28,0]]);
 assert.equal(api.moveOrnament(f.actor,999),0);f.close();
});
test('native ornament removal shifts complete rows and preserves consecutive-ID skip behavior',()=>{
 const f=fixture(),a=f.child(22),b=f.child(22),c=f.child(23);f.rows([a,b,c]);f.row(1).field10=72;f.row(2).field14=-37;f.api().removeOrnament(f.actor,22);
 assert.equal(f.s.field3c6c,2);assert.equal(f.row(0).fieldc,b);assert.equal(f.row(0).field10,72);assert.equal(f.row(1).fieldc,c);assert.equal(f.row(1).field14,-37);assert.ok(f.calls.every(c=>c.a===a));assert.deepEqual(f.calls.map(c=>[c.slot,...c.args]),[[0x174,1],[0x17c,0],[0x190,8,15],[0x190,4,-1],[0x190,28,100]]);f.close();
});
test('putting a Tree away retires only live decoration owners, retains rows and stores literal null Area',()=>{
 const f=fixture(),a=f.child(8),b=f.child(9);f.rows([a,b]);f.row(0).field10=33;f.api().putAway(f.actor);assert.deepEqual(f.calls.map(c=>[c.a,c.slot,...c.args]),[[a,0x6c,1],[b,0x6c,1]]);assert.equal(f.s.field3c6c,2);assert.equal(f.row(0).field10,33);assert.equal(f.row(0).fieldc,null);assert.equal(f.row(1).fieldc,null);assert.deepEqual([...f.heap.bytes(f.actor,0x3c76,5)],[110,117,108,108,0]);assert.equal(f.s.flag3c74,1);assert.equal(f.s.flag3c75,1);f.api().putAway(f.actor);assert.equal(f.calls.length,2);f.close();
});
test('decorated drop sound captures root after first RNG, before native two-choice pan and always calls base Foley',()=>{
 const f=fixture(),afterFirst={first:true},afterSecond={second:true};f.s.field3c6c=1;let n=0,base=0;f.world.nextRandom=()=>{f.s.field0=++n===1?afterFirst:afterSecond;return n===1?20:4;};f.world.playNativeXmasTreeBaseFoley=(_a,event,flavor)=>{assert.equal(event,1);assert.equal(flavor,8);assert.equal(f.heap.stackDiagnostics().bytes,20);base++;};f.api().foley(f.actor,1,8);assert.equal(n,2);assert.equal(base,1);assert.equal(f.calls[0].t,afterFirst);assert.deepEqual(f.calls[0].args.slice(1),[5,0,100,90,0]);f.close();
});
test('native failure releases Tree sound automatic storage without swallowing the failure',()=>{
 const f=fixture(),error=Object.assign(Error('native sound'),{nativeCode:7});f.world.playNativeXmasTreeBaseFoley=()=>{throw error;};assert.throws(()=>f.api().foley(f.actor,5,0),e=>e===error);f.close();
});
test('adding native decoration rows grows the vector and retains unused ornament automatic bytes',()=>{
 const f=fixture(),ornament=f.child(40),light=f.child(41,110,120);f.registry();
 const api=createNativeXmasTree(f.world,(a,t,slot,...args)=>{if(slot===0x2fc)return 0;if(slot===0x18c)return a===light?43:42;if(slot===0x2f0)return 7;if(slot===0x2f8)return 9;return f.dispatch(a,t,slot,...args);});
 api.addOrnament(f.actor,40);const first=f.s.field3c68;assert.equal(f.s.field3c70,1);assert.equal(f.s.field3c6c,1);assert.equal(f.row(0).fieldc,ornament);assert.equal(f.row(0).field8>>>0,0xa5a5a5a5);assert.deepEqual([f.row(0).field4,f.row(0).field10,f.row(0).field14],[7,70,160]);
 api.addOrnament(f.actor,41);f.owned.push(f.s.field3c68);assert.throws(()=>f.heap.bytes(first),/freed/);assert.equal(f.s.field3c70,2);assert.equal(f.s.field3c6c,2);assert.equal(f.row(0).fieldc,ornament);assert.equal(f.row(1).fieldc,light);assert.deepEqual([f.row(1).field4,f.row(1).field8,f.row(1).field10,f.row(1).field14],[7,9,90,180]);f.close();
});
test('Tree ejection uses actual registry owner and upper/lower speed with downward direction',()=>{
 for(const[y,speed]of[[150,50],[160,30]]){const f=fixture(),child=f.child(1,200,y);f.registry();f.api().dropBelow(f.actor,1);assert.deepEqual(f.calls.filter(c=>[0x280,0x288,0x2c0].includes(c.slot)).map(c=>[c.a===child,c.slot,...c.args]),[[true,0x280,speed],[true,0x288,Math.PI/2],[true,0x2c0,1]]);f.close();}
});
test('decoration drop accepts native type42 without overlap and rejects overlap with another native row',()=>{
 for(const overlap of[false,true]){const f=fixture(),candidate=f.child(1),existing=f.child(2);if(overlap)f.rows([existing]);f.world.getShlGlobals=()=>({field2f8:200,field2fc:200});
  const api=createNativeXmasTree(f.world,(a,t,slot,...args)=>{if(slot===0x20)return 1;if(slot===0x18c)return 42;if(slot===0x28&&a!==f.actor)return{field0:180,field4:180,field8:220,fieldc:220};return f.dispatch(a,t,slot,...args);});
  assert.equal(api.dropTest(f.actor,candidate),overlap?0:1);assert.equal(f.calls.at(-1).slot,overlap?0x2f4:0x2f8);assert.deepEqual(f.calls.at(-1).args,[1]);f.close();
 }
});
function attachmentFixture(){const f=fixture(),child=f.child(8),v=createNativeHeapRecordViews(f.heap,f.actor);v.pointers.add(0x3d7c);v.pointers.add(0x3d80);const head=v.record(0x3d78,12);head.field4=head;head.field8=head;Object.defineProperty(f.s,'field3d78',{value:head,configurable:true});f.s.field130={field4:0x3d78-0x130};constructNativeSpriteReference(child.execution.field3b7c);f.rows([child]);f.row(0).field10=30;f.row(0).field14=60;child.execution.field3c24={field114:{field90:0,field98:0}};f.world.global66a820={field32a:Uint8Array.from([83,110,111,119,0])};f.world.selectNativeXmasTreeGroup=()=>{};return{...f,childActor:child,head,detach:()=>createNativeReferenceLink(f.world).unlink(child.execution.field3b7c)};}
test('Tree pickup restores deferred rows and attaches actual borrowed links before base pickup',()=>{
 const f=attachmentFixture(),child=f.childActor;f.s.flag3c74=1;let base=0;
 f.world.grabNativeXmasTreeBase=(_actor,name)=>{assert.equal(name,'GrabbedA');assert.equal(f.heap.stackDiagnostics().bytes,40);assert.equal(child.execution.field3b88,f.actor);base++;};
 const api=createNativeXmasTree(f.world,(a,t,slot,...args)=>{if(slot===0x304)assert.equal(f.heap.bytes(args[0]).length,24);return f.dispatch(a,t,slot,...args);});api.grabbed(f.actor,'GrabbedA');
 assert.equal(base,1);assert.equal(f.s.flag3c74,0);assert.equal(child.execution.field3b8c,2);assert.equal(child.execution.flag3b78,1);assert.equal(f.head.field4,child.execution.field3b7c);assert.deepEqual(f.calls.filter(c=>c.slot===0x38)[0].args.slice(1),[170,240]);assert.deepEqual([...f.heap.bytes(f.actor,0x3c76,5)],[83,110,111,119,0]);f.detach();f.close();
});

test('Tree clone cleanup uses actual OR predicate and borrowed snapshot, retiring only same-type same-position different IDs',()=>{
 const f=fixture(),own=f.child(1,120,140),duplicate=f.child(2,120,140),light=f.child(3,120,140),elsewhere=f.child(4,121,140),sameId=f.child(1,120,140),unavailable=f.child(5,120,140),other=f.child(6,120,140);f.rows([own]);const children=[own,duplicate,light,elsewhere,sameId,unavailable,other],list=f.allocate(children.length*4);children.forEach((a,i)=>{a.execution.flag1c8=0;f.heap.writePointer(list,i*4,a);});unavailable.execution.flag1c8=1;f.world.global66a820={field110:list,field114:children.length};
 const api=createNativeXmasTree(f.world,f.world.invokeNativeAdjectivePredicateActorVirtual=(a,t,slot,...args)=>{if(slot===0x68)return a.execution.flag1c8;if(slot===0x18c)return a===light?43:a===other?44:42;return f.dispatch(a,t,slot,...args);}),before=f.heap.diagnostics().heapAllocations;
 api.removeClones(f.actor,0);assert.deepEqual(f.calls.filter(c=>c.slot===0x6c).map(c=>[c.a,...c.args]),[[duplicate,1]]);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});

test('Tree clone cleanup releases predicate and snapshot on native retirement failure without deleting borrowed actors',()=>{
 const f=fixture(),own=f.child(1),duplicate=f.child(2),list=f.allocate(8),error=Object.assign(Error('retirement'),{nativeCode:9});f.rows([own]);f.heap.writePointer(list,0,own);f.heap.writePointer(list,4,duplicate);f.world.global66a820={field110:list,field114:2};const before=f.heap.diagnostics().heapAllocations;
 const api=createNativeXmasTree(f.world,f.world.invokeNativeAdjectivePredicateActorVirtual=(a,t,slot,...args)=>{if(slot===0x68)return 0;if(slot===0x18c)return 42;if(slot===0x6c)throw error;return f.dispatch(a,t,slot,...args);});assert.throws(()=>api.removeClones(f.actor,0),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.bytes(duplicate).length,0x3c7c);f.close();
});
test('first pickup out of Case clears case-state only; geometry restoration is deferred',()=>{
 const f=fixture();f.s.flag3c74=1;f.s.flag3c75=1;f.world.global66a820={field32a:'Snow'};f.world.grabNativeXmasTreeBase=()=>{};f.api().grabbed(f.actor,null);assert.equal(f.s.flag3c74,1);assert.equal(f.s.flag3c75,0);assert.equal(f.calls.length,0);f.close();
});
test('Tree drop captures group callback across film replacements and uses three independent original chances',()=>{
 const f=fixture(),a=f.child(8);f.rows([a]);const films=[{n:0},{n:1},{n:2}],trace=[];a.execution.field3c24=films[0];f.world.global66a820={field32a:'Snow'};f.world.resetNativeXmasTreeFilm=(film,flag)=>{trace.push(['reset',film.n,flag]);a.execution.field3c24=films[1];f.world.selectNativeXmasTreeGroup=()=>{throw Error('replacement callback');};};f.world.selectNativeXmasTreeGroup=(film,name)=>{trace.push(['push',film.n,name]);a.execution.field3c24=films[2];};f.world.dropNativeXmasTreeBase=()=>trace.push(['base']);
 const api=createNativeXmasTree(f.world,(a,t,slot,...args)=>{f.dispatch(a,t,slot,...args);return slot===0x2b8?+(args[0]!==60):undefined;});api.dropped(f.actor,null,null);assert.deepEqual(f.calls.map(c=>c.args),[[75],[60],[50]]);assert.deepEqual(trace,[['reset',0,1],['push',1,'HangingA'],['push',2,'HangingA'],['push',2,'HungA'],['push',2,'HangingA'],['base']]);f.close();
});
test('moved Tree FixRects carries real decoration links and preserves original Tree dirty-flag store',()=>{
 for(const holder of[null,0,{held:true}]){
 const f=attachmentFixture(),groups=[];f.s.flag3b78=0;f.childActor.execution.flag3b78=0;f.world.selectNativeXmasTreeGroup=(_film,name)=>groups.push(name);
 const api=createNativeXmasTree(f.world,(a,t,slot,...args)=>{f.dispatch(a,t,slot,...args);if(slot===0x238)return 1;if(slot===0x21c)return holder;if(slot===0x34)return args[0];});
 api.fixRects(f.actor,0);assert.equal(f.childActor.execution.field3b88,f.actor);assert.equal(f.s.flag3b78,1);assert.equal(f.childActor.execution.flag3b78,0);assert.deepEqual(groups,holder?[]:['HungA']);assert.deepEqual(f.calls.find(c=>c.slot===0x38).args.slice(1),[170,240]);f.detach();f.close();
 }
});
const int=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n,true);return b;};
function optionsFixture(options=new Map()){
 const f=attachmentFixture(),trace=[],freed=new Set(),free=f.world.freeNativePetConstruction,shell={flag2c:1,flag2d:1,field30:1};Object.assign(f.world,createNativeApplicationSplashCrt().hostServices,{getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),global6658d0:{}});
 f.s.field39a8=0;f.s.flag366a=1;
 f.world.global6658d0=f.allocate(0x3000);f.heap.bytes(f.world.global6658d0).fill(0);f.heap.bytes(f.world.global6658d0,0x2000,2).set([120,0]);
 f.world.regOpenKeyExA=(_a,_b,_c,_d,out)=>{out.field0=1;return 0;};f.world.regCloseKey=()=>0;
 f.world.regQueryValueExA=(_h,key,_reserved,type,out,size)=>{const value=options.get(key);if(!value)return 2;if(type)type[0]=3;size[0]=value.length;if(out)out.set(value);return 0;};

 const name=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
 f.world.readNativeXmasTreeOption=(_o,key,out,n,type,defaultFlag)=>{assert.equal(type,3);assert.equal(defaultFlag,0);const k=name(key);trace.push(['read',k,n]);const b=options.get(k);if(!b)return false;out.set(b.subarray(0,n));return true;};
 f.world.writeNativeXmasTreeOption=(_o,key,value,n,type)=>{assert.equal(type,3);const k=name(key);trace.push(['write',k,n]);options.set(k,value.slice(0,n));};
 f.world.freeNativePetConstruction=p=>{freed.add(p);return free(p);};
 const oldClose=f.close;f.close=()=>{for(let i=f.owned.length-1;i>=0;i--)if(freed.has(f.owned[i]))f.owned.splice(i,1);oldClose();};
 const tables={root:{},host:{},member:{},head:{}};
 return{...f,shell,options,trace,freed,tables,dispatch:(a,t,slot,...args)=>slot===0x178?f.s.flag366a:f.dispatch(a,t,slot,...args)};
}
test('Close leaves immutable legacy records intact and explicit legacy Host restore consumes them',()=>{
 const f=optionsFixture();f.s.flag3c75=1;f.heap.bytes(f.actor,0x3c76,5).set([110,117,108,108,0]);f.row(0).field4=5;f.row(0).field8=27;const expectedRows=f.heap.bytes(f.s.field3c68).slice(),expectedState=f.heap.bytes(f.actor,0x3c75,257).slice();
 for(const[k,b]of [["Tree 0's OrnamentListSizeKey",int(1)],["Tree 0's OrnamentInfoKey",expectedRows],["Tree 0's TreeInfoKey",expectedState],['Tree IDCurrent Key',int(0)],['Tree IDTotal Key',int(1)]])f.options.set(k,b);
 const before=new Map([...f.options].map(([k,v])=>[k,v.slice()]));let base=0;createNativeXmasTree(f.world,f.dispatch).destroy(f.actor,f.tables,(_a,inline)=>{assert.equal(inline,true);base++;});assert.equal(base,1);assert.deepEqual(f.options,before);assert.equal(f.trace.length,0);f.close();
 const g=optionsFixture(f.options);const previous=g.s.field3c68;g.world.freeNativePetConstruction(previous);g.s.field3c68=null;g.s.field3c6c=0;g.s.field3c70=0;
 withTreeRestore(g.actor,null,()=>createNativeXmasTree(g.world,g.dispatch).loadState(g.actor));g.owned.push(g.s.field3c68);
 assert.equal(g.s.field3c6c,1);assert.equal(g.s.flag3c75,1);assert.deepEqual(g.heap.bytes(g.s.field3c68),expectedRows);assert.deepEqual(g.heap.bytes(g.actor,0x3c75,257),expectedState);assert.equal(g.calls.length,0);assert.equal(legacyOrdinalFor(g.actor),0);assert.deepEqual(g.options.get('Tree IDCurrent Key'),int(1));assert.deepEqual(g.options.get('Tree IDTotal Key'),int(-1));g.close();
});
test('missing or empty saved Tree list does not consume the sequential counter',()=>{
 for(const count of[null,0]){const f=optionsFixture();f.options.set('Tree IDCurrent Key',int(3));f.options.set('Tree IDTotal Key',int(4));if(count!==null)f.options.set("Tree 3's OrnamentListSizeKey",int(count));withTreeRestore(f.actor,null,()=>createNativeXmasTree(f.world,f.dispatch).loadState(f.actor));assert.deepEqual(f.options.get('Tree IDCurrent Key'),int(3));assert.deepEqual(f.options.get('Tree IDTotal Key'),int(4));assert.ok(!f.trace.some(c=>c[0]==='write'));assert.equal(f.s.field3c6c,count===null?1:0);f.close();}
});
test('Tree native child-retirement failure unwinds temporary and member vectors before non-inline Toy base',()=>{
 const f=optionsFixture(),error=Object.assign(Error('write'),{nativeCode:7}),member=f.s.field3c68;let bases=0;f.shell.flag2d=0;const dispatch=(a,t,slot,...args)=>{if(slot===0x6c)throw error;return f.dispatch(a,t,slot,...args);};assert.throws(()=>createNativeXmasTree(f.world,dispatch).destroy(f.actor,f.tables,(_a,inline)=>{assert.equal(inline,false);assert.equal(f.s.field3c68,null);assert.equal(f.heap.stackDiagnostics().bytes,0x520);bases++;}),e=>e===error);assert.equal(bases,1);assert.ok(f.freed.has(member));assert.equal(f.freed.size,2);f.close();
});
test('Tree normal vector frees share a captured callback; non-saving retirement keeps old option records',()=>{
 const f=optionsFixture(),free=f.world.freeNativePetConstruction;let calls=0;f.shell.flag2d=0;f.options.set("Tree 8's TreeInfoKey",new Uint8Array([99]));f.world.freeNativePetConstruction=p=>{calls++;free(p);f.world.freeNativePetConstruction=()=>{throw Error('replacement free');};};
 createNativeXmasTree(f.world,f.dispatch).destroy(f.actor,f.tables,()=>{});assert.equal(calls,2);assert.deepEqual(f.calls.filter(c=>c.slot===0x6c).map(c=>c.args),[[1]]);assert.deepEqual(f.options.get("Tree 8's TreeInfoKey"),new Uint8Array([99]));assert.ok(!f.trace.some(c=>c[0]==='write'));f.world.freeNativePetConstruction=free;f.close();
});


test('Tree clone predicate reads native automatic operator and threshold after allocation callbacks',()=>{
 for(const change of['operator','threshold']){
  const f=fixture(),own=f.child(1),duplicate=f.child(2),list=f.allocate(8);f.rows([own]);f.heap.writePointer(list,0,own);f.heap.writePointer(list,4,duplicate);f.world.global66a820={field110:list,field114:2};let automatic,mutated=0;
  f.world.getNativeXmasTreeStackBytes=(_a,n)=>{const bytes=new Uint8Array(n);if(n===84)automatic=new DataView(bytes.buffer);return bytes;};
  const allocate=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{const result=allocate(n);if(n===4&&!mutated&&automatic?.getInt32(8,true)===42&&automatic.getInt32(0,true)===0){automatic.setInt32(change==='operator'?0:8,change==='operator'?3:99,true);mutated++;}return result;};
  const dispatch=(a,t,slot,...args)=>{if(slot===0x68)return 0;if(slot===0x18c)return 42;return f.dispatch(a,t,slot,...args);};f.world.invokeNativeAdjectivePredicateActorVirtual=dispatch;createNativeXmasTree(f.world,dispatch).removeClones(f.actor,0);
  assert.equal(mutated,1);assert.equal(f.calls.filter(c=>c.slot===0x6c).length,0,'late native scalar change excludes the otherwise matching duplicate');assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
 }
});

test('fresh Trees ignore legacy state; explicit empty payload is authoritative without cursor consumption',()=>{
 const f=optionsFixture();f.options.set('Tree IDCurrent Key',int(7));const api=createNativeXmasTree(f.world,f.dispatch);api.loadState(f.actor);assert.equal(f.trace.length,0);assert.equal(f.s.field3c6c,1);
 const state=new Uint8Array(257);state[0]=1;state[1]=88;withTreeRestore(f.actor,{count:0,state,rows:new Uint8Array()},()=>api.loadState(f.actor));assert.equal(f.s.field3c6c,0);assert.deepEqual(f.heap.bytes(f.actor,0x3c75,257),state);assert.equal(f.trace.length,0);assert.equal(legacyOrdinalFor(f.actor),null);assert.deepEqual(f.options.get('Tree IDCurrent Key'),int(7));f.close();
});
test('keyed Tree restore does not consume ordinal; subsequent legacy Host skips published claims',()=>{
 const f=optionsFixture(),state=new Uint8Array(257);state[0]=1;const rows=f.heap.bytes(f.s.field3c68).slice();const claims=encodeLegacyClaims(new Set([0,1]));f.options.set(claimsKey,claims);f.options.set(claimsKey+' Size',int(claims.length));f.options.set('Tree IDCurrent Key',int(0));f.options.set('Tree IDTotal Key',int(3));f.options.set("Tree 2's OrnamentListSizeKey",int(1));f.options.set("Tree 2's TreeInfoKey",state);f.options.set("Tree 2's OrnamentInfoKey",rows);
 const api=createNativeXmasTree(f.world,f.dispatch);withTreeRestore(f.actor,{count:1,state,rows},()=>api.loadState(f.actor));assert.equal(f.trace.length,0);assert.deepEqual(f.options.get('Tree IDCurrent Key'),int(0));assert.equal(legacyOrdinalFor(f.actor),null);
 withTreeRestore(f.actor,null,()=>api.loadState(f.actor));assert.equal(legacyOrdinalFor(f.actor),2);assert.deepEqual(f.options.get('Tree IDCurrent Key'),int(3));assert.deepEqual(f.options.get('Tree IDTotal Key'),int(-1));assert.ok(!f.trace.some(c=>/Tree [01]'s/.test(c[1])));assert.deepEqual(f.options.get(claimsKey),claims);f.close();
});
