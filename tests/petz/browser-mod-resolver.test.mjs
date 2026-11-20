import test from 'node:test';import assert from 'node:assert/strict';
import {checkModSelection,resolveModInstall,resolveModRemoval,MOD_RESOLVER_LIMITS} from '../../web/petz/browser-mod-resolver.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';
const code=expected=>error=>{assert(error instanceof ModPackError,String(error));assert.equal(error.code,expected,error.message);return true;};
const dep=(key,optional=false)=>{const [id,version]=key.split('@');return{id,version,optional};};
function catalog(rows){const map=new Map();for(const [key,dependencies=[],conflicts=[]]of rows){const [id,version]=key.split('@');map.set(key,{key,id,version,dependencies:dependencies.map(d=>typeof d==='string'?dep(d):d),conflicts});}return map;}

test('a pack with a chain of dependencies resolves to exact versions, dependencies first',()=>{
 const all=catalog([['a.app@1.0.0',['b.lib@2.0.0','c.lib@1.0.0']],['b.lib@2.0.0',['c.lib@1.0.0']],['c.lib@1.0.0'],['c.lib@2.0.0']]);
 const got=resolveModInstall('a.app@1.0.0',[],all);
 assert.deepEqual(got.selection,['a.app@1.0.0','b.lib@2.0.0','c.lib@1.0.0']);assert.deepEqual(got.order,['c.lib@1.0.0','b.lib@2.0.0','a.app@1.0.0']);assert.deepEqual(got.added,got.order);assert.deepEqual(got.replaced,[]);
 const again=resolveModInstall('a.app@1.0.0',['c.lib@1.0.0'],all);assert.deepEqual(again.added,['b.lib@2.0.0','a.app@1.0.0']);
});
test('enabling another version of the same pack replaces it; any other version clash is refused',()=>{
 const all=catalog([['a.app@1.0.0'],['a.app@1.1.0'],['b.app@1.0.0',['c.lib@1.0.0']],['c.lib@1.0.0'],['c.lib@2.0.0'],['d.app@1.0.0',['c.lib@2.0.0']]]);
 const update=resolveModInstall('a.app@1.1.0',['a.app@1.0.0'],all);assert.deepEqual(update.selection,['a.app@1.1.0']);assert.deepEqual(update.replaced,['a.app@1.0.0']);
 assert.throws(()=>resolveModInstall('d.app@1.0.0',['b.app@1.0.0','c.lib@1.0.0'],all),code('version-conflict'));
 assert.throws(()=>checkModSelection(['a.app@1.0.0','a.app@1.1.0'],all),code('version-conflict'));
 // Replacing a library under a dependent that needs the old one is refused, not silently broken.
 assert.throws(()=>resolveModInstall('c.lib@2.0.0',['b.app@1.0.0','c.lib@1.0.0'],all),code('version-conflict'));
});
test('missing packs and dependencies, cycles, depth and selection size',()=>{
 const all=catalog([['a.app@1.0.0',['b.lib@1.0.0']],['x.one@1.0.0',['y.two@1.0.0']],['y.two@1.0.0',['z.three@1.0.0']],['z.three@1.0.0',['x.one@1.0.0']],['s.self@1.0.0',['s.self@1.0.0']]]);
 assert.throws(()=>resolveModInstall('q.none@1.0.0',[],all),code('missing-pack'));
 assert.throws(()=>resolveModInstall('a.app@1.0.0',[],all),code('missing-dependency'));
 assert.throws(()=>resolveModInstall('x.one@1.0.0',[],all),code('dependency-cycle'));
 assert.throws(()=>resolveModInstall('s.self@1.0.0',[],all),code('dependency-cycle'));
 assert.throws(()=>checkModSelection(['x.one@1.0.0','y.two@1.0.0','z.three@1.0.0'],all),code('dependency-cycle'));
 const chain=catalog(Array.from({length:MOD_RESOLVER_LIMITS.depth+3},(_,i)=>['p.n'+i+'@1.0.0',i?['p.n'+(i-1)+'@1.0.0']:[]]));
 assert.throws(()=>resolveModInstall('p.n'+(MOD_RESOLVER_LIMITS.depth+2)+'@1.0.0',[],chain),code('dependency-depth'));
 assert.equal(resolveModInstall('p.n'+MOD_RESOLVER_LIMITS.depth+'@1.0.0',[],chain).order.length,MOD_RESOLVER_LIMITS.depth+1);
 const wide=catalog([['w.root@1.0.0',Array.from({length:MOD_RESOLVER_LIMITS.packs},(_,i)=>'w.d'+i+'@1.0.0')],...Array.from({length:MOD_RESOLVER_LIMITS.packs},(_,i)=>['w.d'+i+'@1.0.0'])]);
 assert.throws(()=>resolveModInstall('w.root@1.0.0',[],wide),code('selection-size'));
 assert.throws(()=>checkModSelection(['a.app@1.0.0','a.app@1.0.0'],all),code('selection-size'));
});
test('a shared dependency keeps its full chain length during install and restore',()=>{
 const base='a.base@1.0.0',tools='b.tools@1.0.0',scene='z.scene@1.0.0';
 const all=catalog([[base],[tools,[base]],[scene,[base,tools]]]);
 const limits={depth:1,packs:4};
 assert.deepEqual(checkModSelection([base,tools],all,limits),[base,tools]);
 assert.throws(()=>checkModSelection([base,tools,scene],all,limits),code('dependency-depth'));
 assert.throws(()=>resolveModInstall(scene,[base],all,limits),code('dependency-depth'));
 assert.deepEqual(resolveModInstall(scene,[base],all,{...limits,depth:2}).order,[base,tools,scene]);
});
test('declared conflicts are refused in both directions, with either pack already active',()=>{
 const all=catalog([['a.app@1.0.0',[],['b.app']],['b.app@1.0.0'],['c.app@1.0.0',['a.app@1.0.0']]]);
 assert.throws(()=>resolveModInstall('a.app@1.0.0',['b.app@1.0.0'],all),code('conflict'));
 assert.throws(()=>resolveModInstall('b.app@1.0.0',['a.app@1.0.0'],all),code('conflict'));
 assert.throws(()=>resolveModInstall('c.app@1.0.0',['b.app@1.0.0'],all),code('conflict'));
 assert.deepEqual(resolveModInstall('c.app@1.0.0',[],all).order,['a.app@1.0.0','c.app@1.0.0']);
});
test('optional dependencies are not pulled in, but a selected one must be the exact version',()=>{
 const all=catalog([['a.app@1.0.0',[dep('o.extra@1.0.0',true)]],['o.extra@1.0.0'],['o.extra@2.0.0']]);
 assert.deepEqual(resolveModInstall('a.app@1.0.0',[],all).selection,['a.app@1.0.0']);
 assert.deepEqual(resolveModInstall('a.app@1.0.0',['o.extra@1.0.0'],all).order,['o.extra@1.0.0','a.app@1.0.0']);
 assert.throws(()=>resolveModInstall('a.app@1.0.0',['o.extra@2.0.0'],all),code('version-conflict'));
});
test('a pack another enabled pack requires cannot be disabled first',()=>{
 const all=catalog([['a.app@1.0.0',['b.lib@1.0.0']],['b.lib@1.0.0'],['c.app@1.0.0',[dep('b.lib@1.0.0',true)]]]);
 assert.throws(()=>resolveModRemoval('b.lib@1.0.0',['a.app@1.0.0','b.lib@1.0.0'],all),code('required-by'));
 assert.deepEqual(resolveModRemoval('a.app@1.0.0',['a.app@1.0.0','b.lib@1.0.0'],all).selection,['b.lib@1.0.0']);
 assert.deepEqual(resolveModRemoval('b.lib@1.0.0',['b.lib@1.0.0','c.app@1.0.0'],all).selection,['c.app@1.0.0']);
 assert.throws(()=>resolveModRemoval('a.app@1.0.0',['b.lib@1.0.0'],all),code('not-enabled'));
});
test('the order is deterministic whatever order the keys arrive in',()=>{
 const all=catalog([['a.app@1.0.0',['c.lib@1.0.0','b.lib@1.0.0']],['b.lib@1.0.0'],['c.lib@1.0.0'],['d.app@1.0.0']]);
 const keys=['d.app@1.0.0','c.lib@1.0.0','a.app@1.0.0','b.lib@1.0.0'],expected=checkModSelection(keys,all);
 assert.deepEqual(expected,['b.lib@1.0.0','c.lib@1.0.0','a.app@1.0.0','d.app@1.0.0']);
 for(let i=0;i<4;i++){keys.push(keys.shift());assert.deepEqual(checkModSelection(keys,all),expected);}
});
