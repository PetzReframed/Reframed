// BUNNYALBINO, BUNNYBROWN and BUNNYPINK as extra looks (port switch). Bunny.cat
// ships them unreferenced, without a sound list or a baby LnZ. web/petz/native-bunny-looks.js
// merges them into BN.lnz at load: BN's structure, sounds and [Little one], and each
// look's colours, textures and paint under one #4.A choice of the pet's LnZ seed.
import test from 'node:test';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {createNativePetLnzLoading} from '../../web/petz/native-pet-lnz-loading.js';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createNativeLnzParser} from '../../web/petz/native-lnz-parser.js';
import {createNativeLnzSections} from '../../web/petz/native-lnz-sections.js';
import {mergeNativeBunnyLooks,nativeBunnyLooksPacket,createNativeBunnyLooks,nativeBunnyAdoptionSeed} from '../../web/petz/native-bunny-looks.js';
import {isNativeBunnyCoatSeed} from '../../web/petz/native-bunny-coats.js';

const ascii=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)));
const nul=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)).concat(0));
const text=value=>String.fromCharCode(...value.subarray(0,value.indexOf(0)));
// The parser's section rows for a chosen letter value (field108[0]: the "A" table entry).
function parse(source,letterA){
 const section={field104:13,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}},
  world={getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom(){},nextNativeLnzSectionRandom:()=>20,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){}};
 section.field108[0]=letterA;createNativeLnzParser(world).parse(section,source.slice());
 const out={};for(const entry of section.field17c.field0.slice(0,section.field17c.field4))out[text(entry.field0)]=entry.field4.slice(0,entry.field8).map(line=>text(line).trim()).filter(Boolean);
 return out;
}
const base=(look,extra='')=>`; ${look}\r\n[Species]\r\n${look==='white'?1:0}\r\n\r\n[256 Eyelid Color]\r\n${look}-eyelid\r\n\r\n[Texture List]\r\n\\art\\${look}.bmp 0\r\n;comment\r\n${extra}\r\n[Ballz Info]\r\n${look}-ball\r\n\r\n[Paint Ballz]\r\n${look}-paint\r\n\r\n[Add Ball]\r\n${look}-add\r\n\r\n[Lnz Version]\r\n2\r\n`;
const white=base('white').replace('[Species]','[Sounds]\r\n\\ptzfiles\\cat\\bn\\bnsnd.txt\r\n\r\n[Little one]\r\n\\ptzfiles\\cat\\bn\\bnkit.lnz\r\n\r\n[Species]');

test('each look keeps BN\'s structure, sounds and baby LnZ, and takes only its own colours, textures and paint',()=>{
 const merged=mergeNativeBunnyLooks(ascii(white),ascii(base('albino')),ascii(base('brown','\\art\\extra.bmp 0\r\n')),ascii(base('pink')));
 assert.equal(merged[merged.length-1],0);
 assert.equal(merged.indexOf(13),-1,'text mode, as a resource read: no CR reaches the [Little one] path');
 for(const [value,look] of [[3,'white'],[2,'albino'],[1,'brown'],[0,'pink']]){
  const rows=parse(merged,value);
  assert.deepEqual(rows['[Species]'],['1']);
  assert.deepEqual(rows['[Sounds]'],['\\ptzfiles\\cat\\bn\\bnsnd.txt']);
  assert.deepEqual(rows['[Little one]'],['\\ptzfiles\\cat\\bn\\bnkit.lnz']);
  assert.deepEqual(rows['[256 Eyelid Color]'],[`${look}-eyelid`]);
  assert.deepEqual(rows['[Ballz Info]'],[`${look}-ball`]);
  assert.deepEqual(rows['[Paint Ballz]'],[`${look}-paint`]);
  assert.deepEqual(rows['[Add Ball]'],[`${look}-add`]);
  assert.deepEqual(rows['[Texture List]'],look==='brown'?['\\art\\brown.bmp 0','\\art\\extra.bmp 0']:[`\\art\\${look}.bmp 0`]);
  assert.deepEqual(rows['[Lnz Version]'],['2']);
 }
});

