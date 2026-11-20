import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {loadOddballzTextTips,loadOddballzEggTipTables} from '../../web/oddballz/bundle.js';
import {createOddballzTextTips} from '../../web/oddballz/text-tips.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzWorld,updateOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzPointer} from '../../web/oddballz/input.js';
import {createOddballzSurface} from '../../web/oddballz/playpen.js';

const programFile=name=>new URL('../../resources/oddballz/program/'+name,import.meta.url);
const originalHelp=new URL('../../resources/oddballz/help/ODDZHELP.HLP',import.meta.url);
test('Help command 108 reads the original WinHelp index, article and table text without executing header macros',{
 skip:!existsSync(originalHelp)
},async()=>{
 const {hasOddballzHelp,loadOddballzHelp}=await import('../../web/oddballz/bundle.js');
 const bytes=readFileSync(originalHelp),key='help/ODDZHELP.HLP',files={},reads=[];
 const bundle={manifest:{stageContents:1,files},file:async name=>{reads.push(name);return bytes;}};
 assert.equal(await loadOddballzHelp(bundle),null);
 files[key]={source:{disk:'ODDZHELP.HLP'}};
 assert.ok(hasOddballzHelp(bundle));assert.deepEqual(reads,[]);
 const book=await loadOddballzHelp(bundle);
 assert.deepEqual(reads,[key]);assert.equal(book.length,55);
 assert.deepEqual(book.slice(0,3).map(p=>p.title),['Oddballz Online Help','Contents','What Are Oddballz?']);
 assert.equal(book.at(-1).title,'Help on Oddballz Help');
 assert.ok(book.find(p=>p.title==='Feeding').paragraphs.some(s=>s.startsWith('Liqui-Food gives your Oddballz both the nutrients')));
 // The training cell starts with an empty chunk and 0x82 (paragraph break).
 // Command 0xe3 then opens a jump in the middle of the first sentence.
 const overview=book.find(p=>p.title==='What Are Oddballz?');
 const training=overview.links.find(link=>link.target==='Training'&&
  overview.paragraphs[link.paragraph].includes('TRAIN YOUR ODDBALLZ.'));
 assert.ok(training);
 const cell=overview.paragraphs[training.paragraph];
 assert.equal(cell.slice(0,training.start),'\nTRAIN YOUR ODDBALLZ.  You can easily ');
 assert.equal(cell.slice(training.start,training.end),'train your Oddballz');
 assert.ok(cell.slice(training.end).startsWith(' how to behave in general, and to perform special tricks for you.'));
 assert.match(book.find(p=>p.title==='Keyboard Shortcuts').paragraphs.join('\n'),/S - Displays Startup Screens\n+G - Opens Get Oddballz Info window/);
 const labels=title=>{
  const topic=book.find(p=>p.title===title);
  return topic.links.map(l=>[topic.paragraphs[l.paragraph].slice(l.start,l.end),l.target]);
 };
 assert.ok(labels('Contents').some(([text,target])=>text==='Launching & Serial #'&&target==='Launching Oddballz'));
 assert.ok(labels('Feeding').some(([text,target])=>text==='train your Oddballz'&&target==='Training'));
 assert.ok(labels('What Are Oddballz?').some(([text,target])=>text==='mutate'&&target==='Mutations'));
 const popups=page=>page.links.filter(link=>link.kind==='popup');
 assert.equal(book.flatMap(popups).length,14,'the original popup records remain distinct from ordinary jumps');
 const feeding=book.find(p=>p.title==='Feeding');
 assert.deepEqual(popups(feeding).map(l=>[feeding.paragraphs[l.paragraph].slice(l.start,l.end),l.target]),
  [['Liqui-Food','Liqui-Food'],['Locopop','Locopop'],['Grubz','Grubz']]);
 for(const page of book)for(const [,target] of labels(page.title))assert.ok(book.some(p=>p.title===target));
 assert.ok(!JSON.stringify(book).includes('SetContents('));
 bundle.file=async()=>bytes.subarray(0,-1);
 await assert.rejects(loadOddballzHelp(bundle),/original Oddballz disk/);
});

