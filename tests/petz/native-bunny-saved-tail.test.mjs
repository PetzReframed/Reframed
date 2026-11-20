import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {materializedBunnyLook,repairMaterializedBunnyTail} from '../../web/petz/native-bunny-looks.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeLnzBallInfo} from '../../web/petz/native-lnz-ball-info.js';
import {createNativeLnzLoading} from '../../web/petz/native-lnz-loading.js';
import {createNativeLnzAddBallSections} from '../../web/petz/native-lnz-add-ball-sections.js';
import {createNativeLnzAddedBalls} from '../../web/petz/native-lnz-added-balls.js';
import {createNativeLnzLinesPaint} from '../../web/petz/native-lnz-lines-paint.js';
import {createNativeLnzMaterializedWriting} from '../../web/petz/native-lnz-materialized-writing.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {createNativeBunnyLooks} from '../../web/petz/native-bunny-looks.js';
import {createNativeBitmapPaletteTables} from '../../web/petz/native-texture-codec.js';
import {createNativeLnzSections} from '../../web/petz/native-lnz-sections.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {createNativeLnzParser} from '../../web/petz/native-lnz-parser.js';
const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),decode=s=>Uint8Array.from(Buffer.from(s,'base64'));
function selected(source,letter){const section={field104:13,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field17c:{field0:Array(8),field4:0,field8:8,fieldc:0,field10:null,field14:-1}},world={getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom(){},nextNativeLnzSectionRandom:()=>20,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){}};section.field108[0]=letter;createNativeLnzParser(world).parse(section,source.slice());return new Map(section.field17c.field0.slice(0,section.field17c.field4).map(e=>[text(e.field0),e.field4.slice(0,e.field8).map(text).filter(s=>s.trim())]));}
function materialize(rows,resources){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owner=heap.hostServices.allocateNativePetConstruction(0x1e274),lnz=createNativeLnzStorage(heap,owner),stream={},chunks=[];
 const world={...heap.hostServices,getNativeLnzParserLocale:()=>'C',getNativeLnzPaintColorScratch:()=>new Uint8Array(28),getNativeLnzMaterializedWritingStackBytes:n=>new Uint8Array(n),getNativeLnzMaterializedMetadataStackBytes:n=>new Uint8Array(n),getNativeLnzClothingWritingStackBytes:n=>new Uint8Array(n),getNativeLnzMaterializedSectionsStackBytes:n=>new Uint8Array(n),writeNativeLnzOutputStream(_s,b,n){chunks.push(String.fromCharCode(...b.subarray(0,n)));},flushNativeLnzOutputStream(){}};
 lnz.field8=67;lnz.field14=2;lnz.field18=1;for(let i=0;i<10;i++)new DataView(owner.buffer,owner.byteOffset).setInt32(0x874+i*4,-1,true);
 const textures=rows.get('[Texture List]');lnz.field8cc.field0=world.allocateNativePetConstruction(textures.length*4);lnz.field8cc.field4=lnz.field8cc.field8=lnz.field8d8=textures.length;
 for(let i=0;i<textures.length;i++){
  const [path,mode]=textures[i].trim().split(/\s+/),name=path.split('\\').pop().replace(/\.bmp$/i,'').toUpperCase(),b=resources.find(r=>r.name===name).bytes,d=new DataView(b.buffer,b.byteOffset,b.byteLength),raw=world.allocateNativePetConstruction(0x144),texture=createNativeTextureStorage(raw);texture.field0=NATIVE_TEXTURE_VTABLE;
  const v=new DataView(raw.buffer,raw.byteOffset);v.setInt32(12,d.getInt32(18,true),true);v.setInt32(16,Math.abs(d.getInt32(22,true)),true);raw.set(z(path),0x18);raw[0x11c]=Number(mode)!==0;v.setInt32(0x120,-1,true);heap.writePointer(lnz.field8cc.field0,i*4,texture);
 }
 let input=[],index=0;const nextLine=()=>input[index++]??null,choose=name=>{input=(rows.get(name)??[]).map(z);index=0;};
 choose('[Ballz Info]');createNativeLnzBallInfo(world,{nextLine,availableGroups:l=>createNativeLnzLoading(world).availableGroups(l),fixTextures:l=>createNativeLnzAddedBalls(world).fixTextures(l)}).loadBallInfo(lnz,{});
 choose('[Add Ball]');createNativeLnzAddBallSections(world,{nextLine}).loadAddBall(lnz,{});
 choose('[Paint Ballz]');createNativeLnzLinesPaint(world,{nextLine}).loadPaintBallz(lnz,{});lnz.fielddfd4.set(lnz.fieldd7d4);
 createNativeLnzMaterializedWriting(world).write(lnz,stream);assert.equal(heap.stackDiagnostics().frames,0);
 return z(chunks.join(''));
}
function reloadSaved(service,name,saved){
 const section={field0:new Uint8Array(260),field104:0,field194:0,field108:new Int32Array(26),field198:{field0:[],field4:0,field8:0},field170:{field0:[],field4:0,field8:0},field17c:{field0:[],field4:0,field8:0,fieldc:0,field10:null,field14:-1}},random=new NativeRandom(1);let read;
 const world={nativeBunnyLooks:service,getNativeLnzParserLocale:()=>'C',seedNativeLnzSectionRandom:n=>random.reseed(n),nextNativeLnzSectionRandom:()=>random.next(),getNativeLnzSectionTickCount:()=>170,allocateNativePetConstruction:n=>Array(n/4),freeNativePetConstruction(){},reportNativeLnzParserWarning(){},readNativeLnzSectionResource:(_s,_n,_l,source)=>{read=source;return source;},parseNativeLnzSectionResource:(s,b)=>createNativeLnzParser(world).parse(s,b.slice())};
 createNativeLnzSections(world).reload(section,z(name),13,{},saved);assert.equal(section.field104,13,'existing saved seed unchanged');
 return{read,sections:new Map(section.field17c.field0.slice(0,section.field17c.field4).map(e=>[text(e.field0),e.field4.slice(0,e.field8).map(text)]))};
}
test('actual original brown/pink consumers and native writer produce repairable saved payload; edits remain untouched',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const result=spawnSync(process.env.PETZ_TEST_PYTHON??'.venv/Scripts/python.exe',['-c',String.raw`import json,base64,os;from pathlib import Path;from server.petz.assets import PeFile;p=Path(os.environ['PETZ_GAME_DIR']);b=PeFile(p/'Resource/Catz/Bunny.cat');r=PeFile(p/'Resource/Petz 5 Rez.dll');enc=lambda x:base64.b64encode(x).decode();print(json.dumps({'lnz':{x.name.upper():enc(b.data[x.offset:x.offset+x.size]) for x in b.resources if x.kind=='LNZ'},'bmp':{x.name.upper():enc(r.data[x.offset:x.offset+x.size]) for x in r.resources if x.kind=='BMP' and x.name.upper() in ['TERRYPINK','BUNNYBROWN2','BUNNYTAN','BUNNYGREY','COTTONWHITE','COTTONGREY']},'palette':enc((p/'Petz 5.exe').read_bytes()[8233768+54:8233768+1078])}))`],{encoding:'utf8',maxBuffer:1<<24});assert.equal(result.status,0,result.stderr);
 const data=JSON.parse(result.stdout),resources=Object.entries(data.bmp).map(([name,b])=>({name,type:'BMP',encoded:decode(b),bytes:decode(b)})),palette=decode(data.palette),{lookup}=createNativeBitmapPaletteTables(palette),service=createNativeBunnyLooks([{modules:[{container:'Catz/Bunny.cat',resources:Object.entries(data.lnz).map(([name,b])=>({name,type:'LNZ',encoded:decode(b)}))}]}],{resources},{palette:()=>({palette,lookup})});
 const literal=createNativeBunnyLooks([{modules:[{container:'Catz/Bunny.cat',resources:Object.entries(data.lnz).map(([name,b])=>({name,type:'LNZ',encoded:decode(b)}))}]}],{resources});
 const authored=resources.find(r=>r.name==='TERRYPINK').bytes.subarray(54,1074);
 function oldPalette(rows){
  for(const [section,columns]of[['[Ballz Info]',[0,1]],['[Paint Ballz]',[5,6]],['[Add Ball]',[4,5]]])rows.set(section,rows.get(section).map(line=>{
   let column=0;return line.replace(/-?\d+(?:\.\d+)?/g,token=>{const value=Number(token);if(!columns.includes(column++)||value<0||[0,8,9,255].includes(value))return token;
    const offset=value*4;if([0,1,2].every(c=>authored[offset+c]===palette[offset+c]))return token;
    return String(lookup[((authored[offset]&240)<<4)|(authored[offset+1]&240)|(authored[offset+2]>>>4)]);
   });
  }));return rows;
 }
 for(const [generation,sourceService]of[['palette-corrected',service],['earlier-literal',literal],['old-palette',literal],['ears-only',service]])for(const letter of[0,1]){
  const rows=selected(sourceService.text(z('bn.lnz')),letter);if(generation==='old-palette')oldPalette(rows);if(generation==='ears-only')rows.set('[Paint Ballz]',oldPalette(selected(literal.text(z('bn.lnz')),letter)).get('[Paint Ballz]'));let n=0;rows.get('[Ballz Info]')[44]=rows.get('[Ballz Info]')[44].replace(/-?\d+(?:\.\d+)?/g,t=>++n===8?'2':t);
  const profile=z([...rows].map(([h,r])=>h+'\n'+r.join('\n')+'\n').join('\n')),expected=materializedBunnyLook(profile,resources),saved=materialize(rows,resources),copy=saved.slice(),fixed=repairMaterializedBunnyTail(saved,[expected]);
  assert.notEqual(fixed,saved,generation+' ordinary materialized payload must be recognized');assert.deepEqual(service.repairSaved(z('bn.lnz'),saved),fixed,'live service recognizes both historical generations');assert.deepEqual(service.repairSaved(z('bnkit.lnz'),saved),fixed,'saved juvenile BN include name');assert.equal(service.repairSaved(z('other.lnz'),saved),saved,'other breeds untouched');assert.deepEqual(saved,copy,'saved caller bytes untouched');const before=text(saved),after=text(fixed);assert.equal(before.length,after.length);assert.equal([...before].filter((c,i)=>c!==after[i]).length,1);assert.equal(repairMaterializedBunnyTail(fixed,[expected]),fixed,'idempotent');
  const loaded=reloadSaved(service,'bn.lnz',saved);assert.deepEqual(loaded.read,fixed,'actual supplied-text reload repairs before native parsing');assert.equal(Number(loaded.sections.get('[Ballz Info]')[44].trim().split(/\s+/)[7]),1);
  if(generation==='old-palette'){
   assert.equal(Number(loaded.sections.get('[Ballz Info]')[8].trim().split(/\s+/)[0]),185,'saved ear colour is not migrated');
   assert.equal(Number(loaded.sections.get('[Add Ball]')[13].trim().split(/\s+/)[4]),185,'saved outer-ear addball colour is not migrated');
  }
  const oldPaint=generation==='old-palette'||generation==='ears-only';
  assert.equal(Number(loaded.sections.get('[Paint Ballz]')[0].trim().split(/\s+/)[5]),oldPaint?119:75,'saved chest paint keeps its original shade control');
  if(generation==='ears-only')assert.equal(Number(loaded.sections.get('[Ballz Info]')[8].trim().split(/\s+/)[0]),33,'ear-only generation remains unchanged apart from tail');
  const juvenile=z(before+'\n[Ball Size Override]\n44, 23\n[Fuzz Override]\n44, 7\n');const kitLoaded=reloadSaved(service,'bnkit.lnz',juvenile);assert.deepEqual(kitLoaded.sections.get('[Ball Size Override]').filter(s=>s.trim()),['44, 23']);assert.deepEqual(kitLoaded.sections.get('[Fuzz Override]').filter(s=>s.trim()),['44, 7']);assert.equal(Number(kitLoaded.sections.get('[Ballz Info]')[44].trim().split(/\s+/)[7]),1,'juvenile source repaired without dropping overrides');
  const padded=new Uint8Array(saved.length+17);padded.set(saved);padded.fill(165,saved.length);const paddedFixed=repairMaterializedBunnyTail(padded,[expected]);assert.deepEqual(paddedFixed.subarray(saved.length),padded.subarray(saved.length),'trailing buffer padding preserved');
  const scientificRows=before.split('\n'),tailIndex=scientificRows.indexOf('[Ballz Info]')+45;scientificRows[tailIndex]=scientificRows[tailIndex].replace(/^(-?\d+)/,'$1e0');const scientific=z(scientificRows.join('\n'));const scientificFixed=repairMaterializedBunnyTail(scientific,[expected]);assert.notEqual(scientificFixed,scientific,'equivalent numeric tokenization matches actual rewrite');assert.equal(text(scientificFixed).match(/e0/g)?.length,1,'earlier exponent token preserved');
  for(const section of['[Ballz Info]','[Add Ball]','[Paint Ballz]']){if(!before.includes(section+'\n'))continue;const start=before.indexOf(section+'\n')+section.length+1,edited=z(before.slice(0,start)+before.slice(start).replace(/\d/,d=>String((Number(d)+1)%10)));assert.equal(repairMaterializedBunnyTail(edited,[expected]),edited,section+' custom edit preserved');}
  const custom=z(before.replace('bunny','custom'));assert.equal(repairMaterializedBunnyTail(custom,[expected]),custom,'texture edit preserved');assert.equal(reloadSaved(service,'bn.lnz',custom).read,custom,'actual loader preserves customized source identity');
 }
 for(const sourceService of[service,literal]){
  const rows=selected(sourceService.text(z('bn.lnz')),2),saved=materialize(rows,resources),copy=saved.slice();
  for(const name of['bn.lnz','bnkit.lnz']){assert.equal(service.repairSaved(z(name),saved),saved,'albino has no tail repair');assert.equal(reloadSaved(service,name,saved).read,saved,'native-written albino source identity preserved');}
  assert.deepEqual(saved,copy);
 }
 // White's COTTONGREY is a restored Petz 4 resource, absent from this Petz 5
 // extraction. Exercise its original supplied LnZ directly without substituting a texture.
 const white=z([...selected(service.text(z('bn.lnz')),3)].map(([h,r])=>h+'\n'+r.join('\n')+'\n').join('\n')),whiteCopy=white.slice();
 for(const name of['bn.lnz','bnkit.lnz']){assert.equal(service.repairSaved(z(name),white),white,'white has no tail repair');assert.equal(reloadSaved(service,name,white).read,white,'white supplied source identity preserved');}
 assert.deepEqual(white,whiteCopy);
});