const row=(type,name,size=8)=>({type,name,language:'1033',offset:0,size,sha256:'0'.repeat(64),encoded:new Uint8Array(size)});
const lnz=(name,source)=>({...row('LNZ',name,source.length),encoded:ascii(source)});
const packet=()=>({breedId:'cat-1',textures:[{index:0,name:'COTTONWHITE',type:'BMP',mode:0}],modules:[{container:'Catz/Bunny.cat',resources:[lnz('BN',white),lnz('BUNNYALBINO',base('albino')),lnz('BUNNYBROWN',base('brown')),lnz('BUNNYPINK',base('pink'))]},{container:'Catz 5 Rez.dll',resources:[]},{container:'Petz 5 Rez.dll',resources:[row('BMP','COTTONWHITE')]}]});
const looks={version:1,container:'Petz 5 Rez.dll',resources:[row('BMP','TERRYPINK'),row('BMP','BUNNYTAN')]};

test('only the Bunny packet gains the look textures, as new Petz 5 Rez rows and declared names',()=>{
 const p=packet(),out=nativeBunnyLooksPacket(p,looks);
 assert.deepEqual(out.textures.map(t=>[t.index,t.name,t.type]),[[0,'COTTONWHITE','BMP'],[1,'TERRYPINK','BMP'],[2,'BUNNYTAN','BMP']]);
 assert.deepEqual(out.modules[2].resources.map(r=>r.name),['COTTONWHITE','TERRYPINK','BUNNYTAN']);
 assert.equal(p.modules[2].resources.length,1,'the shared packet is left as it was');
 const dog={...packet(),modules:[{container:'Dogz/Mutt.dog',resources:[]},{resources:[]},{resources:[]}]};
 assert.equal(nativeBunnyLooksPacket(dog,looks),dog);
 assert.equal(nativeBunnyLooksPacket(p,undefined),p,'a bundle without the rows keeps the packet');
});

test('the merged text answers BN.lnz alone, whatever the case or folder, and nothing without the rows',()=>{
 const service=createNativeBunnyLooks([packet()],looks);
 assert.ok(text(service.text(nul('\\ptzfiles\\cat\\bn\\bn.lnz'))).includes('#4.A'));
 assert.ok(text(service.text(nul('\\PtzFiles\\Cat\\Bn\\Bn.lnz'))).includes('#4.A'));
 assert.equal(service.text(nul('\\ptzfiles\\cat\\bn\\bnkit.lnz')),null);
 assert.equal(service.text(nul('\\PtzFiles\\Cat\\ac\\ac.lnz')),null);
 assert.equal(createNativeBunnyLooks([packet()],undefined),undefined);
 assert.equal(createNativeBunnyLooks([{...packet(),modules:[{container:'Dogz/Mutt.dog',resources:[]},{resources:[]},{resources:[]}]}],looks),undefined);
});

test('the real profiles merge: every look names its own textures and BN\'s sounds stay',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??join(root,'.venv','Scripts','python.exe');
 const result=spawnSync(python,['-c',`import json,base64; from server.petz.assets import PeFile; from pathlib import Path; p=PeFile(Path(r'${process.env.PETZ_GAME_DIR}')/'Resource/Catz/Bunny.cat'); print(json.dumps({r.name.upper():base64.b64encode(p.data[r.offset:r.offset+r.size]).decode() for r in p.resources if r.kind=='LNZ'}))`],{cwd:root,encoding:'utf8',maxBuffer:1<<24});
 assert.equal(result.status,0,result.stderr);
 const rows=JSON.parse(result.stdout),raw=n=>Uint8Array.from(Buffer.from(rows[n],'base64')),merged=mergeNativeBunnyLooks(raw('BN'),raw('BUNNYALBINO'),raw('BUNNYBROWN'),raw('BUNNYPINK'));
 const textures=value=>parse(merged,value)['[Texture List]'].map(line=>line.split(/\s+/)[0].split('\\').pop().toLowerCase());
 assert.deepEqual(textures(3),['cottonwhite.bmp','cottonwhite.bmp','cottongrey.bmp']);
 assert.deepEqual(textures(2),['terrypink.bmp','cottonwhite.bmp','bunnygrey.bmp']);
 assert.deepEqual(textures(1),['terrypink.bmp','bunnybrown2.bmp','bunnytan.bmp','bunnygrey.bmp']);
 assert.deepEqual(textures(0),['terrypink.bmp','terrypink.bmp','bunnygrey.bmp']);
 for(const value of [0,1,2,3]){const s=parse(merged,value);assert.equal(s['[Ballz Info]'].length,67);assert.equal(s['[Add Ball]'].length,27);assert.deepEqual(s['[Species]'],['1']);assert.deepEqual(s['[Default Scales]'].map(l=>l.split(/\s+/)[0]),['85','85']);assert.equal(s['[Little one]'][0],'\\ptzfiles\\cat\\bn\\bnkit.lnz');assert.equal(s['[Sounds]'][0],'\\ptzfiles\\cat\\bn\\bnsnd.txt');}
});

