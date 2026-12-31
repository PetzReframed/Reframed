import test from 'node:test';import assert from 'node:assert/strict';
import {readRehomingPet,readSavedPetBreedPaths,RehomingPetFileError} from '../../web/petz/browser-rehoming-pet-file.js';
import {identifyLocalPetFile,localPetKind,LOCAL_PET_VERSIONS} from '../../web/petz/browser-local-pet-files.js';
import {createUiAvailability} from '../../web/shared/ui-availability.js';
import {BrowserCheatRefusal} from '../../web/petz/browser-cheat-options.js';
import {createBrowserLocalFilesPets} from '../../web/petz/browser-local-files-pets.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserHexSettings} from '../../web/petz/browser-hex-options.js';
import {browserHexActorKey,browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {LocalFileError} from '../../web/petz/browser-local-files-types.js';
import {prepareLocalPetImportFiles} from '../../web/petz/browser-local-pet-upload.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createNativePetSaveFileLoading} from '../../web/petz/native-pet-save-file-loading.js';
import {authoredCurrentSave,setupAuthoredSave} from './native-authored-save-fixture.mjs';
import {ADOPTION_NAMES,LEGACY_NAMES,TEST_PETS} from './test-pets.js';
// The pets of these files are named by role (tests/petz/test-pets.js): the Petz 5 and Petz 3 pets by the adoption names
// (in name order), the Petz II, Catz 1.0 and Dogz 1.0 pets by the roles petzII, catz1 and dogz1.
const {adopted:FIRST,secondAdopted:SECOND,thirdAdopted:THIRD,fourthAdopted:FOURTH}=ADOPTION_NAMES,{petzII:PETZ2,catz1:CATZ1,dogz1:DOGZ1}=LEGACY_NAMES;

test('legacy import stages the exact Windows-1252 filename and preserves the selected payload',()=>{
 const bytes=Uint8Array.of(0x92,0x80,0xff),file={name:'D’Art€.pet',bytes,mtime:675};
 const staged=prepareLocalPetImportFiles([file]);
 assert.equal(staged?.[0].name,'D\x92Art\x80.pet');
 assert.equal(staged[0].bytes,bytes);
 assert.equal(staged[0].mtime,675);
 assert.equal(file.name,'D’Art€.pet');
 for(const name of ['x\x81.pet','x\x7f.pet','../x.pet','x\\y.pet','x:y.pet','x∕y.pet','猫.pet','.','..'])
  assert.equal(prepareLocalPetImportFiles([{...file,name}]),undefined,name);
 assert.equal(prepareLocalPetImportFiles(null),null);
});
// File > Local Files' Petz folder: which game a pet file comes from (browser-local-pet-files.js, every file built here,
// none taken from a game or a player), and the game's side of the folder (browser-local-files-pets.js) over the real
// virtual filesystem with a recorded roster and pet removal.
const enc=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=enc('p.f.magicpetzIII\0'),FAMILY=enc('PfMaGiCpEtZIII\0'),PICTURE=enc('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,3);
const i32=v=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,v,true);return b;};
const cat=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const zeros=n=>new Uint8Array(n),text=v=>cat(i32(v.length),enc(v)),sum=b=>{let s=0;for(const v of b)s+=v;return s&0xffff;};
const ancestry=(name,adopter)=>cat(zeros(16),text(name),text('Calico'),text(adopter),zeros(12),zeros(1),Uint8Array.of(0,0));
const genome=()=>{const half=cat(...[41,22,25].map(n=>cat(i32(n),zeros(15*n))));return cat(half,half);};
const picture=()=>{const d=new Uint8Array(40+25920),v=new DataView(d.buffer);v.setUint32(0,40,true);v.setInt32(4,108,true);v.setInt32(8,80,true);v.setUint16(12,1,true);v.setUint16(14,24,true);return d;};
// A saved pet in the game's layout. version 0xacb0003 (Petz 5) or 0xacb0002 (Petz 3 and Petz 4: 0xd04 appearance bytes,
// no litter count, no game results). unborn: one unborn kitten (Petz 3/4); child: a dependent newborn kept in her file.
// traits: the nine saved trait values; lnz: the bytes of each LnZ text (the adult's and the juvenile's, without the NUL).
function buildPet({version=0x0acb0003,name=FIRST,breed='Calico',path=null,species=0,unborn=false,child=false,guid=1,sex=1,spayed=0,traits=Array(9).fill(50),lnz=enc('[Species]\n1\n'),comment='Likes yarn'}={}){
 const old=version===0x0acb0002,header=new Uint8Array(0x330),view=new DataView(header.buffer);view.setInt16(0,3000,true);header.set(enc(name),2);header.set(enc(breed),0x102);header.set(enc(path??`\\Resource\\Catz\\${breed}.cat`),0x202);
 view.setInt32(0x310,species,true);view.setUint32(0x318,version,true);header[0x320]=guid;
 const aggregate=()=>cat(lnz,zeros(1),LNZ_END,lnz,zeros(1),LNZ_END,zeros(4+(old?0xd04:0xdc8)),i32(0));
 const info=({dependent=0,unbornFlag=0,offspring=0,kids=[]})=>cat(STATE,zeros(1+32+1+32+0x960),...traits.map(i32),zeros(10),i32(512),zeros(512),i32(15),zeros(60),i32(512),zeros(2048),zeros(4),STATE,aggregate(),STATE,Uint8Array.of(sex,spayed,dependent,unbornFlag),
  i32(0),i32(0),genome(),...(old?[]:[i32(unbornFlag)]),...(unbornFlag?[genome(),aggregate(),ancestry('Kit','Owner Alpha'),zeros(5)]:[]),STATE,i32(41),zeros(41*23),i32(22),zeros(22*23),zeros(20),FAMILY,zeros(4),ancestry(name,'Owner Alpha'),text('Owner Alpha'),text(comment),zeros(4),i32(0),Uint8Array.of(offspring),...kids,zeros(old?13:77),zeros(12));
 const payload=info({unbornFlag:unborn||child?1:0,offspring:child?1:0,kids:child?[info({dependent:1})]:[]});
 view.setUint16(0x31e,sum(payload),true);view.setUint16(0x31c,sum(header),true);
 const pictures=[picture(),...(child?[picture()]:[])];
 return cat(header,payload,PICTURE,...pictures.map(p=>cat(i32(p.length),p)));
}
// CheckForValidV2Pet's file: the 800-byte header and the 0x81c4-byte body, both checksums (as the native tests build one).
function buildPetzII({name=PETZ2,breed='Calico'}={}){
 const b=new Uint8Array(0x84e4),v=new DataView(b.buffer);v.setInt16(0,3010,true);b.set(enc(name),2);b.set(enc(breed),0x102);v.setInt32(0x318,0x4d3,true);v.setInt32(0x324,12,true);
 v.setUint16(0x31e,sum(b.subarray(0x320)),true);v.setUint16(0x31c,sum(b.subarray(0,0x320)),true);return b;
}
const refusedAs=(work,reason,version)=>assert.throws(work,error=>error instanceof LocalFileError&&error.code==='pet-damaged'&&(reason===undefined||reason.test(error.detail))&&(version===undefined||error.version===version));
const CATZ=`[Catz]\r\npetName=${CATZ1}\r\nAge1=2\r\nCat1=C:\\CATZ\\PTZFILES\\CAT\\RESOURCE\\ASIAMESE.LNZ\r\n`,DOGZ=`[Dogz]\r\nPet Name="${DOGZ1}"\r\nage=3\r\n`+'Your Pet=C:\\DOGZ\\DATA\\BIGDOG.LNZ\r\n',LNZ='[256 Eyelid Color]\r\n20\r\n[256 Ball Color]\r\n1\r\n2\r\n';

