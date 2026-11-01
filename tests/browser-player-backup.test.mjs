import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';import {fixturePetPath} from './native-fixture-pets.js';
import {zipSync,unzipSync} from '../web/vendor/fflate.js';
import {encodeBackupArchive} from '../web/browser-file-backup.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from '../web/native-runtime-area-file-filter.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION} from '../web/browser-player-backup.js';
// The archive layout (Pets/<name>.pet, Pets/<folder>/<name>.pet, Playscenes/<name>.env
// and backup.json), its whole-archive validation and the restore order, with
// recording stores. Real IndexedDB stores (duplicates, kept names, exact bytes
// after reopening) and the page controls are covered by
// tests/check_browser_player_backup.py.
const PET=fixturePetPath('Pouncer'),skip=!existsSync(PET);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const scene=tail=>{const sig=NATIVE_RUNTIME_AREA_SIGNATURE,b=new Uint8Array(8+sig.length+tail.length),d=new DataView(b.buffer);b.set([0,0,0,5]);d.setInt32(4,sig.length,true);for(let i=0;i<sig.length;i++)b[8+i]=sig.charCodeAt(i);b.set(tail,8+sig.length);return b;};
const file=async(directory,name,bytes,stat)=>({directory,name,id:await sha(bytes),bytes,stat});
function stores(petFiles=[],sceneFiles=[]){const calls=[];const store=(kind,files)=>({async loadFiles(){return files;},async restoreFiles(entries){calls.push([kind,entries]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});return{calls,pets:store('pets',petFiles),playscenes:store('playscenes',sceneFiles)};}
const archive=(manifest,members)=>new File([encodeBackupArchive('backup.json',manifest,members)],'petz-player-backup.zip');
// An independent ZIP reader: every member name in order, with its bytes.
const unzip=async zip=>unzipSync(new Uint8Array(await zip.arrayBuffer()));
const euro=new TextDecoder('windows-1252').decode(Uint8Array.of(0x80));

async function fixture(){
 const cat=new Uint8Array(readFileSync(PET)),garden=scene([1,2,3]);
 const petFiles=[await file('Adopted Petz','Pouncer.pet',cat,{ctime:-7,mtime:1700000000}),await file('RunAway Petz','Pouncer2.pet',cat,{ctime:5,mtime:6}),await file('Petz Missing Breedz',euro+' Cat.pet',cat,{ctime:8,mtime:9})];
 const sceneFiles=[await file(null,euro+' Park.env',garden,{ctime:100,mtime:202})];
 return{cat,garden,petFiles,sceneFiles};
}

test('export writes each pet and playscene as its own named file with its exact bytes, and backup.json; restore hands each store its checked entries',{skip},async()=>{
 const {cat,garden,petFiles,sceneFiles}=await fixture(),source=stores(petFiles,sceneFiles);
 const first=await exportBrowserPlayerBackup(source),again=await exportBrowserPlayerBackup(source);
 assert.equal(first.file.name,'petz-player-backup.zip');assert.equal(first.file.type,'application/zip');assert.deepEqual([first.pets,first.playscenes],[3,1]);
 assert.deepEqual(new Uint8Array(await first.file.arrayBuffer()),new Uint8Array(await again.file.arrayBuffer()));
 const members=await unzip(first.file),catId=await sha(cat),gardenId=await sha(garden);
 assert.deepEqual(Object.keys(members),['backup.json','Pets/Pouncer.pet','Pets/RunAway Petz/Pouncer2.pet','Pets/Petz Missing Breedz/'+euro+' Cat.pet','Playscenes/'+euro+' Park.env']);
 for(const name of Object.keys(members).filter(n=>n.startsWith('Pets/')))assert.deepEqual(members[name],cat,name+' holds the exact stored pet bytes');
 assert.deepEqual(members['Playscenes/'+euro+' Park.env'],garden);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{format:'petz-player-backup',version:1,
  pets:[{id:catId,path:'Adopted Petz\\Pouncer.pet',size:cat.length,ctime:-7,mtime:1700000000},{id:catId,path:'RunAway Petz\\Pouncer2.pet',size:cat.length,ctime:5,mtime:6},{id:catId,path:'Petz Missing Breedz\\'+euro+' Cat.pet',size:cat.length,ctime:8,mtime:9}],
  playscenes:[{id:gardenId,path:'Resource\\Area\\'+euro+' Park.env',size:garden.length,ctime:100,mtime:202}]});
 // A non-ASCII name is marked UTF-8 (general-purpose flag bit 11) so Windows and other unzippers show it.
 const zip=new Uint8Array(await first.file.arrayBuffer()),view=new DataView(zip.buffer),flags=[],end=zip.length-22;
 for(let i=0,at=view.getUint32(end+16,true);i<view.getUint16(end+10,true);i++,at+=46+view.getUint16(at+28,true)+view.getUint16(at+30,true)+view.getUint16(at+32,true))flags.push([new TextDecoder().decode(zip.subarray(at+46,at+46+view.getUint16(at+28,true))),view.getUint16(at+8,true)&0x800]);
 assert.deepEqual(flags.map(([n,f])=>[n,Boolean(f)]),Object.keys(members).map(n=>[n,n.includes(euro)]));
 const target=stores(),result=await restoreBrowserPlayerBackup({...target,file:first.file});
 assert.deepEqual(result,{pets:{imported:3,duplicates:0,kept:0,total:3},playscenes:{imported:1,duplicates:0,kept:0,total:1}});
 assert.deepEqual(target.calls.map(([kind])=>kind),['pets','playscenes'],'pets are written first, after both sections are checked');
 const [[,pets],[,scenes]]=target.calls;
 assert.deepEqual(pets.map(({key,directory,name,id,stat})=>({key,directory,name,id,stat})),[{key:'pouncer.pet',directory:'Adopted Petz',name:'Pouncer.pet',id:catId,stat:{ctime:-7,mtime:1700000000}},{key:'runaway petz/pouncer2.pet',directory:'RunAway Petz',name:'Pouncer2.pet',id:catId,stat:{ctime:5,mtime:6}},{key:'petz missing breedz/'+euro+' cat.pet',directory:'Petz Missing Breedz',name:euro+' Cat.pet',id:catId,stat:{ctime:8,mtime:9}}]);
 assert.ok(pets.every(p=>p.bytes.length===cat.length&&p.bytes.every((v,i)=>v===cat[i])),'exact pet bytes');
 assert.deepEqual(scenes.map(({key,name,id,stat})=>({key,name,id,stat})),[{key:euro+' park.env',name:euro+' Park.env',id:gardenId,stat:{ctime:100,mtime:202}}]);assert.deepEqual(scenes[0].bytes,garden);
});

test('an empty store set exports an archive of only backup.json that restores nothing',async()=>{
 const {file:zip,pets,playscenes}=await exportBrowserPlayerBackup(stores());assert.deepEqual([pets,playscenes],[0,0]);
 const members=await unzip(zip);assert.deepEqual(Object.keys(members),['backup.json']);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{format:'petz-player-backup',version:1,pets:[],playscenes:[]});
 const target=stores();assert.deepEqual(await restoreBrowserPlayerBackup({...target,file:zip}),{pets:{imported:0,duplicates:0,kept:0,total:0},playscenes:{imported:0,duplicates:0,kept:0,total:0}});
});

