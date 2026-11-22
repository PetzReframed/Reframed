// The rest of a creature's voice. The bundle names a few of each egg's sounds as single items, read while the playpen
// loads; every other sound its list names is in one item an egg (cat-waves/<CODE>/voice) and one for the shared
// libraries (cat-waves/common), read in the background when the egg is taken out (tools/oddballz/assets/bundle.py
// _voice_item, web/oddballz/bundle.js loadOddballzVoice, shelf-sound.js loadEggVoice).
// - The first tests make a small bundle here and need nothing else.
// - "every row": needs the asset tree (resources/oddballz) and a bundle built from it (ODDBALLZ_TEST_SOUND_BUNDLE,
//   or build/resources/oddballz/bundle); skipped without either. Every row of every hatchable egg's list is asked
//   of the page's own sound code; what plays must be the file the tree holds under that base name, or nothing
//   when no module holds one.
// - "the same play": needs the bundle. One pointer trace (Walret taken out, hatched, 1,500 more updates) with the
//   voice never there and with it there from the start: the same states and random numbers, more sounds started.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {packBrowserSound} from '../../web/shared/browser-sound-flac.js';
import {openOddballzBundle,loadOddballzVoice,ODDBALLZ_BUNDLE_ROUTE} from '../../web/oddballz/bundle.js';
import {loadOddballzShelfWaves,createOddballzShelfSound} from '../../web/oddballz/shelf-sound.js';
import {createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const text=words=>new TextEncoder().encode(words);
// An 8-bit PCM WAV file of one channel, as every Oddballz sound is.
function wav(length,step){
 const data=new Uint8Array(44+length),view=new DataView(data.buffer);
 data.set(text('RIFF'),0);view.setUint32(4,36+length,true);data.set(text('WAVEfmt '),8);view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,22050,true);view.setUint32(28,22050,true);
 view.setUint16(32,1,true);view.setUint16(34,8,true);data.set(text('data'),36);view.setUint32(40,length,true);
 for(let i=0;i<length;i++)data[44+i]=128+Math.round(100*Math.sin(i/step));
 return data;
}
const sounds={eggg:wav(900,7),curious:wav(4000,11),huh:wav(700,13),doing:wav(3000,17),bonk:wav(600,19),pig:wav(500,23),camouflage:wav(400,29),funnel:wav(300,31)};

// A voice item as bundle.py _voice_item writes it. rows: {name, module, wave, packed}. change edits the list.
function voiceItem(rows,change=list=>list){
 const bodies=rows.map(row=>{
  if(!row.packed)return row.wave;
  const packed=packBrowserSound(row.wave);
  assert.ok(packed,'the test sound packs');
  return packed;
 });
 const list=change(rows.map((row,i)=>({name:row.name,module:row.module,size:bodies[i].length,packed:Boolean(row.packed),wave:{size:row.wave.length,sha256:sha(row.wave)}})));
 const head=text(JSON.stringify({waves:list})),item=new Uint8Array(4+head.length+bodies.reduce((total,body)=>total+body.length,0));
 new DataView(item.buffer).setUint32(0,head.length,true);item.set(head,4);
 let at=4+head.length;
 for(const body of bodies){item.set(body,at);at+=body.length;}
 return item;
}
const ownRows=[{name:'WA_CURI1',module:'eggs/WALRET/odd',wave:sounds.curious,packed:true},{name:'WA_HUHH1',module:'eggs/WALRET/odx',wave:sounds.huh}];
const commonRows=[{name:'DOING',module:'sounds/retail',wave:sounds.doing,packed:true},{name:'PIG1',module:'common/retail',wave:sounds.pig}];
// Walret's list: ids 0 to 6. 0 is a single item read at the start; 1 and 2 are of its voice (2 in small letters);
// 3 and 6 are of the common voice (6 under the egg's folder); 4 is a shared sound read at the start, named with no
// folder; 5 is in no module.
const table=text(['Sounds root path=.','PTZFILES\\ODD\\WA\\SOUNDS\\WA_EGGG1.WAV','PTZFILES\\ODD\\WA\\SOUNDS\\WA_CURI1.WAV','ptzfiles\\odd\\wa\\sounds\\wa_huhh1.wav',
 'SOUNDS\\DOING.WAV','BONK.WAV','PTZFILES\\ODD\\WA\\SOUNDS\\WA_NONE1.WAV','PTZFILES\\ODD\\WA\\SOUNDS\\PIG1.WAV',''].join('\r\n'));