test('Petz 5 Local Files displays the embedded Windows-1252 pet and breed names and preserves the picked file',()=>{
 const filename='Chosen–file.pet',bytes=buildPet({name:'M\x8c\x80',breed:'Br\x9a'}),original=bytes.slice();
 assert.deepEqual(identifyLocalPetFile(filename,bytes),{version:'petz5',name:filename,pet:{name:'MŒ€',breed:'Brš',kind:'cat'}});
 assert.deepEqual(bytes,original);
 bytes[2]^=1;
 refusedAs(()=>identifyLocalPetFile(filename,bytes),/header checksum/,'petz5');
});

test('Local Files and breed dependency scans accept native multiline Profile comments',()=>{
 const role=TEST_PETS.maleCat,filename=role.name+'.pet',breed='Archive Shorthair';
 const firstLine='Caf\xe9 \x97 \x80\r\n\tSleeps by the window.\n';
 const comment=firstLine+'x'.repeat(32766-firstLine.length),dib=picture(),thumbnail=cat(i32(dib.length),dib);
 const data=authoredCurrentSave(role,{breed,flags:1,comment,thumbnail}),before=data.slice();
 assert.deepEqual(identifyLocalPetFile(filename,data),{version:'petz5',name:filename,pet:{name:role.name,breed,kind:'cat'}});
 assert.deepEqual([...readSavedPetBreedPaths(data)],['c:\\petz\\resource\\catz\\archive shorthair.cat']);
 assert.deepEqual(data,before);
 const native=setupAuthoredSave(data);
 try{
  assert.equal(native.read(false),true);
  const restored=native.info.field5bbbc;
  assert.equal(restored.field8,32766);
  assert.deepEqual(native.heap.bytes(restored.field4),enc(comment+'\0'));
 }finally{native.retire();}

 const stock=authoredCurrentSave(role,{breed:'Calico',flags:1,comment,thumbnail});
 const legacy=savedPetForPetz4(stock).bytes;
 assert.deepEqual(identifyLocalPetFile(filename,legacy),{version:'petz3',name:filename,pet:{name:role.name,breed:'Calico',kind:'cat'}});
 assert.notEqual(Buffer.from(legacy).indexOf(enc(comment)),-1);

 const multiline=buildPet({comment:firstLine});
 for(const ownPet of [false,true])assert.throws(()=>readRehomingPet(multiline,{ownPet}),/comment has control characters/);
 const tooLong=buildPet({comment:comment+'x'});
 refusedAs(()=>identifyLocalPetFile(filename,tooLong),/comment length count/,'petz5');
 assert.throws(()=>readSavedPetBreedPaths(tooLong),/comment length count/);
 refusedAs(()=>identifyLocalPetFile(filename,buildPet({version:0x0acb0002,comment:comment+'x'})),/comment length count/,'petz3');
 const embeddedNul=buildPet({comment:'first\0second'});
 refusedAs(()=>identifyLocalPetFile(filename,embeddedNul),/comment has control characters/,'petz5');
 assert.throws(()=>readSavedPetBreedPaths(embeddedNul),/comment has control characters/);
});

test('Local Files and Rehome accept the same breed path with Windows case differences',()=>{
 const role=TEST_PETS.maleCat,filename=role.name+'.pet',breed='Archive Shorthair';
 const definitionPath='\\RESOURCE\\catz\\archive shorthair.CAT',dib=picture();
 const data=authoredCurrentSave(role,{breed,definitionPath,flags:1,thumbnail:cat(i32(dib.length),dib)}),before=data.slice();
 assert.deepEqual(identifyLocalPetFile(filename,data),{version:'petz5',name:filename,pet:{name:role.name,breed,kind:'cat'}});
 assert.deepEqual([...readSavedPetBreedPaths(data)],['c:\\petz\\resource\\catz\\archive shorthair.cat']);
 for(const ownPet of [false,true]){
  assert.deepEqual(readRehomingPet(data,{ownPet,breeds:new Set([breed.toLowerCase()])}),{name:role.name,breed,species:'cat'});
  assert.throws(()=>readRehomingPet(data,{ownPet,breeds:new Set()}),/Unknown breed/);
 }
 assert.deepEqual(data,before);

 for(const path of ['\\Other\\Catz\\Archive Shorthair.CAT','\\Resource\\Dogz\\Archive Shorthair.DOG',
  '\\Resource\\Catz\\another breed.CAT','\\Resource\\Catz\\Archive Shorthair.DOG']){
  const invalid=buildPet({breed,path});
  refusedAs(()=>identifyLocalPetFile(filename,invalid),/Unexpected breed path/,'petz5');
  for(const ownPet of [false,true])assert.throws(()=>readRehomingPet(invalid,{ownPet}),/Unexpected breed path/);
 }
});

test('Local Files accepts the longest pet name that fits the native adopted path',()=>{
 const name='Long Pet Name '.repeat(16)+'0123456789',filename=name+'.pet';
 const relativePath='\\Adopted Petz\\'+filename,root='C:\\Petz',fullPath=root+relativePath;
 assert.equal(name.length,234);assert.equal(fullPath.length,259);
 const dib=picture(),thumbnail=cat(i32(dib.length),dib);
 const data=authoredCurrentSave({...TEST_PETS.maleCat,name},{breed:'Calico',flags:1,thumbnail}),before=data.slice();
 assert.deepEqual(identifyLocalPetFile(filename,data),{version:'petz5',name:filename,pet:{name,breed:'Calico',kind:'cat'}});
 assert.deepEqual(data,before);

 const native=setupAuthoredSave(data),fs=createBrowserRuntimeFilesystem({currentDirectory:root,
  files:[{path:fullPath,bytes:data,stat:{ctime:10,mtime:20}}]});
 const pathBuffer=new Uint8Array(260);
 Object.assign(native.world,fs.hostServices,{
  getShlGlobals:()=>({field38:enc(root+'\0')}),getNativeModulePathBuffer:()=>pathBuffer,
 });
 try{
  assert.equal(createNativePetSaveFileLoading(native.world).load(relativePath,native.header,native.info,new Uint8Array(4),false),true);
  assert.deepEqual(pathBuffer,enc(fullPath+'\0'));
  assert.equal(String.fromCharCode(...native.heap.bytes(native.info.field5bbb4.field8).subarray(0,name.length)),name);
  assert.equal(fs.diagnostics().openInputs,0);
 }finally{native.retire();}

 for(const ownPet of [false,true])assert.throws(()=>readRehomingPet(data,{ownPet}),/name cannot be a file name/);
 refusedAs(()=>identifyLocalPetFile(filename,buildPet({name:name+'x'})),/name cannot be a file name/,'petz5');
});

