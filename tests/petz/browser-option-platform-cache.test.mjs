import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionPlatform as createReferencePlatform} from './browser-option-platform-reference.js';

// Differential gate for the option platform's parsed-record cache: seeded
// operation sequences run against the reference implementation (no cache) and
// the live one over identical storages. Return codes, outputs, thrown errors,
// destination bytes and every storage call (with its value) must match.
const NS='petz-native.application.v1',ROOT=0x80000002;
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
function storageStub(log,random,{fresh=false}={}){
 const map=new Map();let failNext=null;
 const copy=v=>fresh&&typeof v==='string'?(' '+v).slice(1):v;
 return{map,arm(kind){failNext=kind;},
  getItem(key){log.push(['get',key]);return map.has(key)?copy(map.get(key)):null;},
  setItem(key,value){log.push(['set',key,value]);if(failNext){const name=failNext;failNext=null;throw Object.assign(Error(name),{name});}map.set(key,String(value));},
  removeItem(key){log.push(['remove',key]);map.delete(key);}};
}
const paths=['Software\\StudioMythos\\Petz 5\\4.00.00','Software\\StudioMythos\\Petz 5','software\\other'];
const names=['Case ListSize','Case NameInfo','Host A\'s AlpoInfo',null,'',0,'case listsize'];
function outcome(f){try{return{value:f()};}catch(error){return{error:`${error.name}:${error.message}`};}}
function run(seed,{fresh=false}={}){
 const random=rng(seed),pick=a=>a[Math.floor(random()*a.length)];
 const logs=[[],[]],stores=[storageStub(logs[0],random,{fresh}),storageStub(logs[1],random,{fresh})];
 const platforms=[createReferencePlatform({storage:stores[0],namespace:NS}).hostServices,createBrowserOptionPlatform({storage:stores[1],namespace:NS}).hostServices];
 const handles=[[],[]],results=[];
 const external=(key,text)=>{for(const s of stores)s.map.set(key,text);};
 const keyOf=path=>`${NS}:${ROOT.toString(16)}:${path.toUpperCase()}`;
 const sourceBytes=()=>{const n=pick([0,1,4,4,8,260]),b=new Uint8Array(n+2);for(let i=0;i<b.length;i++)b[i]=random()<0.7?0:Math.floor(random()*256);return{b,n};};
 for(let step=0;step<400;step++){
  const op=random(),path=pick(paths),name=pick(names),armed=random()<0.05?pick(['QuotaExceededError','SecurityError','TypeError']):null;
  if(armed)for(const s of stores)s.arm(armed);
  let r;
  if(op<0.06){
   // Writes from outside the platform: canonical, reordered, spaced, -0, invalid.
   const key=keyOf(path),k=random();
   const text=k<0.2?JSON.stringify({version:1,values:[{name:'CASE LISTSIZE',type:3,bytes:[1,0,0,0]}]})
    :k<0.4?JSON.stringify({values:[{type:3,name:'CASE LISTSIZE',bytes:[1,0,0,0]}],version:1})
    :k<0.55?'{ "version": 1, "values": [ {"name":"CASE NAMEINFO","type":3,"bytes":[0,1]} ] }'
    :k<0.7?'{"version":1,"values":[{"name":"CASE LISTSIZE","type":3,"bytes":[-0,0,0,0]}]}'
    :k<0.8?'{"version":2,"values":[]}':k<0.9?'not json':JSON.stringify({version:1,values:[],extra:{a:1}});
   external(key,text);r={external:text};
  }else if(op<0.3){
   const create=random()<0.5,access=pick([0x20019,0xf003f,0x20006]);
   r=platforms.map((p,i)=>{const out={field0:null},disposition=[0];const o=outcome(()=>create?p.regCreateKeyExA(ROOT,path,0,null,0,access,null,out,disposition):p.regOpenKeyExA(ROOT,path,0,access,out));if(out.field0)handles[i].push(out.field0);return{...o,opened:out.field0!==null,disposition:create?disposition[0]:null};});
  }else if(op<0.55){
   const index=Math.floor(random()*(handles[0].length+1)),{b,n}=sourceBytes(),type=pick([1,3,3,4]);
   r=platforms.map((p,i)=>outcome(()=>p.regSetValueExA(handles[i][index]??{},name,0,type,b,n)));
  }else if(op<0.8){
   const index=Math.floor(random()*(handles[0].length+1)),capacity=pick([0,2,4,260,600]),withDest=random()<0.8;
   r=platforms.map((p,i)=>{const count=new Uint32Array([capacity]),typeOut=[0],dest=withDest?new Uint8Array(600).fill(7):null;const o=outcome(()=>p.regQueryValueExA(handles[i][index]??{},name,null,typeOut,dest,count));return{...o,count:count[0],type:typeOut[0],dest:dest?Array.from(dest):null};});
  }else if(op<0.93){
   const index=Math.floor(random()*(handles[0].length+1));
   r=platforms.map((p,i)=>outcome(()=>p.regDeleteValueA(handles[i][index]??{},name)));
  }else{
   const index=Math.floor(random()*(handles[0].length+1));
   r=platforms.map((p,i)=>outcome(()=>p.regCloseKey(handles[i][index]??{})));
  }
  for(const s of stores)s.arm(null);
  if(Array.isArray(r))assert.deepEqual(r[1],r[0],`seed ${seed} step ${step}`);
  results.push(r);
 }
 assert.deepEqual(logs[1],logs[0],`seed ${seed}: storage calls`);
 assert.deepEqual([...stores[1].map],[...stores[0].map],`seed ${seed}: stored text`);
 return results;
}
test('option platform cache matches the reference over seeded registry sequences',()=>{
 let sets=0;for(let seed=1;seed<=120;seed++){const r=run(seed);sets+=r.length;}
 assert.ok(sets>=120*400);
});
test('option platform cache matches the reference when getItem returns new string objects',()=>{
 for(let seed=500;seed<540;seed++)run(seed,{fresh:true});
});
test('option queries keep the first match and see replacement storage through an open key',()=>{
 const storage=storageStub([],null),out={field0:null};
 const p=createBrowserOptionPlatform({storage,namespace:NS}).hostServices;
 assert.equal(p.regCreateKeyExA(ROOT,paths[0],0,null,0,0xf003f,null,out,[0]),0);
 const key=[...storage.map.keys()][0],dest=new Uint8Array(4);
 const replace=values=>storage.map.set(key,JSON.stringify({version:1,values}));
 const row=(value,name='GRAVITY')=>({name,type:4,bytes:[value,0,0,0]});
 const read=name=>p.regQueryValueExA(out.field0,name,0,null,dest,new Uint32Array([4]));
 replace([row(1,'OTHER'),row(2),row(3),null]);
 assert.equal(read('Gravity'),0);
 assert.deepEqual([...dest],[2,0,0,0]);
 let calls=0;
 assert.equal(read({toUpperCase(){return ++calls===2?'GRAVITY':'MISS';}}),0);
 assert.equal(calls,2);
 replace([row(4)]);
 assert.equal(read('gravity'),0);
 assert.deepEqual([...dest],[4,0,0,0]);
 replace([]);
 assert.equal(read('GRAVITY'),2);
 assert.deepEqual([...dest],[4,0,0,0]);
 assert.equal(p.regCloseKey(out.field0),0);
});
test('unchanged values still reach setItem with the stored text',()=>{
 const log=[],storage=storageStub(log,null),p=createBrowserOptionPlatform({storage,namespace:NS}).hostServices,out={field0:null};
 assert.equal(p.regCreateKeyExA(ROOT,paths[0],0,null,0,0xf003f,null,out,[0]),0);
 const b=new Uint8Array([1,2,3,4]);assert.equal(p.regSetValueExA(out.field0,'Case ListSize',0,3,b,4),0);
 const before=[...storage.map.values()][0];log.length=0;
 assert.equal(p.regSetValueExA(out.field0,'Case ListSize',0,3,b,4),0);
 assert.deepEqual(log.filter(x=>x[0]==='set'),[['set',[...storage.map.keys()][0],before]]);
});
test('option file text from a joined Uint8Array equals JSON.stringify of its bytes',async()=>{
 const {createBrowserOptionFilePlatform}=await import('../../web/petz/browser-option-file-platform.js');
 const map=new Map(),storage={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const files=createBrowserOptionFilePlatform({storage,namespace:'ns',keysDirectory:String.raw`C:\Petz\Resource\Keys`}).hostServices,random=rng(7);
 for(const n of [0,1,2,3,255,256,4096,0x2b4*9]){
  const bytes=new Uint8Array(n);for(let i=0;i<n;i++)bytes[i]=i<256?i:Math.floor(random()*256);
  const h=files.fopen(String.raw`C:\Petz\Resource\Keys\Host A.lkv`,'wb');if(n)files.fwrite(bytes,1,n,h);assert.equal(files.fclose(h),0);
  assert.equal(map.get(String.raw`ns:lkv:c:\petz\resource\keys\host a.lkv`),JSON.stringify([...bytes]));
 }
});