// A bundle with the shelf's three funnel sounds, Walret's list and start-up sounds, and (voices) its two voices.
function fixture({voices=true,own=voiceItem(ownRows),common=voiceItem(commonRows),ownCount=ownRows.length}={}){
 const manifest={format:'oddballz-bundle-v1',files:{},playpens:[],hatchable:[{code:'WA',name:'Walret',textures:[]}],
  eggs:[{code:'WA',name:'Walret',tray:1,slot:7,sourceModule:'EGGZ/WALRET/WALRET.ODD'}]},blobs=new Map(),asked=[],failing=new Set();
 const put=(key,bytes,more)=>{const digest=sha(bytes);blobs.set(digest+'.bin',bytes);manifest.files[key]={file:digest+'.bin',size:bytes.length,sha256:digest,...more};};
 const resource=(key,bytes,module,type,name,file)=>put(key,bytes,{resource:{size:bytes.length,sha256:sha(bytes)},source:{module,type,name,path:file}});
 const sound=(key,bytes,module)=>{const stem=key.split('/').pop();resource(key,bytes,module,'WAV',stem,'sounds/'+stem+'.wav');};
 const names=Array.from({length:47},()=>'ONE.WAV');
 names[0x26]='EC_CLOS1.WAV';names[0x2b]='EC_OPEN1.WAV';names[0x2e]='EC_SUCK1.WAV';
 resource('common/default_sounds',text('Sounds root path=Sounds\r\n'+names.join('\r\n')+'\r\n'),'common/base','TXT','ODDSND','text/ODDSND.txt');
 for(const stem of ['EC_CLOS1','EC_OPEN1','EC_SUCK1'])sound('sounds/'+stem,sounds.funnel,'sounds/base');
 sound('sounds/CAMOFLG1',sounds.camouflage,'sounds/retail');
 sound('sounds/BONK',sounds.bonk,'sounds/retail');
 resource('cat-sounds/WA',table,'eggs/WALRET/odd','TXT','WA_SND','text/WA_SND.txt');
 sound('cat-waves/WA/WA_EGGG1',sounds.eggg,'eggs/WALRET/odd');
 if(voices){
  put('cat-waves/WA/voice',own,{voice:{waves:ownCount,size:1}});
  put('cat-waves/common',common,{voice:{waves:commonRows.length,size:1}});
 }
 const fetch=async url=>{
  if(url.endsWith('/manifest.json'))return new Response(JSON.stringify(manifest));
  const name=url.split('/').pop();
  asked.push(name);
  return blobs.has(name)&&!failing.has(name)?new Response(blobs.get(name)):new Response(null,{status:404});
 };
 const fetched=key=>asked.filter(name=>name===manifest.files[key].file).length;
 return {manifest,asked,failing,fetched,open:()=>openOddballzBundle({fetch,unpack(){assert.fail('a sound is no picture');}})};
}
// The page's sound code on a running output without mixing services (the Wave branch of 1018:1580), which is given
// each file whole: heard lists the SHA-256 of what it was told to play. ask(id) admits one row of the list given.
function player(resources){
 const heard=[],random={draws:0,next(){this.draws++;return 42;}};
 let ticks=1000;
 const shelfSound=createOddballzShelfSound(resources,{running:true,playWave(bytes){if(bytes)heard.push(sha(bytes));return 1;}},random,()=>ticks);
 const shell=shelfSound.bindShell({active:true}),context=shelfSound.soundContext;
 const owner=createOddballzSoundOwner(context.shared,{...context,random});
 return {heard,random,shelfSound,owner,list(bytes){owner.setup(bytes,'');},
  ask(id){
   const d=owner.requestDefaults;
   ticks+=60000;
   return owner.admit({loop:d.field3a,pan:d.field3c,pitch:d.field40,volume:d.field44,id,filenameFlag:0},shell);
  }};
}
const all=[0,1,2,3,4,5,6];

