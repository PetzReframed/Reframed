import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';import {fixturePetPath} from './native-fixture-pets.js';
import {zipSync,unzipSync} from '../web/vendor/fflate.js';
import {encodeBackupArchive} from '../web/browser-file-backup.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from '../web/native-runtime-area-file-filter.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION} from '../web/browser-player-backup.js';
// The archive layout (Pets/<name>.pet, Pets/<folder>/<name>.pet, Playscenes/<name>.env,
// Photos/<name>.bmp and backup.json), its whole-archive validation and the restore order, with
// recording stores. Real IndexedDB stores (duplicates, kept names, exact bytes
// after reopening) and the page controls are covered by
// tests/check_browser_player_backup.py.
const PET=fixturePetPath('Pouncer'),skip=!existsSync(PET);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const scene=tail=>{const sig=NATIVE_RUNTIME_AREA_SIGNATURE,b=new Uint8Array(8+sig.length+tail.length),d=new DataView(b.buffer);b.set([0,0,0,5]);d.setInt32(4,sig.length,true);for(let i=0;i<sig.length;i++)b[8+i]=sig.charCodeAt(i);b.set(tail,8+sig.length);return b;};
const file=async(directory,name,bytes,stat)=>({directory,name,id:await sha(bytes),bytes,stat});
// WriteDIB 43cd10: "BM", the file size, then the photo's DIB.
const bmp=tail=>{const b=new Uint8Array(14+tail.length),d=new DataView(b.buffer);b.set([0x42,0x4d]);d.setUint32(2,b.length,true);d.setUint32(10,54,true);b.set(tail,14);return b;};
function stores(petFiles=[],sceneFiles=[],photoFiles=[]){const calls=[];const store=(kind,files)=>({async loadFiles(){return files;},async restoreFiles(entries){calls.push([kind,entries]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});return{calls,pets:store('pets',petFiles),playscenes:store('playscenes',sceneFiles),photos:store('photos',photoFiles)};}
const archive=(manifest,members)=>new File([encodeBackupArchive('backup.json',manifest,members)],'petz-player-backup.zip');
// An independent ZIP reader: every member name in order, with its bytes.
const unzip=async zip=>unzipSync(new Uint8Array(await zip.arrayBuffer()));
const euro=new TextDecoder('windows-1252').decode(Uint8Array.of(0x80));

test('restore validates before asking to close the game, and cancellation writes nothing',async()=>{
 const empty={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]},target=stores();let confirmations=0;
 const beforeRestore=async()=>{confirmations++;assert.equal(target.calls.length,0);return false;};
 const result=await restoreBrowserPlayerBackup({...target,file:archive(empty,{}),beforeRestore});assert.equal(result,null);assert.equal(confirmations,1);assert.equal(target.calls.length,0);
 await assert.rejects(()=>restoreBrowserPlayerBackup({...target,file:archive({...empty,format:'invalid'},{}),beforeRestore}));assert.equal(confirmations,1);assert.equal(target.calls.length,0);
 const success=await restoreBrowserPlayerBackup({...target,file:archive(empty,{}),beforeRestore:async()=>true});assert.equal(success.pets.imported,0);assert.equal(target.calls.length,3);
});

async function fixture(){
 const cat=new Uint8Array(readFileSync(PET)),garden=scene([1,2,3]),picture=bmp([40,0,0,0,7,8,9]),postcard=bmp([40,0,0,0,1]);
 const petFiles=[await file('Adopted Petz','Pouncer.pet',cat,{ctime:-7,mtime:1700000000}),await file('RunAway Petz','Pouncer2.pet',cat,{ctime:5,mtime:6}),await file('Petz Missing Breedz',euro+' Cat.pet',cat,{ctime:8,mtime:9})];
 const sceneFiles=[await file(null,euro+' Park.env',garden,{ctime:100,mtime:202})];
 const photoFiles=[await file(null,'petz0.bmp',picture,{ctime:300,mtime:301}),await file(null,'petz1.bmp',postcard,{ctime:302,mtime:-1})];
 return{cat,garden,picture,postcard,petFiles,sceneFiles,photoFiles};
}

test('export writes each pet, playscene and photo as its own named file with its exact bytes, and backup.json; restore hands each store its checked entries',{skip},async()=>{
 const {cat,garden,picture,postcard,petFiles,sceneFiles,photoFiles}=await fixture(),source=stores(petFiles,sceneFiles,photoFiles);
 const first=await exportBrowserPlayerBackup(source),again=await exportBrowserPlayerBackup(source);
 assert.match(first.file.name,/^petz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.equal(first.file.type,'application/zip');assert.deepEqual([first.pets,first.playscenes,first.photos],[3,1,2]);
 assert.deepEqual(new Uint8Array(await first.file.arrayBuffer()),new Uint8Array(await again.file.arrayBuffer()));
 const members=await unzip(first.file),catId=await sha(cat),gardenId=await sha(garden);
 assert.deepEqual(Object.keys(members),['backup.json','Pets/Pouncer.pet','Pets/RunAway Petz/Pouncer2.pet','Pets/Petz Missing Breedz/'+euro+' Cat.pet','Playscenes/'+euro+' Park.env','Photos/petz0.bmp','Photos/petz1.bmp']);
 for(const name of Object.keys(members).filter(n=>n.startsWith('Pets/')))assert.deepEqual(members[name],cat,name+' holds the exact stored pet bytes');
 assert.deepEqual(members['Playscenes/'+euro+' Park.env'],garden);assert.deepEqual(members['Photos/petz0.bmp'],picture);assert.deepEqual(members['Photos/petz1.bmp'],postcard);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{format:'petz-player-backup',version:1,
  pets:[{id:catId,path:'Adopted Petz\\Pouncer.pet',size:cat.length,ctime:-7,mtime:1700000000},{id:catId,path:'RunAway Petz\\Pouncer2.pet',size:cat.length,ctime:5,mtime:6},{id:catId,path:'Petz Missing Breedz\\'+euro+' Cat.pet',size:cat.length,ctime:8,mtime:9}],
  playscenes:[{id:gardenId,path:'Resource\\Area\\'+euro+' Park.env',size:garden.length,ctime:100,mtime:202}],
  photos:[{id:await sha(picture),path:'PetzPix\\petz0.bmp',size:picture.length,ctime:300,mtime:301},{id:await sha(postcard),path:'PetzPix\\petz1.bmp',size:postcard.length,ctime:302,mtime:-1}]});
 // A non-ASCII name is marked UTF-8 (general-purpose flag bit 11) so Windows and other unzippers show it.
 const zip=new Uint8Array(await first.file.arrayBuffer()),view=new DataView(zip.buffer),flags=[],end=zip.length-22;
 for(let i=0,at=view.getUint32(end+16,true);i<view.getUint16(end+10,true);i++,at+=46+view.getUint16(at+28,true)+view.getUint16(at+30,true)+view.getUint16(at+32,true))flags.push([new TextDecoder().decode(zip.subarray(at+46,at+46+view.getUint16(at+28,true))),view.getUint16(at+8,true)&0x800]);
 assert.deepEqual(flags.map(([n,f])=>[n,Boolean(f)]),Object.keys(members).map(n=>[n,n.includes(euro)]));
 const target=stores(),result=await restoreBrowserPlayerBackup({...target,file:first.file});
 assert.deepEqual(result,{pets:{imported:3,duplicates:0,kept:0,total:3},playscenes:{imported:1,duplicates:0,kept:0,total:1},photos:{imported:2,duplicates:0,kept:0,total:2}});
 assert.deepEqual(target.calls.map(([kind])=>kind),['pets','playscenes','photos'],'pets are written first, after every section is checked');
 const [[,pets],[,scenes],[,photos]]=target.calls;
 assert.deepEqual(pets.map(({key,directory,name,id,stat})=>({key,directory,name,id,stat})),[{key:'pouncer.pet',directory:'Adopted Petz',name:'Pouncer.pet',id:catId,stat:{ctime:-7,mtime:1700000000}},{key:'runaway petz/pouncer2.pet',directory:'RunAway Petz',name:'Pouncer2.pet',id:catId,stat:{ctime:5,mtime:6}},{key:'petz missing breedz/'+euro+' cat.pet',directory:'Petz Missing Breedz',name:euro+' Cat.pet',id:catId,stat:{ctime:8,mtime:9}}]);
 assert.ok(pets.every(p=>p.bytes.length===cat.length&&p.bytes.every((v,i)=>v===cat[i])),'exact pet bytes');
 assert.deepEqual(scenes.map(({key,name,id,stat})=>({key,name,id,stat})),[{key:euro+' park.env',name:euro+' Park.env',id:gardenId,stat:{ctime:100,mtime:202}}]);assert.deepEqual(scenes[0].bytes,garden);
 assert.deepEqual(photos.map(({key,name,id,stat,bytes})=>({key,name,id,stat,bytes:[...bytes]})),[{key:'petz0.bmp',name:'petz0.bmp',id:await sha(picture),stat:{ctime:300,mtime:301},bytes:[...picture]},{key:'petz1.bmp',name:'petz1.bmp',id:await sha(postcard),stat:{ctime:302,mtime:-1},bytes:[...postcard]}]);
});

test('an empty store set exports an archive of only backup.json that restores nothing',async()=>{
 const {file:zip,pets,playscenes,photos}=await exportBrowserPlayerBackup(stores());assert.deepEqual([pets,playscenes,photos],[0,0,0]);
 const members=await unzip(zip);assert.deepEqual(Object.keys(members),['backup.json']);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{format:'petz-player-backup',version:1,pets:[],playscenes:[],photos:[]});
 const target=stores();assert.deepEqual(await restoreBrowserPlayerBackup({...target,file:zip}),{pets:{imported:0,duplicates:0,kept:0,total:0},playscenes:{imported:0,duplicates:0,kept:0,total:0},photos:{imported:0,duplicates:0,kept:0,total:0}});
});

