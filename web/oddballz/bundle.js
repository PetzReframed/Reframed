// The Oddballz bundle (port addition; tools/oddballz/assets/bundle.py writes it, the server sends it only with the game
// chooser on): manifest.json names every item and its content-addressed file, <SHA-256>.bin. Each file is checked
// against its size and SHA-256 when it arrives. A picture (a filmstrip's sheet, a playpen background) arrives as a
// JPEG XL package and is rebuilt in memory, exactly, by the project's picture keeper (browser-picture-keep.js); a
// filmstrip's FLM frames are then cut out of its sheet and checked against the size and SHA-256 the asset tree records
// for them. A PCM sound arrives as a sound package (browser-sound-flac.js) where that is smaller: its row has "sound",
// the size and SHA-256 of the WAV file, which is rebuilt here, on the page, when the item is read, and checked before
// any reader sees it; the port's sound code gets the WAV's bytes as before. The sounds the playpen needs at once are
// read while it loads (shelf-sound.js loadOddballzShelfWaves); the rest of a creature's voice is one item, a voice
// (loadOddballzVoice), read in the background when its egg is taken out. An item without "sound" is the file itself (a
// bundle written before, a sound whose package was not smaller). Nothing rebuilt is stored.
// The many small items every start reads travel together, in Petz 5's packet form (../shared/browser-packet-form.js,
// 'PZJF'; bundle.py _pack): manifest.packets names a few files, {file, size, sha256, bytes}, one for each egg and one
// for the shared start set. A packet is a byte file, the items one after another as the page reads them (the bitmap,
// the WAV file, the resource), its pictures and PCM sounds as packages; "bytes" is that byte file's size (absent: the
// file is the byte file itself). A packed item's row has "packet" and "offset" and no "file"; its size and SHA-256
// are of the bytes it gives. The packet is asked for once, checked, rebuilt by the shared module and kept in memory
// while the bundle lives; each item read is cut out of it and checked against its own row.
import {browserPictureKeeper,browserPictureKeepSlots} from '../shared/browser-picture-keep.js';
import {rebuildNativeApplicationJxl} from '../shared/browser-packet-form.js';
import {unpackBrowserSound} from '../shared/browser-sound-flac.js';
import {readOddballzPalette,oddballzColourLookup,readOddballzSheetFilmstrip,readOddballzBitmapFrame} from './art.js';
import {applyOddballzLnzModel,readOddballzLnz,readOddballzLnzModel} from './lnz.js';
import {readOddballzBallzHeader} from './ballz.js';
import {readOddballzTexture,createOddballzPaintPreview} from './texture.js';
import {readOddballzSpeciesBrain} from './brain.js';
import {createOddballzSpanTables,createOddballzRandom,ODDBALLZ_FUZZ_SEED} from './raster.js';
export const ODDBALLZ_BUNDLE_FORMAT='oddballz-bundle-v1',ODDBALLZ_BUNDLE_ROUTE='/api/oddballz/bundle/';
const HASH=/^[a-f0-9]{64}$/,MOST=16*1024*1024;
const MODULE=/^[A-Za-z0-9_]+(?:\/[A-Za-z0-9_]+)*\.[Oo][Dd][Dd]$/,LITTLE=/^[A-Za-z0-9_]+\.[Ll][Nn][Zz]$/;
const littleOne=h=>h.littleOne!==null&&typeof h.littleOne==='object'&&typeof h.littleOne.name==='string'&&LITTLE.test(h.littleOne.name)&&h.littleOne.file===`creatures/${h.code}/little_one`;
function validTextureOverrides(h){
 const overrides=h.textureOverrides;
 return overrides===undefined||(overrides!==null&&typeof overrides==='object'&&!Array.isArray(overrides)&&
  Object.entries(overrides).every(([stem,key])=>h.textures.includes(stem)&&key===`creatures/${h.code}/textures/${stem}`));
}
function validAnimationOverrides(h){
 const a=h.animationOverrides;
 return a===undefined||(a?.header===`creatures/${h.code}/header`&&a.clips!==null&&typeof a.clips==='object'&&!Array.isArray(a.clips)&&
  Object.entries(a.clips).every(([id,key])=>/^(0|[1-9]\d{0,3})$/.test(id)&&Number(id)<1200&&key===`creatures/${h.code}/animations/${id}`));
}
const sum=async bytes=>[...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
const sized=value=>value!==null&&typeof value==='object'&&Number.isInteger(value.size)&&value.size>0&&value.size<=MOST&&typeof value.sha256==='string'&&HASH.test(value.sha256);
//1120:0063's fixed raw tables, imported from recognized WAD data (NE60).
//No original table values are synthesized here, and old bundles omit this.
function brainRecord(manifest){
 if(manifest.brain===undefined)return null;
 const row=manifest.files?.['brain/defaults'],source=row?.source,tables=row?.tables;
 const fail=()=>{throw Error('The native brain packet metadata is not valid.');};
 if(manifest.brain?.file!=='brain/defaults'||!sized(row)||row.size!==5276||row.file!==row.sha256+'.bin'
  ||!sized(source)||source.module!=='program'||source.install!=='ODDBALLZ.WAD'||source.path!=='native/brain-defaults.bin'
  ||source.segment!==60||source.selector!==0x11d8||source.offset!==0x2d56||!Number.isInteger(source.fileOffset)
  ||source.fileOffset<=0x2d56||(source.fileOffset-0x2d56)%512!==0||source.fileOffset+5276>source.size)fail();
 if(!tables||typeof tables!=='object'||Object.keys(tables).length!==3)fail();
 for(const [name,offset,rows,stride]of [['events',0,198,20],['responses',3960,179,4],['groups',4676,25,24]]){
  const part=tables[name];if(!part||part.offset!==offset||part.rows!==rows||part.stride!==stride)fail();
 }
 return row;
}
export function checkOddballzManifest(manifest){
 const fail=()=>{throw Error('The Oddballz bundle manifest is not valid.');};
 if(manifest?.format!==ODDBALLZ_BUNDLE_FORMAT||manifest.files===null||typeof manifest.files!=='object'||Array.isArray(manifest.files)||!Array.isArray(manifest.eggs)||!Array.isArray(manifest.playpens))fail();
 const NAME=/^[A-Za-z0-9_]+(?:[/.-][A-Za-z0-9_]+)*$/,packets=manifest.packets??{};
 if(packets===null||typeof packets!=='object'||Array.isArray(packets))fail();
 for(const [name,row] of Object.entries(packets))if(!NAME.test(name)||!sized(row)||row.file!==row.sha256+'.bin'||row.bytes!==undefined&&!(Number.isInteger(row.bytes)&&row.bytes>0&&row.bytes<=MOST))fail();
 for(const [name,row] of Object.entries(manifest.files)){
  if(!NAME.test(name)||!sized(row))fail();
  if(row.packet===undefined){if(row.file!==row.sha256+'.bin')fail();}
  else{
   const packet=typeof row.packet==='string'&&Object.hasOwn(packets,row.packet)?packets[row.packet]:fail();
   if(row.file!==undefined||row.sound!==undefined||row.voice!==undefined||!Number.isInteger(row.offset)||row.offset<0||row.offset+row.size>(packet.bytes??packet.size))fail();
  }
  if(row.picture!==undefined&&!sized(row.picture)||row.frames!==undefined&&!(sized(row.frames)&&row.picture)||row.sound!==undefined&&!(sized(row.sound)&&!row.picture)
   ||row.resource!==undefined&&!(sized(row.resource)&&row.resource.size<=(row.sound??row).size))fail();
  if(row.parts!==undefined&&!(Array.isArray(row.parts)&&row.parts.length>0&&row.parts.length<=1200&&row.parts.every(sized)&&row.parts.reduce((total,part)=>total+part.size,0)===row.size))fail();
 }
 for(const egg of manifest.eggs)if(typeof egg?.code!=='string'||!/^[A-Z0-9]{1,8}$/.test(egg.code)||typeof egg.name!=='string'||!Number.isInteger(egg.tray)||!Number.isInteger(egg.slot)||egg.tray<1||egg.slot<1||egg.slot>12
  ||egg.sourceModule!==undefined&&!(typeof egg.sourceModule==='string'&&MODULE.test(egg.sourceModule)))fail();
 if(manifest.playpens.some(name=>typeof name!=='string'||!/^[A-Z0-9_]{1,8}$/.test(name)))fail();
 const c=manifest.creature,stems=list=>Array.isArray(list)&&list.every(stem=>typeof stem==='string'&&/^[A-Z0-9_]{1,8}$/.test(stem));
 if(c!==undefined&&(c===null||typeof c!=='object'||typeof c.code!=='string'||!/^[A-Z0-9]{1,8}$/.test(c.code)||typeof c.name!=='string'||!Number.isInteger(c.animation)||c.animation<0||!Number.isInteger(c.frame)||c.frame<0
  ||!stems(c.textures)))fail();
 if(manifest.hatchable!==undefined&&!(Array.isArray(manifest.hatchable)&&manifest.hatchable.every(h=>typeof h?.code==='string'&&/^[A-Z0-9]{1,8}$/.test(h.code)&&typeof h.name==='string'&&stems(h.textures)&&validTextureOverrides(h)&&validAnimationOverrides(h)&&(h.littleOne===undefined||littleOne(h)))))fail();
 if(manifest.cursors!==undefined){
  const ids=manifest.cursors;
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length||!ids.every(id=>Number.isInteger(id)&&id>=1000&&id<2000)
   ||manifest.files.cursors&&ids.length!==manifest.files.cursors.parts?.length)fail();
 }
 brainRecord(manifest);
 return manifest;
}
//Standalone immutable defaults input. The brain constructor owns its mutable
//working tables; requesting this does not create a brain or consume RNG.
export async function loadOddballzBrainDefaults(bundle){
 const record=brainRecord(bundle.manifest);
 if(!record)throw Error('This Oddballz bundle has no brain defaults.');
 const {bytes,digest}=await readBundleFile(bundle,'brain/defaults');
 if(!(bytes instanceof Uint8Array)||bytes.length!==5276||(digest??await sum(bytes))!==record.sha256)throw Error('The native brain packet is not the file its manifest names.');
 return {events:bytes.slice(0,3960),responses:bytes.slice(3960,4676),groups:bytes.slice(4676,5276)};
}
// Only this module’s verified reader can supply the digest of the returned bytes.
// Injected readers and readers that transform a file must verify the original themselves.
const verifiedFileReaders=new WeakMap();
function readBundleFile(bundle,key){
 const read=verifiedFileReaders.get(bundle.file);
 return read?read(key):Promise.resolve(bundle.file(key)).then(bytes=>({bytes}));
}
const BrowserResponse=globalThis.Response;
const responseArrayBuffer=BrowserResponse?.prototype.arrayBuffer;