test('a fresh BN.lnz read gets the merged text, also through bnkit.lnz\'s [Default Linez File]; saved text comes first',()=>{
 const read=[],run=(looks,name,text=null)=>{read.length=0;
  const item=()=>({field0:nul('x'),field4:[],field8:0}),section={field0:new Uint8Array(64),field104:0,field108:new Int32Array(26),field170:{field0:[],field4:0,field8:0},field17c:{field0:[item()],field4:1,field8:1,fieldc:0,field10:null,field14:-1}};
  const world={nativeBunnyLooks:looks,seedNativeLnzSectionRandom(){},nextNativeLnzSectionRandom:()=>4,getNativeLnzSectionTickCount:()=>170,freeNativePetConstruction(){},
   readNativeLnzSectionResource:(_s,target,_l,source)=>{read.push([text===null?String.fromCharCode(...target.subarray(0,target.indexOf(0))):'saved',source]);return target;},
   parseNativeLnzSectionResource:(_s,buffer)=>buffer===kit?bn:null};
  createNativeLnzSections(world).reload(section,name,5,{},text);return read;};
 const kit=nul('\ptzfiles\cat\bn\bnkit.lnz'),bn=nul('\ptzfiles\cat\bn\bn.lnz'),merged=nul('merged'),saved=nul('saved'),looks={text:name=>String.fromCharCode(...name.subarray(0,name.indexOf(0))).endsWith('\bn.lnz')?merged:null};
 assert.deepEqual(run(looks,bn),[['\ptzfiles\cat\bn\bn.lnz',merged]]);
 assert.deepEqual(run(looks,kit),[['\ptzfiles\cat\bn\bnkit.lnz',null],['\ptzfiles\cat\bn\bn.lnz',merged]]);
 assert.deepEqual(run(looks,bn,saved),[['saved',saved]]);
 assert.deepEqual(run(undefined,kit),[['\ptzfiles\cat\bn\bnkit.lnz',null],['\ptzfiles\cat\bn\bn.lnz',null]],'the switch off reads the module');
 assert.deepEqual(run(undefined,kit,0),[['saved',0],['saved',0]],'the switch off hands on the caller\'s own null');
 assert.deepEqual(run(looks,kit,0),[['saved',0],['saved',merged]],'a name the looks do not answer keeps it too');
});