test('the original Help disk identity is checked with the transport digest of a private response',{skip:!existsSync(originalHelp)},async t=>{
 const {openOddballzBundle,loadOddballzHelp,ODDBALLZ_BUNDLE_FORMAT}=await import('../../web/oddballz/bundle.js');
 const key='help/ODDZHELP.HLP',subtle=globalThis.crypto.subtle,digest=subtle.digest.bind(subtle),sizes=[];
 t.mock.method(subtle,'digest',(algorithm,bytes)=>{sizes.push(bytes.byteLength);return digest(algorithm,bytes);});
 const bytes=readFileSync(originalHelp);
 for(const original of [true,false]){
  if(!original)bytes[0]^=1;
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const row={size:bytes.length,file:sha256+'.bin',sha256,source:{disk:'ODDZHELP.HLP'}};
  const manifest={format:ODDBALLZ_BUNDLE_FORMAT,eggs:[],playpens:[],stageContents:1,files:{[key]:row}};
  const bundle=await openOddballzBundle({fetch:async url=>url.endsWith('manifest.json')?{ok:true,json:async()=>manifest}:new Response(bytes)});
  sizes.length=0;
  if(original)assert.equal((await loadOddballzHelp(bundle)).length,55);
  else await assert.rejects(loadOddballzHelp(bundle),/differs from the original/);
  assert.deepEqual(sizes,[225146]);
 }
});

test('retail Help illustrations retain their full pixel data, placement and hotspot destinations',{skip:!existsSync(originalHelp)},async()=>{
 const {loadOddballzHelp}=await import('../../web/oddballz/bundle.js');
 const key='help/ODDZHELP.HLP',bytes=readFileSync(originalHelp);
 const book=await loadOddballzHelp({manifest:{stageContents:1,files:{[key]:{source:{disk:'ODDZHELP.HLP'}}}},file:async()=>bytes});
 const images=new Map();
 for(const page of book)for(const {paragraph,offset,align,bitmap} of page.pictures){
  assert.ok(offset>=0&&offset<=page.paragraphs[paragraph].length);
  assert.ok(['inline','left','right'].includes(align));
  if(images.has(bitmap.width))assert.equal(images.get(bitmap.width),bitmap);
  images.set(bitmap.width,bitmap);
 }
 const expected=[
  [233,150,'bebbb02f77336955815ab2bba557669b10c2ddae749570e5da0e349688f7c3da'],
  [28,39,'cd96c0b37f4c2e31795a51dd5d32e2b33252b99ef9e5dae90d136a9937595a30'],
  [156,82,'dcfba22c38cc19abc4d68e45bc937e82f99fa7e549f0f6c62bb9a0eb6caa87e9'],
  [30,32,'c0fa267710a2a3e54cefe4a55d018889532b07c5260012bb2c0424da65a82861'],
  [447,391,'4c7707b0e0b33e3aa997bf95779f53684d6ffc9c1dfa86dde1378e5ee31a259c']
 ];
 assert.equal(images.size,expected.length);
 for(const [width,height,digest] of expected){
  const bitmap=images.get(width),pixels=bitmap.rgba();
  assert.equal(bitmap.height,height);
  assert.equal(pixels.length,4*width*height);
  assert.equal(createHash('sha256').update(pixels).digest('hex'),digest);
  pixels[0]^=255;
  assert.notEqual(bitmap.rgba()[0],pixels[0]);
 }
 assert.equal(images.get(28).hotspots[0].target,'Oddballz Incubator & Toy Module');
 assert.equal(images.get(156).hotspots[0].target,'Contents');
 assert.equal(images.get(447).hotspots.length,24);
 for(const hotspot of images.get(447).hotspots){
  assert.equal(hotspot.kind,'popup');
  assert.ok(book.some(page=>page.title===hotspot.target));
 }
});