test('Catz and Dogz 1.0 Local Files show Windows-1252 INI names and preserve import bytes',()=>{
 for(const [version,file,ini,kind] of [['catz1','Mine.cat',CATZ.replace(CATZ1,'L\x92\x8c'),'cat'],['dogz1','dogz.ini',DOGZ.replace(DOGZ1,'L\x92\x8c'),'dog']]){
  const bytes=enc(ini),original=bytes.slice();
  assert.deepEqual(identifyLocalPetFile(file,bytes),{version,name:file,pet:{name:'L’Œ',breed:'',kind}});
  assert.deepEqual(bytes,original);
 }
 assert.deepEqual(identifyLocalPetFile('saved.lnz',enc(LNZ)),{version:'dogz1',name:'saved.lnz',part:'colours'});
});

test('legacy Petz binary identification displays printable Windows-1252 names and rejects control bytes',()=>{
 for(const [version,make] of [['petz3',fields=>buildPet({version:0x0acb0002,...fields})],['petz2',buildPetzII]]){
  const data=make({name:'D\x92Art\x80',breed:'\x8cuvre\x97Mix'});
  const original=data.slice();
  assert.deepEqual(identifyLocalPetFile('selected.pet',data),{
   version,name:'selected.pet',pet:{name:'D’Art€',breed:'Œuvre—Mix',kind:'cat'}
  });
  assert.deepEqual(data,original,'the converter still receives the original file bytes');
  for(const byte of [0x1f,0x7f,0x81,0x8d,0x8f,0x90,0x9d]){
   for(const key of ['name','breed']){
    const broken=make({[key]:'A'+String.fromCharCode(byte)+'B'});
    refusedAs(()=>identifyLocalPetFile('selected.pet',broken),/control characters/,version);
   }
  }
 }
});