// file(name): an item's bytes, a picture rebuilt. filmstrip(name): a filmstrip of art.js. A server without the bundle
// answers the manifest 404: the error then has missing: true.
// onProgress({files:{done,count},bytes:{loaded,total}}): the files asked of the server so far and those that have come,
// with their sizes by the manifest, told as each is asked for and as each comes.
// retryWait: the wait before a transfer is asked again (transfer, below), in milliseconds.
export async function openOddballzBundle({fetch=globalThis.fetch,signal,onProgress=null,unpack=(packed,options)=>browserPictureKeeper().unpack(packed,options),retryWait=400}={}){
 const checkLifetime=()=>{if(signal?.aborted)throw signal.reason;};
 checkLifetime();
 const request=signal?{signal}:undefined;
 // One transfer of the bundle: {answer, body} (body: read(answer), of an answer that is ok). A failure that can pass
 // is asked again, twice at most, after retryWait and then twice retryWait: the network (fetch or the body's read
 // rejects with a TypeError) and the statuses 408, 429 and 5xx, as Petz 5's loader does
 // (native-application-loader.js). Any other status is answered as it is, and bytes that are not the manifest's
 // (checked) are never asked for again. The error of a transfer that kept failing says what failed and why.
 async function transfer(file,init,what,read){
  for(let attempt=0;;attempt++){
   let failure;
   try{
    const answer=await fetch(ODDBALLZ_BUNDLE_ROUTE+file,init);checkLifetime();
    if(answer.ok)return{answer,body:await read(answer)};
    if(answer.status!==408&&answer.status!==429&&!(answer.status>=500))return{answer};
    failure=Error(`Cannot load ${what} (HTTP ${answer.status}).`);
   }catch(error){
    checkLifetime();if(!(error instanceof TypeError))throw error;
    failure=Error(`Cannot load ${what}: ${error.message}`,{cause:error});
   }
   if(attempt===2)throw failure;
   await new Promise(resolve=>setTimeout(resolve,retryWait*(attempt+1)));checkLifetime();
  }
 }
 const {answer:response,body:listed}=await transfer('manifest.json',{cache:'no-cache',...request},'the Oddballz bundle',answer=>answer.json());
 checkLifetime();
 if(response.status===404)throw Object.assign(Error('This server has no Oddballz bundle.'),{missing:true});
 if(!response.ok)throw Error(`Cannot load the Oddballz bundle (HTTP ${response.status}).`);
 const manifest=checkOddballzManifest(listed);
 checkLifetime();
 const row=name=>manifest.files[name]??(()=>{throw Error(`The Oddballz bundle has no ${name}.`);})();
 async function checked(bytes,record,what,privateBytes=false){
  const digest=bytes instanceof Uint8Array&&bytes.length===record.size?await sum(bytes):null;
  checkLifetime();
  if(digest===null||digest!==record.sha256)throw Error(`The Oddballz bundle's ${what} is not the file its manifest names.`);
  return {bytes,digest:privateBytes?digest:undefined};
 }
 // Keep at most six bodies in transfer, checksum or picture reconstruction at once.
 const waiting=[];
 let available=6;
 const asked={files:0,bytes:0},come={files:0,bytes:0},progressed=()=>onProgress?.({files:{done:come.files,count:asked.files},bytes:{loaded:come.bytes,total:asked.bytes}});
 // Wake queued callers on shutdown even if an active decoder takes time to return.
 signal?.addEventListener('abort',()=>{for(const wake of waiting.splice(0))wake();},{once:true});
 async function readFile(name,item){
  checkLifetime();
  if(available>0)available--;
  else{await new Promise(resolve=>waiting.push(resolve));checkLifetime();}
  try{
   asked.files++;asked.bytes+=item.size;progressed();
   const {answer,body}=await transfer(item.file,request,`${name} of the Oddballz bundle`,async answer=>{
    const readBody=answer.arrayBuffer;
    const privateBytes=typeof BrowserResponse==='function'&&readBody===responseArrayBuffer&&answer instanceof BrowserResponse;
    return{privateBytes,bytes:new Uint8Array(await readBody.call(answer))};
   });
   checkLifetime();if(!answer.ok)throw Error(`Cannot load ${name} of the Oddballz bundle (HTTP ${answer.status}).`);
   const {privateBytes,bytes}=body;
   come.files++;come.bytes+=item.size;progressed();
   checkLifetime();
   const raw=await checked(bytes,item,name,privateBytes);
   if(item.bytes!==undefined){
    // A packet in its form: the byte file its items lie in. Each item is checked when it is cut out (verifiedFile).
    try{return{bytes:await rebuildNativeApplicationJxl(raw.bytes,item.bytes,keeper,request)};}
    catch(error){checkLifetime();if(!error?.reason)throw error;throw Error(`The Oddballz bundle's ${name} does not rebuild its items (${error.reason}).`,{cause:error});}
   }
   if(item.picture){
    const rebuilt=await unpack(raw.bytes,request);checkLifetime();
    return await checked(rebuilt,item.picture,name+' (rebuilt)');
   }
   if(item.sound){
    // The package's own SHA-256 check is left out: the rebuilt file is checked against the manifest's record.
    let rebuilt=null;try{rebuilt=unpackBrowserSound(raw.bytes,{verify:false});}catch(error){if(!error?.reason)throw error;}
    return await checked(rebuilt,item.sound,name+' (rebuilt)',true);
   }
   return raw;
  }finally{
   if(waiting.length)waiting.shift()();
   else available++;
  }
 }
 // Two names can refer to the same stored bytes. Match the expected decoded
 // representation too, so a raw file and a rebuilt picture are checked independently.
 const pendingFiles=new Map();
 // A packet's byte file, asked for by the first read of one of its items; a failed one is forgotten, so that the next
 // read asks again.
 const keeper={unpack:(packed,options)=>unpack(packed,options),slots:browserPictureKeepSlots(globalThis.navigator)},packets=new Map();
 function packetBytes(name){
  let pending=packets.get(name);
  if(!pending){
   pending=readFile(name,manifest.packets[name]).then(read=>read.bytes);
   packets.set(name,pending);
   pending.catch(()=>{if(packets.get(name)===pending)packets.delete(name);});
  }
  return pending;
 }
 async function verifiedFile(name){
  checkLifetime();
  const item=row(name);
  if(item.packet!==undefined){
   const whole=await packetBytes(item.packet);checkLifetime();
   return checked(whole.slice(item.offset,item.offset+item.size),item,name,true);
  }
  const rebuilt=item.picture??item.sound,key=item.file+':'+item.size+(rebuilt?':'+rebuilt.sha256+':'+rebuilt.size:'');
  const existing=pendingFiles.get(key);
  if(existing){const {bytes,digest}=await existing;return {bytes:new Uint8Array(bytes),digest};}
  const pending=readFile(name,item);
  pendingFiles.set(key,pending);
  try{return await pending;}finally{pendingFiles.delete(key);}
 }
 const file=async name=>(await verifiedFile(name)).bytes;
 verifiedFileReaders.set(file,verifiedFile);
 async function filmstrip(name){
  const [flh,sheet]=await Promise.all([file(name+'.flh'),file(name+'.flm')]);
  return readOddballzSheetFilmstrip(flh,sheet,frames=>checked(frames,row(name+'.flm').frames,name+' (frames)'));
 }
 return{manifest,file,filmstrip};
}
function checkResourceSource(record,type,name,path,module='common/base'){
 const s=record.source;
 if(!s||s.module!==module||s.type!==type||s.name!==name||s.path!==path)throw Error(`The resource source is not ${module}/${path} (${type}/${name}).`);
}
export async function namedResource(bundle,key,type,name,path,module='common/base',padded=false){
 const item=bundle.manifest.files[key];
 if(!item)throw Error(`The Oddballz bundle has no resource ${key}.`);
 checkResourceSource(item,type,name,path,module);
 return checkedOriginalResource(bundle,key,padded);
}
async function checkedOriginalResource(bundle,key,padded){
 const item=bundle.manifest.files[key],size=sized(item?.sound)?item.sound.size:item?.size; //what the item gives: a sound's rebuilt file
 if(!sized(item?.resource)||item.resource.size>size)throw Error(`The resource ${key} has no valid original record.`);
 const {bytes,digest}=await readBundleFile(bundle,key);
 const r=item.resource,raw=bytes.subarray(0,r.size);
 const whole=r.size===bytes.length;
 if(bytes.length===size){
  const originalDigest=whole&&digest!==undefined?digest:await sum(raw);
  if(originalDigest===r.sha256&&(whole||!bytes.subarray(r.size).some(Boolean)))return padded?bytes:raw;
 }
 throw Error(`The bundle's ${key} is not the resource its manifest names.`);
}
// A voice (bundle.py _voice_item): many sounds in one item, whose row has "voice". The item is a 32-bit little-endian
// length, that many bytes of JSON ({waves: [{name, module, size, packed, wave: {size, sha256}}]}), then each sound's
// "size" bytes in that order: its sound package (packed) or the WAV file. The whole item is checked against the
// manifest first, so its list is the bundle writer's; each WAV is then checked against its "wave" record.
// Answers Map(name -> {module, bytes: the WAV file}).
export async function loadOddballzVoice(bundle,key){
 const item=bundle.manifest.files[key],count=item?.voice?.waves;
 if(!sized(item)||!Number.isInteger(count)||count<1||count>1200)throw Error(`The Oddballz bundle has no voice ${key}.`);
 const {bytes,digest}=await readBundleFile(bundle,key);
 if(!(bytes instanceof Uint8Array)||bytes.length!==item.size||(digest??await sum(bytes))!==item.sha256)throw Error(`The bundle's ${key} is not the file its manifest names.`);
 const fail=()=>{throw Error(`The voice ${key} is not valid.`);};
 const head=bytes.length<4?fail():new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true);
 if(head>bytes.length-4)fail();
 let rows;
 try{rows=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(4,4+head)))?.waves;}catch{fail();}
 if(!Array.isArray(rows)||rows.length!==count)fail();
 const waves=new Map();
 let at=4+head;
 for(const row of rows){
  if(typeof row?.name!=='string'||!/^[A-Z0-9_]{1,8}$/.test(row.name)||waves.has(row.name)||typeof row.module!=='string'||typeof row.packed!=='boolean'
   ||!Number.isInteger(row.size)||row.size<1||row.size>bytes.length-at||!sized(row.wave))fail();
  const body=bytes.subarray(at,at+row.size);
  at+=row.size;
  let wave=null;
  if(!row.packed)wave=body.slice();
  else try{wave=unpackBrowserSound(body,{verify:false});}catch(error){if(!error?.reason)throw error;}
  // Each digest is awaited, so a long voice never holds the page for more than one sound's unpacking.
  if(!(wave instanceof Uint8Array)||wave.length!==row.wave.size||await sum(wave)!==row.wave.sha256)throw Error(`The voice ${key}'s ${row.name} is not the sound its record names.`);
  waves.set(row.name,{module:row.module,bytes:wave});
 }
 if(at!==bytes.length)fail();
 return waves;
}
// 1120:0854 selects a single extension. Keep the alternatives separate
// until the world selects its tray slot and edition.
export async function loadOddballzEggBrainTables(bundle,defaults){
 const result=new Map(),eggs=(bundle.manifest.hatchable??[]).filter(egg=>egg.brainTables!==undefined);
 async function loadEgg(h){
  if(!h.brainTables||typeof h.brainTables!=='object'||Array.isArray(h.brainTables))throw Error('Invalid egg Brain resources for '+h.code+'.');
  const rows=Object.entries(h.brainTables);
  if(!rows.length)throw Error('Empty egg Brain resources for '+h.code+'.');
  const odd=oddballzEggSoundModule(bundle,h.code);
  for(const [type,key] of rows){
   if(!['SDB','RDB'].includes(type)||key!=='brain/eggs/'+h.code+'/'+type.toLowerCase())throw Error('Invalid egg Brain resource key for '+h.code+'.');
  }
  const editions=await Promise.all(rows.map(async([type,key])=>{
   const module=type==='SDB'?odd:odd.slice(0,-3)+'odx';
   const bytes=await namedResource(bundle,key,type,h.code,'text/'+h.code+'.'+type.toLowerCase(),module);
   const common=await (defaults??=loadOddballzBrainDefaults(bundle));
   // A malformed RDB selects the common rows for its own edition (02ab).
   return [type,readOddballzSpeciesBrain(bytes,common)??common];
  }));
  return [h.code,Object.fromEntries(editions)];
 }
 // Each egg has at most two editions. Limit simultaneous verified reads to four.
 for(let i=0;i<eggs.length;i+=2){
  const pair=await Promise.all(eggs.slice(i,i+2).map(loadEgg));
  for(const [code,banks] of pair)result.set(code,banks);
 }
 return result;
}
// 1118:22bc reads the selected egg's STB separately from program tips.
export async function loadOddballzEggTipTables(bundle){
 const {eggs}=bundle.manifest;
 if(!eggs.some(egg=>Object.hasOwn(bundle.manifest.files,'egg-tips/'+egg.code)))return null;
 return new Map(await Promise.all(eggs.map(async({code,sourceModule})=>{
  const directory=/^EGGZ\/([A-Z0-9_]+)\/[A-Z0-9_]+\.ODD$/i.exec(sourceModule)?.[1];
  if(!directory)throw Error('Missing original egg module for '+code+'.');
  const bytes=await namedResource(bundle,'egg-tips/'+code,'STB',code,'text/'+code+'.stb','eggs/'+directory+'/odd');
  return [code,bytes];
 })));
}