test('a voice item gives each WAV file byte for byte, packed or not',async()=>{
 const f=fixture(),bundle=await f.open();
 const own=await loadOddballzVoice(bundle,'cat-waves/WA/voice');
 assert.deepEqual([...own.keys()],['WA_CURI1','WA_HUHH1']);
 assert.equal(own.get('WA_CURI1').module,'eggs/WALRET/odd');
 assert.equal(Buffer.compare(own.get('WA_CURI1').bytes,sounds.curious),0);
 assert.equal(Buffer.compare(own.get('WA_HUHH1').bytes,sounds.huh),0);
 assert.equal(f.fetched('cat-waves/WA/voice'),1,'one request for the whole voice');
 await assert.rejects(()=>loadOddballzVoice(bundle,'cat-waves/WA/WA_EGGG1'),/has no voice/);
 await assert.rejects(()=>loadOddballzVoice(bundle,'cat-waves/HK/voice'),/has no voice/);
});

test('a damaged voice item is refused whole',async t=>{
 const other={size:sounds.pig.length,sha256:sha(sounds.pig)};
 const cases={
  'another sound than the record names':voiceItem(ownRows,list=>[{...list[0],wave:other},list[1]]),
  'a plain file named as a package':voiceItem(ownRows,list=>[list[0],{...list[1],packed:true}]),
  'a package named as a plain file':voiceItem(ownRows,list=>[{...list[0],packed:false},list[1]]),
  'a size past the end':voiceItem(ownRows,list=>[list[0],{...list[1],size:list[1].size+1}]),
  'bytes after the last sound':voiceItem(ownRows,list=>[list[0],{...list[1],size:list[1].size-1}]),
  'one name twice':voiceItem([ownRows[0],{...ownRows[1],name:'WA_CURI1'}]),
  'a name that is no sound name':voiceItem([ownRows[0],{...ownRows[1],name:'../x'}]),
  'a list that is not JSON':(()=>{const item=voiceItem(ownRows);item[5]=0xff;return item;})(),
  'a list longer than the item':(()=>{const item=voiceItem(ownRows);new DataView(item.buffer).setUint32(0,item.length,true);return item;})(),
 };
 for(const [name,own] of Object.entries(cases)){
  await t.test(name,async()=>{
   const bundle=await fixture({own}).open();
   await assert.rejects(()=>loadOddballzVoice(bundle,'cat-waves/WA/voice'),/voice/);
  });
 }
 await t.test('another count than the manifest names',async()=>{
  const bundle=await fixture({ownCount:3}).open();
  await assert.rejects(()=>loadOddballzVoice(bundle,'cat-waves/WA/voice'),/not valid/);
 });
});

