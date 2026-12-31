// File > Back Up... with "Petz 5" chosen (web/petz/browser-export-target.js exportBrowserFilesForPetz5): the files for
// the original Petz 5, each in its folder of a Petz 5 installation and in the original's form, what is left out and
// why, and the lines the window lists. The pets are made by the port's own save writer
// (tests/petz/native-authored-save-fixture.mjs) and named by their roles (tests/petz/test-pets.js); the photos are
// made by the game's photo writers; the stores are stand-ins that give what the real ones give (each file in its
// original form, rebuilt from what they keep).
import test from 'node:test';import assert from 'node:assert/strict';
import {inspectPetHeader} from '../../web/petz/pet-save.js';
import {exportBrowserFilesForPetz5,exportTargetFile,exportTargetLines} from '../../web/petz/browser-export-target.js';
import {browserPictureGalleryBmp} from '../../web/shared/browser-picture-gallery.js';
import {encodePhotoPng} from '../../web/shared/browser-photo-encoding.js';
import {browserPngToBmp} from '../../web/shared/browser-picture-png.js';
import {crc32} from '../../web/shared/browser-file-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {authoredCurrentSave,setupAuthoredSave} from './native-authored-save-fixture.mjs';
import {TEST_PETS} from './test-pets.js';

const enc=text=>Uint8Array.from(text,c=>c.charCodeAt(0));
// The pets of this test, by role: a cat in Adopted Petz, a dog that ran away, and a pig adopted with this game's
// adoptable pigs, whose file names its breed in \Resource\Pigz (native-pigs-bunnies.js).
const CAT=TEST_PETS.femaleCat,DOG=TEST_PETS.maleDog,PIG=TEST_PETS.sow;
const PETS=Object.freeze([
 {directory:'Adopted Petz',name:CAT.name+'.pet',bytes:authoredCurrentSave(CAT,{breed:'Siamese'})},
 {directory:'RunAway Petz',name:DOG.name+'.pet',bytes:authoredCurrentSave(DOG,{breed:'Scottie',definitionPath:'\\Resource\\Dogz\\Scottie.dog'})},
 {directory:'Adopted Petz',name:PIG.name+'.pet',bytes:authoredCurrentSave(PIG,{breed:'Pig',definitionPath:'\\Resource\\Pigz\\Pig.pig'})}]);
const pets=()=>[...PETS];
// A photo of 3 x 2 pixels, as top-down RGBA samples, and the BMP the game writes of it.
const RGBA=Uint8Array.from([10,20,30,255,40,50,60,255,70,80,90,255,100,110,120,255,130,140,150,255,160,170,180,255]),BMP=browserPictureGalleryBmp(3,2,RGBA);
const JXL=enc('jxl codestream'),DAMAGED=enc('not a codestream'),GIF=enc('GIF89a'),PNG=encodePhotoPng(BMP.subarray(14));
// The photo store as the Picture Gallery reads it: catalog() rows, read(key) the file as stored.
function photoStore(shots){
 const rows=shots.map(([name,bytes],i)=>({key:name.toLowerCase(),ordinal:i+1,name,id:'id-'+i,bytes}));
 return{catalog:async()=>rows.map(({bytes,...row})=>row),read:async key=>{const row=rows.find(r=>r.key===key);return row?{id:row.id,bytes:row.bytes}:null;}};
}
// The codec worker's decoder of a JPEG XL photo, and the page's decoder of a GIF one: both give the photo's pixels.
const keeper={pixels:async bytes=>bytes===JXL?{width:3,height:2,rgba:RGBA}:null},decodeGif=async bytes=>{assert.equal(bytes,GIF);return{width:3,height:2,rgba:RGBA};};
// The Local Files store: its rows, the file a backup reads of each, and the breed loader's inspection of its breeds.
function localStore(files,breeds,read=null){
 return{list:async()=>files.map(f=>({key:f.folder+'\\'+f.name.toLowerCase(),folder:f.folder,name:f.name})),
  backupEntry:read??(async key=>{const f=files.find(f=>f.folder+'\\'+f.name.toLowerCase()===key);return{key,folder:f.folder,name:f.name,id:'x',size:f.bytes.length,stat:{},blob:new Blob([f.bytes]),crc:crc32(f.bytes)};}),
  breedInventory:async()=>{if(!breeds)throw Error('the breeds are inspected only when there are breed files');return breeds;}};
}
function stores({shots=[],scenes=[],uploads=[],local=[],breeds=null,framed=[],settings=[],read=null}={}){
 return{pets:{loadFiles:async()=>pets()},playscenes:{loadFiles:async()=>scenes},photos:photoStore(shots),uploads:{loadFiles:async()=>uploads},
  localFiles:localStore(local,breeds,read),framePictures:{list:async()=>framed},settings:{loadEntries:()=>settings}};
}
// The members of a ZIP of stored files, by its local headers.
async function members(file){
 const data=new Uint8Array(await file.arrayBuffer()),view=new DataView(data.buffer),out=new Map();let at=0;
 while(view.getUint32(at,true)===0x04034b50){const size=view.getUint32(at+18,true),name=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),from=at+30+name+extra;assert.equal(view.getUint16(at+8,true),0,'stored');out.set(new TextDecoder().decode(data.subarray(at+30,at+30+name)),data.slice(from,from+size));at=from+size;}
 return out;
}
const same=(found,member,bytes)=>assert.deepEqual(Buffer.from(found.get(member)),Buffer.from(bytes),member);