test('a pet file says by its bytes which game wrote it, and each is read whole first',()=>{
 assert.deepEqual(LOCAL_PET_VERSIONS,['petz5','petz4','petz3','petz2','catz1','dogz1']);
 assert.deepEqual(identifyLocalPetFile(FIRST+'.pet',buildPet()),{version:'petz5',name:FIRST+'.pet',pet:{name:FIRST,breed:'Calico',kind:'cat'}});
 // Petz 3 and Petz 4 write one format, so the bytes say "Petz 3 or Petz 4" (petz3): the Petz 3 importer takes either.
 assert.deepEqual(identifyLocalPetFile(SECOND+'.pet',buildPet({version:0x0acb0002,name:SECOND,breed:'Scottie',path:'\\Resource\\Dogz\\Scottie.dog',species:1})),{version:'petz3',name:SECOND+'.pet',pet:{name:SECOND,breed:'Scottie',kind:'dog'}});
 assert.equal(identifyLocalPetFile(FIRST+'.pet',buildPet({version:0x0acb0002,unborn:true})).version,'petz3','a pregnant Petz 3 or Petz 4 cat: one unborn, no litter count');
 assert.equal(identifyLocalPetFile(FIRST+'.pet',buildPet({version:0x0acb0002,child:true})).version,'petz3','her dependent newborn and its picture follow hers');
 assert.deepEqual(identifyLocalPetFile(PETZ2+'.pet',buildPetzII()),{version:'petz2',name:PETZ2+'.pet',pet:{name:PETZ2,breed:'Calico',kind:'cat'}});
 assert.deepEqual(identifyLocalPetFile(CATZ1+'.cat',enc(CATZ)),{version:'catz1',name:CATZ1+'.cat',pet:{name:CATZ1,breed:'',kind:'cat'}});
 assert.deepEqual(identifyLocalPetFile('dogz.ini',enc(DOGZ)),{version:'dogz1',name:'dogz.ini',pet:{name:DOGZ1,breed:'',kind:'dog'}});
 assert.deepEqual(identifyLocalPetFile('saved.lnz',enc(LNZ)),{version:'dogz1',name:'saved.lnz',part:'colours'},'a Dogz 1.0 dog\'s colours: not a pet alone');
 // Anything else is not a pet: the window identifies it as it would any file.
 for(const [name,bytes]of [['a.bmp',cat(enc('BM'),zeros(60))],['a.wav',cat(enc('RIFF'),zeros(4),enc('WAVE'),zeros(40))],['Calico.cat',cat(enc('MZ'),zeros(0x400))],['tool.pet',cat(enc('MZ'),zeros(0x400))],['notes.txt',enc('hello\r\n')],['empty.pet',zeros(0)],['tiny.bin',zeros(100)],['other.ini',enc('[Settings]\r\nPet Name=No\r\n')]])assert.equal(identifyLocalPetFile(name,bytes),null,name);
 // A file named like a pet that none of these games wrote is refused, its game never guessed.
 const unknown=buildPet();new DataView(unknown.buffer).setUint32(0x318,0x0acb0001,true);
 for(const [name,bytes,detail]of [['tiny.pet',zeros(100),''],['Old.PET',unknown,'0xacb0001']])assert.throws(()=>identifyLocalPetFile(name,bytes),error=>error instanceof LocalFileError&&error.code==='pet-unknown'&&error.detail===detail,name);
});
// The game reads the sex byte and the spayed byte as flags (female, spayed or neutered, when not 0) and keeps their
// values, so the player's own file with other values than 0 and 1 is a pet like any other. A pet from another player
// (the rehoming reader as it is called for one) still has 0 or 1 in both.
test('a pet whose sex or spayed byte is neither 0 nor 1 is read as it is; a pet from another player is not',()=>{
 for(const version of [0x0acb0002,0x0acb0003])for(const [sex,spayed] of [[0,0],[1,1],[2,0],[7,0],[255,0],[1,255],[0,2],[7,255]]){
  const bytes=buildPet({version,sex,spayed}),found=identifyLocalPetFile('x.pet',bytes);
  assert.equal(found.pet.name,FIRST,`version ${version.toString(16)}, sex ${sex}, spayed ${spayed}`);
 }
 assert.equal(readRehomingPet(buildPet()).name,FIRST);
 assert.throws(()=>readRehomingPet(buildPet({sex:7})),/Unexpected sex value 7/);
 assert.throws(()=>readRehomingPet(buildPet({spayed:255})),/Unexpected spayed flag value 255/);
});
// The game's loader reads each of the nine saved trait values as four bytes and the two LnZ texts as bytes up to the
// NUL, with no check, so the player's own file keeps any of them (Local Files, the stored-pet reader, and the check
// before a pet is offered to other players, whose stored copy the server repairs). A pet from another player holds
// what the game writes: traits in 0..100 and LnZ text of printable ASCII, tab, CR and LF.
test('a pet whose saved traits are outside 0..100 or whose LnZ text has other bytes is read as it is; a pet from another player is not',()=>{
 const odd=[-1,101,255,100000,0x7fffffff,-0x80000000,0,100,50],raw=Uint8Array.of(...enc('[Species]\n1\n;'),0xe9,0x80,0xff,1,0x0b,0x0c,0x1a,0x7f,10);
 for(const version of [0x0acb0002,0x0acb0003])for(const options of [{traits:odd},{lnz:raw},{traits:odd,lnz:raw,unborn:true}]){
  const bytes=buildPet({version,...options}),original=bytes.slice(),found=identifyLocalPetFile('x.pet',bytes),label=`version ${version.toString(16)}, ${Object.keys(options)}`;
  assert.equal(found.pet.name,FIRST,label);assert.deepEqual(bytes,original,label+': the file is not changed');
 }
 const own=buildPet({traits:odd,lnz:raw,sex:7,spayed:255,unborn:true});
 assert.equal(readRehomingPet(own,{ownPet:true}).name,FIRST,'the check before a pet is offered');
 assert.deepEqual([...readSavedPetBreedPaths(own)],['c:\\petz\\resource\\catz\\calico.cat'],'the stored pet');
 assert.throws(()=>readRehomingPet(own,{breeds:new Set(['Calico'])}),RehomingPetFileError,'a pet met from another player');
 for(let i=0;i<9;i++)for(const value of [-1,101,-0x80000000,0x7fffffff]){const traits=Array(9).fill(50);traits[i]=value;assert.throws(()=>readRehomingPet(buildPet({traits})),new RegExp(`Saved brain value ${i} is out of range`),`trait ${i} = ${value}`);}
 for(const byte of [1,0x0b,0x0c,0x1a,0x7f,0x80,0xe9,0xff])for(const unborn of [false,true])assert.throws(()=>readRehomingPet(buildPet({lnz:Uint8Array.of(...enc('[Species]\n1\n'),byte),unborn})),/LnZ has characters the game does not write/,`byte ${byte}`);
 // The bounds every reader keeps: the text ends within 65536 bytes and its end marker follows.
 for(const version of [0x0acb0002,0x0acb0003])refusedAs(()=>identifyLocalPetFile('x.pet',buildPet({version,lnz:new Uint8Array(70000).fill(0xe9)})),/LnZ is unterminated or too long/);
});
test('a file that claims a game but fails its reader is refused, with the reader\'s reason, never thrown otherwise',()=>{
 const v3=buildPet({version:0x0acb0002}),v5=buildPet(),v2=buildPetzII();
 for(const [label,data,version]of [['v3',v3,'petz3'],['v5',v5,'petz5']])for(let cut=0x31c;cut<data.length;cut+=997)refusedAs(()=>identifyLocalPetFile('x.pet',data.subarray(0,cut)),undefined,version,label+' cut at '+cut);
 refusedAs(()=>identifyLocalPetFile('x.pet',cat(v3,zeros(1))),/after the pet pictures/);
 const flip=(data,at)=>{const b=data.slice();b[at]^=1;return b;};refusedAs(()=>identifyLocalPetFile('x.pet',flip(v3,0x200)),/header checksum/);
 const noName=v3.slice();noName.fill(0,2,0x102);refusedAs(()=>identifyLocalPetFile('x.pet',noName),/name is empty/);
 const huge=v3.slice(),at=0x330+17+1+32+1+32+0x960+36+10;new DataView(huge.buffer).setInt32(at,0x7fffffff,true);refusedAs(()=>identifyLocalPetFile('x.pet',huge),/saved-color count/);
 refusedAs(()=>identifyLocalPetFile('x.pet',v2.subarray(0,0x84e0)),/size of a Petz II pet/);refusedAs(()=>identifyLocalPetFile('x.pet',flip(v2,0x5000)),/body checksum/);refusedAs(()=>identifyLocalPetFile('x.pet',flip(v2,0x10)),/header checksum/);
 refusedAs(()=>identifyLocalPetFile('x.pet',flip(v5,0x31c)),/checksum/);
 refusedAs(()=>identifyLocalPetFile(CATZ1+'.cat',enc('[Catz]\r\npetName=\r\n')),/names no pet/,'catz1');refusedAs(()=>identifyLocalPetFile('dogz.ini',enc('[Dogz]\r\nPet Name=\r\n')),/names no pet/,'dogz1');
 // An INI with the game's section is that game's pet even without the name: refused, not passed by.
 refusedAs(()=>identifyLocalPetFile('Bad.cat',enc('[Catz]\r\nAge1=2\r\n')),/names no pet \(petName\)/,'catz1');refusedAs(()=>identifyLocalPetFile('dogz.ini',enc('[DOGZ]\r\nage=3\r\n')),/names no pet \(Pet Name\)/,'dogz1');
 refusedAs(()=>identifyLocalPetFile('x.pet',v2.subarray(0,0x84e0)),undefined,'petz2');
 assert.equal(identifyLocalPetFile('big.ini',cat(enc(CATZ),new Uint8Array(70000).fill(32))),null,'a text file over 64 KB is not one of these games\' INI files');
});
test('a pet\'s animal is its breed file\'s folder, or the pig and the bunny the game keeps as a dog and a cat',()=>{
 assert.deepEqual(['\\Resource\\Catz\\Calico.cat','\\Resource\\Dogz\\Mutt.dog','\\Resource\\Pigz\\Pig.pig','\\Resource\\Bunnyz\\Bunny.bunny','\\Resource\\Dogz\\Pig.dog','\\Resource\\Catz\\Bunny.cat'].map(p=>localPetKind(p,0)),['cat','dog','pig','bunny','pig','bunny']);
 assert.equal(localPetKind('',1),'dog');assert.equal(localPetKind('',0),'cat');
});

