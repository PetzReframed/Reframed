import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';import {join} from 'node:path';
import {zipSync} from '../web/vendor/fflate.js';
import {encodeFileBackup,decodeFileBackup} from '../web/browser-file-backup.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from '../web/native-runtime-area-file-filter.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION} from '../web/browser-player-backup.js';
// The archive format, its whole-archive validation and the restore order, with
// recording stores. Real IndexedDB stores (duplicates, kept names, exact bytes
// after reopening) and the page controls are covered by
// tests/check_browser_player_backup.py.
const PET=process.env.PETZ_GAME_DIR?join(process.env.PETZ_GAME_DIR,'Adopted Petz','Pouncer.pet'):null,skip=!PET||!existsSync(PET);
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const scene=tail=>{const sig=NATIVE_RUNTIME_AREA_SIGNATURE,b=new Uint8Array(8+sig.length+tail.length),d=new DataView(b.buffer);b.set([0,0,0,5]);d.setInt32(4,sig.length,true);for(let i=0;i<sig.length;i++)b[8+i]=sig.charCodeAt(i);b.set(tail,8+sig.length);return b;};
const file=async(directory,name,bytes,stat)=>({directory,name,id:await sha(bytes),bytes,stat});
function stores(petFiles=[],sceneFiles=[]){const calls=[];const store=(kind,files)=>({async loadFiles(){return files;},async restoreFiles(entries){calls.push([kind,entries]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});return{calls,pets:store('pets',petFiles),playscenes:store('playscenes',sceneFiles)};}
const archive=(manifest,files)=>encodeFileBackup(manifest,[...files].map(([id,bytes])=>({id,bytes})));
const euro=new TextDecoder('windows-1252').decode(Uint8Array.of(0x80));

async function fixture(){
 const cat=new Uint8Array(readFileSync(PET)),garden=scene([1,2,3]);
 const petFiles=[await file('Adopted Petz','Pouncer.pet',cat,{ctime:-7,mtime:1700000000}),await file('RunAway Petz','Pouncer2.pet',cat,{ctime:5,mtime:6})];
 const sceneFiles=[await file(null,euro+' Park.env',garden,{ctime:100,mtime:202})];
 return{cat,garden,petFiles,sceneFiles};
}

test('export writes one deterministic archive of every pet and playscene; restore hands each store its checked entries',{skip},async()=>{
 const {cat,garden,petFiles,sceneFiles}=await fixture(),source=stores(petFiles,sceneFiles);
 const first=await exportBrowserPlayerBackup(source),again=await exportBrowserPlayerBackup(source);
 assert.equal(first.file.name,'petz-player-backup.zip');assert.equal(first.file.type,'application/zip');assert.deepEqual([first.pets,first.playscenes],[2,1]);
 assert.deepEqual(new Uint8Array(await first.file.arrayBuffer()),new Uint8Array(await again.file.arrayBuffer()));
 const {manifest,files}=await decodeFileBackup(first.file),catId=await sha(cat),gardenId=await sha(garden);
 assert.deepEqual(manifest,{format:'petz-player-backup',version:1,
  pets:[{id:catId,path:'Adopted Petz\\Pouncer.pet',size:cat.length,ctime:-7,mtime:1700000000},{id:catId,path:'RunAway Petz\\Pouncer2.pet',size:cat.length,ctime:5,mtime:6}],
  playscenes:[{id:gardenId,path:'Resource\\Area\\'+euro+' Park.env',size:garden.length,ctime:100,mtime:202}]});
 assert.equal(files.size,2,'equal pet contents share one member');assert.deepEqual(files.get(catId),cat);assert.deepEqual(files.get(gardenId),garden);
 const target=stores(),result=await restoreBrowserPlayerBackup({...target,file:first.file});
 assert.deepEqual(result,{pets:{imported:2,duplicates:0,kept:0,total:2},playscenes:{imported:1,duplicates:0,kept:0,total:1}});
 assert.deepEqual(target.calls.map(([kind])=>kind),['pets','playscenes'],'pets are written first, after both sections are checked');
 const [[,pets],[,scenes]]=target.calls;
 assert.deepEqual(pets.map(({key,directory,name,id,stat})=>({key,directory,name,id,stat})),[{key:'pouncer.pet',directory:'Adopted Petz',name:'Pouncer.pet',id:catId,stat:{ctime:-7,mtime:1700000000}},{key:'runaway petz/pouncer2.pet',directory:'RunAway Petz',name:'Pouncer2.pet',id:catId,stat:{ctime:5,mtime:6}}]);
 assert.ok(pets.every(p=>p.bytes.length===cat.length&&p.bytes.every((v,i)=>v===cat[i])),'exact pet bytes');
 assert.deepEqual(scenes.map(({key,name,id,stat})=>({key,name,id,stat})),[{key:euro+' park.env',name:euro+' Park.env',id:gardenId,stat:{ctime:100,mtime:202}}]);assert.deepEqual(scenes[0].bytes,garden);
});

test('an empty store set exports an empty archive that restores nothing',async()=>{
 const {file:zip,pets,playscenes}=await exportBrowserPlayerBackup(stores());assert.deepEqual([pets,playscenes],[0,0]);
 const {manifest,files}=await decodeFileBackup(zip);assert.deepEqual(manifest,{format:'petz-player-backup',version:1,pets:[],playscenes:[]});assert.equal(files.size,0);
 const target=stores();assert.deepEqual(await restoreBrowserPlayerBackup({...target,file:zip}),{pets:{imported:0,duplicates:0,kept:0,total:0},playscenes:{imported:0,duplicates:0,kept:0,total:0}});
});

test('a malformed archive is rejected whole before any store is written',{skip},async()=>{
 const {cat,garden}=await fixture(),catId=await sha(cat),gardenId=await sha(garden),pet={id:catId,path:'Adopted Petz\\Pouncer.pet',size:cat.length,ctime:1,mtime:2},area={id:gardenId,path:'Resource\\Area\\Garden.env',size:garden.length,ctime:3,mtime:4};
 const both=new Map([[catId,cat],[gardenId,garden]]),base={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[pet],playscenes:[area]};
 const rejects=async(zip,text)=>{const target=stores();await assert.rejects(restoreBrowserPlayerBackup({...target,file:zip}),e=>{assert.match(e.message,text);return true;});assert.deepEqual(target.calls,[],'nothing written');};
 // Path traversal and other folders, in either section.
 for(const path of['Adopted Petz\\..\\Pouncer.pet','..\\Adopted Petz\\Pouncer.pet','Adopted Petz/Pouncer.pet','C:\\Petz\\Adopted Petz\\Pouncer.pet','adopted petz\\Pouncer.pet','Adopted Petz\\Sub\\Pouncer.pet','Resource\\Area\\Pouncer.pet','Adopted Petz\\Pouncer.env','Adopted Petz\\','Adopted Petz\\con.pet','Adopted Petz\\Tab\t.pet'])
  await rejects(archive({...base,pets:[{...pet,path}]},both),/Pet backup paths/);
 for(const path of['Resource\\Area\\..\\Garden.env','Resource\\Area\\Sub\\Garden.env','Adopted Petz\\Garden.env','resource\\area\\Garden.env','Resource\\Area\\Garden.pet'])
  await rejects(archive({...base,playscenes:[{...area,path}]},both),/Resource\\Area/);
 // ZIP members outside files/<sha256> never reach the manifest check.
 await rejects(new File([zipSync({'manifest.json':new TextEncoder().encode(JSON.stringify(base)),'../escape.pet':cat,[`files/${catId}`]:cat,[`files/${gardenId}`]:garden},{level:0})],'x.zip'),/unsafe, unexpected, or duplicate ZIP path/);
 // Other formats, including the older single-kind archives.
 for(const manifest of[{format:'petz-playscenes',version:1,playscenes:[area]},{format:'petz-file-library',version:1,files:[]},{...base,version:2},{...base,format:'petz-player'},{format:base.format,version:1,pets:[pet]},{...base,extra:1}])
  await rejects(archive(manifest,both),/not a supported player backup/);
 await rejects(archive({...base,pets:{}},both),/Pet backup has missing or malformed entries/);
 await rejects(archive({...base,playscenes:null},both),/Playscene backup has missing or malformed entries/);
 // Sizes, checksums, contents, identities and times.
 await rejects(archive({...base,pets:[{...pet,size:pet.size+1}]},both),/Pet backup size mismatch/);
 const corrupt=cat.slice();corrupt[corrupt.length-1]^=1;await rejects(archive(base,new Map([[catId,corrupt],[gardenId,garden]])),/Pet backup checksum mismatch/);
 await rejects(archive({...base,pets:[{...pet,id:gardenId,size:garden.length}],playscenes:[]},new Map([[gardenId,garden]])),/not a saved pet/);
 await rejects(archive({...base,playscenes:[{...area,id:catId,size:cat.length}]},new Map([[catId,cat]])),/Editor playscene/);
 await rejects(archive({...base,pets:[{...pet,mtime:2**31}]},both),/signed32/);
 await rejects(archive({...base,pets:[{...pet,extra:1}]},both),/missing or malformed/);
 await rejects(archive({...base,pets:[{...pet,id:'f'.repeat(64)}]},both),/missing or malformed/);
 // Duplicate names (case-insensitive, as Windows compares them) and unreferenced members.
 await rejects(archive({...base,pets:[pet,{...pet,path:'Adopted Petz\\POUNCER.PET'}]},both),/duplicate filenames/);
 await rejects(archive({...base,playscenes:[area,{...area,path:'Resource\\Area\\garden.env'}]},both),/duplicate filenames/);
 await rejects(archive({...base,playscenes:[]},both),/extra file entries/);
 // A valid pet section does not write when the playscene section is bad.
 const bad=garden.slice();bad[10]^=1;const badId=await sha(bad);
 await rejects(archive({...base,playscenes:[{...area,id:badId}]},new Map([[catId,cat],[badId,bad]])),/Editor playscene/);
 // The same pet name may exist in different pet folders.
 const target=stores();await restoreBrowserPlayerBackup({...target,file:archive({...base,pets:[pet,{...pet,path:'Invalid Petz II Petz\\Pouncer.pet'},{...pet,path:'Petz Missing Breedz\\Pouncer.pet'}]},both)});
 assert.deepEqual(target.calls[0][1].map(e=>e.key),['pouncer.pet','invalid petz ii petz/pouncer.pet','petz missing breedz/pouncer.pet']);
});