test('Petz 5 downloads and backups restore only the stock breed path and header checksum',async()=>{
 for(const [pet,folder,path,original] of [
  [TEST_PETS.sow,'Adopted Petz','\\Resource\\Pigz\\Pig.pig','\\Resource\\Dogz\\Pig.dog'],
  [TEST_PETS.doe,'Returned Petz','\\Resource\\Bunnyz\\Bunny.bunny','\\Resource\\Catz\\Bunny.cat'],
 ]){
  const file={directory:folder,name:pet.name+'.pet',bytes:authoredCurrentSave(pet,{breed:pet.breed,definitionPath:path,flags:8})};
  const before=file.bytes.slice();
  assert.equal(exportTargetFile('reframed','petz',file),file);
  const made=exportTargetFile('petz5','petz',file);
  assert.equal(made.name,file.name);
  assert.equal(inspectPetHeader(made.bytes).definitionPath,original);
  assert.deepEqual(made.bytes.subarray(0,0x202),before.subarray(0,0x202));
  assert.ok(made.bytes.subarray(0x202+original.length,0x306).every(b=>b===0));
  assert.deepEqual(made.bytes.subarray(0x306,0x31c),before.subarray(0x306,0x31c));
  assert.deepEqual(made.bytes.subarray(0x31e),before.subarray(0x31e));
  assert.equal(exportTargetFile('petz5','petz',made),made);
  const result=await exportBrowserFilesForPetz5({...stores(),pets:{loadFiles:async()=>[file]},keeper});
  assert.deepEqual([result.pets,result.leftOut],[1,[]]);
  same(await members(result.file),folder+'/'+file.name,made.bytes);
  // Read both formats with no Reframed remapping to repair an incorrect path.
  for(const bytes of [made.bytes,exportTargetFile('petz4','petz',file).bytes]){
   const saved=setupAuthoredSave(bytes);
   assert.equal(saved.read(false),true);
   const row=nativeLoadInfoStorage(saved.header);
   assert.equal(Buffer.from(row.field202).toString().split('\0')[0],original);
   saved.retire();
  }
  assert.deepEqual(file.bytes,before);
 }
});

test('breed path conversion accepts Windows case and separator variants without repairing a damaged header',()=>{
 const bytes=authoredCurrentSave(PIG,{breed:PIG.breed,definitionPath:'/resource/PIGZ/pig.PIG',flags:8});
 const file={name:PIG.name+'.pet',bytes};
 assert.equal(inspectPetHeader(exportTargetFile('petz5','petz',file).bytes).definitionPath,'\\Resource\\Dogz\\Pig.dog');
 bytes[0x31c]^=1;
 assert.throws(()=>exportTargetFile('petz5','petz',file),{code:'hosted'});
 assert.throws(()=>exportTargetFile('petz4','petz',file),{code:'unreadable'});
 assert.equal(exportTargetFile('reframed','petz',file),file);
});