// The supported hatchable parents and their Little one models select
// per-egg [Sounds] files. Hidden startup selects the absent file "sounds".
export function oddballzEggSoundModule(bundle,code){
 const source=bundle.manifest.eggs.find(egg=>egg.code===code)?.sourceModule;
 const directory=/^EGGZ\/([A-Z0-9_]+)\/[A-Z0-9_]+\.ODD$/i.exec(source)?.[1];
 if(!directory)throw Error('Missing original Cat sound module for '+code+'.');
 return 'eggs/'+directory+'/odd';
}
export async function loadOddballzCatSoundTables(bundle){
 const {hatchable,files}=bundle.manifest;
 if(!Object.keys(files).some(key=>key.startsWith('cat-sounds/'))&&!Object.hasOwn(files,'sounds/CAMOFLG1')&&!Object.hasOwn(files,'sounds/DY_DROP2'))return null;
 const codes=new Set(hatchable.map(egg=>egg.code));
 for(const key of Object.keys(files))if(/^cat-sounds\/[A-Z]{2}$/.test(key))codes.add(key.slice(11));
 return new Map(await Promise.all([...codes].map(async code=>{
  const name=code+'_SND',bytes=await namedResource(bundle,'cat-sounds/'+code,'TXT',name,'text/'+name+'.txt',oddballzEggSoundModule(bundle,code));
  const lower=code.toLowerCase();
  return ['\\ptzfiles\\odd\\'+lower+'\\'+lower+'_snd.txt',bytes];
 })));
}

