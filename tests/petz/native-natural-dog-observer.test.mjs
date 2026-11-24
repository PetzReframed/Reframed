import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {TEST_PETS} from './test-pets.js';
// The parents carry the names of the test dog pair.
const FATHER=TEST_PETS.maleDog.name,MOTHER=TEST_PETS.femaleDog.name;
const root=fileURLToPath(new URL('../../',import.meta.url)),python=fileURLToPath(new URL('../../.venv/Scripts/python.exe',import.meta.url));
const source=execFileSync(python,['-X','utf8','-m','tests.petz.native_natural_dog_observer_source'],{cwd:root,encoding:'utf8'}).replace(/from '\/([^']+)'/g,(_,name)=>`from '${new URL('../../web/'+name,import.meta.url).href}'`);
const {infoState}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

function fixture(){
 const raw=new Map(),name=s=>new TextEncoder().encode(s+'\0'),ancestry=(s,g)=>{const a={field8:name(s)};raw.set(a,new Uint8Array(52));raw.get(a).fill(g,28,44);return a;};
 const father=ancestry(FATHER,1),mother=ancestry(MOTHER,2),info={field5bbb4:mother,field9b0:{field0:Array.from({length:9},(_,i)=>({field4:i===8?51:0}))},field5bb8c:1,field5bb90:{},field5bb98:123,field5bb94:{field0:mother,field4:father},field5bba0:{},field5bba4:null,field5bba8:null,field5bbac:null};
 for(let i=0;i<4;i++)info['field'+(0x5bc10+i*16).toString(16)]=null;
 raw.set(info,new Uint8Array(0x5bbb3));raw.get(info)[0x5bbb0]=1;
 const heap={bytes(p,start=0,length){const b=p instanceof Uint8Array?p:raw.get(p);assert.ok(b,'known original pointer');return b.subarray(start,length===undefined?undefined:start+length);}};
 return {raw,info,heap,father,mother};
}
test('stored-field projection preserves aliases and bytes without native calls',()=>{
 const f=fixture(),before=[...f.raw].map(([p,b])=>[p,b.slice()]),world=new Proxy({}, {get(){throw Error('No world callback permitted');}});
 const result=infoState(world,f.heap,f.info);assert.equal(result.age,51);assert.equal(result.pregnancyFather.name,FATHER);assert.deepEqual(result.pregnancyFather.guid,Array(16).fill(1));assert.equal(result.pregnancyMother.name,MOTHER);assert.equal(f.info.field5bb94.field4,f.father);assert.equal(f.info.field5bb94.field0,f.mother);
 for(const[p,b]of before)assert.deepEqual(f.raw.get(p),b);
 result.pregnancyFather.guid[0]=99;assert.equal(f.heap.bytes(f.father,28,1)[0],1);
});
test('heap fault preserves exact identity with no fallback/callback',()=>{const f=fixture(),error={nativeCode:7};assert.throws(()=>infoState({}, {bytes(){throw error;}},f.info),e=>e===error);assert.equal(f.info.field5bb94.field4,f.father);});