// The game's side: the files of Adopted Petz, matched to the roster by name and saved GUID.
const ADOPTED='C:\\Petz\\Adopted Petz';
test('Move to Petz uses the saved return filename and refuses an already adopted identity',async()=>{
 const returned='C:\\Petz\\Returned Petz',file=FIRST+'2.pet',bytes=buildPet({name:FIRST,guid:1});
 const files=[{path:returned+'\\'+file,bytes}],calls=[];
 const pets=()=>createBrowserLocalFilesPets({world:{nativeContentSwitch:{petOff:()=>true}},
  filesystem:createBrowserRuntimeFilesystem({files,directories:['C:\\Petz',ADOPTED,returned],currentDirectory:'C:\\Petz'}),
  cheatPets:{remove:()=>assert.fail(),owned:()=>[],apply:async request=>{
   calls.push(request);return {name:FIRST};
  }}});
 assert.equal((await pets().restore({file:'..\\'+file})).code,'missing');
 assert.deepEqual(await pets().restore({file}),{ok:true,name:FIRST,file:FIRST+'.pet'});
 files.push({path:ADOPTED+'\\'+SECOND+'.pet',bytes:buildPet({name:SECOND,guid:1})});
 assert.equal((await pets().restore({file})).code,'pet-adopted');
 assert.deepEqual(calls,[{action:'restore-pet',petId:'returned:'+file}]);
});