// Program RT_STRING blocks 564..570 hold the static TextTips IDs.
export async function loadOddballzTextTips(bundle){
 return loadProgramStrings(bundle,'tips',Array.from({length:7},(_,i)=>564+i),'TextTips');
}
export async function loadOddballzPopupStrings(bundle){
 if(bundle.manifest.stageContents!==1)return null;
 const popup=await loadProgramStrings(bundle,'popup/strings',[583,588,589],'Popup Help');
 if(!popup)return null;
 const shared=await loadProgramStrings(bundle,'egg-info/strings',[582],'Popup Help');
 if(!shared)throw Error('Missing Popup Help string block 582.');
 const decoder=new TextDecoder('windows-1252'),strings=new Map();
 for(const [id,bytes] of [...shared,...popup]){
  if(id<9300||(id>9313&&id<9401)||id>9418)continue;
  const text=decoder.decode(bytes).split('\0',1)[0];if(text)strings.set(id,text);
 }
 return strings;
}
export function hasOddballzEggInfo(bundle){
 return bundle.manifest.stageContents===1&&bundle.manifest.eggInfo===1;
}
// An advertised, uncollected card may have its own model in the common
// library. Use only that module's textures, even if a collected egg shares a name.
async function advertisedPortrait(bundle,code,scene,signal){
 if(signal?.aborted)return null;
 const root='egg-info/portraits/common/';
 const [lnz,master]=await Promise.all([
  namedResource(bundle,root+code+'/lnz','LNZ',code,'lnz/'+code+'.lnz'),
  checkedOriginalResource(bundle,'creature/master',false)
 ]);
 if(signal?.aborted)return null;
 const model=readOddballzLnzModel(lnz,readOddballzLnzModel(master));
 const slots=[],textures=new Map(),load=textureLoader(bundle,scene.rgb,scene.colours,new Map());
 for(const item of model.textureList){
  if(!item.name){slots.push(null);continue;}
  const stem=item.name.split('\\').pop().replace(/\.bmp$/i,'').toUpperCase();
  if(!/^[A-Z0-9_]{1,8}$/.test(stem))throw Error('Invalid Egg Info texture name for '+code+'.');
  if(!textures.has(stem)){
   const key=root+'textures/'+stem,row=bundle.manifest.files[key];
   if(!row)throw Error('Missing Egg Info texture '+stem+'.');
   checkResourceSource(row,'BMP',stem,'bitmaps/'+stem+'.jxl');
   const decode=await load(key);
   if(signal?.aborted)return null;
   textures.set(stem,decode());
  }
  slots.push(textures.get(stem));
 }
 return {model,textures:slot=>slots[slot]??null};
}
// Dialog 602 reads the installed egg's TAG/INF/DEF or the base library's
// advertised page. None of these records are needed to create the playpen.
export async function loadOddballzEggInfo(bundle){
 if(!hasOddballzEggInfo(bundle))return null;
 const {files,eggs}=bundle.manifest,decoder=new TextDecoder('windows-1252');
 const decode=bytes=>decoder.decode(bytes).split('\0',1)[0];
 const raw=await loadProgramStrings(bundle,'egg-info/strings',[441,442,444,445,447,582],'Egg Info');
 if(!raw)throw Error('Missing Egg Info program strings.');
 const strings=new Map([...raw].map(([id,bytes])=>[id,decode(bytes)]));
 async function text(prefix,code,kind,module){
  return decode(await namedResource(bundle,`egg-info/${prefix}/${code}/${kind}`,kind.toUpperCase(),code,`text/${code}.${kind}`,module));
 }
 async function common(code){
  const [description,defaultNotes]=await Promise.all(['inf','def'].map(kind=>text('common',code,kind,'common/base')));
  return {description,defaultNotes};
 }
 const [welcome,collection]=await Promise.all([common('ODDBALLZ'),common('HOW2CLCT')]);
 // Dialog 602, 11b8:4d36. Older books may already contain the welcome
 // bitmap for Startup Screens but omit the collection illustration.
 for(const [page,id] of [[welcome,2000],[collection,56]]){
  const key=Object.hasOwn(files,'egg-info/art/'+id)?'egg-info/art/'+id:'startup/retail/art/'+id;
  if(Object.hasOwn(files,key))page.picture=()=>programPicture(bundle,key,id);
 }
 const scopes=new Map(eggs.map(egg=>[egg.code,egg])),codes=new Set(scopes.keys());
 for(const key of Object.keys(files)){
  if(!key.startsWith('egg-info/entries/'))continue;
  const match=/^egg-info\/entries\/([A-Z0-9]{1,8})\/(?:tag|inf|def)$/.exec(key);
  if(!match)throw Error('Invalid Egg Info record '+key+'.');
  codes.add(match[1]);
 }
 const entries=[];
 for(const code of codes){
  const egg=scopes.get(code),module=egg?oddballzEggSoundModule(bundle,code):'common/base';
  const get=kind=>text('entries',code,kind,module);
  const maybe=(kind,fallback)=>Object.hasOwn(files,'egg-info/entries/'+code+'/'+kind)?get(kind):fallback;
  const [tag,description,defaultNotes]=await Promise.all([get('tag'),maybe('inf',strings.get(7056)),maybe('def',collection.defaultNotes)]);
  const parts=/^([^\r\n]*)\r?\n\s*(\d+)\s+(\d+)\s*$/.exec(tag);
  if(!parts)throw Error('Invalid Egg Info TAG for '+code+'.');
  const name=parts[1],tray=Number(parts[2]),slot=Number(parts[3]);
  if(!Number.isSafeInteger(tray)||tray<1||slot<1||slot>12||egg&&(egg.tray!==tray||egg.slot!==slot||egg.name!==name))
   throw Error('Egg Info TAG disagrees with its slot for '+code+'.');
  // Slot +40 is the installed directory basename or the advertised TAG stem.
  const portraitStem=egg?module.split('/')[1].toUpperCase():code;
  const entry={code,name,tray,slot,collected:Boolean(egg),description,defaultNotes,portraitStem};
  if(!egg&&Object.hasOwn(files,'egg-info/portraits/common/'+code+'/lnz'))
   entry.loadPortraitSource=(scene,signal)=>advertisedPortrait(bundle,code,scene,signal);
  entries.push(entry);
 }
 entries.sort((a,b)=>a.tray-b.tray||a.slot-b.slot);
 for(let i=1;i<entries.length;i++)if(entries[i-1].tray===entries[i].tray&&entries[i-1].slot===entries[i].slot)throw Error('Duplicate Egg Info tray slot.');
 return {entries,welcome,collection,strings,trayCount:eggs.reduce((highest,egg)=>Math.max(highest,egg.tray),0)+1};
}
const helpKey='help/ODDZHELP.HLP';
// A zero in the text stream marks a formatting instruction, which can change
// the font or hotspot in the middle of a word, or insert a real line break.
function helpDisplayText(data,at,text,table,targets,bitmaps){
 const word=()=>{const wide=data.getUint8(at)&1,value=wide?data.getUint16(at,true):data.getUint8(at);at+=wide?2:1;return value>>>1;};
 const signedWord=()=>{const bias=data.getUint8(at)&1?0x4000:0x40;return word()-bias;};
 const signedLong=()=>{const wide=data.getUint8(at)&1,value=wide?data.getUint32(at,true):data.getUint16(at,true);at+=wide?4:2;return (value>>>1)-(wide?0x40000000:0x4000);};
 signedLong();word();
 const chunks=text.split('\0'),links=[],pictures=[];
 let nextChunk=0,rendered='',jump=null;
 function readCell(){
  at+=4;
  const flags=data.getUint16(at,true);at+=2;
  if(flags&1)signedLong();
  for(let flag=2;flag<=64;flag*=2)if(flags&flag)word();
  if(flags&0x100)at+=3;
  if(flags&0x200){
   const tabs=signedWord();
   for(let i=0;i<tabs;i++)if(word()&0x4000)word();
  }
  while(nextChunk<chunks.length){
   rendered+=chunks[nextChunk++];
   const command=data.getUint8(at++);
   switch(command){
    case 0xff:return;
    case 0x80:at+=2;break; // font
    case 0x81:case 0x82:rendered+='\n';break;
    case 0x83:rendered+='\t';break;
    case 0x86:case 0x87:case 0x88:{
     const kind=data.getUint8(at++),length=signedLong();
     if(kind===0x22)word();
     if(kind===0x22||kind===0x03){
      const bitmap=bitmaps.get(data.getUint16(at+2,true));
      if(length!==4||data.getUint16(at,true)!==0||!bitmap)throw Error('Unknown Oddballz Help illustration reference.');
      pictures.push({offset:rendered.length,align:['inline','left','right'][command-0x86],bitmap});
     }
     at+=length;break;
    }
    case 0x89:
     if(jump&&rendered.length>jump.start)links.push({...jump,end:rendered.length});
     jump=null;break;
    case 0x8b:rendered+='\u00a0';break;
    case 0x8c:rendered+='\u2011';break;
    case 0xc8:case 0xcc:at+=2+data.getUint16(at,true);break; // skip macro bytes
    case 0xe2:case 0xe6:case 0xe3:case 0xe7:{
     const target=targets.get(data.getUint32(at,true));at+=4;
     if(target!==undefined)jump={start:rendered.length,target,kind:command&1?'jump':'popup'};
     break;
    }
    default:throw Error('Unknown Oddballz Help text command '+command);
   }
  }
  throw Error('Incomplete Oddballz Help display record.');
 }
 if(table){
  // Each table in this edition has fixed column widths followed by cell
  // paragraphs. A cell starts with its column, paragraph kind and length.
  const columns=data.getUint8(at);at+=2+4*columns;
  while(data.getInt16(at,true)!==-1){
   at+=3;signedLong();readCell();
   // Image-only cells have no visible text. Their formatting advances the
   // text stream but must not displace links in the following text cell.
   if(!rendered.trim()){
    rendered='';
    for(const picture of pictures)picture.offset=0;
   }
  }
 }else readCell();
 const visible=rendered.replace(/\n+$/,'');
 for(const picture of pictures)picture.offset=Math.min(picture.offset,visible.length);
 return {text:visible,links,pictures};
}