test('Bunny texture control colors retain native eligibility while flat colors and outlines use the authored palette',()=>{
 const profile=base('brown').replace('brown-eyelid','33').replace('brown-ball',
  '  33, 33, 244, 2, -1, 20, 0, 1  ; ear33 texture1\r\n33, 33, 244, 2, -1, 20, 0, -1\r\n10, 33, 244, 2, -1, 20, 0, 0\r\n149, 33, 244, 2, -1, 20, 0, 1\r\n150, 33, 244, 2, -1, 20, 0, 1\r\n215, 33, 244, 2, -1, 20, 0, 1')
  .replace('brown-add','8, -10, -80, 20, 33, 33, 0, 0, 0, -1, 22, 8, 0, 1 // ear33\r\n8, 7, -38, -10, 33, 33, 0, 0, 0, -1, 12, 8, 0, -1')
  .replace('brown-paint','0, 20, 1, 0, 0, 33, 33, 0, -1, 0, -1, 1\r\n 6, 65, 0, 1, -.7, 75, 33, 0, -1, -1, 2, 0 ; chest75\r\n6, 65, 0, 1, -.7, 10, 33, 0, -1, -1, 0, 0\r\n6, 65, 0, 1, -.7, 149, 33, 0, -1, -1, 2, 0\r\n6, 65, 0, 1, -.7, 150, 33, 0, -1, -1, 2, 0');
 const resources=['TERRYPINK','BUNNYBROWN2','BUNNYTAN','BUNNYGREY'].map(name=>{
  const encoded=new Uint8Array(1074),view=new DataView(encoded.buffer);view.setUint16(0,0x4d42,true);view.setUint32(10,1074,true);view.setUint32(14,40,true);view.setUint16(28,8,true);view.setUint32(46,255,true);encoded.fill(1,54);
  return {name,type:'BMP',encoded};
 });
 const p=packet();for(const row of p.modules[0].resources)if(row.name!=='BN')row.encoded=ascii(profile);
 const merged=createNativeBunnyLooks([p],{resources},{palette:()=>({palette:new Uint8Array(1024),lookup:new Uint8Array(4096).fill(185)})}).text(nul('bn.lnz'));
 const numeric=line=>line.match(/-?\d+(?:\.\d+)?/g).map(Number),look=parse(merged,1);
 assert.deepEqual(look['[Ballz Info]'].map(line=>numeric(line).slice(0,2)),[[33,185],[185,185],[10,185],[149,185],[185,185],[185,185]]);
 assert.deepEqual(look['[Add Ball]'].map(line=>numeric(line).slice(4,6)),[[33,185],[185,185]]);
 assert.deepEqual(look['[256 Eyelid Color]'],['185']);assert.deepEqual(look['[Paint Ballz]'].map(line=>numeric(line).slice(5,7)),[[185,185],[75,185],[10,185],[149,185],[185,185]]);
 assert.ok(text(merged).includes('  33, 185, 244, 2, -1, 20, 0, 1  ; ear33 texture1'));
 assert.ok(text(merged).includes('8, -10, -80, 20, 33, 185, 0, 0, 0, -1, 22, 8, 0, 1 // ear33'));
 assert.ok(text(merged).includes(' 6, 65, 0, 1, -.7, 75, 185, 0, -1, -1, 2, 0 ; chest75'));
});