test('Returned Petz deletes only the selected saved copy, even with an identical adopted pet',async()=>{
 const {createBrowserNativePetPersistence}=await import('../../web/petz/browser-native-pet-persistence.js');
 const returned='C:\\Petz\\Returned Petz',file=FIRST+'.pet',bytes=buildPet({name:FIRST,guid:1});
 const saves=[ADOPTED,returned].map(folder=>({directory:folder.split('\\').at(-1),name:file,path:folder+'\\'+file,id:'same',bytes,stat:{ctime:10,mtime:20}}));
 const filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',ADOPTED,returned],currentDirectory:'C:\\Petz'});
 const store={loadFiles:async()=>saves,remove:async({path,expectedId})=>{
  assert.equal(path,returned+'\\'+file);assert.equal(expectedId,'same');
  saves.splice(1,1);return true;
 }};
 const persistence=await createBrowserNativePetPersistence({store,filesystem});
 const pets=createBrowserLocalFilesPets({world:{},filesystem,persistence,cheatPets:{remove:()=>assert.fail(),owned:()=>[]}});
 const {exportBrowserPlayerBackup}=await import('../../web/petz/browser-player-backup.js');
 const empty={loadFiles:async()=>[]};
 const backup=()=>exportBrowserPlayerBackup({pets:store,playscenes:empty,photos:empty});
 assert.equal((await backup()).pets,2);
 const request={file,returned:true};
 assert.deepEqual(pets.list(request).map(p=>p.file),[file]);
 assert.deepEqual(pets.read(request).bytes,bytes);
 assert.equal((await pets.remove({...request,file:'..\\Adopted Petz\\'+file})).code,'missing');
 assert.equal((await pets.remove(request)).ok,true);
 assert.deepEqual(pets.list(request),[]);
 assert.equal(pets.read(request).code,'missing');
 assert.deepEqual(pets.read({file}).bytes,bytes);
 assert.equal((await backup()).pets,1);
 assert.deepEqual((await store.loadFiles()).map(row=>row.path),[ADOPTED+'\\'+file]);
});
test('recycling a returned copy preserves its numbered filename and never overwrites an existing pet',async()=>{
 const returned='C:\\Petz\\Returned Petz',file=FIRST+'2.pet',bytes=buildPet(),other=buildPet({guid:2});
 const filesystem=createBrowserRuntimeFilesystem({directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz',files:[{path:ADOPTED+'\\'+file,bytes:other}]});
 let writes=0,saved,removed;
 const store={loadFiles:async()=>[],restoreFiles:async([entry])=>{
  saved=entry;
  return {imported:writes++===0?0:1};
 },remove:async request=>{removed=request;return true;}};
 const persistence=await createBrowserNativePetPersistence({store,filesystem});
 const pets=createBrowserLocalFilesPets({world:{},filesystem,persistence,cheatPets:{remove:()=>assert.fail(),owned:()=>[]}});
 const restore=(name=file,data=bytes)=>pets.restoreReturned({file:name,bytes:data});
 assert.equal((await restore('..\\'+file)).code,'pet-store');
 assert.equal((await restore(file,bytes.slice(0,20))).code,'pet-store');
 assert.equal(writes,0);
 assert.equal((await restore()).code,'pet-exists','another tab already filled the slot');
 assert.equal(pets.read({file,returned:true}).code,'missing');
 assert.deepEqual(await restore(),{ok:true});
 assert.equal(saved.key,'returned petz/'+file.toLowerCase());
 assert.equal(saved.directory,'Returned Petz');
 assert.deepEqual(pets.read({file,returned:true}).bytes,bytes);
 assert.deepEqual(pets.read({file}).bytes,other);
 assert.equal((await restore(file.toUpperCase(),other)).code,'pet-exists');
 assert.equal(writes,2);
 assert.equal((await pets.remove({file,returned:true})).ok,true);
 assert.deepEqual(removed,{path:returned+'\\'+file,expectedId:saved.id});
});
test('Local Files lists only each mounted pet header and downloads the complete independent file',()=>{
 const entries=[SECOND,FIRST].map((name,i)=>{
  const bytes=new Uint8Array(0x330+1024*(i+1));
  bytes.set(enc(name),2);bytes[bytes.length-1]=0xa0+i;
  return {path:ADOPTED+'\\'+name+'.pet',bytes};
 });
 const fs=createBrowserRuntimeFilesystem({files:entries,directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 const reads=[],host=fs.hostServices;
 const filesystem={...fs,hostServices:{...host,fread(...args){
  const count=host.fread(...args);reads.push(count*args[1]);return count;
 }},fileBytes(path){const bytes=fs.fileBytes(path);reads.push(bytes.length);return bytes;}};
 const pets=createBrowserLocalFilesPets({world:{nativeContentSwitch:{petOff:file=>file===SECOND+'.pet'}},filesystem,cheatPets:{remove(){},owned:()=>[]}});
 fs.setLastError(123);
 const before=fs.diagnostics();
 assert.deepEqual(pets.list().map(p=>[p.name,p.size,!!p.disabled]),[[FIRST,entries[1].bytes.length,false],[SECOND,entries[0].bytes.length,true]]);
 assert.deepEqual(reads,[0x330,0x330]);
 assert.deepEqual(fs.diagnostics(),before);assert.equal(fs.getLastError(),123);
 const downloaded=pets.read({file:SECOND+'.pet'}).bytes;
 assert.deepEqual(downloaded,entries[0].bytes);assert.deepEqual(reads,[0x330,0x330,downloaded.length]);
 downloaded.fill(0);assert.deepEqual(fs.fileBytes(entries[0].path),entries[0].bytes);
});
test('Local Files preserves short pet names and propagates deferred and failed reads without open handles',()=>{
 const path=ADOPTED+'\\'+FIRST+'.pet';
 const mounted=bytes=>createBrowserRuntimeFilesystem({files:[{path,bytes,size:8}],directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 const folder=filesystem=>createBrowserLocalFilesPets({world:{},filesystem,cheatPets:{remove(){},owned:()=>[]}});
 const fs=mounted(new Uint8Array(8));
 assert.deepEqual(folder(fs).list().map(p=>[p.name,p.size]),[[FIRST,8]]);
 assert.throws(()=>folder(mounted(null)).list(),/deferred file/);
 const broken={...fs,hostServices:{...fs.hostServices,fread(){throw Error('failed header read');}}};
 assert.throws(()=>folder(broken).list(),/failed header read/);assert.equal(fs.diagnostics().openFiles,0);
 const minimal={...fs,hostServices:{...fs.hostServices,fread:undefined}};
 assert.equal(folder(minimal).list()[0].name,FIRST);
});
const field=(value,size=256)=>{const b=new Uint8Array(size);b.set(enc(value));return b;};
const row=(id,name,breed,guid,path=`\\Resource\\Catz\\${breed}.cat`)=>{const g=new Uint8Array(16);g[0]=guid;return{field0:id,field2:field(name),field102:field(breed),field202:field(path,260),field310:0,field320:g,field330:field(breed)};};
test('File Manager checks the selected adopted file, roster slot and saved identity again before Neglect',async()=>{
 const file=FIRST+'.pet',id=3000,calls=[];
 const filesystem=createBrowserRuntimeFilesystem({files:[{path:ADOPTED+'\\'+file,bytes:buildPet({name:FIRST,guid:1})}],directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 const world={global66aa04:1,global66aa00:[row(id,FIRST,'Calico',1)],global66aa10:[{flag5bbb2:0,field5bc10:null}]};
 const current={id,out:true,canNeglect:true,petId:'actor:1'};
 const pets=createBrowserLocalFilesPets({world,filesystem,cheatPets:{
  owned:()=>[current],remove:()=>assert.fail(),apply:async command=>{calls.push(command);}
 }});
 const [selected]=pets.list(),request={file,id,hexPetKey:selected.hexPetKey};
 assert.equal(selected.canNeglect,true);
 for(const change of [{file:'..\\'+file},{id:id+1},{hexPetKey:browserHexPetKey(row(id,FIRST,'Calico',2).field320)},{hexPetKey:null},{returned:true},{runaway:true}]){
  assert.equal((await pets.neglect({...request,...change})).ok,false);
 }
 world.global66aa00[0].field320[0]=2;
 assert.equal((await pets.neglect(request)).ok,false);
 world.global66aa00[0].field320[0]=1;
 current.canNeglect=false;
 assert.equal(pets.list()[0].canNeglect,false);
 assert.equal((await pets.neglect(request)).ok,false);
 current.canNeglect=true;
 for(const restricted of [{hidden:['menu.options.cheat_options.neglect_pet']},{disabled:['command.61202']},{disabled:['menu.options.cheat_options']}]){
  world.nativeUiAvailability=createUiAvailability(restricted);
  assert.equal((await pets.neglect(request)).code,'pet-action-not-allowed');
 }
 assert.deepEqual(calls,[]);
 world.nativeUiAvailability=createUiAvailability();
 assert.deepEqual(await pets.neglect(request),{ok:true,name:FIRST,file});
 current.out=false;current.petId='case:2';
 assert.deepEqual(await pets.neglect(request),{ok:true,name:FIRST,file});
 assert.deepEqual(calls,[{action:'neglect-pet',petId:'actor:1'},{action:'neglect-pet',petId:'case:2'}]);
});

test('RunAway Petz reads and restores its own copy without deleting or replacing a same-name pet',async()=>{
 const runaway='C:\\Petz\\RunAway Petz',returned='C:\\Petz\\Returned Petz',file=FIRST+'.pet',request={file,runaway:true};
 const files=[runaway,returned,ADOPTED].map((folder,i)=>({path:folder+'\\'+file,bytes:buildPet({name:FIRST,guid:i+1})}));
 const duplicate=SECOND+'.pet';
 files.push({path:runaway+'\\'+duplicate,bytes:buildPet({name:SECOND,guid:3})});
 const filesystem=createBrowserRuntimeFilesystem({files,directories:['C:\\Petz',ADOPTED,runaway,returned],currentDirectory:'C:\\Petz'});
 const world={nativeContentSwitch:{petOff:()=>true}},calls=[];
 let missing=false;
 const pets=createBrowserLocalFilesPets({world,filesystem,cheatPets:{
  owned:()=>[],remove:()=>assert.fail(),apply:async command=>{calls.push(command);if(missing)throw new BrowserCheatRefusal('cheats.refusal.leftPetGone');return{name:FIRST};}
 }});
 assert.deepEqual(pets.list({runaway:true}).map(p=>p.file),[file,duplicate]);
 assert.deepEqual(pets.read(request).bytes,files[0].bytes);
 assert.equal((await pets.remove(request)).code,'pet-delete-not-allowed');
 assert.deepEqual(pets.read({file}).bytes,files[2].bytes);
 assert.equal((await pets.restore({...request,file:'..\\'+file})).code,'missing');
 assert.equal((await pets.restore({...request,file:duplicate})).code,'pet-adopted');
 for(const restricted of [{hidden:['menu.options.cheat_options.restore_pet']},{disabled:['command.61202']},{disabled:['menu.options.cheat_options']}]){
  world.nativeUiAvailability=createUiAvailability(restricted);
  assert.equal((await pets.restore(request)).code,'pet-action-not-allowed');
 }
 assert.deepEqual(calls,[]);
 assert.equal((await pets.restore({file})).ok,true,'Returned keeps its separate Move to Petz action');
 world.nativeUiAvailability=createUiAvailability();
 assert.deepEqual(await pets.restore(request),{ok:true,name:FIRST,file});
 missing=true;
 assert.equal((await pets.restore(request)).reason.key,'cheats.refusal.leftPetGone');
 assert.deepEqual(calls,[{action:'restore-pet',petId:'returned:'+file},{action:'restore-pet',petId:'runaway:'+file},{action:'restore-pet',petId:'runaway:'+file}]);
});

test('a folder switch removes roster entries without deleting saves and restores only enabled pets',async()=>{
 const {createNativeContentSwitch}=await import('../../web/petz/native-content-switch.js');
 const names=[FIRST,SECOND],files=names.map((name,i)=>({path:ADOPTED+'\\'+name+'.pet',bytes:buildPet({name,guid:i+1})}));
 const filesystem=createBrowserRuntimeFilesystem({files,directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 const all=names.map((name,i)=>row(3000+i,name,'Calico',i+1));
 const world={global66aa04:2,global66aa00:all,global66aa10:all.map(()=>({flag5bbb2:0,field5bc10:null}))};
 const owner=world.nativeContentSwitch=createNativeContentSwitch(world);
 const roster=rows=>{world.global66aa00=rows;world.global66aa04=rows.length;};
 const pets=createBrowserLocalFilesPets({world,filesystem,cheatPets:{
  owned:()=>world.global66aa00.map(r=>({id:r.field0,out:false})),remove(){assert.fail('unexpected deletion');},
  async unload(ids){roster(world.global66aa00.filter(r=>!ids.includes(r.field0)));return{ok:true};},
  async rescan(){roster(all.filter((_,i)=>!owner.petOff(names[i]+'.pet')));}
 }});
 const keys=pets.list().map(r=>'petz\\'+r.file.toLowerCase());
 assert.deepEqual(await pets.switchPets(keys),{ok:true});
 assert.deepEqual(pets.list().map(p=>[p.disabled,p.id]),[[true,null],[true,null]]);
 assert.deepEqual(await pets.switchPets(keys.slice(0,1)),{ok:true});
 assert.deepEqual(pets.list().map(p=>p.place),[null,'case']);
 assert.deepEqual(await pets.switchPets([]),{ok:true});
 assert.deepEqual(pets.list().map(p=>p.id),[3000,3001]);
 for(const file of files)assert.deepEqual(filesystem.fileBytes(file.path),file.bytes);
});
function gameSide({removed=[],answer=null}={}){
 // Four pet files: the first and the third are this game's pets; the fourth has no roster row.
 const files=[[FIRST+'.pet',buildPet({name:FIRST,guid:1})],[THIRD+'.pet',buildPet({name:THIRD,guid:2})],[FOURTH+'.pet',buildPet({name:FOURTH,guid:9})],[SECOND+'.pet',buildPet({name:SECOND,guid:7})],['notes.txt',enc('x')]];
 const filesystem=createBrowserRuntimeFilesystem({files:files.map(([name,bytes])=>({path:ADOPTED+'\\'+name,bytes})),directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 // The second's roster row has another GUID: her file is not this game's pet (a copy of an older one), so it is not linked.
 const world={global66aa04:3,global66aa00:[row(3000,FIRST,'Calico',1),row(3001,THIRD,'Siamese',2),row(3002,SECOND,'Calico',8)],global66aa10:[{flag5bbb2:0,field5bc10:null},{flag5bbb2:0,field5bc10:{}},{flag5bbb2:0,field5bc10:null}]};
 const cheatPets={owned:()=>[{id:3000,out:true},{id:3001,out:false},{id:3002,out:false}],remove:async id=>{removed.push(id);return answer?.(id)??{ok:true,name:FIRST};}};
 return createBrowserLocalFilesPets({world,filesystem,cheatPets});
}
test('the folder lists the pet files of Adopted Petz; a file is this game\'s pet only by its pet\'s name and saved GUID',()=>{
 const pets=gameSide(),list=pets.list();
 assert.deepEqual(list.map(p=>[p.file,p.name,p.breed,p.kind,p.place,p.id,p.leave]),[
  [FIRST+'.pet',FIRST,'Calico','cat','out',3000,true],[SECOND+'.pet',SECOND,'Calico','cat',null,null,false],[THIRD+'.pet',THIRD,'Siamese','cat','case',3001,false],[FOURTH+'.pet',FOURTH,'Calico','cat',null,null,false]]);
 assert.ok(list.every(p=>p.size>0));
 assert.throws(()=>createBrowserLocalFilesPets({world:{},filesystem:null,cheatPets:{}}),TypeError);
});
test('Local Files rendering choices follow the saved identity across a rename and stop at a replacement pet',()=>{
 const [first,unmatched,third]=gameSide().list();
 assert.equal(unmatched.hexPetKey,undefined);
 assert.notEqual(first.hexPetKey,third.hexPetKey);
 const guid=Uint8Array.of(1,...zeros(15)),native=setupAuthoredSave(authoredCurrentSave(TEST_PETS.femaleCat,{guid}));
 try{
  assert.equal(native.read(false),true);
  const execution={field0:{address:0x5b7e28},field4b64:native.info,field3694:first.id},actor={execution};
  assert.equal(browserHexActorKey(actor),first.hexPetKey);
  const renamed=row(4000,FOURTH,first.breed,1);
  execution.field3694=renamed.field0;
  assert.equal(browserHexActorKey(actor),browserHexPetKey(renamed.field320));
  const replacement=row(4000,FOURTH,first.breed,2);
  native.info.field5bbb4.field1c.set(replacement.field320);
  assert.equal(browserHexActorKey(actor),third.hexPetKey);
  execution.flag3e14=1;
  assert.equal(browserHexActorKey(actor),null,'a host cannot borrow a pet override');
  execution.flag3e14=0;
  native.info.field5bbb4.field1c.fill(0);
  assert.equal(browserHexActorKey(actor),null);
  assert.equal(browserHexActorKey({execution:{field0:{},field4b64:native.info}}),null);
  assert.equal(browserHexPetKey(guid.subarray(1)),null);
 }finally{native.retire();}
});
test('Local Files matches a large roster by filename once and distinguishes pets with the same name by GUID',t=>{
 const names=Array.from({length:24},(_,i)=>'Pet'+i);
 const rows=names.map((name,i)=>row(3000+i,name,'Calico',i+1));
 rows.unshift(row(5000,names[0],'Wrong breed',91));
 const files=names.map((name,i)=>{
  const bytes=new Uint8Array(0x330);
  bytes.set(enc(name),2);bytes[0x320]=i+1;
  return {path:ADOPTED+'\\'+name+'.pet',bytes};
 });
 const filesystem=createBrowserRuntimeFilesystem({files,directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 const world={global66aa04:rows.length,global66aa00:rows,global66aa10:rows.map(()=>null)};
 const pets=createBrowserLocalFilesPets({world,filesystem,cheatPets:{owned:()=>[],remove:()=>assert.fail()}});
 let folded=0;
 const lower=String.prototype.toLowerCase;
 t.mock.method(String.prototype,'toLowerCase',function(){
  if(/^Pet\d+\.pet$/i.test(this))folded++;
  return lower.call(this);
 });
 const listed=pets.list();
 assert.equal(listed.length,names.length);
 for(const p of listed){assert.equal(p.id,3000+Number(p.name.slice(3)));assert.equal(p.breed,'Calico');}
 assert.ok(folded<=3*names.length+1,'filename case conversions: '+folded);
});
test('Local Files lists and downloads Windows-1252 pet filenames with their display characters',async()=>{
 const raw='M'+String.fromCharCode(0x8c,0x80),name='MŒ€',breed='Br'+String.fromCharCode(0x9a);
 const bytes=buildPet({name:raw,breed,guid:3}),other=buildPet({name:raw+'2',breed,guid:4});
 const filesystem=createBrowserRuntimeFilesystem({directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz',
  files:[{path:ADOPTED+'\\'+raw+'.pet',bytes},{path:ADOPTED+'\\'+raw+'2.pet',bytes:other}]});
 const world={global66aa04:1,global66aa00:[row(3000,raw,breed,3)],global66aa10:[{flag5bbb2:0,field5bc10:null}]};
 const removed=[],pets=createBrowserLocalFilesPets({world,filesystem,cheatPets:{owned:()=>[{id:3000,out:true}],
  async remove(id){removed.push(id);return {ok:true,name:raw};}}});
 const list=pets.list();
 assert.deepEqual(list.map(p=>[p.file,p.name,p.breed,p.id]),[
  [name+'.pet',name,'Brš',3000],[name+'2.pet',name+'2','Brš',null]]);
 assert.deepEqual(pets.read({file:'mœ€.PET'}),{ok:true,name:name+'.pet',bytes});
 assert.deepEqual(await pets.remove({file:name+'2.pet'}),{ok:false,code:'pet-not-loaded'});
 assert.deepEqual(await pets.remove({file:name+'.pet'}),{ok:true,name,file:name+'.pet'});
 assert.deepEqual(removed,[3000]);
});
test('a pet file is read by its name in the folder, which is never a path',()=>{
 const pets=gameSide(),read=pets.read({file:FIRST.toLowerCase()+'.PET'});
 assert.equal(read.ok,true);assert.equal(read.name,FIRST+'.pet');assert.deepEqual(identifyLocalPetFile(read.name,read.bytes).pet.name,FIRST);
 for(const file of ['..\\'+FIRST+'.pet','C:\\Petz\\Adopted Petz\\'+FIRST+'.pet','Nobody.pet',null,42])assert.deepEqual(pets.read({file}),{ok:false,code:'missing'},String(file));
});
test('Delete refuses a pet that replaced a selected pet under the same filename',async()=>{
 const removed=[],pets=gameSide({removed}),[selected,,other]=pets.list();
 const {file,id,hexPetKey}=selected;
 assert.deepEqual(await pets.remove({file,id,hexPetKey:other.hexPetKey}),{ok:false,code:'file-changed'});
 assert.deepEqual(await pets.remove({file,id:other.id,hexPetKey}),{ok:false,code:'file-changed'});
 assert.deepEqual(removed,[]);
 assert.equal((await pets.remove({file,id,hexPetKey})).ok,true);
 assert.deepEqual(removed,[id]);
});

test('Delete is the pet removal Cheat Options had: only a pet of this game, its refusals as the window\'s codes',async()=>{
 const removed=[],pets=gameSide({removed});
 assert.deepEqual(await pets.remove({file:FIRST+'.pet'}),{ok:true,name:FIRST,file:FIRST+'.pet'});assert.deepEqual(removed,[3000]);
 for(const file of [FOURTH+'.pet',SECOND+'.pet'])assert.deepEqual(await pets.remove({file}),{ok:false,code:'pet-not-loaded'},file);
 assert.deepEqual(await pets.remove({file:'Nobody.pet'}),{ok:false,code:'missing'});assert.deepEqual(removed,[3000],'nothing else was asked');
 for(const [code,want]of [['window','pet-window'],['newborn','pet-newborn'],['mother','pet-mother'],['missing','busy'],['put-away','pet-put-away'],['failed','pet-delete-failed'],['strange','pet-delete-failed']]){
  const refusing=gameSide({answer:()=>({ok:false,code})});assert.deepEqual(await refusing.remove({file:THIRD+'.pet'}),{ok:false,code:want},code);
 }
});

test('pet appearance inherits live defaults, persists overrides and rejects a stale file or a genetic option',()=>{
 const rows=gameSide().list(),[first,unmatched,third]=rows;
 let data,blocked=false;
 const storage={getItem:()=>data,setItem:(_,text)=>{if(blocked)throw Error('storage unavailable');data=text;}};
 const load=()=>createBrowserHexSettings({storage,palettes:()=>[]});
 const actor={execution:{field0:{address:0x5b7e28},field4b64:{field5bbb4:{field1c:Uint8Array.of(1,...zeros(15))}}}};
 const a=load(),key=first.hexPetKey;
 assert.deepEqual(a.petSnapshot(rows).pets.map(row=>row.name),[first.file,third.file]);
 const set=(options,file=first.file)=>a.petApply(rows,file,options,key);
 assert.throws(()=>set({tweakEyelidColors:true}));
 assert.throws(()=>set({enableTransparency:true},unmatched.file));
 assert.throws(()=>set({enableTransparency:true},third.file));
 assert.throws(()=>set({defaultPalette:'../bad'}));
 set({enableTransparency:true,texturedIrises:false,defaultPalette:''});
 assert.equal(a.forPet(actor).enableTransparency,true);
 a.service.apply({...a.options,unlockPalette:true,tweakEyelidColors:true});
 const b=load();
 for(const hex of [a,b]){
  const current=hex.forPet(actor);
  assert.equal(current.texturedIrises,false);assert.equal(current.petPalette,'');
  assert.equal(current.unlockPalette,true);assert.equal(current.tweakEyelidColors,true);
  assert.equal(hex.forPet(null),hex.options);
 }
 blocked=true;assert.throws(()=>set({}),/storage unavailable/);
 assert.equal(a.forPet(actor).enableTransparency,true);
 blocked=false;set({});
 assert.equal(a.forPet(actor),a.options);
 assert.equal(load().forPet(actor).enableTransparency,undefined);
});

test('old drawing defaults follow existing saved identities only and keep explicit choices and item palettes',async()=>{
 const [first,,third]=gameSide().list();
 let data;
 const storage={getItem:()=>data,setItem:(_,text)=>{data=text;}};
 const load=()=>createBrowserHexSettings({storage,palettes:()=>['Blue']});
 data=JSON.stringify({version:1,options:{...load().options,texturedIrises:true,enableTransparency:true,defaultPalette:'Blue'},
  pets:{[first.hexPetKey]:{texturedIrises:false}},items:{'toyz/ball.toy':'Blue'}});
 function file(row){
  const bytes=new Uint8Array(0x330);
  bytes.set(Buffer.from(row.hexPetKey,'hex'),0x320);
  return {path:ADOPTED+'\\'+row.file,bytes,stat:{ctime:0,mtime:0}};
 }
 const hex=load();
 const filesystem=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz',ADOPTED],currentDirectory:'C:\\Petz'});
 await createBrowserNativePetPersistence({store:{mountFiles:async()=>[file(first)]},filesystem,migrateAppearance:hex.migrateAppearance});
 const restored=load();
 restored.migrateAppearance([file(first),file(third)]);
 for(const settings of [hex,restored]){
  const {options,pets,items}=settings.petSnapshot([first,third]);
  assert.equal(options.defaultPalette,'Blue');
  assert.equal(Object.hasOwn(options,'enableTransparency'),false);
  assert.deepEqual(pets.map(pet=>pet.options),[{texturedIrises:false,enableTransparency:true},{}]);
  assert.equal(items['toyz/ball.toy'],'Blue');
 }
});