test('files for the original Petz 5: pets, playscenes and Editor sounds, the photos as BMP, the local files in their folders, and what only this game has listed as left out',async()=>{
 const WAVE=enc('RIFF....WAVE'),SKIN=enc('BM skin'),SCENE=enc('Playscene Editor scene'),HEXCAT=enc('MZ cat'),OLDDOG=enc('MZ dog');
 const given=stores({shots:[['petz0.bmp',BMP],['petz0.jxl',JXL],['petz1.png',PNG],['petz2.gif',GIF],['petz3.jxl',DAMAGED]],scenes:[{name:'Garden.env',bytes:SCENE}],
  uploads:[{folder:'Playscene Editor',name:'Chime.wav',bytes:WAVE},{folder:'Uploads',name:'picked.bmp',bytes:BMP}],
  local:[{folder:'songz',name:'tune.wav',bytes:WAVE},{folder:'skinz',name:'case.bmp',bytes:SKIN},{folder:'catz',name:'Hexcat.cat',bytes:HEXCAT},{folder:'dogz',name:'Olddog.dog',bytes:OLDDOG},{folder:'palettes',name:'Sunset.bmp',bytes:SKIN}],
  breeds:[{fileName:'Hexcat.cat',id:21001,listedName:'Hexcat',petz4:false},{fileName:'Olddog.dog',id:21002,listedName:'Olddog',petz4:true}],framed:['a','b'],settings:[['k','v']]});
 const result=await exportBrowserFilesForPetz5({...given,keeper,decodeGif,loadModLock:async()=>({})});
 assert.match(result.file.name,/^petz-5-files-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.equal(result.file.type,'application/zip');
 const found=await members(result.file),[cat,dog]=pets();
 assert.deepEqual([...found.keys()],[`Adopted Petz/${CAT.name}.pet`,`RunAway Petz/${DOG.name}.pet`,`Adopted Petz/${PIG.name}.pet`,'Resource/Area/Garden.env',
  'PetzPix/petz0.bmp','PetzPix/petz0 (2).bmp','PetzPix/petz1.bmp','PetzPix/petz2.bmp','Resource/Playscene Editor/Chime.wav',
  'Resource/Songz/tune.wav','Skinz/case.bmp','Resource/Catz/Hexcat.cat'],'no backup.json: it is no backup');
 // A pet, a playscene, a sound and a local file are the files themselves, the pet in its own folder.
 same(found,`Adopted Petz/${CAT.name}.pet`,cat.bytes);same(found,`RunAway Petz/${DOG.name}.pet`,dog.bytes);
 assert.equal(new DataView(found.get(`Adopted Petz/${CAT.name}.pet`).buffer).getUint32(0x318,true),0x0acb0003,'the Petz 5 form, which the original reads');
 same(found,'Resource/Area/Garden.env',SCENE);same(found,'Resource/Playscene Editor/Chime.wav',WAVE);
 same(found,'Resource/Songz/tune.wav',WAVE);same(found,'Skinz/case.bmp',SKIN);same(found,'Resource/Catz/Hexcat.cat',HEXCAT);
 // A BMP photo is the file itself; a JPEG XL, PNG or GIF photo is the BMP the Picture Gallery downloads of it, and a
 // name a BMP photo has takes the gallery's next free name.
 same(found,'PetzPix/petz0.bmp',BMP);same(found,'PetzPix/petz0 (2).bmp',BMP);same(found,'PetzPix/petz1.bmp',browserPngToBmp(PNG));same(found,'PetzPix/petz2.bmp',BMP);
 for(const member of [...found.keys()].filter(name=>name.startsWith('PetzPix/'))){const photo=found.get(member),view=new DataView(photo.buffer);assert.deepEqual([photo[0],photo[1],view.getUint16(28,true)],[0x42,0x4d,24],member);}
 assert.deepEqual([result.target,result.pets,result.playscenes,result.photos,result.files,result.lost],['petz5',3,1,4,4,[]]);
 assert.deepEqual(result.leftOut,[{code:'photos',count:1},{code:'uploads',count:1},{code:'palettes',count:1},{code:'breeds',count:1},
  {code:'framePictures',count:2},{code:'settings',count:1},{code:'mods',count:1}]);
 // The window's lines, in the game's words: every line a whole sentence of the texts, none a bare key.
 const {t}=createBrowserI18n(),lines=exportTargetLines(result,t);
 assert.equal(lines.length,result.leftOut.length);
 for(const line of lines)assert.doesNotMatch(line,/exportTarget\.|\{|undefined/,line);
 assert.deepEqual(lines,['1 photo that could not be read.',
  '1 file you chose from your computer: the original Petz 5 opens such a file where it is on your computer.','1 palette: the original Petz 5 draws every pet with the game\'s own colours.',
  '1 breed file made from a Petz 4 breed: its program is Petz 4\'s, which the original Petz 5 cannot load.','2 frame pictures: this game keeps them in its own way.',
  'Game settings, room contents and Case toys: the original Petz 5 keeps its own.','The mod pack selection: the original Petz 5 has no mod packs.']);
 // The words of the choice and of what the window says of these files.
 assert.match(t('exportTarget.note.petz5'),/original Petz 5, not a backup.*keep a Reframed backup too/);
 assert.equal(t('exportTarget.petz5.ready',{items:'1 pet'}),'Your files for the original Petz 5 are ready: 1 pet.');
});

test('files for the original Petz 5: nothing the original can hold gives no file, a GIF photo needs the page\'s decoder, the breeds are inspected only when there are some, and a local file that cannot be read stops it',async()=>{
 // A custom breed with no stock equivalent must not be silently changed to Pig.dog.
 const unknown=authoredCurrentSave(PIG,{breed:PIG.breed,definitionPath:'\\Resource\\Pigz\\Other.pig'});
 const only={...stores(),pets:{loadFiles:async()=>[{...PETS[2],bytes:unknown}]}};
 const none=await exportBrowserFilesForPetz5({...only,keeper});
 assert.deepEqual([none.file,none.leftOut],[null,[{code:'hosted',name:PIG.name,detail:''}]]);
 // Without the page's decoder a GIF photo cannot be read; without breed files the inspection is not asked (it would throw).
 const gif=await exportBrowserFilesForPetz5({...stores({shots:[['petz2.gif',GIF]],local:[{folder:'songz',name:'tune.wav',bytes:enc('RIFF')}]}),keeper});
 assert.deepEqual([gif.photos,gif.leftOut.find(row=>row.code==='photos')],[0,{code:'photos',count:1}]);
 assert.deepEqual([...(await members(gif.file)).keys()].filter(name=>!name.endsWith('.pet')),['Resource/Songz/tune.wav']);
 // A local file that cannot be read stops it, by its name, in the page's words; braces in the name stay.
 const broken=stores({local:[{folder:'skinz',name:'Case {name}.bmp',bytes:enc('BM')}],read:async()=>{throw Error('IndexedDB closed');}});
 await assert.rejects(exportBrowserFilesForPetz5({...broken,keeper}),{message:'A local file could not be read: Case {name}.bmp. Nothing was changed.'});
 await assert.rejects(exportBrowserFilesForPetz5({...broken,keeper,i18n:createBrowserI18n({messages:{'exportTarget.localFileUnreadable':'Unread: {name}'}})}),{message:'Unread: Case {name}.bmp'});
 // Two pets cannot take one name in a folder.
 const twice={...stores(),pets:{loadFiles:async()=>{const [cat]=pets();return[cat,{...cat,name:cat.name.toUpperCase()}];}}};
 await assert.rejects(exportBrowserFilesForPetz5({...twice,keeper}),/Two files for Petz 5 are named/);
});