test('retail Popup Help reads the authored shelf labels from four authenticated program blocks',{
 skip:!existsSync(programFile('strings.json'))
},async()=>{
 const {loadOddballzPopupStrings}=await import('../../web/oddballz/bundle.js');
 const table=JSON.parse(readFileSync(programFile('strings.json'))),{entries}=JSON.parse(readFileSync(programFile('module.json')));
 const files={},blobs=new Map(),reads=[],bundle={manifest:{stageContents:1,files},file:async key=>{reads.push(key);return blobs.get(key);}};
 for(const block of [582,583,588,589]){
  const key=(block===582?'egg-info':'popup')+'/strings/'+block,values=[];
  for(let i=0;i<16;i++){
   const text=Buffer.from(table[(block-1)*16+i]??'','latin1');values.push(text.length,...text);
  }
  const {size,sha256}=entries.find(entry=>entry.type===6&&entry.name===block);
  blobs.set(key,Uint8Array.from(values));
  files[key]={size,resource:{size,sha256},source:{module:'program',type:6,name:block,path:'strings.json'}};
  if(block===582){assert.equal(await loadOddballzPopupStrings(bundle),null);assert.deepEqual(reads,[]);}
 }
 const labels=await loadOddballzPopupStrings(bundle);
 assert.equal(labels.size,31);assert.equal(labels.has(9411),false);
 assert.deepEqual([9300,9311,9313,9401,9409,9418].map(id=>labels.get(id)),
  ['Transformer','Collect This Egg','Flavorizer Selector','Help','Maximize Toy Module','Funnel']);
 files['popup/strings/589'].source.name=588;
 await assert.rejects(loadOddballzPopupStrings(bundle),/resource source/i);
 files['popup/strings/589'].source.name=589;
 delete files['egg-info/strings/582'];
 await assert.rejects(loadOddballzPopupStrings(bundle),/Missing Popup Help string block 582/);
});

test('About loads all 111 original credit rows in native order and validates program provenance',{
 skip:!existsSync(programFile('strings.json'))
},async()=>{
 const {hasOddballzAbout,loadOddballzAbout}=await import('../../web/oddballz/bundle.js');
 const table=JSON.parse(readFileSync(programFile('strings.json'))),{entries}=JSON.parse(readFileSync(programFile('module.json')));
 const files={},blobs=new Map(),reads=[],bundle={manifest:{stageContents:1,files},file:async key=>{reads.push(key);return blobs.get(key);}};
 assert.equal(hasOddballzAbout(bundle),false);assert.equal(await loadOddballzAbout(bundle),null);
 for(let block=88;block<=95;block++){
  const record=entries.find(e=>e.type===6&&e.name===block),key='about/strings/'+block,values=[];
  for(let i=0;i<16;i++){
   const bytes=Buffer.from(table[(block-1)*16+i]??'','latin1');values.push(bytes.length,...bytes);
  }
  const bytes=Uint8Array.from(values),{size,sha256}=record;
  assert.equal(bytes.length,size);assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256);
  files[key]={size,sha256,resource:{size,sha256},source:{module:'program',type:6,name:block,path:'strings.json'}};
  blobs.set(key,bytes);
 }
 assert.ok(hasOddballzAbout(bundle));assert.deepEqual(reads,[]);
 const lines=await loadOddballzAbout(bundle);
 assert.deepEqual(lines,Array.from({length:111},(_,i)=>table[1400+i]));
 assert.equal(reads.length,8);
 files['about/strings/93'].source.module='common/base';
 await assert.rejects(loadOddballzAbout(bundle),/resource source/i);
});

