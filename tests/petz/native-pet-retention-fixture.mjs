import {races} from '/races.mjs';
import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {openBrowserNativePetStorage as openOld} from '/old-native-pet-storage.js';
import {openBrowserFileLibrary} from '/petz/browser-file-library.js';
import {petFixture} from '/tests/petz/browser-file-library.test.js';
const check=(ok,label)=>{if(!ok)throw Error(label);};
const bytes=petFixture(),changed=bytes.slice();changed[changed.length-1]^=1;
const third=bytes.slice();third[third.length-1]^=2;
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const times={ctime:1,mtime:2},lockName=name=>'petz-native-pet-storage:'+name;
const pause=()=>new Promise(resolve=>setTimeout(resolve,50));
async function count(name){const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});try{return await new Promise((resolve,reject)=>{const tx=db.transaction('files'),r=tx.objectStore('files').getAll();r.onsuccess=()=>resolve(r.result.map(x=>x.id));r.onerror=()=>reject(r.error);});}finally{db.close();}}
async function hold(name,mode='exclusive'){let release,acquired;const ready=new Promise(r=>acquired=r),ended=navigator.locks.request(lockName(name),{mode},()=>{acquired();return new Promise(r=>release=r);});await ready;return async()=>{release();await ended;};}
async function blocked(name,action,label){const release=await hold(name);let settled=false;const operation=Promise.resolve().then(action).finally(()=>settled=true);try{await pause();check(!settled,label+' bypassed storage lock');}finally{await release();}return operation;}
export async function run(){
 const prefix='pet-gc-'+crypto.randomUUID(),rows=[],stores=[];const open=async name=>{const s=await openBrowserNativePetStorage({name});stores.push(s);return s;};
 try{
  const name=prefix+'-owned',s=await open(name);let head=await s.commit({name:'One.pet',bytes,stat:times,expectedId:null});
  const shared=await s.commit({name:'Two.pet',bytes,stat:times,expectedId:null});check(head.id===shared.id,'shared content identity');
  head=await s.commit({name:'One.pet',bytes:changed,stat:times,expectedId:head.id});check((await count(name+'.blobs')).length===2,'shared old hash was collected');
  await s.remove({name:'Two.pet',expectedId:shared.id});check((await count(name+'.blobs')).length===1,'unreferenced shared old blob remains');
  for(let i=0;i<8;i++){const b=i%2?changed:third;head=await s.commit({name:'One.pet',bytes:b,stat:times,expectedId:head.id});check((await count(name+'.blobs')).length===1,'repeated save retained obsolete blob');}
  check(equal((await s.loadFiles())[0].bytes,changed),'latest save bytes');rows.push('bounded unique writes/shared hashes');
  const moved=await s.move({source:head.path,target:'C:\\Petz\\RunAway Petz\\One.pet',expectedId:head.id});
  await s.commit({name:'Other.pet',bytes,stat:times,expectedId:null});check((await count(name+'.blobs')).includes(head.id),'relocated folder lost blob');check((await s.loadFiles()).some(f=>f.path===moved.path&&equal(f.bytes,changed)),'relocated bytes');rows.push('all folder heads retained');
  const n2=prefix+'-lock',t=await open(n2);let h=await blocked(n2,()=>t.commit({name:'Lock.pet',bytes,stat:times,expectedId:null}),'commit');
  await blocked(n2,()=>t.loadFiles(),'loadFiles');h=await blocked(n2,()=>t.move({source:h.path,target:'C:\\Petz\\RunAway Petz\\Lock.pet',expectedId:h.id}),'move');
  await blocked(n2,()=>t.remove({path:h.path,expectedId:h.id}),'remove');
  await blocked(n2,()=>t.restoreFiles([{key:'restored.pet',directory:'Adopted Petz',name:'Restored.pet',id:h.id,bytes,stat:times}]),'restore');rows.push('all operation entry locks');
  // Hold a real File read inside importFile: a writer must retain its lock
  // across async blob work, not only while publishing the head transaction.
  const gateName=prefix+'-gate',g=await open(gateName);let gh=await g.commit({name:'Gate.pet',bytes,stat:times,expectedId:null});
  const readFile=File.prototype.arrayBuffer;let enter,releaseGate,used=false;const entered=new Promise(r=>enter=r),gate=new Promise(r=>releaseGate=r);
  File.prototype.arrayBuffer=function(){if(this.name==='Gate.pet'&&!used){used=true;enter();return gate.then(()=>readFile.call(this));}return readFile.call(this);};
  let writing;try{writing=g.commit({name:'Gate.pet',bytes:changed,stat:times,expectedId:gh.id});await entered;const locks=await navigator.locks.query();check(locks.held.some(l=>l.name===lockName(gateName)),'writer released lock during File read');let finished=false;const reading=g.loadFiles().finally(()=>finished=true);await pause();check(!finished,'read raced pending imported writer');releaseGate();await writing;check(equal((await reading)[0].bytes,changed),'reader missed committed head');}finally{releaseGate();File.prototype.arrayBuffer=readFile;await writing?.catch(()=>{});}
  rows.push('write lock spans asynchronous import/readback');
  const snapshot=await t.loadFiles();const old=snapshot[0];await t.commit({name:old.name,bytes:changed,stat:times,expectedId:old.id});check(equal(snapshot[0].bytes,bytes),'materialized backup bytes invalidated');rows.push('materialized read survives collection');
  // Old clients own separate immutable storage and close on the version barrier.
  const oldName=prefix+'-upgrade',legacy=await openOld({name:oldName});stores.push(legacy);const before=await legacy.commit({name:'Old.pet',bytes,stat:times,expectedId:null});
  const upgraded=await open(oldName);check(equal((await upgraded.loadFiles())[0].bytes,bytes),'upgrade lost current head');
  let refused=false;try{await legacy.commit({name:'Old.pet',bytes:changed,stat:times,expectedId:before.id});}catch{refused=true;}check(refused,'old live connection not closed');
  refused=false;try{const obsolete=await openOld({name:oldName});obsolete.close();}catch{refused=true;}check(refused,'old v1 code reopened migrated DB');rows.push('old version barrier/current bytes preserved');
  const blockedName=prefix+'-blocked-upgrade',seed=await openOld({name:blockedName});await seed.commit({name:'Preserved.pet',bytes,stat:times,expectedId:null});seed.close();
  const blocker=await new Promise((resolve,reject)=>{const r=indexedDB.open(blockedName,1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  let blockedUpgrade=false;try{await openBrowserNativePetStorage({name:blockedName});}catch(e){blockedUpgrade=/blocked/.test(e.message);}finally{blocker.close();}
  check(blockedUpgrade,'blocked upgrade unexpectedly succeeded');await pause();const preserved=await openOld({name:blockedName});try{check(equal((await preserved.loadFiles())[0].bytes,bytes),'blocked/aborted upgrade changed old head');}finally{preserved.close();}rows.push('blocked upgrade abort preserves v1/current head');
  const external=await openBrowserFileLibrary({name:prefix+'-injected-blobs'}),custom=await openBrowserNativePetStorage({name:prefix+'-injected',library:external});stores.push(custom,external);
  const oldEntry=await custom.commit({name:'External.pet',bytes,stat:times,expectedId:null});await custom.commit({name:'External.pet',bytes:changed,stat:times,expectedId:oldEntry.id});check(equal(new Uint8Array(await(await external.getFile(oldEntry.id)).arrayBuffer()),bytes),'injected library was collected');rows.push('external historical retention');
  rows.push(...await races({prefix,bytes,changed,third,times,count}));
  return{passed:rows,prefix,migratedName:oldName,expected:bytes.length};
 }finally{for(const s of stores.reverse())s.close();}
}
export async function withoutLocks(migratedName){
 Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});
 let rejected=false,store;try{store=await openBrowserNativePetStorage({name:migratedName});await store.loadFiles();}catch{rejected=true;}finally{store?.close();}
 check(rejected,'migrated v2 used unlocked fallback');
 const name='pet-gc-nolocks-'+crypto.randomUUID(),legacy=await openBrowserNativePetStorage({name});try{let h=await legacy.commit({name:'Keep.pet',bytes,stat:times,expectedId:null});await legacy.commit({name:'Keep.pet',bytes:changed,stat:times,expectedId:h.id});check((await count(name+'.blobs')).length===2,'v1 absent-lock fallback collected');check(equal((await legacy.loadFiles())[0].bytes,changed),'v1 fallback lost save');}finally{legacy.close();}
 return{v2Rejected:true,v1SavedWithoutGC:true};
}
