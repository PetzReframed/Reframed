// Authored Brain tables and an optional installed-table comparison.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import * as api from '../../web/oddballz/bundle.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const domain=pattern=>error=>error?.name==='Error'&&pattern.test(error.message);
function fixture(){
 const raw=Uint8Array.from({length:5276},(_,i)=>(i*17+83)&255),view=new DataView(raw.buffer);
 view.setInt16(0,-1,true);view.setInt16(3960,-32768,true);view.setInt16(4676,32767,true);
 const digest=hash(raw),record={file:digest+'.bin',size:raw.length,sha256:digest,
  tables:{events:{offset:0,rows:198,stride:20},responses:{offset:3960,rows:179,stride:4},groups:{offset:4676,rows:25,stride:24}},
  source:{module:'program',install:'ODDBALLZ.WAD',path:'native/brain-defaults.bin',size:18176,sha256:'7'.repeat(64),segment:60,selector:0x11d8,offset:0x2d56,fileOffset:12630}};
 const manifest={format:api.ODDBALLZ_BUNDLE_FORMAT,files:{'brain/defaults':record},eggs:[],playpens:[],brain:{file:'brain/defaults'}},calls=[];
 const bundle={manifest,async file(name){calls.push(name);assert.equal(name,'brain/defaults');return raw;}};
 return{raw,record,manifest,bundle,calls};
}

test('brain default loader returns exact raw event/response/group bytes and signed WORD sentinels',async()=>{
 const f=fixture();assert.equal(api.checkOddballzManifest(f.manifest),f.manifest);
 const out=await api.loadOddballzBrainDefaults(f.bundle);
 assert.deepEqual(f.calls,['brain/defaults']);assert.deepEqual(Object.keys(out).sort(),['events','groups','responses']);
 for(const [name,offset,size]of [['events',0,3960],['responses',3960,716],['groups',4676,600]]){
  assert.ok(out[name] instanceof Uint8Array);assert.deepEqual(out[name],f.raw.slice(offset,offset+size));
 }
 const word=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getInt16(0,true);
 assert.deepEqual([word(out.events),word(out.responses),word(out.groups)],[-1,-32768,32767]);
});

test('old manifests remain valid and brain defaults fail only when explicitly requested',async()=>{
 const f=fixture();delete f.manifest.brain;delete f.manifest.files['brain/defaults'];
 assert.equal(api.checkOddballzManifest(f.manifest),f.manifest);assert.deepEqual(f.calls,[]);
 await assert.rejects(()=>api.loadOddballzBrainDefaults(f.bundle),domain(/brain.*(missing|no |absent)|no .*brain/i));assert.deepEqual(f.calls,[]);
});

test('declared brain metadata rejects wrong source/ranges before fetching bytes',async()=>{
 const damages=[f=>{f.manifest.brain.file='../defaults';},f=>{delete f.manifest.files['brain/defaults'];},
  f=>{f.record.source.path='../defaults.bin';},f=>{f.record.source.module='loader';},f=>{f.record.source.install='ODDBALLZ.EXE';},
  f=>{f.record.source.segment=59;},f=>{f.record.source.selector=0x11d0;},f=>{f.record.source.offset++;},
  f=>{f.record.source.fileOffset=f.record.source.size-1;},f=>{f.record.source.sha256='not a hash';},
  f=>{f.record.tables.events.rows=197;},f=>{f.record.tables.groups.offset++;},f=>{f.record.size--;},f=>{f.manifest.brain=null;}];
 for(const damage of damages){const f=fixture();damage(f);
  assert.throws(()=>api.checkOddballzManifest(f.manifest),domain(/manifest|brain|native/i));
  await assert.rejects(()=>api.loadOddballzBrainDefaults(f.bundle),domain(/manifest|brain|native/i));assert.deepEqual(f.calls,[]);
 }
});

test('brain loader independently checks packet length/hash from a supplied bundle adapter',async()=>{
 for(const changed of ['bytes','length']){
  const f=fixture();f.bundle.file=async()=>changed==='length'?f.raw.slice(1):new Uint8Array(5276);
  await assert.rejects(()=>api.loadOddballzBrainDefaults(f.bundle),domain(/brain|native|hash|file/i));
 }
});

test('open bundle and standalone brain reader use one real checked content-addressed fetch',async()=>{
 const f=fixture(),urls=[];
 const bundle=await api.openOddballzBundle({fetch:async url=>{urls.push(url);return url.endsWith('manifest.json')?
  {ok:true,json:async()=>f.manifest}:{ok:true,arrayBuffer:async()=>f.raw.buffer};},unpack(){assert.fail('native data is not an image');}});
 const out=await api.loadOddballzBrainDefaults(bundle);assert.equal(out.events.length,3960);
 assert.deepEqual(urls,[api.ODDBALLZ_BUNDLE_ROUTE+'manifest.json',api.ODDBALLZ_BUNDLE_ROUTE+f.record.file]);
});