test('the playpen loads without the voices; an egg\'s voice comes on request and is then served with its start-up sounds',async()=>{
 const f=fixture(),bundle=await f.open(),resources=await loadOddballzShelfWaves(bundle);
 assert.equal(f.fetched('cat-waves/WA/voice')+f.fetched('cat-waves/common'),0,'the start reads no voice');
 const p=player(resources);
 p.shelfSound.selectEgg('WA');p.list(table);
 // Before the voice has come: only the sound read at the start is heard; every request is still admitted.
 assert.deepEqual(all.map(id=>p.ask(id)),[0,0,0,0,0,0,0]);
 assert.deepEqual(p.heard,[sha(sounds.eggg)]);
 const words=()=>[p.owner.primaryId,p.owner.secondaryId,p.owner.count,p.random.draws];
 const before=words();
 assert.equal(await p.shelfSound.loadEggVoice('WA'),true);
 assert.deepEqual([f.fetched('cat-waves/WA/voice'),f.fetched('cat-waves/common')],[1,1]);
 p.heard.length=0;
 assert.deepEqual(all.map(id=>p.ask(id)),[0,0,0,0,0,0,0]);
 assert.deepEqual(p.heard,[sounds.eggg,sounds.curious,sounds.huh,sounds.doing,sounds.bonk,sounds.pig].map(sha),'every row whose file the bundle holds, by the row\'s own path');
 assert.deepEqual(words(),before,'the owner\'s words and the random numbers drawn are the same with the voice as without');
 assert.equal(p.random.draws,0,'admission draws no random number');
 // Another egg selected: none of Walret's files is served; selected again: all of them, with nothing read again.
 p.heard.length=0;p.shelfSound.selectEgg('HK');p.ask(1);p.ask(0);
 assert.deepEqual(p.heard,[]);
 p.shelfSound.selectEgg('WA');p.ask(1);
 assert.deepEqual(p.heard,[sha(sounds.curious)]);
 // A second request, and another playpen made from the same loaded sounds, read nothing again.
 const count=f.asked.length;
 assert.equal(await p.shelfSound.loadEggVoice('WA'),true);
 const q=player(resources);
 assert.equal(await q.shelfSound.loadEggVoice('WA'),true);
 q.shelfSound.selectEgg('WA');q.list(table);q.ask(2);
 assert.deepEqual(q.heard,[sha(sounds.huh)]);
 assert.equal(f.asked.length,count);
});

test('a bundle written before has no voice: the request answers false and reads nothing',async()=>{
 const f=fixture({voices:false}),bundle=await f.open(),resources=await loadOddballzShelfWaves(bundle);
 assert.equal(resources.loadEggVoice,undefined);
 const p=player(resources),count=f.asked.length;
 assert.equal(await p.shelfSound.loadEggVoice('WA'),false);
 p.shelfSound.selectEgg('WA');p.list(table);all.forEach(id=>p.ask(id));
 assert.deepEqual(p.heard,[sha(sounds.eggg)]);
 assert.equal(f.asked.length,count);
});

test('a voice that cannot be read leaves the creature its start-up sounds, and the next request reads it again',async t=>{
 const warned=t.mock.method(console,'warn',()=>{});
 const f=fixture(),bundle=await f.open(),resources=await loadOddballzShelfWaves(bundle),p=player(resources);
 p.shelfSound.selectEgg('WA');p.list(table);
 f.failing.add(f.manifest.files['cat-waves/WA/voice'].file);
 assert.equal(await p.shelfSound.loadEggVoice('WA'),false);
 assert.equal(warned.mock.callCount(),1);
 all.forEach(id=>p.ask(id));
 assert.deepEqual(p.heard,[sha(sounds.eggg)]);
 f.failing.clear();p.heard.length=0;
 assert.equal(await p.shelfSound.loadEggVoice('WA'),true);
 all.forEach(id=>p.ask(id));
 assert.equal(p.heard.length,6);
 // A sound of the egg's voice from a module that is not the egg's is refused, and nothing of that voice is served.
 const strange=fixture({own:voiceItem([ownRows[0],{...ownRows[1],module:'eggs/HONKER/odd'}])});
 const r=player(await loadOddballzShelfWaves(await strange.open()));
 r.shelfSound.selectEgg('WA');r.list(table);
 assert.equal(await r.shelfSound.loadEggVoice('WA'),false);
 all.forEach(id=>r.ask(id));
 assert.deepEqual(r.heard,[sha(sounds.eggg)]);
});

const tree=path.join(root,'resources/oddballz');
const bundleDir=process.env.ODDBALLZ_TEST_SOUND_BUNDLE||path.join(root,'build/resources/oddballz/bundle');
const noBundle=!fs.existsSync(path.join(bundleDir,'manifest.json'))&&'no Oddballz bundle (python -m tools.oddballz.assets bundle --include-food)';
const noTree=!fs.existsSync(path.join(tree,'index.json'))&&'resources/oddballz is not in this checkout';
const diskFetch=async url=>{
 const bytes=fs.readFileSync(path.join(bundleDir,url.slice(ODDBALLZ_BUNDLE_ROUTE.length)));
 return {ok:true,status:200,json:async()=>JSON.parse(bytes.toString('utf8')),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)};
};