test('unused Bunny authored colours use their shared BMP palette before real Ballz Info materialization',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 const {createNativeBitmapPaletteTables}=await import('../../web/petz/native-texture-codec.js'),{createNativeLnzBallInfo}=await import('../../web/petz/native-lnz-ball-info.js'),{createNativeLnzLoading}=await import('../../web/petz/native-lnz-loading.js'),{createNativeLnzAddedBalls}=await import('../../web/petz/native-lnz-added-balls.js'),{createHash}=await import('node:crypto');
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??join(root,'.venv','Scripts','python.exe');
 const result=spawnSync(python,['-c',`import json,base64;from pathlib import Path;from server.petz.assets import PeFile;p=Path(r'${process.env.PETZ_GAME_DIR}');b=PeFile(p/'Resource/Catz/Bunny.cat');r=PeFile(p/'Resource/Petz 5 Rez.dll');enc=lambda x:base64.b64encode(x).decode();print(json.dumps({'lnz':{x.name.upper():enc(b.data[x.offset:x.offset+x.size]) for x in b.resources if x.kind=='LNZ'},'bmp':{x.name.upper():enc(r.data[x.offset:x.offset+x.size]) for x in r.resources if x.kind=='BMP' and x.name.upper() in ['TERRYPINK','BUNNYBROWN2','BUNNYTAN','BUNNYGREY']},'palette':enc((p/'Petz 5.exe').read_bytes()[8233768+54:8233768+1078])}))`],{cwd:root,encoding:'utf8',maxBuffer:1<<24});assert.equal(result.status,0,result.stderr);
 const data=JSON.parse(result.stdout),decode=s=>Uint8Array.from(Buffer.from(s,'base64')),palette=decode(data.palette),{lookup}=createNativeBitmapPaletteTables(palette),resources=Object.entries(data.bmp).map(([name,raw])=>({name,type:'BMP',encoded:decode(raw)}));
 const authored=resources[0].encoded.subarray(54,1074);assert.equal(createHash('sha256').update(authored).digest('hex'),'1f9e15d73701d114f4eadb027e8667139d05039c604854ec6f32f9a3b1d7580e');for(const row of resources)assert.deepEqual(row.encoded.subarray(54,1074),authored);
 const mapped=i=>{const b=authored[i*4],g=authored[i*4+1],r=authored[i*4+2];return lookup[((b&240)<<4)|(g&240)|(r>>>4)];};assert.deepEqual([...authored.subarray(884,887)].reverse(),[210,138,136]);assert.deepEqual([...palette.subarray(884,887)].reverse(),[151,100,66]);assert.notEqual(mapped(221),221);
 let calls=0;const service=createNativeBunnyLooks([{modules:[{container:'Catz/Bunny.cat',resources:Object.entries(data.lnz).map(([name,raw])=>({name,type:'LNZ',encoded:decode(raw)}))}]}],{resources},{palette:()=>{calls++;return{palette,lookup};}});assert.equal(calls,0,'palette unavailable during construction');
 const merged=service.text(nul('\\ptzfiles\\cat\\bn\\bn.lnz')),pink=parse(merged,0),whiteRows=parse(merged,3),rawWhite=parse(Uint8Array.from([...decode(data.lnz.BN),0]),0);assert.deepEqual(whiteRows,rawWhite,'original white BN remains byte-semantic unchanged');assert.equal(calls,1);assert.equal(service.text(nul('bn.lnz')),merged);assert.equal(calls,1,'resolved palette and merged text are cached');
 const realPackets=[{modules:[{container:'Catz/Bunny.cat',resources:Object.entries(data.lnz).map(([name,raw])=>({name,type:'LNZ',encoded:decode(raw)}))}]}];
 const make=(bundle={resources},tables={palette,lookup},packets=realPackets)=>createNativeBunnyLooks(packets,bundle,{palette:()=>tables});
 assert.throws(()=>make({resources:resources.slice(1)}).text(nul('bn.lnz')),/authored palette/);
 const mismatched=resources.map(row=>({...row,encoded:row.encoded.slice()}));mismatched[1].encoded[54]^=1;
 assert.throws(()=>make({resources:mismatched}).text(nul('bn.lnz')),/disagree/);
 const malformed=resources.map(row=>({...row,encoded:row.encoded.slice()}));malformed[0].encoded[28]=24;
 assert.throws(()=>make({resources:malformed}).text(nul('bn.lnz')),/unsupported authored palette/);
 assert.throws(()=>make(undefined,{palette:new Uint8Array(4),lookup}).text(nul('bn.lnz')),/initialized native palette/);
 assert.throws(()=>make(undefined,{palette,lookup:new Uint8Array(4096).fill(8)}).text(nul('bn.lnz')),/cannot be represented/);
 const invalidPackets=structuredClone(realPackets),invalid=invalidPackets[0].modules[0].resources.find(row=>row.name==='BUNNYPINK');invalid.encoded=ascii(String.fromCharCode(...invalid.encoded).replace('221','999'));
 assert.throws(()=>make(undefined,undefined,invalidPackets).text(nul('bn.lnz')),/invalid colour index/);
 const rows=pink['[Ballz Info]'].map(nul),section={index:0},lnz={field8:67,fieldc:0,field10:0,fieldffd4:0,fieldffd8:new Int32Array(15),field15110:new Int32Array(14),field8cc:{field0:[{},{},{}],field4:3,field8:3},field8dc:Array.from({length:512},()=>({field0:-1,field4:1,field8:{field0:null,field4:0,field8:0}}))};for(const key of['fieldd7d4','fielddfd4','fielde7d4','fieldefd4','field1ca70','field1d270','fieldf7d4'])lnz[key]=new Int32Array(512);
 const world={getNativeLnzParserLocale:()=>'C'};createNativeLnzBallInfo(world,{nextLine:()=>rows[section.index++]??null,availableGroups:v=>createNativeLnzLoading(world).availableGroups(v),fixTextures:v=>createNativeLnzAddedBalls(world).fixTextures(v)}).loadBallInfo(lnz,section);
 assert.equal(lnz.fieldd7d4[24],mapped(221),'pink head must retain authored pink rather than active-palette brown');assert.equal(lnz.fieldd7d4[14],mapped(65),'authored near-white eye must not become brown');assert.deepEqual(pink['[256 Eyelid Color]'],[String(mapped(221))]);
 assert.equal(mapped(33),185,'the old palette conversion crossed the native texture cutoff');
 assert.equal(lnz.fieldd7d4[8],33,'materialized ear keeps its texture-enabling color');
 for(const value of[0,1,2,3]){
  const profile=parse(merged,value),numbers=line=>line.match(/-?\d+(?:\.\d+)?/g).map(Number),balls=profile['[Ballz Info]'].map(numbers),added=profile['[Add Ball]'].map(numbers),paint=profile['[Paint Ballz]'].map(numbers);
  for(const i of[8,9,10,11])assert.deepEqual([balls[i][0],balls[i][7]],[33,1]);
  for(const i of[80,82,83,85,92,93])assert.deepEqual([added[i-67][4],added[i-67][13]],[33,1]);
  for(const i of[81,84,87,89])assert.deepEqual([added[i-67][4],added[i-67][13]],[15,2]);
  if(value!==3)for(const i of[14,15])assert.deepEqual([balls[i][0],balls[i][7]],[mapped(65),-1],'eyes retain their corrected flat color');
  if(value===0||value===1){assert.deepEqual([paint[0][0],paint[0][5],paint[0][10]],[6,75,2],'chest paint retains its authored texture and shade5');assert.equal(mapped(75),119,'old chest conversion changed shade5 to9');}
  if(value===0)assert.deepEqual([balls[24][0],balls[24][7]],[mapped(221),1],'pink face remains corrected flat pink');
  if(value===2)assert.deepEqual([balls[37][0],balls[37][7]],[mapped(221),1],'albino nose remains corrected flat pink');
  if(value===1){
   for(const i of[90,91])assert.deepEqual([added[i-67][4],added[i-67][13]],[mapped(43),-1]);
   for(const i of[86,88])assert.deepEqual([added[i-67][4],added[i-67][13]],[mapped(215),1],'existing ear-root palette mapping stays intact');
   assert.deepEqual([balls[24][0],balls[24][7]],[59,1],'existing brown face215->59 texture behavior stays intact');
  }
 }
 let checked=0,textured=0;
 for(const [value,name]of[[0,'BUNNYPINK'],[1,'BUNNYBROWN'],[2,'BUNNYALBINO'],[3,'BN']]){
  const corrected=parse(merged,value),original=parse(Uint8Array.from([...decode(data.lnz[name]),0]),0);
  for(const[key,cols,texture]of[['[Ballz Info]',[0,1],7],['[Paint Ballz]',[5,6],10],['[Add Ball]',[4,5],13]]){
   const nums=line=>line.match(/-?\d+(?:\.\d+)?/g)?.map(Number)??[],a=corrected[key].map(nums),b=original[key].map(nums);assert.equal(a.length,b.length);
   for(let i=0;i<b.length;i++){
    checked++;const control=b[i][texture]>=0&&b[i][cols[0]]>=10&&b[i][cols[0]]<150;if(control)textured++;
    for(let k=0;k<b[i].length;k++){
     const n=b[i][k],label=`${name} ${key} row${i} column${k}`;
     if(key==='[Ballz Info]'&&i===44&&k===7&&['BUNNYBROWN','BUNNYPINK'].includes(name))assert.equal(a[i][k],a[3][k],'tail puff texture matches body');
     else if(name==='BN'||!cols.includes(k)||n<0||[0,8,9,255].includes(n)||control&&k===cols[0])assert.equal(a[i][k],n,label);
     else {const o=n*4,unchanged=[0,1,2].every(c=>authored[o+c]===palette[o+c]);assert.equal(a[i][k],unchanged?n:mapped(n),label);}
    }
   }
  }
 }
 assert.equal(checked,442,'all four original Ballz/Add/Paint material rows');assert.equal(textured,268,'every originally active texture keeps its native color/shade control');
});