test('a malformed archive is rejected whole before any store is written',{skip},async()=>{
 const {cat,garden}=await fixture(),catId=await sha(cat),gardenId=await sha(garden),pet={id:catId,path:'Adopted Petz\\Pouncer.pet',size:cat.length,ctime:1,mtime:2},area={id:gardenId,path:'Resource\\Area\\Garden.env',size:garden.length,ctime:3,mtime:4};
 const both={'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':garden},base={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[pet],playscenes:[area]};
 const rejects=async(zip,text)=>{const target=stores();await assert.rejects(restoreBrowserPlayerBackup({...target,file:zip}),e=>{assert.match(e.message,text);return true;});assert.deepEqual(target.calls,[],'nothing written');};
 await restoreBrowserPlayerBackup({...stores(),file:archive(base,both)});
 // Path traversal and other folders, in either section.
 for(const path of['Adopted Petz\\..\\Pouncer.pet','..\\Adopted Petz\\Pouncer.pet','Adopted Petz/Pouncer.pet','C:\\Petz\\Adopted Petz\\Pouncer.pet','adopted petz\\Pouncer.pet','Adopted Petz\\Sub\\Pouncer.pet','Resource\\Area\\Pouncer.pet','Adopted Petz\\Pouncer.env','Adopted Petz\\','Adopted Petz\\con.pet','Adopted Petz\\Tab\t.pet'])
  await rejects(archive({...base,pets:[{...pet,path}]},both),/Pet backup paths/);
 for(const path of['Resource\\Area\\..\\Garden.env','Resource\\Area\\Sub\\Garden.env','Adopted Petz\\Garden.env','resource\\area\\Garden.env','Resource\\Area\\Garden.pet'])
  await rejects(archive({...base,playscenes:[{...area,path}]},both),/Resource\\Area/);
 // ZIP members outside backup.json, Pets/[<folder>/]<name> and Playscenes/<name> never reach the list check,
 // nor does the earlier content-addressed layout (manifest.json with files/<sha256>).
 const list=new TextEncoder().encode(JSON.stringify(base));
 for(const member of['../escape.pet','Pouncer.pet','Pets/a/b/Pouncer.pet','Pets\\Pouncer.pet','Pets/Tab\t.pet','/Pets/Pouncer.pet','Playscenes/Sub/Garden.env','Photos/petz0.bmp',`files/${catId}`])
  await rejects(new File([zipSync({'backup.json':list,[member]:cat,'Playscenes/Garden.env':garden},{level:0})],'x.zip'),/unsafe, unexpected, or duplicate ZIP path/);
 await rejects(new File([zipSync({'manifest.json':list,[`files/${catId}`]:cat,[`files/${gardenId}`]:garden},{level:0})],'x.zip'),/unsafe, unexpected, or duplicate ZIP path/);
 // Other formats, including the single-kind archives.
 for(const manifest of[{format:'petz-playscenes',version:1,playscenes:[area]},{format:'petz-file-library',version:1,files:[]},{...base,version:2},{...base,format:'petz-player'},{format:base.format,version:1,pets:[pet]},{...base,extra:1}])
  await rejects(archive(manifest,both),/not a supported player backup/);
 await rejects(archive({...base,pets:{}},both),/Pet backup has missing or malformed entries/);
 await rejects(archive({...base,playscenes:null},both),/Playscene backup has missing or malformed entries/);
 // Sizes, contents, identities and times.
 await rejects(archive({...base,pets:[{...pet,size:pet.size+1}]},both),/Pet backup size mismatch/);
 const changed=cat.slice();changed[changed.length-1]^=1;await rejects(archive(base,{...both,'Pets/Pouncer.pet':changed}),/Pet backup has missing or malformed entries/);
 await rejects(archive({...base,pets:[{...pet,id:gardenId,size:garden.length}],playscenes:[]},{'Pets/Pouncer.pet':garden}),/not a saved pet/);
 await rejects(archive({...base,playscenes:[{...area,id:catId,size:cat.length}]},{'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':cat}),/Editor playscene/);
 await rejects(archive({...base,pets:[{...pet,mtime:2**31}]},both),/signed32/);
 await rejects(archive({...base,pets:[{...pet,extra:1}]},both),/missing or malformed/);
 await rejects(archive({...base,pets:[{...pet,id:'f'.repeat(64)}]},both),/missing or malformed/);
 // Duplicate names (case-insensitive, as Windows compares them).
 await rejects(archive({...base,pets:[pet,{...pet,path:'Adopted Petz\\POUNCER.PET'}]},{...both,'Pets/POUNCER.PET':cat}),/duplicate filenames/);
 await rejects(archive({...base,playscenes:[area,{...area,path:'Resource\\Area\\garden.env'}]},{...both,'Playscenes/garden.env':garden}),/duplicate filenames/);
 // Each member must be exactly the file its list entry names: no extra, renamed or swapped members.
 const mismatch=/files do not match its backup\.json list/;
 await rejects(archive({...base,playscenes:[]},both),mismatch);
 await rejects(archive(base,{...both,'Pets/Extra.pet':cat}),mismatch);
 await rejects(archive(base,{'Pets/POUNCER.PET':cat,'Playscenes/Garden.env':garden}),mismatch);
 await rejects(archive(base,{'Pets/RunAway Petz/Pouncer.pet':cat,'Playscenes/Garden.env':garden}),mismatch);
 await rejects(archive(base,{'Playscenes/Pouncer.pet':cat,'Pets/Garden.env':garden}),mismatch);
 // A valid pet section does not write when the playscene section is bad.
 const bad=garden.slice();bad[10]^=1;const badId=await sha(bad);
 await rejects(archive({...base,playscenes:[{...area,id:badId}]},{'Pets/Pouncer.pet':cat,'Playscenes/Garden.env':bad}),/Editor playscene/);
 // The same pet name may exist in different pet folders, each in its own Pets/<folder>/.
 const target=stores();await restoreBrowserPlayerBackup({...target,file:archive({...base,pets:[pet,{...pet,path:'Invalid Petz II Petz\\Pouncer.pet'},{...pet,path:'Petz Missing Breedz\\Pouncer.pet'},{...pet,path:'Returned Petz\\Pouncer.pet'}]},{...both,'Pets/Invalid Petz II Petz/Pouncer.pet':cat,'Pets/Petz Missing Breedz/Pouncer.pet':cat,'Pets/Returned Petz/Pouncer.pet':cat})});
 assert.deepEqual(target.calls[0][1].map(e=>e.key),['pouncer.pet','invalid petz ii petz/pouncer.pet','petz missing breedz/pouncer.pet','returned petz/pouncer.pet']);
});