test('every row of every hatchable egg\'s list plays the file the tree holds under its base name, or nothing',{skip:noTree||noBundle,timeout:600000},async t=>{
 // The sounds read at the start lie in packets beside pictures (bundle.py _pack), and a packet is rebuilt whole: the
 // keeper is asked for its pictures. It is never handed a sound: every package it gets is a picture's ('PZJX').
 const {createBrowserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js'),keeper=createBrowserPictureKeeper({Worker:null});
 t.after(()=>keeper.close?.());
 const bundle=await openOddballzBundle({fetch:diskFetch,unpack(packed){
  assert.equal(Buffer.from(packed.subarray(0,4)).toString('latin1'),'PZJX','a sound is no picture');
  return keeper.unpack(packed);
 }});
 const resources=await loadOddballzShelfWaves(bundle);
 if(!resources?.loadEggVoice){t.skip('this bundle has no voices (written before, or without --include-food)');return;}
 const index=JSON.parse(fs.readFileSync(path.join(tree,'index.json'),'utf8'));
 // The tree's own record: the SHA-256 of each module's WAV resources by name, read without the bundle writer.
 const modules=new Map();
 const waves=module=>{
  if(!modules.has(module)){
   const file=path.join(tree,module,'module.json'),found=new Map();
   if(fs.existsSync(file))for(const row of JSON.parse(fs.readFileSync(file,'utf8')).entries){
    if(row.type==='WAV'&&fs.existsSync(path.join(tree,module,row.file)))found.set(String(row.name).toUpperCase(),row);
   }
   modules.set(module,found);
  }
  return modules.get(module);
 };
 const hatchable=bundle.manifest.hatchable.map(row=>row.code);
 assert.ok(hatchable.length>=7,'the retail eggs hatch');
 const totals={rows:0,held:0,voice:0,bytes:0};
 for(const code of hatchable){
  const egg=index.creatures.find(row=>row.code===code),voice=bundle.manifest.files['cat-waves/'+code+'/voice'];
  assert.ok(egg&&voice?.voice?.waves>0,code+' has a voice item');
  totals.voice+=voice.voice.waves;totals.bytes+=voice.voice.size;
  const list=new Uint8Array(fs.readFileSync(path.join(tree,egg.egg,'odd/text',code+'_SND.txt')));
  const p=player(resources);
  assert.equal(await p.shelfSound.loadEggVoice(code),true,code);
  p.shelfSound.selectEgg(code);p.list(list);
  const missing=[],wrong=[],extra=[];
  for(let id=0;id<p.owner.nameCount;id++){
   const name=p.owner.table.names[id],stem=name.split('\\').pop().replace(/\.wav$/i,'').toUpperCase();
   const row=[egg.egg+'/odx',egg.egg+'/odd','sounds/retail','sounds/base','common/retail'].map(module=>waves(module).get(stem)).find(Boolean);
   p.heard.length=0;
   assert.equal(p.ask(id),0);
   totals.rows++;
   if(row){
    totals.held++;
    if(!p.heard.length)missing.push(id+' '+name);
    else if(p.heard[0]!==row.sha256)wrong.push(id+' '+name);
   }else if(p.heard.length)extra.push(id+' '+name);
  }
  assert.deepEqual({missing,wrong,extra},{missing:[],wrong:[],extra:[]},code+': rows the tree holds a file for that the page does not play, plays another file for, or plays with no file in the tree');
  assert.equal(p.random.draws,0);
 }
 const common=bundle.manifest.files['cat-waves/common']?.voice;
 t.diagnostic(`${hatchable.length} eggs, ${totals.rows} rows, ${totals.held} with a file in the tree, all played; voices: ${totals.voice} sounds, ${totals.bytes} bytes of WAV in ${hatchable.length} items; common voice: ${common?.waves??0} sounds, ${common?.size??0} bytes of WAV`);
});

test('the same play with the voice as without it, and more of it heard',{skip:noBundle,timeout:600000},async t=>{
 const {loadOddballzPlaypen,loadOddballzHatching}=await import('../../web/oddballz/bundle.js');
 const {createOddballzPlaypen}=await import('../../web/oddballz/playpen.js'),{oddballzCrateRects}=await import('../../web/oddballz/egg.js');
 const {createBrowserPictureKeeper}=await import('../../web/shared/browser-picture-keep.js'),keeper=createBrowserPictureKeeper({Worker:null});
 let now=0;
 Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
 try{
  const bundle=await openOddballzBundle({fetch:diskFetch,unpack:packed=>keeper.unpack(packed)}),resources=await loadOddballzShelfWaves(bundle);
  if(!resources?.loadEggVoice){t.skip('this bundle has no voices');return;}
  // A mixer whose samples end before each update, so that the most requests are started.
  async function run(withVoice){
   now=1000;
   const playing=new Map();
   let started=0,sound=null;
   const output={running:true,playWave:()=>1,samplesPlaying:()=>playing.size,
    stopAllSamples(){for(const [handle,done] of [...playing]){playing.delete(handle);done();}},
    startSample(sample,done){let handle=0;while(playing.has(handle))handle++;playing.set(handle,done);started++;return handle;}};
   const scene=await loadOddballzPlaypen(bundle);Object.assign(scene,await loadOddballzHatching(bundle,scene));
   scene.createShelfSound=random=>sound=createOddballzShelfSound(withVoice?resources:{...resources,loadEggVoice:undefined},output,random,()=>now>>>0);
   const playpen=createOddballzPlaypen(scene,{width:1280,height:757},{readLocalTime:()=>new Date(Date.UTC(2026,10,18,12,5))});
   assert.ok(sound,'the playpen made its shelf sound');
   // With the voice: it has come before the first update. Without: the request answers false and nothing is read.
   assert.equal(await sound.loadEggVoice('WA'),withVoice);
   const w=playpen.world,p=playpen.pointer,rows=[];
   const step=()=>{
    output.stopAllSamples();now+=30;playpen.update();
    const r=w.cat.being?.rect;
    rows.push([w.updates,w.cat.gs.state,w.cat.sm.state,w.cat.shown,r?[r.left,r.top,r.right,r.bottom].join(','):'',w.cat.being?.state[0]??-1,playpen.cursor,w.random.state].join(' '));
   };
   const slot=oddballzCrateRects(w.crate,w.place).slots[6],x=(slot.left+slot.right)>>1,y=(slot.top+slot.bottom)>>1;
   p.moveTo(x,y);step();step();p.leftDown();step();
   assert.equal(w.egg.code,'WA');
   for(let i=1;i<=20;i++){p.moveTo(x-25*i,y-8*i);step();}
   p.leftUp();step();
   let hatched=false;
   for(let i=0;i<6000&&!hatched;i++){step();hatched=w.cat.gs.state!==0x1c;}
   assert.ok(hatched,'Walret hatched');
   for(let i=0;i<1500;i++)step();
   return {rows,started};
  }
  const without=await run(false),voiced=await run(true),at=voiced.rows.findIndex((row,i)=>row!==without.rows[i]);
  assert.equal(voiced.rows.length,without.rows.length);
  assert.equal(at,-1,at<0?'':`first differs at row ${at} (update, global, local, shown, rectangle, frame, cursor, random): ${voiced.rows[at]} against ${without.rows[at]}`);
  assert.ok(voiced.started>without.started,`more sounds are started with the voice (${voiced.started}) than without it (${without.started})`);
  t.diagnostic(`${without.rows.length} updates; sounds started without the voice ${without.started}, with it ${voiced.started}`);
 }finally{delete performance.now;keeper.close?.();}
});