test('Egg Info lazily authenticates retail and uncollected pages and decodes original ANSI text',async()=>{
 const {hasOddballzEggInfo,loadOddballzEggInfo}=await import('../../web/oddballz/bundle.js');
 const files={},blobs=new Map(),reads=[];
 const bundle={manifest:{stageContents:1,files,eggs:[{code:'WA',name:'Walret',tray:1,slot:7,sourceModule:'EGGZ/WALRET/WALRET.ODD'}]},
  file:async key=>{reads.push(key);return blobs.get(key);}};
 assert.equal(hasOddballzEggInfo(bundle),false);assert.equal(await loadOddballzEggInfo(bundle),null);
 function add(key,module,type,name,path,raw){
  const bytes=Uint8Array.from(raw),sha256=createHash('sha256').update(bytes).digest('hex'),size=bytes.length;
  files[key]={size,sha256,resource:{size,sha256},source:{module,type,name,path}};blobs.set(key,bytes);
 }
 for(const [prefix,stem,module,kinds] of [
  ['common','HOW2CLCT','common/base',['inf','def']],['common','ODDBALLZ','common/base',['inf','def']],
  ['entries','JE','common/base',['tag','inf']],['entries','WA','eggs/WALRET/odd',['tag','inf','def']]]){
  for(const kind of kinds){
   const text=kind==='tag'?(stem==='JE'?'Jester\r\n1 5\r\n':'Walret\r\n1 7\r\n'):stem+' '+kind;
   add('egg-info/'+prefix+'/'+stem+'/'+kind,module,kind.toUpperCase(),stem,'text/'+stem+'.'+kind,Buffer.from(text));
  }
 }
 for(const block of [441,442,444,445,447,582]){
  const bytes=[];for(let i=0;i<16;i++)bytes.push(2,0x80,0);
  add('egg-info/strings/'+block,'program',6,block,'strings.json',bytes);
 }
 bundle.manifest.eggInfo=1;assert.equal(hasOddballzEggInfo(bundle),true);assert.deepEqual(reads,[]);
 const result=await loadOddballzEggInfo(bundle);
 assert.deepEqual(result.entries.map(row=>row.portraitStem),['JE','WALRET']);
 assert.equal(result.strings.get(9311),'€');assert.equal(result.trayCount,2);
 assert.deepEqual(result.entries.map(e=>[e.code,e.tray,e.slot,e.collected,e.description,e.defaultNotes]),
  [['JE',1,5,false,'JE inf','HOW2CLCT def'],['WA',1,7,true,'WA inf','WA def']]);
 assert.deepEqual(result.welcome,{description:'ODDBALLZ inf',defaultNotes:'ODDBALLZ def'});
 assert.deepEqual(result.collection,{description:'HOW2CLCT inf',defaultNotes:'HOW2CLCT def'});
 // An older book can already contain the welcome illustration for the Startup Screens.
 for(const [id,key] of [[2000,'startup/retail/art/2000'],[56,'egg-info/art/56']]){
  const dib=Buffer.from([id&255,id>>8]),bmp=Buffer.concat([Buffer.from('BM'),Buffer.alloc(12),dib]);
  add(key,'program',2,id,'bitmaps/'+id+'.jxl',bmp);
  Object.assign(files[key].source,{size:dib.length,sha256:createHash('sha256').update(dib).digest('hex')});
 }
 const illustrated=await loadOddballzEggInfo(bundle);
 assert.equal(reads.some(key=>key.includes('/art/')),false);
 assert.deepEqual(await illustrated.welcome.picture(),blobs.get('startup/retail/art/2000'));
 assert.deepEqual(await illustrated.collection.picture(),blobs.get('egg-info/art/56'));
 blobs.get('egg-info/art/56')[14]^=1;
 await assert.rejects(illustrated.collection.picture,/Invalid original Egg Info artwork 56/);
 delete files['egg-info/entries/WA/def'];
 const withoutEggNotes=await loadOddballzEggInfo(bundle);
 assert.equal(withoutEggNotes.entries.find(e=>e.code==='WA').defaultNotes,'HOW2CLCT def','the retail fallback also applies to an installed egg');
 files['egg-info/entries/JE/inf'].source.module='eggs/JESTER/odd';
 await assert.rejects(()=>loadOddballzEggInfo(bundle),/resource source/i);

 // Dialog 616 returns Get Info for the just-returned slot, after the
 // creature is back in its tray. Installing JE changes its resource owner.
 bundle.manifest.eggs.push({code:'JE',name:'Jester',tray:1,slot:5,sourceModule:'EGGZ/JESTER/JESTER.ODD'});
 add('egg-info/entries/JE/tag','eggs/JESTER/odd','TAG','JE','text/JE.tag',Buffer.from('Jester\r\n1 5\r\n'));
 add('egg-info/entries/JE/inf','eggs/JESTER/odd','INF','JE','text/JE.inf',Buffer.from('Installed Jester description'));
 const installed=await loadOddballzEggInfo(bundle);
 const {createOddballzEggInfo}=await import('../../web/oddballz/egg-info.js');
 const world={cat:{},crate:{out:[]},scene:{creatureProfiles:{
  eggNames:new Map([['1/4','Jingles'],['1/5','Neighbour']]),eggNotes:new Map([['egg/JE','My Jester notes']])}}};
 const {page}=createOddballzEggInfo(world,installed,'JE');
 assert.deepEqual([page.breed,page.name,page.notes,page.description,page.nameEditable],
  ['Jester','Jingles','My Jester notes','Installed Jester description',true]);
 // Common and installed TAGs carry identical text. The selected egg still
 // requires its own ODD source, including on the return-to-Info path.
 files['egg-info/entries/JE/tag'].source.module='common/base';
 await assert.rejects(()=>loadOddballzEggInfo(bundle),/resource source/i);
 delete bundle.manifest.eggInfo;reads.length=0;
 assert.equal(await loadOddballzEggInfo(bundle),null);assert.deepEqual(reads,[]);
});