test('the stock Brain packet shares its transport digest only for privately owned response bytes',async t=>{
 const f=fixture(),subtle=globalThis.crypto.subtle,hashBytes=subtle.digest.bind(subtle),sizes=[];
 t.mock.method(subtle,'digest',(algorithm,bytes)=>{sizes.push(bytes.byteLength);return hashBytes(algorithm,bytes);});
 for(const privateResponse of [true,false]){
  const bundle=await api.openOddballzBundle({fetch:async url=>url.endsWith('manifest.json')?
   {ok:true,json:async()=>f.manifest}:privateResponse?new Response(f.raw):{ok:true,arrayBuffer:async()=>f.raw.buffer}});
  sizes.length=0;
  const rows=await api.loadOddballzBrainDefaults(bundle);
  assert.deepEqual(rows.groups,f.raw.subarray(4676));
  assert.deepEqual(sizes,privateResponse?[5276]:[5276,5276]);
 }
});

test('concurrent egg editions share one verified common Brain when their own tables cannot be parsed',async()=>{
 const {manifest,raw}=fixture(),short=Uint8Array.of(0);
 manifest.eggs=[{code:'WA',sourceModule:'EGGZ/WALRET/WALRET.ODD'}];
 const brainTables={};
 for(const [type,owner] of [['SDB','odd'],['RDB','odx']]){
  const ext=type.toLowerCase(),path='text/WA.'+ext,key=brainTables[type]='brain/eggs/WA/'+ext;
  manifest.files[key]={size:1,resource:{size:1,sha256:hash(short)},source:{module:'eggs/WALRET/'+owner,type,name:'WA',path}};
 }
 manifest.hatchable=[{code:'WA',brainTables}];
 let commonReads=0;
 const banks=await api.loadOddballzEggBrainTables({manifest,async file(key){
  if(key!=='brain/defaults')return short;
  commonReads++;await new Promise(resolve=>setImmediate(resolve));return raw;
 }});
 assert.equal(commonReads,1);assert.deepEqual(Object.keys(banks.get('WA')),['SDB','RDB']);
 assert.equal(banks.get('WA').SDB,banks.get('WA').RDB);
});

