// BUNNYALBINO, BUNNYBROWN and BUNNYPINK as extra looks (port switch). Bunny.cat
// ships them unreferenced, without a sound list or a baby LnZ. web/native-bunny-looks.js
// merges them into BN.lnz at load: BN's structure, sounds and [Little one], and each
// look's colours, textures and paint under one #4.A choice of the pet's LnZ seed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createNativeLnzParser} from '../web/native-lnz-parser.js';
import {createNativeLnzSections} from '../web/native-lnz-sections.js';
import {mergeNativeBunnyLooks,nativeBunnyLooksPacket,createNativeBunnyLooks} from '../web/native-bunny-looks.js';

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
 const root=fileURLToPath(new URL('..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??join(root,'.venv','Scripts','python.exe');
 const result=spawnSync(python,['-c',`import json,base64; from petz.assets import PeFile; from pathlib import Path; p=PeFile(Path(r'${process.env.PETZ_GAME_DIR}')/'Resource/Catz/Bunny.cat'); print(json.dumps({r.name.upper():base64.b64encode(p.data[r.offset:r.offset+r.size]).decode() for r in p.resources if r.kind=='LNZ'}))`],{cwd:root,encoding:'utf8',maxBuffer:1<<24});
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