test('egg tip files use the original egg module, including downloadable eggs',async()=>{
 const eggs=[{code:'WA',sourceModule:'EGGZ/WALRET/WALRET.ODD'},{code:'JE',sourceModule:'EGGZ/JESTER/JESTER.ODD'}];
 const files={},blobs=new Map(),bundle={manifest:{eggs:eggs.slice(0,1),downloads:eggs.slice(1),files},file:async key=>blobs.get(key)};
 assert.equal(await loadOddballzEggTipTables(bundle),null);
 for(const {code,sourceModule} of eggs){
  const key='egg-tips/'+code,bytes=new TextEncoder().encode('[ODDBALLZ]\r\nstring0='+code),size=bytes.length;
  const sha256=createHash('sha256').update(bytes).digest('hex');
  files[key]={size,sha256,resource:{size,sha256},source:{module:'eggs/'+sourceModule.split('/')[1]+'/odd',type:'STB',name:code,path:'text/'+code+'.stb'}};
  blobs.set(key,bytes);
 }
 const result=await loadOddballzEggTipTables(bundle);
 for(const {code} of eggs)assert.deepEqual(result.get(code),blobs.get('egg-tips/'+code));
 files['egg-tips/JE'].source.module='eggs/WALRET/odd';
 await assert.rejects(loadOddballzEggTipTables(bundle));
 delete files['egg-tips/JE'];
 await assert.rejects(loadOddballzEggTipTables(bundle));
});