test('authored egg Brain banks overlay SDB and RDB rows independently and select their own response',async()=>{
 const f=fixture(),common=await api.loadOddballzBrainDefaults(f.bundle),commonHash=hash(f.raw);
 const {manifest}=f,codes=['AA','BB','CC'],editions=[['SDB','odd',101,20],['RDB','odx',96,50]],bytes=new Map();
 manifest.hatchable=[];
 for(const [index,code] of codes.entries()){
  const folder='FIXTURE_'+code,brainTables={};
  manifest.eggs.push({code,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'});
  manifest.hatchable.push({code,brainTables});
  for(const [type,owner,response,priority] of editions){
   const ext=type.toLowerCase(),key=brainTables[type]='brain/eggs/'+code+'/'+ext;
   const data=new TextEncoder().encode([
    'Fixture events','',`40 ${priority} ${response} 100 7 -1 0 0 -1 0 0`,'-1','',
    'Fixture responses','',`${response} 30 ${18+index}`,'-1','',
    'Fixture groups','',`${response} 75 40 7 -1 -1 -1 -1 -1 -1 -1 -1`,'-1','',
   ].join('\r\n'));
   manifest.files[key]={size:data.length,resource:{size:data.length,sha256:hash(data)},
    source:{module:'eggs/'+folder+'/'+owner,type,name:code,path:'text/'+code+'.'+ext}};
   bytes.set(key,data);
  }
 }
 let inFlight=0,peak=0;
 const requested=[],bundle={manifest,async file(key){
  requested.push(key);peak=Math.max(peak,++inFlight);
  await new Promise(resolve=>setImmediate(resolve));
  inFlight--;return bytes.get(key);
 }};
 const banks=await api.loadOddballzEggBrainTables(bundle,common);
 assert.deepEqual([...banks.keys()],codes);assert.deepEqual(requested,[...bytes.keys()]);assert.equal(peak,4);
 for(const [index,code] of codes.entries()){
  const bank=banks.get(code);
  assert.notEqual(bank.SDB.events,bank.RDB.events);
  for(const [type,,response,priority] of editions){
   const parsed=bank[type],groups=new DataView(parsed.groups.buffer);
   assert.deepEqual([0,2,4,6,8].map(offset=>groups.getInt16(offset,true)),[response,75,40,7,-1]);
   assert.deepEqual(parsed.groups.subarray(24),common.groups.subarray(24));
   assert.deepEqual(parsed.events.subarray(0,20),common.events.subarray(0,20));
   let draws=0;
   const brain=createOddballzBrain(parsed,{next(){draws++;return 0;}});
   assert.deepEqual(brain.chooseEvent(40).slice(0,6),[0,40,response,7,18+index,priority]);
   assert.equal(draws,2);
  }
 }
 assert.equal(hash(Buffer.concat([common.events,common.responses,common.groups])),commonHash);
});

const stock=new URL('../../resources/oddballz/',import.meta.url);
test('the thirteen installed egg Brain banks overlay indexed event/response rows and sequential groups before learning',async t=>{
 if(!existsSync(new URL('index.json',stock))){t.skip('Installed Oddballz Brain tables unavailable');return;}
 const read=path=>readFileSync(new URL(path,stock));
 const seed=read('program/native/brain-defaults.bin');
 const defaults={events:seed.subarray(0,3960),responses:seed.subarray(3960,4676),groups:seed.subarray(4676)},seedHash=hash(seed);
 const manifest={eggs:[],hatchable:[],files:{}},bytes=new Map();
 const installed=JSON.parse(read('index.json')).creatures;
 assert.equal(installed.length,13);
 for(const {code,egg} of installed){
  const folder=egg.split('/').at(-1);
  manifest.eggs.push({code,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'});
  const brainTables={};manifest.hatchable.push({code,brainTables});
  for(const [type,owner] of [['SDB','odd'],['RDB','odx']]){
   const ext=type.toLowerCase(),module='eggs/'+folder+'/'+owner,path='text/'+code+'.'+ext;
   const original=JSON.parse(read(module+'/module.json')).entries.find(row=>row.type===type&&row.name===code);
   const key=brainTables[type]='brain/eggs/'+code+'/'+ext;
   manifest.files[key]={size:original.size,resource:{size:original.size,sha256:original.sha256},source:{type,name:code,module,path}};
   bytes.set(key,read(module+'/'+path));
  }
 }
 let inFlight=0,peak=0;const requested=[];
 const bundle={manifest,async file(key){
  requested.push(key);peak=Math.max(peak,++inFlight);
  await new Promise(resolve=>setImmediate(resolve));
  inFlight--;return bytes.get(key);
 }};
 const banks=await api.loadOddballzEggBrainTables(bundle,defaults);
 assert.equal(banks.size,13);assert.equal(requested.length,26);
 assert.equal(peak,4,'two eggs can fetch both editions while later eggs wait');
 assert.deepEqual([...banks.keys()],installed.map(egg=>egg.code));
 for(const [code,editions] of banks){
  for(const type of ['SDB','RDB']){
   assert.ok(editions[type]&&editions[type]!==defaults,code+' must parse its original '+type);
  }
 }
 const words=(table,row,count)=>Array.from({length:count},(_,i)=>new DataView(table.buffer,table.byteOffset).getInt16((row*count+i)*2,true));
 for(const edition of ['SDB','RDB']){
  const je=banks.get('JE')[edition];
  assert.deepEqual(words(je.events,117,10),[80,250,50,100,251,50,100,-1,0,100]);
  assert.deepEqual(words(je.groups,0,12),[248,75,53,6,-1,-1,-1,-1,-1,-1,-1,-1]);
  assert.deepEqual(words(je.groups,11,12),words(defaults.groups,11,12));
 }
 assert.deepEqual(words(banks.get('WA').RDB.responses,164,2),[20,192]);
 assert.deepEqual(words(banks.get('WA').RDB.responses,122,2),[100,182]);
 assert.equal(hash(seed),seedHash);
 assert.equal(banks.get('JE').SDB.events===banks.get('JE').RDB.events,false);
 const key='brain/eggs/JE/rdb',rdb=bytes.get(key),short=rdb.subarray(0,rdb.indexOf('DTB Section 3:'));
 assert.equal(readOddballzSpeciesBrain(short,defaults),null);
 bytes.set(key,short);manifest.files[key].size=short.length;manifest.files[key].resource={size:short.length,sha256:hash(short)};
 const damaged=(await api.loadOddballzEggBrainTables(bundle,defaults)).get('JE');
 assert.equal(damaged.RDB,defaults);assert.deepEqual(words(damaged.SDB.events,117,10),[80,250,50,100,251,50,100,-1,0,100]);
 manifest.files[key].source.module='eggs/JESTER/odd';
 await assert.rejects(api.loadOddballzEggBrainTables(bundle,defaults),/resource source/);
 assert.equal((await api.loadOddballzEggBrainTables({manifest:{hatchable:[{code:'JE'}]}})).size,0);
});
