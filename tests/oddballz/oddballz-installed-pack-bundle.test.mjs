import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openOddballzBundle} from '../../web/oddballz/bundle.js';
import {openOddballzEggPackStorage} from '../../web/oddballz/storage.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';

const sha=data=>createHash('sha256').update(data).digest('hex');
function fixture(){
 const raw=Uint8Array.of(11,21),local=Uint8Array.of(35,57,89);
 const row=data=>({file:sha(data)+'.bin',sha256:sha(data),size:data.length});
 const standard=row(raw),extra=row(local);
 const egg={code:'GZ',name:'Grinnz',tray:2,slot:1};
 const base={format:'oddballz-bundle-v1',stageContents:1,playpens:['PLAY'],eggs:[],hatchable:[],downloads:[egg],files:{}};
 for(const name of ['eggs/GZ.flh','eggs/GZ.flm','cat-sounds/GZ','egg-tips/GZ'])base.files[name]=standard;
 const encoded=JSON.stringify(base,null,1)+'\n',baseSha256=sha(encoded);
 const pack={format:'oddballz-egg-pack-v1',baseManifestSha256:baseSha256,egg,hatchable:{code:'GZ',name:'Grinnz',textures:[]},
  files:{'creatures/GZ/lnz':extra,'creatures/GZ/scripts':extra},removedFiles:[]};
 const model=idbModel(),requests=[];
 const openStore=()=>openOddballzEggPackStorage({indexedDB:model.indexedDB});
 async function open(options={}){
  const {encodedManifest=encoded,openEggStorage=openStore}=options;
  return openOddballzBundle({openEggStorage,fetch:async url=>{
   requests.push(url);
   if(url.endsWith('/manifest.json'))return new Response(encodedManifest);
   assert.ok(url.endsWith('/'+standard.file),'local egg data was requested from the server: '+url);
   return new Response(raw);
  }});
 }
 const descriptor=value=>new File([JSON.stringify(value)],'pack.json');
 return {base,baseSha256,encoded,pack,open,openStore,descriptor,extra,raw,local,requests,
  payload:new File([local],extra.file)};
}

test('installing a prepared egg persists its verified blobs for a fresh public bundle open',async()=>{
 const f=fixture(),first=await f.open();
 assert.deepEqual(first.manifest.eggs,[]);
 assert.equal(await first.installEggPack([f.payload,f.descriptor(f.pack)]),'Grinnz');
 assert.deepEqual(first.manifest.eggs,[],'the running playpen keeps its current actors');
 const next=await f.open();
 assert.equal(next.hasInstalledEggPacks,true);
 assert.deepEqual(next.manifest.eggs,[f.pack.egg]);
 const [model,script]=await Promise.all([next.file('creatures/GZ/lnz'),next.file('creatures/GZ/scripts')]);
 model[0]=0;assert.deepEqual(script,f.local,'local aliases have independent ownership');
 assert.deepEqual(await next.file('egg-tips/GZ'),f.raw);
 assert.equal(f.requests.filter(url=>!url.endsWith('/manifest.json')).length,1);
 await assert.rejects(first.installEggPack([f.descriptor(f.pack),f.payload]),/installed/);
 const changed=await f.open({encodedManifest:f.encoded+'\n'});
 assert.deepEqual(changed.manifest.eggs,[],'packs bind to exact bytes, even across manifest reformatting');
});

test('an egg can reuse a shipped resource without storing or shadowing its server bytes',async()=>{
 const f=fixture(),name='creatures/GZ/scripts',shared=f.base.files['cat-sounds/GZ'];
 f.pack.files[name]=shared;
 const first=await f.open();
 await first.installEggPack([f.descriptor(f.pack),f.payload,new File([f.raw],shared.file)]);
 const db=await f.openStore();
 try{assert.equal(await db.getEggPackBlob(shared.sha256),null,'the original bytes are already installed on the server');}
 finally{db.close();}
 const next=await f.open();
 const [extra,original]=await Promise.all([next.file(name),next.file('cat-sounds/GZ')]);
 assert.deepEqual(extra,f.raw);extra[0]=0;assert.deepEqual(original,f.raw);
 assert.equal(f.requests.filter(url=>url.endsWith(shared.file)).length,1);
 assert.deepEqual(await next.file('creatures/GZ/lnz'),f.local);
});