function bundle(){
 const files={},blobs=new Map(),calls=[];
 for(let block=564;block<=570;block++){
  const data=block===565?Uint8Array.of(...Array(6).fill(0),3,0x80,79,75,...Array(9).fill(0)):new Uint8Array(16);
  const key='tips/'+block,sha256=createHash('sha256').update(data).digest('hex');
  files[key]={size:data.length,sha256,resource:{size:data.length,sha256},source:{module:'program',type:6,name:block,path:'strings.json'}};
  blobs.set(key,data);
 }
 return {manifest:{files},blobs,calls,file:async key=>{calls.push(key);return blobs.get(key);}};
}
function stage(width){
 const limbo=createOddballzSprite(4),shelf=createOddballzSprite(1),calls=[];
 const unused=()=>assert.fail('unexpected sound or random call');
 return {limbo,shelf,calls,stage:{width,height:420},stageRoot:'ODD',random:{next:unused},
  measureTextHeight(text,fontHeight,face){calls.push([text,fontHeight,face]);return 19;},
  resolveSprite(type){calls.push(type);return type===4?limbo:shelf;},
  soundContext:{shared:createOddballzSoundSharedState(),readTicks:unused,onOverflow:unused,play:unused}};
}
test('TextTips loads the sixteen native byte strings per block and preserves older bundles',async()=>{
 const b=bundle(),tips=await loadOddballzTextTips(b);
 assert.deepEqual([...tips.get(0x2346)],[0x80,79,75]);assert.equal(tips.get(0x2345).length,0);
 assert.equal(tips.size,112);assert.equal(b.calls.length,7);
 assert.equal(await loadOddballzTextTips({manifest:{files:{}}}),null);
 const partial=bundle();delete partial.manifest.files['tips/568'];
 await assert.rejects(()=>loadOddballzTextTips(partial),/568/);assert.deepEqual(partial.calls,[]);
 const wrong=bundle();wrong.manifest.files['tips/564'].source.module='common/base';
 await assert.rejects(()=>loadOddballzTextTips(wrong),/source/);
});
test('TextTips starts disabled in the actual Limbo and reads the requested string only when enabled',async()=>{
 const tipStrings=await loadOddballzTextTips(bundle()),context=stage(640),reads=[];
 const resources={defaultSounds:new TextEncoder().encode('Sounds root path=Sounds\none\n\n'),
  get tipStrings(){reads.push('read');return tipStrings;}};
 const owner=createOddballzTextTips(resources,context);
 assert.deepEqual(context.calls,[['foo',-19,'Times New Roman'],4,1]);
 assert.deepEqual([owner.fieldab.width,owner.fieldab.height,owner.fieldab.pixels.length,owner.fielda7],[640,26,640*26,1]);
 assert.deepEqual(owner.rect,{left:0,top:0,right:0,bottom:0});
 assert.deepEqual([owner.name,owner.type,owner.fieldaf,owner.shown,owner.holder,owner.z],['Text',30,1,0,context.limbo,-11000]);
 assert.deepEqual([owner.field7f73,owner.field7f75,owner.field8077,owner.field807b,owner.field807f,
  owner.field8083,owner.field8085,owner.field8087],[0,0,0,0,1000,0x2380,0x2380,19]);
 owner.showTip(0x2346);assert.deepEqual(reads,[]);assert.equal(owner.field7f75,0);
 owner.field7f73=1;owner.showTip(0x2346);assert.deepEqual([...owner.tipBuffer.subarray(0,4)],[0x80,79,75,0]);
 assert.deepEqual(reads,['read']);assert.equal(owner.field7f75,4);
 owner.showTip(0x2345);assert.deepEqual([...owner.tipBuffer.subarray(0,4)],[0,79,75,0]);
});
test('TextTips measures the native sample at the signed width thresholds',async()=>{
 for(const [width,height] of [[374,12],[375,12],[799,23],[800,24]]){
  const c=stage(width);
  const owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n')},c);
  assert.deepEqual(c.calls[0],['foo',-height,height<=16?'MS Sans Serif':'Times New Roman']);assert.equal(owner.field8087,height);
 }
});

test('requested TextTips publish the measured bottom strip and invalidate it for four secondary updates',async()=>{
 const context=stage(640),tipStrings=await loadOddballzTextTips(bundle());
 const owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),tipStrings},context);
 const {finishOddballzTextTipsUpdate}=await import('../../web/oddballz/text-tips.js');
 const events=[],invalidate=r=>events.push([{...r},owner.field7f75]);
 const rect={left:0,top:394,right:640,bottom:420};
 owner.field7f73=1;owner.showTip(0x2346);
 const initial=owner.fieldab;
 finishOddballzTextTipsUpdate(owner,context,invalidate);
 assert.equal(owner.shown,1);assert.equal(owner.holder,context.limbo);
 assert.deepEqual(owner.rect,rect);assert.deepEqual(owner.middle,{x:320,y:407});
 assert.notEqual(owner.fieldab,initial);const surface=owner.fieldab;
 for(let i=0;i<4;i++)finishOddballzTextTipsUpdate(owner,context,invalidate);
 assert.deepEqual(events,[[rect,4],[rect,4],[rect,3],[rect,2],[rect,1]]);
 assert.equal(owner.field7f75,0);assert.equal(owner.fieldab,surface);
 assert.deepEqual([...owner.tipBuffer.subarray(0,4)],[0x80,79,75,0]);
 owner.field7f73=0;context.stage.width=374;context.stage.height=250;
 finishOddballzTextTipsUpdate(owner,context,invalidate);
 assert.equal(owner.shown,0);assert.equal(owner.field8087,12);
 assert.deepEqual(context.calls.at(-1),['foo',-12,'MS Sans Serif']);
 assert.deepEqual(events.at(-1),[{left:0,top:224,right:374,bottom:250},0]);
 assert.deepEqual([owner.fieldab.width,owner.fieldab.height],[374,26]);
});