test('a malformed archive is rejected whole before any store is written',{skip},async()=>{
 const {cat,garden,picture}=await fixture(),catId=await sha(cat),gardenId=await sha(garden),pictureId=await sha(picture),shot={id:pictureId,path:'PetzPix\\petz0.bmp',size:picture.length,ctime:5,mtime:6},pet={id:catId,path:'Adopted Petz\\Pouncer.pet',size:cat.length,ctime:1,mtime:2},area={id:gardenId,path:'Resource\\Area\\Garden.env',size:garden.length,ctime:3,mtime:4};
 const both={'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':garden,'Photos/petz0.bmp':picture},base={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[pet],playscenes:[area],photos:[shot]};
 const rejects=async(zip,text)=>{const target=stores();await assert.rejects(restoreBrowserPlayerBackup({...target,file:zip}),e=>{assert.match(e.message,text);return true;});assert.deepEqual(target.calls,[],'nothing written');};
 await restoreBrowserPlayerBackup({...stores(),file:archive(base,both)});
 // Path traversal and other folders, in either section.
 for(const path of['Adopted Petz\\..\\Pouncer.pet','..\\Adopted Petz\\Pouncer.pet','Adopted Petz/Pouncer.pet','C:\\Petz\\Adopted Petz\\Pouncer.pet','adopted petz\\Pouncer.pet','Adopted Petz\\Sub\\Pouncer.pet','Resource\\Area\\Pouncer.pet','Adopted Petz\\Pouncer.env','Adopted Petz\\','Adopted Petz\\con.pet','Adopted Petz\\Tab\t.pet'])
  await rejects(archive({...base,pets:[{...pet,path}]},both),/Pet backup paths/);
 for(const path of['Resource\\Area\\..\\Garden.env','Resource\\Area\\Sub\\Garden.env','Adopted Petz\\Garden.env','resource\\area\\Garden.env','Resource\\Area\\Garden.pet'])
  await rejects(archive({...base,playscenes:[{...area,path}]},both),/Resource\\Area/);
 for(const path of['PetzPix\\..\\petz0.bmp','PetzPix\\Sub\\petz0.bmp','Adopted Petz\\petz0.bmp','petzpix\\petz0.bmp','PetzPix\\petz0.pet','PetzPix\\','C:\\Petz\\PetzPix\\petz0.bmp'])
  await rejects(archive({...base,photos:[{...shot,path}]},both),/PetzPix\\<name>\.bmp/);
 // ZIP members outside backup.json, Pets/[<folder>/]<name>, Playscenes/<name> and Photos/<name> never reach the list check,
 // nor does the earlier content-addressed layout (manifest.json with files/<sha256>).
 const list=new TextEncoder().encode(JSON.stringify(base));
 for(const member of['../escape.pet','Pouncer.pet','Pets/a/b/Pouncer.pet','Pets\\Pouncer.pet','Pets/Tab\t.pet','/Pets/Pouncer.pet','Playscenes/Sub/Garden.env','Photos/Sub/petz0.bmp','Photos/../petz0.bmp',`files/${catId}`])
  await rejects(new File([zipSync({'backup.json':list,[member]:cat,'Playscenes/Garden.env':garden},{level:0})],'x.zip'),/unsafe, unexpected, or duplicate ZIP path/);
 await rejects(new File([zipSync({'manifest.json':list,[`files/${catId}`]:cat,[`files/${gardenId}`]:garden},{level:0})],'x.zip'),/unsafe, unexpected, or duplicate ZIP path/);
 // Other formats, including the single-kind archives.
 for(const manifest of[{format:'petz-playscenes',version:1,playscenes:[area]},{format:'petz-file-library',version:1,files:[]},{...base,version:2},{...base,format:'petz-player'},{format:base.format,version:1,pets:[pet]},{format:base.format,version:1,pets:[pet],playscenes:[area]},{...base,extra:1}])
  await rejects(archive(manifest,both),/not a supported player backup/);
 await rejects(archive({...base,pets:{}},both),/Pet backup has missing or malformed entries/);
 await rejects(archive({...base,playscenes:null},both),/Playscene backup has missing or malformed entries/);
 await rejects(archive({...base,photos:{}},both),/Photo backup has missing or malformed entries/);
 // Sizes, contents, identities and times.
 await rejects(archive({...base,pets:[{...pet,size:pet.size+1}]},both),/Pet backup size mismatch/);
 const changed=cat.slice();changed[changed.length-1]^=1;await rejects(archive(base,{...both,'Pets/Pouncer.pet':changed}),/Pet backup has missing or malformed entries/);
 await rejects(archive({...base,pets:[{...pet,id:gardenId,size:garden.length}],playscenes:[]},{'Pets/Pouncer.pet':garden}),/not a saved pet/);
 await rejects(archive({...base,playscenes:[{...area,id:catId,size:cat.length}]},{'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':cat}),/Editor playscene/);
 await rejects(archive({...base,pets:[{...pet,mtime:2**31}]},both),/signed32/);
 // A photo member must be a whole saved bitmap (WriteDIB: "BM" and the file size).
 await rejects(archive({...base,photos:[{...shot,size:shot.size+1}]},both),/Photo backup size mismatch/);
 await rejects(archive({...base,photos:[{...shot,id:catId,size:cat.length}]},{...both,'Photos/petz0.bmp':cat}),/saved Petz Photo bitmap/);
 {const short=picture.slice();short[2]^=1;await rejects(archive({...base,photos:[{...shot,id:await sha(short)}]},{...both,'Photos/petz0.bmp':short}),/saved Petz Photo bitmap/);}
 await rejects(archive({...base,photos:[{...shot,ctime:-(2**31)-1}]},both),/signed32/);
 await rejects(archive({...base,pets:[{...pet,extra:1}]},both),/missing or malformed/);
 await rejects(archive({...base,pets:[{...pet,id:'f'.repeat(64)}]},both),/missing or malformed/);
 // Duplicate names (case-insensitive, as Windows compares them).
 await rejects(archive({...base,pets:[pet,{...pet,path:'Adopted Petz\\POUNCER.PET'}]},{...both,'Pets/POUNCER.PET':cat}),/duplicate filenames/);
 await rejects(archive({...base,playscenes:[area,{...area,path:'Resource\\Area\\garden.env'}]},{...both,'Playscenes/garden.env':garden}),/duplicate filenames/);
 await rejects(archive({...base,photos:[shot,{...shot,path:'PetzPix\\PETZ0.BMP'}]},{...both,'Photos/PETZ0.BMP':picture}),/duplicate filenames/);
 // Each member must be exactly the file its list entry names: no extra, renamed or swapped members.
 const mismatch=/files do not match its backup\.json list/;
 await rejects(archive({...base,playscenes:[]},both),mismatch);
 await rejects(archive({...base,photos:[]},both),mismatch);
 await rejects(archive(base,{...both,'Photos/petz1.bmp':picture}),mismatch);
 await rejects(archive(base,{'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':garden,'Photos/PETZ0.BMP':picture}),mismatch);
 await rejects(archive(base,{...both,'Pets/Extra.pet':cat}),mismatch);
 await rejects(archive(base,{'Pets/POUNCER.PET':cat,'Playscenes/Garden.env':garden,'Photos/petz0.bmp':picture}),mismatch);
 await rejects(archive(base,{'Pets/RunAway Petz/Pouncer.pet':cat,'Playscenes/Garden.env':garden,'Photos/petz0.bmp':picture}),mismatch);
 await rejects(archive(base,{'Playscenes/Pouncer.pet':cat,'Pets/Garden.env':garden,'Photos/petz0.bmp':picture}),mismatch);
 await rejects(archive(base,{'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':garden,'Pets/petz0.bmp':picture}),mismatch);
 // A valid pet section does not write when the playscene section is bad, nor the pet and playscene sections when the photo section is.
 const bad=garden.slice();bad[10]^=1;const badId=await sha(bad);
 await rejects(archive({...base,playscenes:[{...area,id:badId}]},{'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':bad}),/Editor playscene/);
 // The same pet name may exist in different pet folders, each in its own Pets/<folder>/.
 const target=stores();await restoreBrowserPlayerBackup({...target,file:archive({...base,pets:[pet,{...pet,path:'Invalid Petz II Petz\\Pouncer.pet'},{...pet,path:'Petz Missing Breedz\\Pouncer.pet'},{...pet,path:'Returned Petz\\Pouncer.pet'}]},{...both,'Pets/Invalid Petz II Petz/Pouncer.pet':cat,'Pets/Petz Missing Breedz/Pouncer.pet':cat,'Pets/Returned Petz/Pouncer.pet':cat})});
 assert.deepEqual(target.calls[0][1].map(e=>e.key),['pouncer.pet','invalid petz ii petz/pouncer.pet','petz missing breedz/pouncer.pet','returned petz/pouncer.pet']);
});