for(const duplicate of [false,true])test('two public egg installers '+(duplicate?'reject the same egg once':'keep both distinct eggs')+' after concurrent verification',async()=>{
 const f=fixture(),norvil={code:'NV',name:'Norvil',tray:2,slot:2};
 f.base.downloads.push(norvil);
 for(const name of ['eggs/NV.flh','eggs/NV.flm','cat-sounds/NV','egg-tips/NV'])f.base.files[name]=f.base.files['eggs/GZ.flh'];
 const encodedManifest=JSON.stringify(f.base),baseManifestSha256=sha(encodedManifest);
 const gz={...f.pack,baseManifestSha256},nv={...gz,egg:norvil,hatchable:{code:'NV',name:'Norvil',textures:[]},
  files:{'creatures/NV/lnz':f.extra,'creatures/NV/scripts':f.extra}};
 const open=()=>f.open({encodedManifest}),a=await open(),b=await open();
 let release,started,reads=0;
 const gate=new Promise(resolve=>{release=resolve;}),reading=new Promise(resolve=>{started=resolve;});
 class SlowFile extends File{async arrayBuffer(){reads++;started();await gate;return super.arrayBuffer();}}
 const pending=b.installEggPack([f.descriptor(duplicate?gz:nv),new SlowFile([f.local],f.extra.file)]);
 await reading;
 try{assert.equal(await a.installEggPack([f.descriptor(gz),f.payload]),'Grinnz');}
 finally{release();}
 if(duplicate)await assert.rejects(pending,/already installed/);
 else assert.equal(await pending,'Norvil');
 assert.equal(reads,1);
 assert.deepEqual(b.manifest.eggs,[]);
 const reopened=await open();
 assert.deepEqual(reopened.manifest.eggs.map(egg=>egg.code),duplicate?['GZ']:['GZ','NV']);
 for(const {code} of reopened.manifest.eggs)assert.deepEqual(await reopened.file('creatures/'+code+'/scripts'),f.local);
});

test('a bad prepared egg leaves the stock bundle intact and can be retried',async()=>{
 const f=fixture(),first=await f.open(),descriptor=f.descriptor(f.pack);
 for(const selection of [[descriptor],[descriptor,f.payload,f.payload],
  [descriptor,new File([Uint8Array.from(f.local,x=>x+1)],f.extra.file)],
  [f.descriptor({...f.pack,baseManifestSha256:sha('different revision')}),f.payload]]){
  await assert.rejects(first.installEggPack(selection));
  assert.deepEqual((await f.open()).manifest.eggs,[]);
 }
 const after=await first.installEggPack([descriptor,f.payload]);assert.equal(after,'Grinnz');
 const none=await f.open({openEggStorage:async()=>{throw Error('storage unavailable');}});
 assert.deepEqual(none.manifest.eggs,[]);assert.equal(none.installEggPack,undefined);
});

test('stored egg data is checked again on open and when a local blob is read',async()=>{
 const f=fixture(),db=await f.openStore();
 try{
  await db.installEggPack(f.baseSha256,f.pack,new Map([[f.extra.sha256,new Blob([Uint8Array.of(1,2,3)])]]),[]);
  const reopened=await f.open();
  await assert.rejects(reopened.file('creatures/GZ/scripts'),/not the file its manifest names/);
  const other=fixture(),store=await other.openStore();
  try{
   await store.installEggPack(other.baseSha256,{...other.pack,files:{}},new Map(),[]);
   await assert.rejects(other.open(),error=>error.installedEggPack===true);
  }finally{store.close();}
 }finally{db.close();}
});