test('an unavailable per-egg STB clears the previous hint while the timed program tutorial continues',()=>{
 const context=stage(640),tipStrings=new Map([[0x2353,new TextEncoder().encode('Tutorial')]]);
 const owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),tipStrings},context);
 const world={retail:true,cat:{holder:null},shell:{eggTray:1,eggSlot:0},scene:{eggs:[{code:'WA',tray:1,slot:1}],eggTipTables:null}};
 owner.field7f73=1;owner.showTip(0x2353);owner.field8077=140;
 owner.tick(world);assert.deepEqual([owner.tipBuffer[0],owner.field8077,owner.field7f75,owner.shown],[0,141,3,1]);
 owner.field8077=561;owner.tick(world);
 assert.equal(new TextDecoder().decode(owner.tipBuffer.subarray(0,owner.tipBuffer.indexOf(0))),'Tutorial');
});

test('normal timer publishes the shell TextTips preference before primary pointer dispatch',()=>{
 const rect={left:0,top:0,right:30,bottom:15,width:30,height:15};
 const w=createOddballzWorld({shelf:{named:()=>rect},eggs:[]},{width:640,height:480},{next:()=>100});
 const context=stage(640);
 w.textTips=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n')},context);
 assert.equal(w.textTips.field7f73,0);assert.equal(w.shell.field442,1);
 const pointer=createOddballzPointer(),seen=[],stop=Error('first pointer dispatch');
 w.list=new Proxy(w.list,{get(target,key){
  if(key==='length'){seen.push(w.textTips.field7f73);throw stop;}
  return target[key];
 }});
 for(const value of [1,0,0xffff]){
  w.shell.field442=value;
  assert.throws(()=>updateOddballzWorld(w,pointer),err=>err===stop);
 }
 assert.deepEqual(seen,[1,0,-1]);
});

test('TextTips with the Cat in its Egg advances the authored tutorial and preserves an intervening Grub tip',async()=>{
 const context=stage(640),tipStrings=new Map();
 for(const id of [0x235c,0x2366,0x2389,0x235a,0x235b,0x2368,0x2346])tipStrings.set(id,Uint8Array.of(id&255));
 const owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),tipStrings},context);
 const {tickOddballzHeldCatTextTips}=await import('../../web/oddballz/text-tips.js');
 owner.field7f73=1;tickOddballzHeldCatTextTips(owner);
 assert.deepEqual([owner.field8083,owner.field8077,owner.field807f,owner.tipBuffer[0]],[0x235c,0,0,0x5c]);
 owner.showTip(0x2346);
 for(let i=0;i<141;i++)tickOddballzHeldCatTextTips(owner);
 assert.deepEqual([owner.field8083,owner.field8077,owner.field807f,owner.tipBuffer[0]],[0x235c,141,141,0x46]);
 for(const [threshold,next] of [[140,0x2366],[280,0x2389],[420,0x235a],[560,0x235b],[700,0x2368]]){
  owner.field8077=threshold+1;owner.field807f=28;tickOddballzHeldCatTextTips(owner);
  assert.deepEqual([owner.field8083,owner.field8077,owner.field807f,owner.tipBuffer[0]],[next,threshold+1,0,next&255]);
 }
 owner.field8077=841;tickOddballzHeldCatTextTips(owner);
 assert.deepEqual([owner.field8083,owner.field8077,owner.tipBuffer[0]],[0x2380,0,0x68]);
});

const walretTable=new URL('../../resources/oddballz/eggs/WALRET/odd/text/WA.stb',import.meta.url);