function parsedMember(service,seed,{adopting=false,saved=null}={}){
 const section={field0:new Uint8Array(260),field104:0,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field170:{field0:[],field4:0,field8:0},field17c:{field0:[],field4:0,field8:0,fieldc:0,field10:null,field14:-1}},random=new NativeRandom(1);
 const world={nativeBunnyLooks:service,getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom:n=>random.reseed(n),nextNativeLnzSectionRandom:()=>random.next(),getNativeLnzSectionTickCount:()=>170,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){},readNativeLnzSectionResource:(_s,_n,_l,source)=>source,parseNativeLnzSectionResource:(s,b)=>createNativeLnzParser(world).parse(s,b.slice())};
 const load=()=>createNativeLnzSections(world).reload(section,nul('bn.lnz'),seed,{},saved);if(adopting)service.withAdoption(load);else load();
 const ball=section.field17c.field0.slice(0,section.field17c.field4).find(e=>text(e.field0)==='[Ballz Info]');
 return{section,look:text(ball.field4[0]).trim()};
}
// Since 2026-11-23 the adoption rule is asked where the seed is drawn (native-lnz-loading.js), not at every read:
// a seed that is given keeps its look, in an adoption too. The rule gives a drawn seed a classic look (white, albino or
// brown: an old-style seed at or just after it, never pink) or a coat code (tests/petz/native-bunny-coats.test.mjs).
test('a given seed keeps its look in an adoption too; the adoption rule never gives pink; existing pink stays',()=>{
 const service=createNativeBunnyLooks([packet()],looks);let pinkSeed;
 for(let seed=1;seed<60;seed++){
  const old=parsedMember(service,seed),fresh=parsedMember(service,seed,{adopting:true});
  assert.equal(fresh.look,old.look);assert.equal(fresh.section.field104,seed,'a seed that is given is kept');
  if(old.look==='pink-ball')pinkSeed??=seed;
  assert.equal(service.adoptionSeed(nul('bn.lnz'),seed),seed,'outside an adoption the rule is not applied');
  const adopted=service.withAdoption(()=>service.adoptionSeed(nul('bn.lnz'),seed));assert.equal(adopted,nativeBunnyAdoptionSeed(seed));
  assert.equal(service.withAdoption(()=>service.adoptionSeed(nul('bnkit.lnz'),seed)),seed,'only bn.lnz');
  if(isNativeBunnyCoatSeed(adopted))assert.equal(service.withAdoption(()=>service.adoptionSeed(nul('bn.lnz'),adopted)),adopted,'a coat code is kept');
  else{assert.ok(adopted>=seed&&adopted-seed<=8);assert.notEqual(parsedMember(service,adopted).look,'pink-ball','a classic look, never pink');}
 }
 assert.ok(pinkSeed);assert.equal(parsedMember(service,pinkSeed).look,'pink-ball');
 const failure=Error('initializer failed');assert.throws(()=>service.withAdoption(()=>{throw failure;}),e=>e===failure);assert.equal(parsedMember(service,pinkSeed).look,'pink-ball','scope restored on failure');
 const saved=mergeNativeBunnyLooks(ascii(white),ascii(base('albino')),ascii(base('brown')),ascii(base('pink'))),copy=saved.slice();
 assert.equal(parsedMember(service,pinkSeed,{adopting:true,saved}).look,'pink-ball','caller-owned saved text wins');assert.deepEqual(saved,copy);
 const member=()=>({field8b8:null,field8b0:{field0:nul('bn.lnz'),field104:0},field33a8:nul('bnkit.lnz')}),adult=member(),young=member(),root={field8b8:null,field1e274:adult,field3c4e8:young,field5a75c:0};
 const world={loadPetLnzMember(_actor,lnz,_name,_ref,seed){const loaded=parsedMember(service,seed);lnz.field8b0=loaded.section;lnz.look=loaded.look;}};
 service.withAdoption(()=>createNativePetLnzLoading({execution:{}},world).loadMembers(root,nul('bn.lnz'),pinkSeed,null,()=>null));
 assert.equal(root.field5a75c,pinkSeed);assert.equal(root.field5a75c,adult.field8b0.field104);assert.equal(young.field8b0.field104,root.field5a75c);assert.equal(adult.look,'pink-ball');
});