export function hasOddballzHelp(bundle){
 return bundle.manifest.stageContents===1&&Object.hasOwn(bundle.manifest.files,helpKey);
}
export async function loadOddballzHelp(bundle){
 if(!hasOddballzHelp(bundle))return null;
 const row=bundle.manifest.files[helpKey],{bytes,digest}=await readBundleFile(bundle,helpKey);
 // Original retail disk identity. Its uncompressed WinHelp directory references |TOPIC at 1253.
 // The declared 225074-byte HLP container is followed by 72 additional bytes on the disk.
 if(row.source?.disk!=='ODDZHELP.HLP'||bytes.length!==225146||(digest??await sum(bytes))!=='39a2aa23b7b84832613c93751664c23560dc79bfc9a13a3efb1d3470565694e8')
  throw Error('The Help file differs from the original Oddballz disk.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),start=1253+9;
 // Both B+ trees in this verified file have a single leaf page after the
 // 38-byte tree header. The context value is a TOPICOFFSET, not a file offset.
 const decoder=new TextDecoder('windows-1252'),headers=[],targets=new Map();
 function leaf(file){
  const begin=file+9+38;
  return {entries:view.getUint16(begin+2,true),at:begin+8};
 }
 const titles=leaf(128176),contexts=leaf(130271);
 for(let i=0,at=titles.at;i<titles.entries;i++){
  const offset=view.getUint32(at,true),end=bytes.indexOf(0,at+4);
  const title=decoder.decode(bytes.subarray(at+4,end));at=end+1;
  headers.push({offset,title});
 }
 for(let i=0,at=contexts.at;i<contexts.entries;i++,at+=8){
  // A context can point to the first display record on the next block,
  // inside the preceding topic (e.g. Minimize/Maximize Incubator Only).
  const destination=view.getUint32(at+4,true);
  let title='';
  for(const header of headers){
   if(header.offset>destination)break;
   title=header.title;
  }
  if(title)targets.set(view.getUint32(at,true),title);
 }
 // The playpen can start without fetching the optional manual image decoder.
 const {readOddballzHelpPicture}=await import('./help-pictures.js');
 const directory=leaf(view.getUint32(4,true)),bitmaps=new Map();
 for(let i=0,at=directory.at;i<directory.entries;i++){
  const nameEnd=bytes.indexOf(0,at),name=decoder.decode(bytes.subarray(at,nameEnd));
  const offset=view.getUint32(nameEnd+1,true);at=nameEnd+5;
  const match=/^\|bm(\d+)$/.exec(name);
  if(match){
   const size=view.getUint32(offset+4,true),data=bytes.subarray(offset+9,offset+9+size);
   bitmaps.set(Number(match[1]),readOddballzHelpPicture(data,targets));
  }
 }
 const topic=bytes.subarray(start,start+view.getUint32(1253+4,true)),stream=new Uint8Array(topic.length);
 // TOPICPOS addresses 4096-byte pages with a 12-byte header, even when one record crosses a page boundary.
 let end=0;
 for(let block=0;block<topic.length;block+=4096){
  const part=topic.subarray(block+12,block+4096);stream.set(part,end);end+=part.length;
 }
 const records=new DataView(stream.buffer,0,end),topics=[];
 let current=null,position=view.getInt32(start+4,true);
 while(position!==-1){
  const at=(position>>>14)*4084+(position&0x3fff)-12,size=records.getUint32(at,true);
  const body=at+records.getUint32(at+16,true),kind=records.getUint8(at+20);
  const text=decoder.decode(stream.subarray(body,at+size));
  if(kind===2){
   // Header text after the first NUL is a WinHelp macro, never article text.
   const title=text.split('\0',1)[0];
   current=title?{title,paragraphs:[],links:[],pictures:[]}:null;
   if(current)topics.push(current);
  }else if(current&&(kind===0x20||kind===0x23)){
   // Each of the seven tables in this edition has a picture and a single
   // text-bearing cell. Inline topic names share that cell's sentence.
   const paragraph=helpDisplayText(records,at+21,text,kind===0x23,targets,bitmaps);
   if(paragraph.text||paragraph.pictures.length){
    for(const picture of paragraph.pictures)current.pictures.push({...picture,paragraph:current.paragraphs.length});
    for(const link of paragraph.links)current.links.push({...link,paragraph:current.paragraphs.length});
    current.paragraphs.push(paragraph.text);
   }
  }
  position=records.getInt32(at+12,true);
 }
 return topics;
}

const aboutBlocks=Array.from({length:8},(_,i)=>88+i);
const orderKey='startup/retail/order';
export function hasOddballzOrder(bundle){
 return bundle.manifest.stageContents===1&&Object.hasOwn(bundle.manifest.files,orderKey);
}
export async function loadOddballzOrder(bundle){
 if(!hasOddballzOrder(bundle))return null;
 const data=await readOrderTemplate(bundle);
 const paragraphs=data.controls.filter(c=>c.class==='Static'&&c.text).sort((a,b)=>a.y-b.y);
 return {caption:data.caption,paragraphs:paragraphs.map(c=>c.text),ok:data.controls.find(c=>c.class==='Button'&&c.id===1).text};
}
async function readOrderTemplate(bundle){
 const row=bundle.manifest.files[orderKey];
 if(row.source?.module!=='startup/retail'||row.source.type!==5||row.source.name!==2005||
    row.source.path!=='dialogs/2005 How To Order.json'||row.source.size!==602||
    row.source.sha256!=='ee13faedb0ddf7416e07ab2f1de241d0afcc6c47599c6e92fc0bf761971f860e')
  throw Error('Unexpected retail How To Order resource.');
 return JSON.parse(new TextDecoder().decode(await bundle.file(orderKey)));
}

const startupCaptions=['Welcome to Oddballz','Oddballz Characters','Oddballz Toys','Catz and Dogz','How To Order'];
export function hasOddballzStartupScreens(bundle){
 return hasOddballzOrder(bundle)&&Object.hasOwn(bundle.manifest.files,'startup/retail/strings/63');
}
export async function loadOddballzStartupScreens(bundle){
 if(!hasOddballzStartupScreens(bundle))return null;
 const raw=await loadProgramStrings(bundle,'startup/retail/strings',[63],'Startup Screens','startup/retail');
 const text=id=>new TextDecoder('windows-1252').decode(raw.get(id));
 const pages=text(1004).trim().split(/\s+/).map(Number);
 if(pages.join(' ')!=='2001 2002 2003 2004 2005'||text(1005)!=='2005')throw Error('Unexpected retail startup page order.');
 return {pages,exit:text(1001),done:text(1002),async page(number){
  if(!pages.includes(number))throw Error('Unknown retail startup page.');
  let template;
  if(number===2005)template=await readOrderTemplate(bundle);
  else{
   const key='startup/retail/dialogs/'+number,caption=startupCaptions[number-2001];
   checkResourceSource(bundle.manifest.files[key],5,number,'dialogs/'+number+' '+caption+'.json','startup/retail');
   template=JSON.parse(new TextDecoder().decode(await bundle.file(key)));
  }
  const pictures=new Map();
  for(const c of template.controls.filter(c=>c.class==='Static'&&c.id>=6000&&c.id<6010)){
   const id=Number(c.text),key='startup/retail/art/'+id;
   pictures.set(c.id,await programPicture(bundle,key,id));
  }
  return {template,pictures};
 }};
}
async function programPicture(bundle,key,id){
 const row=bundle.manifest.files[key];
 checkResourceSource(row,2,id,'bitmaps/'+id+'.jxl','program');
 const bmp=await bundle.file(key);
 if(!sized(row.source)||bmp.length!==row.source.size+14||bmp[0]!==66||bmp[1]!==77||await sum(bmp.subarray(14))!==row.source.sha256)
  throw Error('Invalid original '+(key.startsWith('startup/')?'startup':'Egg Info')+' artwork '+id+'.');
 return bmp;
}
export function hasOddballzAbout(bundle){
 return bundle.manifest.stageContents===1&&aboutBlocks.some(id=>Object.hasOwn(bundle.manifest.files,'about/strings/'+id));
}
export async function loadOddballzAbout(bundle){
 if(!hasOddballzAbout(bundle))return null;
 const raw=await loadProgramStrings(bundle,'about/strings',aboutBlocks,'About'),decoder=new TextDecoder('windows-1252'),credits=[];
 for(let id=1400;raw.get(id)?.length;id++)credits.push(decoder.decode(raw.get(id)));
 return credits;
}

async function loadProgramStrings(bundle,group,blocks,label,module='program'){
 const files=bundle.manifest.files;
 if(!blocks.some(number=>Object.hasOwn(files,group+'/'+number)))return null;
 for(const number of blocks){
  const row=files[group+'/'+number];
  if(!row)throw Error('Missing '+label+' string block '+number+'.');
  checkResourceSource(row,6,number,'strings.json',module);
 }
 const data=await Promise.all(blocks.map(number=>namedResource(bundle,group+'/'+number,6,number,'strings.json',module)));
 const strings=new Map();
 for(let i=0;i<blocks.length;i++){
  const bytes=data[i],first=(blocks[i]-1)*16;
  let at=0;
  for(let j=0;j<16;j++){
   const length=bytes[at++];
   if(length===undefined||at+length>bytes.length)throw Error('Truncated '+label+' string block '+blocks[i]+'.');
   strings.set(first+j,bytes.subarray(at,at+length));at+=length;
  }
  if(at!==bytes.length)throw Error('Trailing bytes in '+label+' string block '+blocks[i]+'.');
 }
 return strings;
}

// Keep the restored BMP identity independent of its filename or packed representation.
// Callers check each module source before consulting this per-palette cache.
function textureLoader(bundle,rgb,colours,pixels){
 const transfers=new Map();
 return function load(key,allowRaw=false){
  const row=bundle.manifest.files[key],picture=allowRaw&&row?.picture===undefined?row:row?.picture;
  if(!sized(picture))throw Error('Invalid bitmap record '+key+'.');
  const file=sized(row)&&row.file===row.sha256+'.bin'?row.file:null;
  const prior=file&&transfers.get(file);
  if(prior){
   if(prior.size!==row.size||prior.picture.size!==picture.size||prior.picture.sha256!==picture.sha256)throw Error('Conflicting bitmap record '+key+'.');
   return prior.ready;
  }
  const ready=(async()=>{
   let bytes=await bundle.file(key);
   if(bytes.length!==picture.size||await sum(bytes)!==picture.sha256)throw Error('Invalid bitmap '+key+'.');
   if(pixels.has(picture.sha256))bytes=null;
   return ()=>{
    if(!pixels.has(picture.sha256))pixels.set(picture.sha256,readOddballzTexture(bytes,rgb,colours));
    bytes=null;
    return pixels.get(picture.sha256);
   };
  })();
  if(file)transfers.set(file,{size:row.size,picture,ready});
  return ready;
 };
}

// 10f8:04cd loads a program string, then 1058:1513 recursively opens its
// [Default Linez File]. Each dependent name is looked up in the same egg.
export async function loadOddballzTransformations(bundle,{master,rgb,colours,texturePixels=new Map(),loadTexture=textureLoader(bundle,rgb,colours,texturePixels)}){
 const {files,hatchable}=bundle.manifest,rows=Object.keys(files).filter(key=>key.startsWith('transforms/'));
 if(!rows.length)return null;
 const names=await loadProgramStrings(bundle,'transforms/names',[576,577,578,579],'transformation');
 if(!names)throw Error('Missing original transformation names.');
 const stemOf=path=>{
  const stem=/^\\ptzfiles\\odd\\([a-z0-9_]+)\.lnz$/i.exec(path)?.[1];
  if(!stem)throw Error('Invalid transformation model path '+path+'.');
  return stem.toUpperCase();
 };
 const stemById=new Map();
 for(let id=9200;id<=9250;id++)stemById.set(id,stemOf(String.fromCharCode(...names.get(id))));
 const scopes=new Map([['base','common/base'],['retail','common/retail']]),eggScopes=new Map();
 for(const {code} of hatchable){
  const odd=oddballzEggSoundModule(bundle,code);
  scopes.set(code+'/odd',odd);scopes.set(code+'/odx',odd.slice(0,-3)+'odx');
  eggScopes.set(code,[code+'/odx',code+'/odd','retail','base']);
 }
 const models=new Map(),textures=new Map(),transfers=new Map();
 const cachedBundle={manifest:bundle.manifest,file(key){
  const file=files[key].file??key;
  if(!transfers.has(file))transfers.set(file,bundle.file(key));
  return transfers.get(file);
 }};
 await Promise.all(rows.filter(key=>!key.startsWith('transforms/names/')).map(async key=>{
  const match=/^transforms\/(textures\/)?((?:[A-Z0-9]+\/(?:odd|odx))|base|retail)\/([A-Z0-9_]+)$/.exec(key);
  if(!match||!scopes.has(match[2]))throw Error('Invalid transformation source key '+key+'.');
  const [,isTexture,scope,stem]=match,module=scopes.get(scope),relative=scope+'/'+stem;
  if(!isTexture){
   models.set(relative,await namedResource(cachedBundle,key,'LNZ',stem,'lnz/'+stem+'.lnz',module,true));
   return;
  }
  const row=files[key];checkResourceSource(row,'BMP',stem,'bitmaps/'+stem+'.jxl',module);
  textures.set(relative,await loadTexture(key));
 }));
 const resolved=new Map();
 return (code,id)=>{
  const search=eggScopes.get(code),stem=stemById.get(id);
  if(!search||!stem)return null;
  const lookup=(group,name)=>search.map(scope=>group.get(scope+'/'+name)).find(Boolean);
  const raw=lookup(models,stem),cacheKey=code+'/'+stem;
  if(!raw)return null;
  if(resolved.has(cacheKey))return resolved.get(cacheKey);
  const seen=new Set();
  function parse(name,bytes){
   if(seen.has(name))throw Error('Circular transformation model parent '+name+'.');
   seen.add(name);
   const lnz=readOddballzLnz(bytes),at=lnz.section('[Default Linez File]');
   if(at<0)return applyOddballzLnzModel(lnz);
   const parent=stemOf(lnz.lines[at].trim().split(/\s+/)[0]);
   const source=parent==='MASTER'?master:lookup(models,parent);
   if(!source)throw Error('Missing transformation model parent '+parent+' for '+code+'.');
   return applyOddballzLnzModel(lnz,parse(parent,source));
  }
  const model=parse(stem,raw),entry={stem,model,textures(n){
   const path=model.textureList[n]?.name;if(!path)return null;
   const name=path.split('\\').pop().replace(/\.bmp$/i,'').toUpperCase(),pixels=lookup(textures,name);
   if(!pixels)throw Error('Missing transformation texture '+path+' for '+code+'.');
   return pixels();
  }};
  resolved.set(cacheKey,entry);return entry;
 };
}

function loadDefaultSounds(bundle){
 // Older optional food bundles used the food-specific key for the same original table.
 for(const key of ['common/default_sounds','food/default_sounds']){
  if(Object.hasOwn(bundle.manifest.files,key))return namedResource(bundle,key,'TXT','ODDSND','text/ODDSND.txt');
 }
}
// The physical owners request their own films using these native path strings.
export async function loadOddballzShelfFilmstrips(bundle){
 const films=[
  ['\\art\\flmstrps\\RGun.flm','filmstrips/RGUN'],
  ['\\art\\flmstrps\\View.flm','filmstrips/VIEW'],
  ['\\art\\flmstrps\\Mole.flm','filmstrips/MOLE']
 ];
 const files=bundle.manifest.files;
 // Older bundles omit the RaygunBullet strip and some retail toy strips.
 for(const name of ['Ball','Food','Magn','Jack','Wind','Fire','Drop','RBul','Qurk']){
  const stem='filmstrips/'+name.toUpperCase();
  if(Object.hasOwn(files,stem+'.flh')||Object.hasOwn(files,stem+'.flm'))films.push(['\\art\\flmstrps\\'+name+'.flm',stem]);
 }
 for(const [,stem] of films){
  const sheet=files[stem+'.flm'];
  if(!files[stem+'.flh']||!sheet?.picture||!sheet.frames)throw Error('The Oddballz bundle lacks a complete filmstrip for '+stem+'.');
 }
 return new Map(await Promise.all(films.map(async([path,stem])=>[path,await bundle.filmstrip(stem)])));
}
export async function loadOddballzShelfResources(bundle,playpen=null){
 const defaultSounds=await loadDefaultSounds(bundle);
 if(!defaultSounds)throw Error('Shelf construction requires the ODDSND resource.');
 const resources={defaultSounds,filmstrips:await loadOddballzShelfFilmstrips(bundle)};
 const files=bundle.manifest.files;
 for(const [owner,stem] of [['lollipop','LOLP'],['snow','SNOW']]){
  if(!Object.keys(files).some(key=>key.startsWith(owner+'/')))continue;
  const read=(key,type,name,path,padded=false)=>namedResource(bundle,owner+'/'+key,type,name,path,'common/retail',padded);
  const [lnz,bhd,scripts,...parts]=await Promise.all([
   read('model','LNZ',stem,'lnz/'+stem+'.lnz',true),read('header','BHD',stem,'animations/'+stem+'.bhd'),
   read('scripts','SCP',stem,'scripts/'+stem+'.scp'),...[0,1].map(n=>read('animation'+n,'BDT',stem+n,'animations/'+stem+n+'.bdt'))
  ]);
  const header=readOddballzBallzHeader(bhd);
  if(header.animations.length!==parts.length)throw Error('The '+stem+' animations do not match their header.');
  const model=readOddballzLnzModel(lnz);
  const names=model.textureList.map(entry=>entry.name.split('\\').pop().replace(/\.bmp$/i,'').toUpperCase());
  const stems=[...new Set(names.filter(Boolean))];
  const pictures=new Map();
  if(stems.length){
   const rgb=playpen?.rgb??readOddballzPalette(await bundle.file('palette'));
   const colours=playpen?.colours??oddballzColourLookup(rgb);
   for(const name of stems){
    const bytes=await bundle.file('textures/'+name+'.bmp');
    pictures.set(name,readOddballzTexture(bytes,rgb,colours));
   }
  }
  resources[owner]={model,header,scripts,textures:n=>pictures.get(names[n]),animations(n){
   if(!Number.isInteger(n)||n<0||n>=parts.length)throw Error('The '+stem+' header has no animation '+n+'.');
   return parts[n];
  }};
 }
 return resources;
}
// What the playpen of a first start is drawn from (playpen.js drawOddballzPlaypen): the palette and its look-up, the
// shelf, the eggs with their filmstrips, and the background's tile: frame 0 of PLAY (the background named "Logo", the
// program's default), or with background the playpen bitmap of that name, read as the program reads it.
export async function loadOddballzPlaypen(bundle,{background=null}={}){
 const rgb=readOddballzPalette(await bundle.file('palette')),colours=oddballzColourLookup(rgb),playpens=bundle.manifest.playpens;
 const defaultName=playpens.includes('PLAIN')?'PLAIN':'Logo';
 const name=background==='Logo'||playpens.includes(background)?background:defaultName;
 async function readBackground(selected){
  if(selected==='Logo')return {tile:(await bundle.filmstrip('filmstrips/PLAY')).frames[0]};
  if(!playpens.includes(selected))throw Error('Unknown playpen background.');
  const bitmap=await bundle.file(`playpens/${selected}.bmp`);
  return {tile:readOddballzBitmapFrame(bitmap,rgb,colours),bitmap};
 }
 const pendingBackgrounds=new Map();
 function loadBackground(selected){
  let request=pendingBackgrounds.get(selected);
  if(!request){
   request=readBackground(selected).finally(()=>pendingBackgrounds.delete(selected));
   pendingBackgrounds.set(selected,request);
  }
  return request;
 }
 const funnel=bundle.manifest.files?.['filmstrips/FUNL.flh']?bundle.filmstrip('filmstrips/FUNL'):null;
 const [selected,shelf,funnelStrip,...strips]=await Promise.all([
  loadBackground(name),
  bundle.filmstrip('filmstrips/SHLF'),funnel,...bundle.manifest.eggs.map(egg=>bundle.filmstrip('eggs/'+egg.code))]);
 return{rgb,colours,tile:selected.tile,shelf,funnel:funnelStrip,background:name,backgroundNames:[...playpens,'Logo'],loadBackground,eggs:bundle.manifest.eggs.map((egg,i)=>({...egg,filmstrip:strips[i]}))};
}
// Packed resources share one download. Check their individual records before exposing any of them.
const animationMismatch=i=>`The Oddballz bundle's animation ${i} is not the resource its manifest names.`;
async function checkedBundleParts(set,records,mismatch){
 const parts=[];
 let offset=0;
 for(let start=0;start<records.length;start+=4){
  const pending=[];
  for(let i=start;i<Math.min(start+4,records.length);i++){
   const end=offset+records[i].size,bytes=set.subarray(offset,end);
   parts.push(bytes);pending.push(sum(bytes));offset=end;
  }
  const hashes=await Promise.allSettled(pending);
  for(const [i,result] of hashes.entries()){
   if(result.status==='rejected')throw result.reason;
   const index=start+i;
   if(result.value!==records[index].sha256)throw Error(mismatch(index));
  }
 }
 return parts;
}

// What hatching needs (milestone 6, world.js): every creature the manifest lists as one that can hatch (its LNZ over
// the default one, its egg's script library, the textures it names), the animations' header and the whole set (as
// loadOddballzCreature checks them), the frame a creature stands at before its first script, and the drawing surface's
// span tables, after which the C library's random numbers go on to the playpen (randomState).
export async function loadOddballzHatching(bundle,{rgb,colours,brainDefaults},startupSeed=ODDBALLZ_FUZZ_SEED){
 const m=bundle.manifest,c=m.creature;if(!c||!m.hatchable)return null;
 for(const h of m.hatchable)if(h.littleOne!==undefined){
  if(!littleOne(h))throw Error('The Little one resource metadata is not valid.');
  const source=(key,name)=>{
   const s=m.files[key]?.source;
   if(!s||typeof s.module!=='string'||!/^eggs\/[A-Za-z0-9_]+\/odd$/.test(s.module)||s.type!=='LNZ'||typeof s.name!=='string'||s.name.toUpperCase()!==name
    ||typeof s.path!=='string'||!/^lnz\/[A-Za-z0-9_]+\.lnz$/.test(s.path)||s.path.slice(4,-4).toUpperCase()!==name)throw Error(`The parent resource source for ${key} is not ${name}.`);
   return s;
  };
  const primary=source(`creatures/${h.code}/lnz`,h.code),secondary=source(h.littleOne.file,h.littleOne.name.slice(0,-4).toUpperCase());
  if(primary.module!==secondary.module)throw Error('The Little one resource belongs to a different egg module.');
 }
 const padded=name=>checkedOriginalResource(bundle,name,true);
 const patternStems=m.paintPatterns??[];
 if(!Array.isArray(patternStems)||patternStems.some(stem=>typeof stem!=='string'||!/^[A-Z0-9_]{1,8}$/.test(stem))||
    new Set(patternStems).size!==patternStems.length)throw Error('Invalid installed Flavorizer texture list.');
 const stemsAll=[...new Set([...m.hatchable.flatMap(h=>h.textures.filter(stem=>!Object.hasOwn(h.textureOverrides??{},stem))),...patternStems])];
 const loadTexture=textureLoader(bundle,rgb,colours,new Map());
 const [master,header,set,...rest]=await Promise.all([padded('creature/master'),padded('creature/header'),bundle.file('creature/animations'),...m.hatchable.flatMap(h=>[padded(`creatures/${h.code}/lnz`),padded(`creatures/${h.code}/scripts`)]),...stemsAll.map(stem=>loadTexture(`textures/${stem}.bmp`,true)),...m.hatchable.map(h=>h.littleOne===undefined?null:padded(h.littleOne.file))]);
 const parts=await checkedBundleParts(set,m.files['creature/animations'].parts,animationMismatch);
 const bhd=readOddballzBallzHeader(header);if(parts.length!==bhd.animations.length)throw Error('The Oddballz bundle\'s animations are not its header\'s.');
 const range=bhd.animations[c.animation];if(!range||c.frame>=range.count)throw Error(`Animation ${c.animation} has no frame ${c.frame}.`);
 const pictures=new Map(stemsAll.map((stem,i)=>[stem,rest[2*m.hatchable.length+i]()]));
 const scopedPictures=new Map(),animationLibraries=new Map();
 for(const h of m.hatchable){
  if(!validAnimationOverrides(h))throw Error('Invalid animation overrides for '+h.code+'.');
  if(h.animationOverrides){
   const module=oddballzEggSoundModule(bundle,h.code),{header:key,clips}=h.animationOverrides;
   const header=readOddballzBallzHeader(await namedResource(bundle,key,'BHD','ODD','animations/ODD.bhd',module));
   // 1030:4380..4510 searches beside the model before falling back to the common clip.
   const local=new Map();
   for(const [id,key] of Object.entries(clips)){
    if(!header.animations[Number(id)])throw Error('Animation '+id+' is outside the '+h.code+' header.');
    local.set(Number(id),await namedResource(bundle,key,'BDT','ODD'+id,'animations/ODD'+id+'.bdt',module));
   }
   for(let i=0;i<header.animations.length;i++){
    if(local.has(i))continue;
    const own=header.animations[i],shared=bhd.animations[i];
    if(!shared||!parts[i]||bhd.balls!==header.balls||shared.count!==own.count||
       header.offsets.subarray(own.first,own.first+own.count).some((offset,j)=>offset!==bhd.offsets[shared.first+j])){
     throw Error('The shared animation '+i+' does not match the '+h.code+' header.');
    }
   }
   animationLibraries.set(h.code,{header,animations:n=>{
    if(!Number.isInteger(n)||!header.animations[n])throw Error('The '+h.code+' header has no animation '+n+'.');
    return local.get(n)??parts[n];
   }});
  }
  if(!validTextureOverrides(h))throw Error('Invalid texture overrides for '+h.code+'.');
  for(const [stem,key] of Object.entries(h.textureOverrides??{})){
   const row=m.files[key];
   if(!sized(row?.picture))throw Error('Missing hatch bitmap record '+key+'.');
   checkResourceSource(row,'BMP',stem,'bitmaps/'+stem+'.jxl',oddballzEggSoundModule(bundle,h.code));
   scopedPictures.set(key,(await loadTexture(key))());
  }
 }
 const stemOf=name=>name.split('\\').pop().replace(/\.[^.]*$/,'').toUpperCase();
 const masterText=m.hatchable.length?readOddballzLnz(master):null;
 const creatures=new Map(m.hatchable.map((h,i)=>{
  const model=readOddballzLnzModel(rest[2*i],applyOddballzLnzModel(masterText));
  const entry={code:h.code,name:h.name,model,...animationLibraries.get(h.code),scripts:rest[2*i+1],textures:n=>{
   const path=model.textureList[n]?.name;if(!path)return null;
   const stem=stemOf(path),key=h.textureOverrides?.[stem];
   const pixels=key?scopedPictures.get(key):pictures.get(stem);
   if(!pixels)throw Error('The Oddballz bundle has no texture '+path+' for '+h.code+'.');
   return pixels;
  }};
  //34f4 loads both raw models independently. An old bundle retains its
  //existing primary-only boundary; never manufacture a second parent.
  if(h.littleOne!==undefined){
   if(model.littleOne!==h.littleOne.name)throw Error('The primary model names a different Little one resource.');
   const secondary=readOddballzLnzModel(rest[2*m.hatchable.length+stemsAll.length+i],applyOddballzLnzModel(masterText));
   for(const parent of [model,secondary])for(const texture of parent.textureList)if(texture.name&&!h.textures.includes(stemOf(texture.name)))throw Error(`The parent resource has an unlisted texture ${texture.name}.`);
   entry.parents={primary:model,secondary};
  }
  return[h.code,entry];
 }));
 const random=createOddballzRandom(startupSeed),tables=createOddballzSpanTables(random);
 const [catSoundTables,resolveTransformation,eggBrainTables]=await Promise.all([loadOddballzCatSoundTables(bundle),loadOddballzTransformations(bundle,{master,loadTexture}),loadOddballzEggBrainTables(bundle,brainDefaults)]);
 const paintPatterns=patternStems.map(stem=>({name:'\\art\\textures\\'+stem+'.BMP',pixels:pictures.get(stem)}));
 if(patternStems.length)colours.patterns=paintPatterns.map(pattern=>createOddballzPaintPreview(pattern.pixels));
 return{creatures,catSoundTables,resolveTransformation,eggBrainTables,paintPatterns,header:bhd,animations:n=>parts[n]??(()=>{throw Error(`The Oddballz bundle has no animation ${n}.`);})(),standFrame:range.first+c.frame,drawing:{tables,index:colours.index,paintPatterns},randomState:random.state};
}
// Original 1108:0719 food inputs. Loading their resources creates no owners
// and consumes no game RNG.
export async function loadOddballzFood(bundle,{rgb,colours}){
 const fail=message=>{throw Error(message);},m=bundle.manifest,catalog=m.foods;
 if(!catalog)fail('The Oddballz bundle has no food resources.');
 const expected=[[9,'GRUB1','GR_SND'],[10,'GRUB2','GR_SND'],[11,'GRUB3','GR_SND'],[12,'EYE','EY_SND'],[13,'EYE','EY_SND']];
 if(!Array.isArray(catalog)||catalog.length!==expected.length||catalog.some((c,i)=>
  c?.type!==expected[i][0]||c.model!==expected[i][1]||c.sound!==expected[i][2]||!Array.isArray(c.textures)||
  c.textures.some(s=>typeof s!=='string'||!/^[A-Z0-9_]{1,8}$/.test(s))))fail('The food catalog does not describe the original types9 through13.');
 const row=key=>m.files[key]??fail(`The food bundle has no ${key}.`);
 const resource=(...args)=>namedResource(bundle,...args);
 const models=[...new Set(catalog.map(c=>c.model))],stems=[...new Set(catalog.flatMap(c=>c.textures))];
 const [header,scripts,states,behaviorStates,defaultSounds,set,...rest]=await Promise.all([
  resource('food/header','BHD','GRUB','animations/GRUB.bhd'),resource('food/scripts','SCP','GRUB','scripts/GRUB.scp'),
  resource('food/states','STBL',2000,'state names/2000.json','program'),
  resource('food/behavior_states','STBL',4000,'state names/4000.json','program'),
  //1130:030e's named physical owners require this table only when creating
  //an absent sound owner. Older food-only bundles remain usable; a present
  //record is always verified, including null/invalid records, never skipped.
  loadDefaultSounds(bundle),
  bundle.file('food/animations'),
  ...models.map(name=>resource('food/lnz/'+name,'LNZ',name,`lnz/${name}.lnz`,'common/base',true)),
  ...['GR_SND','EY_SND'].map(name=>resource('food/sounds/'+name,'TXT',name,`text/${name}.txt`)),
  ...stems.map(stem=>bundle.file(`textures/${stem}.bmp`))]);
 const bhd=readOddballzBallzHeader(header),records=row('food/animations').parts;
 if(!Array.isArray(records)||records.length!==bhd.animations.length)fail('The food animations do not match their header.');
 let total=0;
 for(const [n,part]of records.entries()){
  if(!sized(part))fail(`Food animation ${n} has an invalid resource record.`);
  checkResourceSource(part,'BDT','GRUB'+n,`animations/GRUB${n}.bdt`);
  total+=part.size;
  if(total>set.length)fail(`Food animation ${n} is not its recorded resource.`);
 }
 if(total!==set.length)fail('The food animation set has unrecorded bytes.');
 const parts=await checkedBundleParts(set,records,n=>`Food animation ${n} is not its recorded resource.`);
 //1108:0719 owns STBL2000/13; its separate 1108:0023 machine owns4000/7.
 function readStateNames(bytes,count){
  let end=-1;for(let i=0;i<bytes.length-1;i++)if(bytes[i]===0&&bytes[i+1]===0){end=i;break;}
  if(end<0||end!==bytes.length-2)fail('The food state-name resource has no exact closing NUL.');
  const names=new TextDecoder('windows-1252').decode(bytes.subarray(0,end)).split('\0');
  if(names.length!==count)fail(`The food state-name resource does not have${count} states.`);
  return names;
 }
 const stateNames=readStateNames(states,13),behaviorStateNames=readStateNames(behaviorStates,7);
 const pictures=new Map(stems.map((stem,i)=>[stem,readOddballzTexture(rest[models.length+2+i],rgb,colours)]));
 const stemOf=name=>name.split('\\').pop().replace(/\.[^.]*$/,'').toUpperCase();
 const eyeSource=readOddballzLnz(rest[models.indexOf('EYE')]);
 const foods=new Map(catalog.map(c=>{
  //Each real setup allocates its own LNZ, including the two EYE owners. None
  //of these files names Default Linez File: do not inherit creature MASTER.
  const model=c.model==='EYE'?applyOddballzLnzModel(eyeSource):readOddballzLnzModel(rest[models.indexOf(c.model)]);
  if(stemOf(model.sounds)!==c.sound)fail(`Food type ${c.type} has a different sound resource.`);
  for(const entry of model.textureList)if(entry.name&&!c.textures.includes(stemOf(entry.name)))fail(`Food type ${c.type} has an unlisted texture ${entry.name}.`);
  return[c.type,{type:c.type,model,scripts,sounds:rest[models.length+(c.sound==='GR_SND'?0:1)],textures:n=>{
   const entry=model.textureList[n];if(!entry?.name)return null;
   return pictures.get(stemOf(entry.name))??fail(`The food bundle has no texture ${entry.name}.`);
  }}];
 }));
 return{foods,header:bhd,animations:n=>parts[n]??fail(`The food bundle has no animation ${n}.`),stateNames,behaviorStateNames,defaultSounds};
}
// The program's cursors (resources 1000 + n, .cur files) by number, each checked against its record.
export async function loadOddballzCursors(bundle){
 const m=bundle.manifest;if(!m.cursors?.length||!m.files.cursors)return new Map();
 const bytes=await bundle.file('cursors');
 const parts=await checkedBundleParts(bytes,m.files.cursors.parts,i=>`The Oddballz bundle's cursor ${m.cursors[i]} is not the one its manifest names.`);
 return new Map(m.cursors.map((id,i)=>[id,parts[i]]));
}
// The playpen's creature (milestones 4 and 5), when the manifest names one: its LNZ read over the default one (both at
// their padded length, their true bytes checked against the tree's record and the rest zeros), the animations' header,
// its script library, every animation of the header's set (each part checked against the tree's record), the texture
// pictures its [Texture List] names (by the file's name: \art\textures\hair10.bmp is textures/HAIR10.bmp), the span
// tables of the drawing surface (raster.js: the port's fuzz seed; the C library's random numbers then go on to the
// creature, randomState). frame: where it stands before its first script, a frame number of the whole set. Answers what
// playpen.js makes the creature from (creature.js), or null.
export async function loadOddballzCreature(bundle,{rgb,colours}){
 const c=bundle.manifest.creature;if(!c)return null;
 const padded=name=>checkedOriginalResource(bundle,name,true);
 const [lnz,master,header,scripts,set,...pictures]=await Promise.all([padded('creature/lnz'),padded('creature/master'),padded('creature/header'),padded('creature/scripts'),bundle.file('creature/animations'),...c.textures.map(stem=>bundle.file(`textures/${stem}.bmp`))]);
 const parts=await checkedBundleParts(set,bundle.manifest.files['creature/animations'].parts,animationMismatch);
 const model=readOddballzLnzModel(lnz,readOddballzLnzModel(master)),bhd=readOddballzBallzHeader(header);
 if(parts.length!==bhd.animations.length)throw Error('The Oddballz bundle\'s animations are not its header\'s.');
 const range=bhd.animations[c.animation];if(!range||c.frame>=range.count)throw Error(`Animation ${c.animation} has no frame ${c.frame}.`);
 const textures=new Map(c.textures.map((stem,i)=>[stem,readOddballzTexture(pictures[i],rgb,colours)]));
 const stemOf=name=>name.split('\\').pop().replace(/\.[^.]*$/,'').toUpperCase();
 const random=createOddballzRandom(ODDBALLZ_FUZZ_SEED),tables=createOddballzSpanTables(random);
 return{code:c.code,name:c.name,model,header:bhd,scripts,animations:n=>parts[n]??(()=>{throw Error(`The Oddballz bundle has no animation ${n}.`);})(),frame:range.first+c.frame,randomState:random.state,
  scene:{tables,index:colours.index,textures:n=>{const entry=model.textureList[n];if(!entry?.name)return null;return textures.get(stemOf(entry.name))??(()=>{throw Error(`The Oddballz bundle has no texture ${entry.name}.`);})();}}};
}