test('TextTips draw fills the indexed strip and submits centered native text for both countdown parities',async()=>{
 const {drawOddballzTextTips}=await import('../../web/oddballz/text-tips.js');
 const context=stage(640),owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),
  tipStrings:await loadOddballzTextTips(bundle())},context);
 owner.shown=1;owner.field7f73=1;owner.showTip(0x2346);
 Object.assign(owner.rect,{left:1,top:2,right:7,bottom:10});
 const surface=createOddballzSurface(8,12),calls=[],colours=[];
 const painter={systemColorIndex(id){colours.push(id);return id+40;},drawText(dst,bytes,rect,style){
  assert.equal(dst,surface);calls.push([[...bytes],rect,style]);
 }};
 for(const count of [4,3]){
  owner.field7f75=count;surface.pixels.fill(211);drawOddballzTextTips(owner,surface,painter);
  assert.deepEqual([...surface.pixels.slice(16,24)],[211,40,40,40,40,40,40,211]);
  assert.equal(surface.pixels[4*8+3],40);assert.equal(surface.pixels[5*8+3],41);
  assert.equal(surface.pixels[9*8+3],41);assert.equal(surface.pixels[10*8+3],211);
  assert.deepEqual(calls.at(-1),[[0x80,79,75],{left:1,top:6,right:7,bottom:10},
   {height:-19,face:'Times New Roman',foreground:48,background:41,align:'center'}]);
 }
 assert.deepEqual(colours,[0,1,1,8,0,1,1,8]);
});

test('the selected egg introduction reads the requested STB row only while Text Tips are enabled',()=>{
 const owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),tipStrings:new Map()},stage(640));
 const world={shell:{eggTray:2,eggSlot:0},scene:{eggs:[{code:'LP',tray:2,slot:1}],
  eggTipTables:new Map([['LP',new TextEncoder().encode('[ODDBALLZ]\r\nstring0=Retail intro\r\nstring1=Starter intro\r\n')]])}};
 owner.showEggTip(world,0);assert.equal(owner.tipBuffer,undefined);
 owner.field7f73=1;
 const text=()=>new TextDecoder().decode(owner.tipBuffer.subarray(0,owner.tipBuffer.indexOf(0)));
 owner.showEggTip(world,0);assert.equal(text(),'Retail intro');
 owner.showEggTip(world,1);assert.equal(text(),'Starter intro');assert.equal(owner.field7f75,4);
 owner.field7f73=0;owner.showEggTip(world,0);assert.equal(text(),'Starter intro');
});

test('secondary timer reads the selected Walret STB after hatching and uses the retail tutorial cooldown',{
 skip:!existsSync(walretTable)&&'Original Walret tip table unavailable'
},async()=>{
 const context=stage(640),tipStrings=new Map([[0x2353,Uint8Array.of(51)],[0x2362,Uint8Array.of(98)]]);
 const owner=createOddballzTextTips({defaultSounds:new TextEncoder().encode('Sounds root path=S\none\n\n'),tipStrings},context);
 const world={cat:{holder:null},retail:true,shell:{eggTray:1,eggSlot:3},
  scene:{eggTipTables:new Map([['WA',readFileSync(walretTable)]]),eggs:[{code:'WA',tray:1,slot:4}]}};
 owner.field7f73=1;owner.field8077=140;owner.tick(world);
 const read=()=>new TextDecoder('windows-1252').decode(owner.tipBuffer.subarray(0,owner.tipBuffer.indexOf(0)));
 assert.equal(read(),'Throw any toy and see if Walret can figure out how to fetch it.');
 assert.deepEqual([owner.field8077,owner.field7f75,owner.shown],[141,3,1]);
 owner.field8077=350;world.retail=false;owner.tick(world);
 assert.equal(read(),'Buy Now to give Walret a cool thrill with the Sno-Blaster.');
 owner.field8077=140;world.shell.eggSlot=-1;owner.tick(world);assert.equal(read(),'');
 owner.field8077=561;world.retail=true;owner.tick(world);assert.equal(owner.field8085,0x2353);assert.equal(owner.tipBuffer[0],51);
 owner.field8085=0x2399;owner.field807b=841;owner.field807f=0;owner.tick(world);
 assert.equal(owner.field8085,0x2362);assert.equal(owner.tipBuffer[0],98);
 owner.field8085=0x2353;owner.field807b=211;owner.field807f=27;owner.tick(world);
 assert.equal(owner.field8085,0x2397);assert.equal(owner.tipBuffer[0],98);
});
