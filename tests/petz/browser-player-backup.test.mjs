import test from 'node:test';import assert from 'node:assert/strict';
import {TEST_PETS} from './test-pets.js';
import {createBrowserHexSettings} from '../../web/petz/browser-hex-options.js';
import {browserHexPetKey} from '../../web/petz/browser-hex-pets.js';
import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
// The backed-up pet is the test male cat: its file names, storage keys, runaway name (the name with the game's
// collision number) and upper-case short name all come from its name.
const NAME=TEST_PETS.maleCat.name,FILE=NAME+'.pet',KEY=FILE.toLowerCase(),SHORT=FILE.toUpperCase();
import {zipSync,unzipSync} from '../../web/vendor/fflate.js';
import {crc32,createBackupArchiveWriter,encodeBackupArchive} from '../../web/shared/browser-file-backup.js';
import {buildEditorPlayscene,playsceneBmp} from './playscene-fixture.mjs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {BrowserRefusal,browserRefusalText} from '../../web/shared/browser-refusal.js';
import {browserRestoreModIssues} from '../../web/petz/browser-player-backup.js';
import {exportBrowserPlayerBackup,restoreBrowserPlayerBackup,browserRestoreNotice,browserRestoreQuestion,createBrowserSettingsBackupStore,BROWSER_PLAYER_BACKUP_FORMAT,BROWSER_PLAYER_BACKUP_VERSION,BROWSER_SETTINGS_BACKUP_MEMBER,BROWSER_SETTINGS_BACKUP_FORMAT} from '../../web/petz/browser-player-backup.js';
// The archive layout (Pets/<name>.pet, Pets/<folder>/<name>.pet, Playscenes/<name>.env,
// Photos/<name>.bmp and backup.json), its whole-archive validation and the restore order, with
// recording stores. Real IndexedDB stores (duplicates, kept names, exact bytes
// after reopening) and the page controls are covered by
// tests/petz/check_browser_player_backup.py.
// The archived cat is serialized by the native writer using authored inputs.
const sha=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const scene=tail=>buildEditorPlayscene({author:Array.from(tail,v=>v.toString(16).padStart(2,'0')).join('')});
const file=async(directory,name,bytes,stat)=>({directory,name,id:await sha(bytes),bytes,stat});
// WriteDIB 43cd10: "BM", the file size, then the photo's DIB.
const bmp=tail=>{const b=new Uint8Array(14+tail.length),d=new DataView(b.buffer);b.set([0x42,0x4d]);d.setUint32(2,b.length,true);d.setUint32(10,54,true);b.set(tail,14);return b;};
function stores(petFiles=[],sceneFiles=[],photoFiles=[]){const calls=[];const store=(kind,files)=>({async loadFiles(){return files;},async restoreFiles(entries){calls.push([kind,entries]);return{imported:entries.length,duplicates:0,kept:0,total:entries.length};}});return{calls,pets:store('pets',petFiles),playscenes:store('playscenes',sceneFiles),photos:store('photos',photoFiles)};}
const archive=(manifest,members)=>new File([encodeBackupArchive('backup.json',manifest,members)],'petz-player-backup.zip');
// An independent ZIP reader: every member name in order, with its bytes.
const unzip=async zip=>unzipSync(new Uint8Array(await zip.arrayBuffer()));
const euro=new TextDecoder('windows-1252').decode(Uint8Array.of(0x80));

test('restore explains missing, conflicting, in-use, damaged and incompatible mod packs separately',()=>{
 const {t}=createBrowserI18n(),pack='case.skin@1.0.0',other='song.pack@1.0.0';
 const issue=(code,key=pack)=>({key,code});
 const missing=browserRestoreModIssues([issue('missing-pack'),issue('missing-pack',other)],t);
 assert.deepEqual(missing.split('\n'),[t('restore.modIssue.missing',{count:2}),pack,other]);
 assert.match(browserRestoreModIssues([issue('missing-pack')],t),/^One pack is missing/);
 for(const [code,advice] of [['package-identity',/different archive.*cannot be replaced in place/i],['in-use',/saved settings.*close the game/i],['file-hash',/failed verification/i],['invalid-breed',/failed verification/i],['path-collision',/name or breed ID/i],['engine-mismatch',/compatible game build/i],['missing-dependency',/required versions/i],['future-code',/could not verify/i]]){
  const line=browserRestoreModIssues([issue(code)],t);
  assert.ok(line.startsWith(pack+' — '));assert.match(line,advice);
 }
 assert.equal(browserRestoreModIssues([issue('future-code',null)],t),t('restore.modIssue.unknown'));
});

test('restore validates before asking to close the game, and cancellation writes nothing',async()=>{
 const empty={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]},target=stores();let confirmations=0;
 const beforeRestore=async()=>{confirmations++;assert.equal(target.calls.length,0);return false;};
 const result=await restoreBrowserPlayerBackup({...target,file:archive(empty,{}),beforeRestore});assert.equal(result,null);assert.equal(confirmations,1);assert.equal(target.calls.length,0);
 await assert.rejects(()=>restoreBrowserPlayerBackup({...target,file:archive({...empty,format:'invalid'},{}),beforeRestore}));assert.equal(confirmations,1);assert.equal(target.calls.length,0);
 const success=await restoreBrowserPlayerBackup({...target,file:archive(empty,{}),beforeRestore:async()=>true});assert.equal(success.pets.imported,0);assert.equal(target.calls.length,3);
});

// Oddballz's backup in the same container: Restore says where it belongs, in the page's words when the page gives them
// (i18n), else in the English catalog's; an entry the page's catalog leaves out stays English.
test('an Oddballz backup is refused with the catalog\'s sentence before anything is written',async()=>{
 const theirs=archive({format:'oddballz-player-backup',version:1},{});
 const refusal=async options=>{const target=stores();let said=null;await restoreBrowserPlayerBackup({...target,file:theirs,...options,beforeRestore:()=>assert.fail('closed the game for another game\'s backup')}).catch(error=>{said=error.message;});assert.deepEqual(target.calls,[]);return said;};
 assert.equal(await refusal({}),'This is an Oddballz backup. Open File > Restore... in Oddballz.');
 assert.equal(await refusal({}),createBrowserI18n().t('restore.reason.otherGame'));
 assert.equal(await refusal({i18n:createBrowserI18n({messages:{'restore.reason.otherGame':'<b>Another game’s backup.</b>'}})}),'<b>Another game’s backup.</b>');
 assert.equal(await refusal({i18n:createBrowserI18n({messages:{'restore.reason.noRoom':'No room.'}})}),createBrowserI18n().t('restore.reason.otherGame'));
 const babyz=archive({format:'babyz-player-backup',version:2},{});
 assert.equal(await refusal({file:babyz}),'This is a Babyz Reframed backup. Open File > Restore in Babyz Reframed.');
 assert.equal(await refusal({file:babyz}),createBrowserI18n().t('restore.reason.babyzBackup'));
});

// Restore's and Back Up's checks of an archive are refusals of the catalog (restore.check.*, backup.check.*): the
// English sentence they had before as their message, which the page and the window say in their words. A pet that is
// not a saved pet carries the reader's reason, a refusal of its own said in the same words. Nothing is written first.
test('a backup its checks refuse is refused in the catalog\'s words, with the reader\'s reason inside a pet\'s',async()=>{
 const english=createBrowserI18n(),injected=createBrowserI18n({messages:{'restore.check.pets.notPet':'Not a pet: {reason}','petFile.headerTruncated':'Only {received} of {need} bytes.'}});
 const empty={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]};
 const refused=async file=>{const target=stores(),error=await restoreBrowserPlayerBackup({...target,file,beforeRestore:()=>assert.fail('closed the game for a refused backup')}).catch(error=>error);assert.deepEqual(target.calls,[]);assert.ok(error instanceof BrowserRefusal,String(error));return error;};
 const unsupported=await refused(archive({...empty,version:2},{}));
 assert.deepEqual([unsupported.key,unsupported.message],['restore.check.notBackup','This file is not a supported player backup.']);
 const unlisted=await refused(archive(empty,{'Photos/petz9.bmp':bmp([40,0,0,0,1])}));
 assert.deepEqual([unlisted.key,browserRefusalText(unlisted,english.t)],['restore.check.members','Player backup files do not match its backup.json list.']);
 const bytes=new Uint8Array(10),notPet=await refused(archive({...empty,pets:[{id:await sha(bytes),path:'Adopted Petz\\'+FILE,size:10,ctime:1,mtime:2}]},{['Pets/'+FILE]:bytes}));
 assert.equal(notPet.key,'restore.check.pets.notPet');
 assert.equal(notPet.message,'Pet backup holds a file that is not a saved pet: Truncated pet header: need 816 bytes, received 10.');
 assert.equal(browserRefusalText(notPet,injected.t),'Not a pet: Only 10 of 816 bytes.');
 assert.equal(browserRefusalText(notPet,createBrowserI18n({messages:{'petFile.headerTruncated':'Only {received} of {need} bytes.'}}).t),'Pet backup holds a file that is not a saved pet: Only 10 of 816 bytes.','an entry the catalog leaves out stays English');
 // Back Up: a stored frame picture that cannot be read stops the backup.
 const damaged=await exportBrowserPlayerBackup({...stores(),framePictures:{list:async()=>['a'.repeat(64)],backupEntry:async()=>{throw Error('unpack');}}}).catch(error=>error);
 assert.deepEqual([damaged.key,damaged.message],['backup.check.framePicture','A stored frame picture is damaged.']);
});

async function fixture(){
 const cat=authoredCurrentSave(TEST_PETS.maleCat),garden=scene([1,2,3]),picture=bmp([40,0,0,0,7,8,9]),postcard=bmp([40,0,0,0,1]);
 const petFiles=[await file('Adopted Petz',FILE,cat,{ctime:-7,mtime:1700000000}),await file('RunAway Petz',NAME+'2.pet',cat,{ctime:5,mtime:6}),await file('Petz Missing Breedz',euro+' Cat.pet',cat,{ctime:8,mtime:9})];
 const sceneFiles=[await file(null,euro+' Park.env',garden,{ctime:100,mtime:202})];
 const photoFiles=[await file(null,'petz0.bmp',picture,{ctime:300,mtime:301}),await file(null,'petz1.bmp',postcard,{ctime:302,mtime:-1})];
 return{cat,garden,picture,postcard,petFiles,sceneFiles,photoFiles};
}

test('a player backup restores coverage with its saved DIB while preserving the pet bytes',async()=>{
 const thumbnail=new Uint8Array(4+40+108*80*3),view=new DataView(thumbnail.buffer);
 view.setUint32(0,thumbnail.length-4,true);view.setUint32(4,40,true);view.setInt32(8,108,true);view.setInt32(12,80,true);view.setUint16(16,1,true);view.setUint16(18,24,true);
 const pet=await file('Adopted Petz',FILE,authoredCurrentSave(TEST_PETS.maleCat,{thumbnail}),{ctime:1,mtime:2}),mask=new Uint8Array(1080);mask[13]=16;
 let sourceDib;const captured=[];
 const zip=await exportBrowserPlayerBackup({...stores([pet]),readPortraitCoverage:async dib=>{sourceDib=dib;return mask;}});
 const members=await unzip(zip.file);
 assert.deepEqual(members['Pets/'+FILE],pet.bytes);
 await restoreBrowserPlayerBackup({...stores(),file:zip.file,writePortraitCoverage:async(dib,bytes)=>captured.push([dib,bytes])});
 assert.ok(sourceDib);assert.deepEqual(captured,[[sourceDib,mask]]);
 const noDb=async()=>{throw Error('IndexedDB unavailable');};
 const unmasked=await exportBrowserPlayerBackup({...stores([pet]),readPortraitCoverage:noDb});
 assert.equal(Object.hasOwn(JSON.parse(new TextDecoder().decode((await unzip(unmasked.file))['backup.json'])),'portraitMasks'),false);
 assert.equal((await restoreBrowserPlayerBackup({...stores(),file:zip.file,writePortraitCoverage:noDb})).pets.imported,1);
});

test('export writes each pet, playscene and photo as its own named file with its exact bytes, and backup.json; restore hands each store its checked entries',async()=>{
 const {cat,garden,picture,postcard,petFiles,sceneFiles,photoFiles}=await fixture(),source=stores(petFiles,sceneFiles,photoFiles);
 const first=await exportBrowserPlayerBackup(source),again=await exportBrowserPlayerBackup(source);
 assert.match(first.file.name,/^petz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.equal(first.file.type,'application/zip');assert.deepEqual([first.pets,first.playscenes,first.photos],[3,1,2]);
 assert.deepEqual(new Uint8Array(await first.file.arrayBuffer()),new Uint8Array(await again.file.arrayBuffer()));
 const members=await unzip(first.file),catId=await sha(cat),gardenId=await sha(garden);
 assert.deepEqual(Object.keys(members),['backup.json','Pets/'+FILE,'Pets/RunAway Petz/'+NAME+'2.pet','Pets/Petz Missing Breedz/'+euro+' Cat.pet','Playscenes/'+euro+' Park.env','Photos/petz0.bmp','Photos/petz1.bmp']);
 for(const name of Object.keys(members).filter(n=>n.startsWith('Pets/')))assert.deepEqual(members[name],cat,name+' holds the exact stored pet bytes');
 assert.deepEqual(members['Playscenes/'+euro+' Park.env'],garden);assert.deepEqual(members['Photos/petz0.bmp'],picture);assert.deepEqual(members['Photos/petz1.bmp'],postcard);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{format:'petz-player-backup',version:1,
  pets:[{id:catId,path:'Adopted Petz\\'+FILE,size:cat.length,ctime:-7,mtime:1700000000},{id:catId,path:'RunAway Petz\\'+NAME+'2.pet',size:cat.length,ctime:5,mtime:6},{id:catId,path:'Petz Missing Breedz\\'+euro+' Cat.pet',size:cat.length,ctime:8,mtime:9}],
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
 assert.deepEqual(pets.map(({key,directory,name,id,stat})=>({key,directory,name,id,stat})),[{key:KEY,directory:'Adopted Petz',name:FILE,id:catId,stat:{ctime:-7,mtime:1700000000}},{key:'runaway petz/'+NAME.toLowerCase()+'2.pet',directory:'RunAway Petz',name:NAME+'2.pet',id:catId,stat:{ctime:5,mtime:6}},{key:'petz missing breedz/'+euro+' cat.pet',directory:'Petz Missing Breedz',name:euro+' Cat.pet',id:catId,stat:{ctime:8,mtime:9}}]);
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

test('a malformed archive is rejected whole before any store is written',async()=>{
 const {cat,garden,picture}=await fixture(),catId=await sha(cat),gardenId=await sha(garden),pictureId=await sha(picture),shot={id:pictureId,path:'PetzPix\\petz0.bmp',size:picture.length,ctime:5,mtime:6},pet={id:catId,path:'Adopted Petz\\'+FILE,size:cat.length,ctime:1,mtime:2},area={id:gardenId,path:'Resource\\Area\\Garden.env',size:garden.length,ctime:3,mtime:4};
 const both={['Pets/'+FILE]:cat,'Playscenes/Garden.env':garden,'Photos/petz0.bmp':picture},base={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[pet],playscenes:[area],photos:[shot]};
 const rejects=async(zip,text)=>{const target=stores();await assert.rejects(restoreBrowserPlayerBackup({
  ...target,file:zip,beforeRestore:()=>assert.fail('malformed archive requested the native close'),
 }),e=>{assert.match(e.message,text);return true;});assert.deepEqual(target.calls,[],'nothing written');};
 await restoreBrowserPlayerBackup({...stores(),file:archive(base,both)});
 // Path traversal and other folders, in either section.
 for(const path of['Adopted Petz\\..\\'+FILE,'..\\Adopted Petz\\'+FILE,'Adopted Petz/'+FILE,'C:\\Petz\\Adopted Petz\\'+FILE,'adopted petz\\'+FILE,'Adopted Petz\\Sub\\'+FILE,'Resource\\Area\\'+FILE,'Adopted Petz\\'+NAME+'.env','Adopted Petz\\','Adopted Petz\\con.pet','Adopted Petz\\Tab\t.pet'])
  await rejects(archive({...base,pets:[{...pet,path}]},both),/Pet backup paths/);
 for(const path of['Resource\\Area\\..\\Garden.env','Resource\\Area\\Sub\\Garden.env','Adopted Petz\\Garden.env','resource\\area\\Garden.env','Resource\\Area\\Garden.pet'])
  await rejects(archive({...base,playscenes:[{...area,path}]},both),/Resource\\Area/);
 for(const path of['PetzPix\\..\\petz0.bmp','PetzPix\\Sub\\petz0.bmp','Adopted Petz\\petz0.bmp','petzpix\\petz0.bmp','PetzPix\\petz0.pet','PetzPix\\','C:\\Petz\\PetzPix\\petz0.bmp'])
  await rejects(archive({...base,photos:[{...shot,path}]},both),/PetzPix\\<name>\.bmp/);
 // ZIP members outside backup.json, Pets/[<folder>/]<name>, Playscenes/<name> and Photos/<name> never reach the list check,
 // nor does the earlier content-addressed layout (manifest.json with files/<sha256>).
 const list=new TextEncoder().encode(JSON.stringify(base));
 for(const member of['../escape.pet',FILE,'Pets/a/b/'+FILE,'Pets\\'+FILE,'Pets/Tab\t.pet','/Pets/'+FILE,'Playscenes/Sub/Garden.env','Photos/Sub/petz0.bmp','Photos/../petz0.bmp',`files/${catId}`])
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
 const changed=cat.slice();changed[changed.length-1]^=1;await rejects(archive(base,{...both,['Pets/'+FILE]:changed}),/Pet backup has missing or malformed entries/);
 // Even with a matching ZIP member and SHA-256, the native save's own payload checksum must validate.
 const badPet=cat.slice();badPet[0x330+0x48]^=1;
 await rejects(archive({...base,pets:[{...pet,id:await sha(badPet)}]},{...both,['Pets/'+FILE]:badPet}),/Pet payload checksum mismatch/);
 await rejects(archive({...base,pets:[{...pet,id:gardenId,size:garden.length}],playscenes:[]},{['Pets/'+FILE]:garden}),/not a saved pet/);
 // Pet bytes listed as a playscene are not a playscene: that one is left out and the rest restored.
 {const into=stores(),result=await restoreBrowserPlayerBackup({...into,file:archive({...base,playscenes:[{...area,id:catId,size:cat.length}]},{...both,'Playscenes/Garden.env':cat})});assert.deepEqual(result.playscenes.skipped,[{name:'Garden.env',reason:'damaged'}]);assert.deepEqual(into.calls.map(c=>[c[0],c[1].length]),[['pets',1],['playscenes',0],['photos',1]]);}
 await rejects(archive({...base,pets:[{...pet,mtime:2**31}]},both),/signed32/);
 // A photo member must be a whole saved bitmap (WriteDIB: "BM" and the file size).
 await rejects(archive({...base,photos:[{...shot,size:shot.size+1}]},both),/Photo backup size mismatch/);
 await rejects(archive({...base,photos:[{...shot,id:catId,size:cat.length}]},{...both,'Photos/petz0.bmp':cat}),/saved Petz Photo bitmap/);
 {const short=picture.slice();short[2]^=1;await rejects(archive({...base,photos:[{...shot,id:await sha(short)}]},{...both,'Photos/petz0.bmp':short}),/saved Petz Photo bitmap/);}
 await rejects(archive({...base,photos:[{...shot,ctime:-(2**31)-1}]},both),/signed32/);
 await rejects(archive({...base,pets:[{...pet,extra:1}]},both),/missing or malformed/);
 await rejects(archive({...base,pets:[{...pet,id:'f'.repeat(64)}]},both),/missing or malformed/);
 // Duplicate names (case-insensitive, as Windows compares them).
 await rejects(archive({...base,pets:[pet,{...pet,path:'Adopted Petz\\'+SHORT}]},{...both,['Pets/'+SHORT]:cat}),/duplicate filenames/);
 await rejects(archive({...base,playscenes:[area,{...area,path:'Resource\\Area\\garden.env'}]},{...both,'Playscenes/garden.env':garden}),/duplicate filenames/);
 await rejects(archive({...base,photos:[shot,{...shot,path:'PetzPix\\PETZ0.BMP'}]},{...both,'Photos/PETZ0.BMP':picture}),/duplicate filenames/);
 // Each member must be exactly the file its list entry names: no extra, renamed or swapped members.
 const mismatch=/files do not match its backup\.json list/;
 await rejects(archive({...base,playscenes:[]},both),mismatch);
 await rejects(archive({...base,photos:[]},both),mismatch);
 await rejects(archive(base,{...both,'Photos/petz1.bmp':picture}),mismatch);
 await rejects(archive(base,{['Pets/'+FILE]:cat,'Playscenes/Garden.env':garden,'Photos/PETZ0.BMP':picture}),mismatch);
 await rejects(archive(base,{...both,'Pets/Extra.pet':cat}),mismatch);
 await rejects(archive(base,{['Pets/'+SHORT]:cat,'Playscenes/Garden.env':garden,'Photos/petz0.bmp':picture}),mismatch);
 await rejects(archive(base,{['Pets/RunAway Petz/'+FILE]:cat,'Playscenes/Garden.env':garden,'Photos/petz0.bmp':picture}),mismatch);
 await rejects(archive(base,{['Playscenes/'+FILE]:cat,'Pets/Garden.env':garden,'Photos/petz0.bmp':picture}),mismatch);
 await rejects(archive(base,{['Pets/'+FILE]:cat,'Playscenes/Garden.env':garden,'Pets/petz0.bmp':picture}),mismatch);
 // A valid pet section does not write when the playscene section is bad, nor the pet and playscene sections when the photo section is.
 const bad=garden.slice();bad[10]^=1;const badId=await sha(bad);
 // A playscene the game cannot use does not refuse the backup: it is left out, and the pet and the photo are restored
 // (the cases without a pet are below).
 for(const hostile of [bad,garden.subarray(0,garden.length-5),buildEditorPlayscene({},{ledges:0x7fffffff}),buildEditorPlayscene({horizon:[[0,256],[5000,256]]})]){
  const hostileId=await sha(hostile),into=stores(),result=await restoreBrowserPlayerBackup({...into,file:archive({...base,playscenes:[{...area,id:hostileId,size:hostile.length}]},{['Pets/'+FILE]:cat,'Playscenes/Garden.env':hostile,'Photos/petz0.bmp':picture})});
  assert.deepEqual(result.playscenes,{imported:0,duplicates:0,kept:0,total:0,skipped:[{name:'Garden.env',reason:'damaged'}]});assert.deepEqual([result.pets.imported,result.photos.imported],[1,1]);
  assert.deepEqual(into.calls.map(c=>[c[0],c[1].length]),[['pets',1],['playscenes',0],['photos',1]]);
 }
 // The same pet name may exist in different pet folders, each in its own Pets/<folder>/.
 const target=stores();await restoreBrowserPlayerBackup({...target,file:archive({...base,pets:[pet,{...pet,path:'Invalid Petz II Petz\\'+FILE},{...pet,path:'Petz Missing Breedz\\'+FILE},{...pet,path:'Returned Petz\\'+FILE}]},{...both,['Pets/Invalid Petz II Petz/'+FILE]:cat,['Pets/Petz Missing Breedz/'+FILE]:cat,['Pets/Returned Petz/'+FILE]:cat})});
 assert.deepEqual(target.calls[0][1].map(e=>e.key),[KEY,'invalid petz ii petz/'+KEY,'petz missing breedz/'+KEY,'returned petz/'+KEY]);
});

// A playscene whose content the game cannot use is left out; the archive around it is restored.
const plain={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]},shot=bmp([40,0,0,0,7,8,9]);

test('player backup validates stored breed CRC and file times before skipping incompatible content',async()=>{
 const name='Fixture Cat.cat',member='Local Files/Catz/'+name,bytes=Uint8Array.of(0x4d,0x5a);
 const breed={id:await sha(bytes),path:'Resource\\Catz\\'+name,size:bytes.length,ctime:-7,mtime:10};
 const photoMember='Photos/petz0.bmp',photos=[{id:await sha(shot),path:'PetzPix\\petz0.bmp',size:shot.length,ctime:11,mtime:12}];
 const zip=(entry,crc=crc32(bytes))=>{
  const writer=createBackupArchiveWriter();
  writer.add('backup.json',{bytes:new TextEncoder().encode(JSON.stringify({...plain,photos,localFiles:[entry]}))});
  writer.add(photoMember,{bytes:shot});
  writer.add(member,{blob:new Blob([bytes]),size:bytes.length,crc});
  return new File(writer.finish(),'petz-player-backup.zip');
 };
 const result=await restoreBrowserPlayerBackup({...stores(),file:zip(breed)});
 assert.deepEqual(result.localFiles,{imported:0,duplicates:0,kept:0,total:0,skipped:[name]});
 assert.equal(result.photos.imported,1);
 const target=stores(),rejects=(file,error)=>assert.rejects(restoreBrowserPlayerBackup({
  ...target,file,beforeRestore:()=>assert.fail('malformed archive requested the native close'),
 }),error);
 await rejects(zip(breed,(crc32(bytes)^1)>>>0),/ZIP CRC mismatch/);
 await rejects(zip({...breed,mtime:0x80000000}),/Local files backup has malformed file times/);
 assert.deepEqual(target.calls,[]);
});
async function withScenes(scenes,extra={}){ //scenes: [[name, bytes]], listed and stored under Playscenes/<name>
 const rows=[],members={'Photos/petz0.bmp':shot};
 for(const [name,bytes]of scenes){rows.push({id:await sha(bytes),path:'Resource\\Area\\'+name,size:bytes.length,ctime:3,mtime:4});members['Playscenes/'+name]=bytes;}
 return archive({...plain,playscenes:rows,photos:[{id:await sha(shot),path:'PetzPix\\petz0.bmp',size:shot.length,ctime:5,mtime:6}],...extra.manifest},{...members,...extra.members});
}
const good=scene([1,2,3]),cut=good.subarray(0,good.length-9),deep=buildEditorPlayscene({backdrop:playsceneBmp(8,8,4)}),mute=buildEditorPlayscene({background:[['Gone.wav'],[],[],[]]}),headless=(()=>{const b=scene([4]);b[10]^=1;return b;})();
test('a playscene the reader refuses is left out with its reason, and everything else is restored',async()=>{
 const target=stores(),asked=[];
 const result=await restoreBrowserPlayerBackup({...target,file:await withScenes([['Garden.env',good],['Cut.env',cut],['Park.env',scene([5])],['Deep.env',deep],['Mute.env',mute],['Other.env',headless]]),beforeRestore:async()=>{asked.push('close');return true;}});
 assert.deepEqual(result.playscenes,{imported:2,duplicates:0,kept:0,total:2,skipped:[{name:'Cut.env',reason:'damaged'},{name:'Deep.env',reason:'picture'},{name:'Mute.env',reason:'sound'},{name:'Other.env',reason:'damaged'}]});
 assert.deepEqual(result.photos,{imported:1,duplicates:0,kept:0,total:1});assert.deepEqual(asked,['close']);
 // The store is handed the two good playscenes only, with their exact bytes; nothing of a left-out one reaches it.
 const handed=target.calls.find(c=>c[0]==='playscenes')[1];assert.deepEqual(handed.map(e=>e.name),['Garden.env','Park.env']);assert.deepEqual(handed[0].bytes,good);
 assert.deepEqual(target.calls.find(c=>c[0]==='photos')[1].map(e=>e.name),['petz0.bmp']);
 // A backup without a fault has no skipped list at all.
 assert.deepEqual((await restoreBrowserPlayerBackup({...stores(),file:await withScenes([['Garden.env',good]])})).playscenes,{imported:1,duplicates:0,kept:0,total:1});
});
test('a backup in which every playscene fails still restores the rest',async()=>{
 const target=stores(),result=await restoreBrowserPlayerBackup({...target,file:await withScenes([['Cut.env',cut],['Deep.env',deep],['Mute.env',mute]])});
 assert.deepEqual(result.playscenes,{imported:0,duplicates:0,kept:0,total:0,skipped:[{name:'Cut.env',reason:'damaged'},{name:'Deep.env',reason:'picture'},{name:'Mute.env',reason:'sound'}]});
 assert.deepEqual(result.photos.imported,1);assert.deepEqual(target.calls.map(c=>[c[0],c[1].length]),[['pets',0],['playscenes',0],['photos',1]]);
});
test('a playscene whose name the store cannot hold is left out; a playscenes section that does not describe the archive refuses the backup',async()=>{
 // Outside the game's character set, or with a character Windows refuses: one file name in the right folder, so only that playscene goes.
 for(const name of ['日本.env','a:b.env','what?.env']){
  const target=stores(),result=await restoreBrowserPlayerBackup({...target,file:await withScenes([[name,good],['Garden.env',good]])});
  assert.deepEqual(result.playscenes,{imported:1,duplicates:0,kept:0,total:1,skipped:[{name,reason:'name'}]},name);assert.deepEqual(target.calls.find(c=>c[0]==='playscenes')[1].map(e=>e.name),['Garden.env']);
 }
 const refuses=async(file,message)=>{const target=stores();await assert.rejects(restoreBrowserPlayerBackup({...target,file}),error=>{assert.match(error.message,message);return true;});assert.deepEqual(target.calls,[],'nothing written');};
 const id=await sha(good),row={id,path:'Resource\\Area\\Garden.env',size:good.length,ctime:3,mtime:4},members={'Playscenes/Garden.env':good};
 await refuses(archive({...plain,playscenes:'Garden.env'},members),/missing or malformed entries/);await refuses(archive({...plain,playscenes:[['Garden.env']]},members),/missing or malformed entries/);
 await refuses(archive({...plain,playscenes:[{...row,size:good.length+1}]},members),/size mismatch/);await refuses(archive({...plain,playscenes:[{...row,ctime:2**40}]},members),/file times/);
 await refuses(archive({...plain,playscenes:[{...row,path:'Resource\\Area\\..\\Garden.env'}]},members),/Resource\\Area/);await refuses(archive({...plain,playscenes:[{...row,path:'Resource\\Area\\Garden.pet'}]},members),/Resource\\Area/);
 await refuses(archive({...plain,playscenes:[row,{...row,path:'Resource\\Area\\GARDEN.env'}]},{...members,'Playscenes/GARDEN.env':good}),/duplicate filenames/);
 await refuses(archive({...plain,playscenes:[{...row,id:await sha(cut)}]},members),/missing or malformed entries/); //the listed file is not in the archive
 // A left-out playscene's member must still be the file its entry names.
 await refuses(archive({...plain,playscenes:[{...row,id:await sha(cut),size:cut.length}]},{'Playscenes/Other.env':cut}),/do not match its backup\.json list/);
});
test('the settings question says beforehand which playscenes will be left out',async()=>{
 const values={'petz-port.frame-rate':'60'},bytes=new TextEncoder().encode(JSON.stringify({format:BROWSER_SETTINGS_BACKUP_FORMAT,version:1,entries:Object.entries(values)})),told=[];
 const settings={manifest:{settings:{id:await sha(bytes),size:bytes.length,keys:1}},members:{[BROWSER_SETTINGS_BACKUP_MEMBER]:bytes}},store={loadEntries:()=>[],restoreEntries:entries=>({keys:entries.length})};
 const order=[],result=await restoreBrowserPlayerBackup({...stores(),settings:store,file:await withScenes([['Garden.env',good],['Cut.env',cut]],settings),confirmSettings:async found=>{order.push('ask');told.push(found);return true;},beforeRestore:async()=>{order.push('close');return true;}});
 assert.deepEqual(told,[{skippedPlayscenes:[{name:'Cut.env',reason:'damaged'}]}]);assert.deepEqual(order,['ask','close']);assert.deepEqual(result.settings,{keys:1});
 told.length=0;await restoreBrowserPlayerBackup({...stores(),settings:store,file:await withScenes([['Garden.env',good]],settings),confirmSettings:async found=>{told.push(found);return false;}});assert.deepEqual(told,[{skippedPlayscenes:[]}]);
});
test('the notice after a restore: what was added, what was kept, and each playscene left out by name and reason',()=>{
 const i18n=createBrowserI18n(),n=(imported,duplicates=0,kept=0)=>({imported,duplicates,kept,total:imported+duplicates+kept}),skipped=(...rows)=>rows.map(([name,reason])=>({name,reason}));
 assert.equal(browserRestoreNotice({pets:n(2),playscenes:n(1),photos:n(0)},i18n),'Restored 2 pets, 1 playscene and 0 photos.');
 assert.equal(browserRestoreNotice({pets:n(1,1),playscenes:n(0,0,1),photos:n(3),uploads:n(2),localFiles:n(1),settings:{keys:9}},i18n),'Restored 1 pet, 0 playscenes, 3 photos, 2 uploaded files, 1 local file and game settings, room contents and Case toys. 2 items already stored under the same name were kept.');
 assert.equal(browserRestoreNotice({pets:n(1),playscenes:{...n(1),skipped:skipped(['Copy Scene.env','damaged'])},photos:n(0)},i18n),'Restored 1 pet, 1 playscene and 0 photos. 1 playscene was left out: Copy Scene (the file is damaged or cut short).');
 assert.equal(browserRestoreNotice({pets:n(0),playscenes:{...n(0),skipped:skipped(['A.env','picture'],['B.env','sound'],['C.env','size'],['日本.env','name'])},photos:n(0,1)},i18n),
  'Restored 0 pets, 0 playscenes and 0 photos. 1 item already stored under the same name was kept. 4 playscenes were left out: A (it has a picture the game cannot use), B (it has a sound the game cannot use), C (it is too large) and 日本 (its name is one the game cannot hold).');
 // A long list names five and counts the rest; a long name is shortened; a reason the page does not know reads as damaged.
 const many=browserRestoreNotice({pets:n(0),playscenes:{...n(0),skipped:skipped(...Array.from({length:8},(_,i)=>['Scene '+(i+1)+'.env','damaged']))},photos:n(0)},i18n);
 assert.match(many,/8 playscenes were left out: Scene 1 \(the file is damaged or cut short\), .*Scene 5 \(the file is damaged or cut short\) and 3 more\.$/);assert.ok(!many.includes('Scene 6'));
 const long=browserRestoreNotice({pets:n(0),playscenes:{...n(0),skipped:skipped(['x'.repeat(200)+'.env','truncated: horizon'])},photos:n(0)},i18n);
 assert.ok(long.includes('x'.repeat(39)+'… (the file is damaged or cut short)')&&!long.includes('x'.repeat(40))&&!long.includes('horizon')&&long.length<200,long);
 // The question before the game closes.
 assert.equal(browserRestoreQuestion({skippedPlayscenes:[]},i18n),i18n.t('restore.settingsConfirm'));assert.equal(browserRestoreQuestion(undefined,i18n),i18n.t('restore.settingsConfirm'));
 assert.equal(browserRestoreQuestion({skippedPlayscenes:skipped(['Cut.env','damaged'],['Deep.env','picture'])},i18n),'2 playscenes of this backup cannot be used and will be left out: Cut (the file is damaged or cut short) and Deep (it has a picture the game cannot use). Everything else is restored.\n\n'+i18n.t('restore.settingsConfirm'));
});

// Game settings, room contents and Case toys: the game's own localStorage keys, as Settings/storage.json.
function webStorage(initial={},{refuse=()=>false}={}){const map=new Map(Object.entries(initial));return{map,get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.has(k)?map.get(k):null,setItem(k,v){if(refuse(k,v))throw Object.assign(Error('quota'),{name:'QuotaExceededError'});map.set(String(k),String(v));},removeItem(k){map.delete(k);}};}
const NS='petz-native.application.v1',REGISTRY=NS+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',CASE_FILE=NS+'-files:lkv:c:\\petz\\resource\\keys\\case.lkv';
const roomCheckpoint=JSON.stringify({version:1,entries:[[REGISTRY,'{"version":1,"values":[{"name":"PLAY SOUND EFFECTS","type":3,"bytes":[1]}]}'],[CASE_FILE,'[1,2,3]']]});
const played={'unrelated.site-key':'kept',[NS+':world-checkpoint.v1']:roomCheckpoint,'petz-port.room-weather':'{"rooms":{}}',[NS+':max-pets']:'4','petz-port.frame-rate':'60',[NS+'-files:directory:c:\\petz\\resource\\keys']:'1'};
const playedEntries=Object.entries(played).filter(([key])=>key!=='unrelated.site-key').sort(([a],[b])=>a<b?-1:1);
const emptyList={format:BROWSER_PLAYER_BACKUP_FORMAT,version:BROWSER_PLAYER_BACKUP_VERSION,pets:[],playscenes:[],photos:[]};
const settingsMember=async entries=>{const bytes=new TextEncoder().encode(JSON.stringify({format:BROWSER_SETTINGS_BACKUP_FORMAT,version:1,entries}));return{bytes,row:{id:await sha(bytes),size:bytes.length,keys:entries.length}};};

const lockMember='Mods/lock.json';
const noMods={lockVersion:1,assetApi:1,engineVersion:'git-'+'a'.repeat(40),order:[],overrides:[],packs:[]};
const localPack={key:'test.sounds@1.0.0',id:'test.sounds',version:'1.0.0',manifestSha256:'c'.repeat(64),
 source:'local',packageSha256:'d'.repeat(64),packageBytes:128,dependencies:[]};
const oneMod={...noMods,order:[localPack.key],packs:[localPack]};

test('player backup mod lock round-trips an explicit empty or populated selection before restoring files',async()=>{
 const photo=await file(null,'petz0.bmp',shot,{ctime:1,mtime:2});
 for(const lock of [noMods,oneMod]){
  const backup=await exportBrowserPlayerBackup({...stores([],[],[photo]),loadModLock:async()=>lock});
  assert.equal(backup.modSelection,true);
  const members=await unzip(backup.file),bytes=members[lockMember],manifest=JSON.parse(new TextDecoder().decode(members['backup.json']));
  assert.deepEqual(Object.keys(members).sort(),[lockMember,'Photos/petz0.bmp','backup.json']);
  assert.deepEqual(manifest.mods,{version:1,id:await sha(bytes),size:bytes.length});
  assert.deepEqual(JSON.parse(new TextDecoder().decode(bytes)),lock);
  const target=stores();
  const result=await restoreBrowserPlayerBackup({...target,file:backup.file,
   prepareMods(saved){assert.deepEqual(saved,lock);target.calls.push(['prepare']);return{apply(){target.calls.push(['apply']);}};},
   beforeRestore(){target.calls.push(['close']);return true;}});
  assert.equal(result.photos.imported,1);
  assert.deepEqual(target.calls.map(c=>c[0]),['prepare','close','apply','pets','playscenes','photos']);
  assert.deepEqual(target.calls.at(-1)[1][0].bytes,shot);
 }
});

test('player backup mod lock validates listing, schema, hash and ZIP CRC before preflight or close',async()=>{
 const bytes=new TextEncoder().encode(JSON.stringify(noMods)),mods={version:1,id:await sha(bytes),size:bytes.length};
 const member={[lockMember]:bytes},listed={...emptyList,mods};
 const malformed=new TextEncoder().encode('{}');
 const zip=await archive(listed,member).arrayBuffer(),corrupt=new Uint8Array(zip);
 // STORE leaves the payload literal; change only its last byte, retaining both original CRC fields.
 const offset=Buffer.from(zip).indexOf(bytes);
 assert.ok(offset>=0);corrupt[offset+bytes.length-1]^=1;
 for(const [bad,error] of [
  [archive(listed,{}),/Invalid mod lockfile/],
  [archive(emptyList,member),/Unlisted mod lockfile/],
  [archive({...listed,mods:{...mods,id:'0'.repeat(64)}},member),/does not match backup.json/],
  [archive({...listed,mods:{...mods,size:bytes.length+1}},member),/Invalid mod lockfile/],
  [archive({...listed,mods:{version:1,id:await sha(malformed),size:malformed.length}},{[lockMember]:malformed}),/Invalid mod backup lockfile/],
  [new File([corrupt],'bad.zip'),/CRC mismatch/i],
 ]){
  const target=stores();
  await assert.rejects(restoreBrowserPlayerBackup({...target,file:bad,prepareMods:()=>assert.fail('unexpected preflight'),
   beforeRestore:()=>assert.fail('unexpected close')}),error);
  assert.deepEqual(target.calls,[]);
 }
});

test('player backup mod lock respects selection decline, native close cancellation and pack skin files-only fallback',async()=>{
 const skin='C:\\Petz\\Skinz\\mod_'+'12'.repeat(32)+'.bmp';
 const entries=[[REGISTRY,JSON.stringify({version:1,values:[{name:'CASE SKINNAME',bytes:[...new TextEncoder().encode(skin+'\0')]}]})]];
 const photo=await file(null,'petz0.bmp',shot,{ctime:1,mtime:2});
 const backup=await exportBrowserPlayerBackup({...stores([],[],[photo]),settings:{loadEntries:()=>entries},loadModLock:()=>oneMod});
 async function restore({decline=false,filesOnly=false,missing=false,acceptFiles=false,close=true}={}){
  const target=stores(),mark=label=>target.calls.push([label]);
  const result=await restoreBrowserPlayerBackup({...target,file:backup.file,
   settings:{restoreEntries(saved){assert.deepEqual(saved,entries);mark('settings');return{keys:1};}},
   hasPackSkin:()=>assert.fail('skin availability comes from the planned selection'),
   prepareMods(){mark('prepare');return decline?null:{filesOnly,skinPaths:missing?[]:[skin.toUpperCase()],apply(){mark('apply');}};},
   confirmFilesOnly(path){assert.equal(path,skin);mark('missing');return acceptFiles;},
   beforeRestore(){mark('close');return close;}});
  if(result)assert.equal(result.photos.imported,1);
  return target.calls.map(c=>c[0]);
 }
 const files=['pets','playscenes','photos'];
 assert.deepEqual(await restore({decline:true}),['prepare']);
 assert.deepEqual(await restore({close:false}),['prepare','close']);
 assert.deepEqual(await restore({missing:true}),['prepare','missing']);
 assert.deepEqual(await restore({missing:true,acceptFiles:true}),['prepare','missing','close',...files]);
 assert.deepEqual(await restore({filesOnly:true}),['prepare','close',...files]);
 assert.deepEqual(await restore(),['prepare','close','apply',...files,'settings']);
});

test('player backup mod lock notice identifies Mods-only restore and omits files-only selections',async()=>{
 const i18n=createBrowserI18n();
 for(const lock of [noMods,oneMod]){
  const backup=await exportBrowserPlayerBackup({...stores(),loadModLock:()=>lock});
  const restore=prepareMods=>restoreBrowserPlayerBackup({...stores(),file:backup.file,prepareMods});
  const result=await restore(()=>({apply(){}}));
  assert.equal(result.modSelection,true);
  assert.equal(browserRestoreNotice(result,i18n),'Restored 0 pets, 0 playscenes, 0 photos and mod pack selection.');
  const filesOnly=await restore(()=>({filesOnly:true}));
  assert.equal(Object.hasOwn(filesOnly,'modSelection'),false);
  assert.equal(browserRestoreNotice(filesOnly,i18n),'Restored 0 pets, 0 playscenes and 0 photos.');
 }
});

test('player backup mod lock retries a file-store failure after apply with a fresh preflight',async()=>{
 const area=await file(null,'Garden.env',good,{ctime:1,mtime:2});
 const photo=await file(null,'petz0.bmp',shot,{ctime:1,mtime:2});
 const backup=await exportBrowserPlayerBackup({...stores([],[area],[photo]),loadModLock:()=>oneMod});
 const target=stores(),saved=new Map(),steps=[];
 let active=null,full=true;
 target.playscenes.restoreFiles=async([entry])=>{
  steps.push('playscene');
  const duplicates=Number(saved.has(entry.key));saved.set(entry.key,entry.id);
  return{imported:1-duplicates,duplicates,kept:0,total:1};
 };
 const restorePhoto=target.photos.restoreFiles;
 target.photos.restoreFiles=async entries=>{
  steps.push('photo');if(full)throw Error('photo quota');
  return restorePhoto(entries);
 };
 const run=()=>restoreBrowserPlayerBackup({...target,file:backup.file,beforeRestore(){steps.push('close');return true;},
  prepareMods(lock){steps.push(active?'already selected':'new selection');return{apply(){steps.push('apply');active=lock;}};}});
 await assert.rejects(run(),/photo quota/);
 assert.deepEqual(active,oneMod);assert.equal(saved.get('garden.env'),area.id);
 assert.deepEqual(steps,['new selection','close','apply','playscene','photo']);
 full=false;steps.length=0;
 const result=await run();
 assert.deepEqual(steps,['already selected','close','apply','playscene','photo']);
 assert.deepEqual([result.modSelection,result.playscenes.imported,result.playscenes.duplicates,result.photos.imported],[true,0,1,1]);
 assert.deepEqual(target.calls.at(-1)[1][0].bytes,shot);
});

test('player backup mod lock is absent for legacy saves and never read for bounded crash ZIPs',async()=>{
 for(const source of [{loadModLock:()=>undefined},{maxBytes:4096,loadModLock(){assert.fail('crash reports must never read installed mods');}}]){
  const backup=await exportBrowserPlayerBackup({...stores(),...source}),members=await unzip(backup.file);
  assert.deepEqual(Object.keys(members),['backup.json']);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),emptyList);
  assert.equal(Object.hasOwn(backup,'modSelection'),false);
  const target=stores();
  await restoreBrowserPlayerBackup({...target,file:backup.file,prepareMods:()=>assert.fail('an absent section leaves mods alone')});
  assert.deepEqual(target.calls.map(c=>c[0]),['pets','playscenes','photos']);
 }
});

test('restore detects a pack room collision before closing or writing any player file',async()=>{
 const packRooms=['C:\\Petz\\Resource\\Area\\garden.env'],target=stores();
 for(const name of ['Garden.env','GARDEN.extra.env','gardenTrn.env','gardenTrn.old.env']){
  const file=await withScenes([[name,scene([1])]]);
  await assert.rejects(restoreBrowserPlayerBackup({...target,file,activePackRooms:async()=>packRooms,
   beforeRestore:()=>assert.fail('closed before the name check')}),error=>error.code==='mod-room-collision'&&error.room===name);
  assert.deepEqual(target.calls,[]);
 }
 const backup=await exportBrowserPlayerBackup({...stores(),loadModLock:()=>oneMod});
 target.playscenes.listNames=async()=>['Garden.env'];
 await assert.rejects(restoreBrowserPlayerBackup({...target,file:backup.file,
  prepareMods:async()=>({playscenePaths:packRooms,apply:()=>assert.fail('published the collision')}),
  activePackRooms:()=>assert.fail('planned selection should take precedence'),
  beforeRestore:()=>assert.fail('closed before inspecting the player store')}),
  error=>error.code==='mod-room-collision'&&error.room==='Garden.env');
 assert.deepEqual(target.calls,[]);
 const separate=await withScenes([['Porch.env',scene([2])]]);
 const restored=await restoreBrowserPlayerBackup({...target,file:separate,activePackRooms:async()=>packRooms});
 assert.equal(restored.playscenes.imported,1);
});

test('Restore rechecks incoming room names if a pack is enabled while the game closes',async()=>{
 const area=await file(null,'Garden.env',good,{ctime:1,mtime:2});
 for(const filesOnly of [false,true]){
  const backup=await exportBrowserPlayerBackup({...stores([],[area]),loadModLock:()=>filesOnly?oneMod:undefined});
  const target=stores();let closed=false,preparations=0;
  await assert.rejects(restoreBrowserPlayerBackup({...target,file:backup.file,
   prepareMods:async()=>{preparations++;return{filesOnly:true,apply:()=>assert.fail('unexpected pack activation')};},
   activePackRooms:async()=>closed?['C:\\Petz\\Resource\\Area\\gardenTrn.env']:[],
   beforeRestore:async()=>{closed=true;return true;}}),
   error=>error.code==='mod-room-collision'&&error.room==='Garden.env');
  assert.equal(preparations,Number(filesOnly));assert.equal(closed,true);assert.deepEqual(target.calls,[]);
 }
});

test('Restore keeps a mounted or planned transition playscene from shadowing a player room',async()=>{
 const transition=['C:\\Petz\\Resource\\Area\\gardenTrn.env'];
 const target=stores();
 const beforeRestore=()=>assert.fail('Restore closed the game before checking the transition name');
 const incoming=await withScenes([['Garden.env',scene([1])]]);
 const collision=error=>error.code==='mod-room-collision'&&error.room==='Garden.env';
 await assert.rejects(restoreBrowserPlayerBackup({...target,file:incoming,activePackRooms:async()=>transition,beforeRestore}),collision);
 const backup=await exportBrowserPlayerBackup({...stores(),loadModLock:()=>oneMod});
 target.playscenes.listNames=async()=>['Garden.env'];
 const prepareMods=async()=>({playscenePaths:transition,apply:()=>assert.fail('conflicting selection published')});
 await assert.rejects(restoreBrowserPlayerBackup({...target,file:backup.file,prepareMods,beforeRestore}),collision);
 assert.deepEqual(target.calls,[]);
});

test('restore preflights the effective pack Case skin before closing or importing files',async()=>{
 const name='mod_'+'1a'.repeat(32)+'.bmp',skin='C:\\Petz\\Skinz\\'+name;
 const reg=path=>JSON.stringify({version:1,values:[{name:'CASE SKINNAME',type:3,bytes:[...new TextEncoder().encode(path+'\0'),0,65]}]});
 const run=async({checkpoint,base=reg(skin),available=false,files=false,replace=true,legacy=false})=>{
  const entries=[[REGISTRY,base]];
  if(checkpoint!==undefined)entries.push([NS+':world-checkpoint.v1',JSON.stringify({version:1,entries:[[REGISTRY,checkpoint]]})]);
  const m=await settingsMember(entries),file=await withScenes([],legacy?{}:{manifest:{settings:m.row},members:{[BROWSER_SETTINGS_BACKUP_MEMBER]:m.bytes}});
  const seen=[],target=stores();
  const result=await restoreBrowserPlayerBackup({...target,file,settings:{restoreEntries(saved){seen.push('settings');assert.deepEqual(saved,entries);return{keys:saved.length};}},
   confirmSettings(){seen.push('confirm');return replace;},hasPackSkin(path){seen.push('check');assert.equal(path,skin);return available;},
   confirmFilesOnly(){seen.push('missing');return files;},beforeRestore(){seen.push('close');return true;}});
  if(result)assert.equal(result.photos.imported,1);else assert.deepEqual(target.calls,[]);
  return seen;
 };
 assert.deepEqual(await run({}),['confirm','check','missing']);
 assert.deepEqual(await run({files:true}),['confirm','check','missing','close']);
 assert.deepEqual(await run({replace:false}),['confirm','close']);
 assert.deepEqual(await run({legacy:true}),['close']);
 for(const checkpoint of [null,reg('\\Skinz\\default.bmp')])assert.deepEqual(await run({checkpoint}),['confirm','close','settings']);
 assert.deepEqual(await run({available:true,base:reg('\\Skinz\\default.bmp'),checkpoint:reg('\\SKINZ\\'+name.toUpperCase())}),['confirm','check','close','settings']);
});

test('export carries every game settings key in key order; restore replaces the set in this browser after the files and leaves other keys alone',async()=>{
 const source=webStorage(played),settings=createBrowserSettingsBackupStore(source),first=await exportBrowserPlayerBackup({...stores(),settings}),again=await exportBrowserPlayerBackup({...stores(),settings});
 assert.equal(first.settings,5);assert.deepEqual(new Uint8Array(await first.file.arrayBuffer()),new Uint8Array(await again.file.arrayBuffer()));
 const members=await unzip(first.file),bytes=members[BROWSER_SETTINGS_BACKUP_MEMBER];
 assert.deepEqual(Object.keys(members),['backup.json','Settings/storage.json']);assert.deepEqual(JSON.parse(new TextDecoder().decode(bytes)),{format:'petz-browser-settings',version:1,entries:playedEntries});
 assert.deepEqual(JSON.parse(new TextDecoder().decode(members['backup.json'])),{...emptyList,settings:{id:await sha(bytes),size:bytes.length,keys:5}});
 assert.deepEqual(Object.fromEntries(source.map),played,'export only reads');
 // Another browser: its own rooms, an option the backup does not have, and another site's key.
 const other=webStorage({[NS+':world-checkpoint.v1']:'{"version":1,"entries":[]}','petz-port.language':'en','unrelated.site-key':'theirs',[NS+':80000002:LEGACY']:'{"version":1,"values":[]}'}),target=stores(),store=createBrowserSettingsBackupStore(other);let order=null;
 const result=await restoreBrowserPlayerBackup({...target,settings:{...store,restoreEntries(entries){order=target.calls.length;return store.restoreEntries(entries);}},file:first.file});
 assert.deepEqual(result.settings,{keys:5});assert.equal(order,3,'settings are replaced after pets, playscenes and photos');
 assert.deepEqual(Object.fromEntries(other.map),{'unrelated.site-key':'theirs',...Object.fromEntries(playedEntries)});
});

test('a backup with settings restores shared and per-pet Hex effects separately from the saved pet',async()=>{
 const bytes=authoredCurrentSave(TEST_PETS.maleCat),pet=await file('Adopted Petz',FILE,bytes,{ctime:1,mtime:2});
 const key=browserHexPetKey(bytes.subarray(0x320,0x330)),rows=[{file:FILE,hexPetKey:key}];
 const source=webStorage(),target=webStorage(),load=storage=>createBrowserHexSettings({storage,palettes:()=>[]});
 const hex=load(source);
 hex.service.apply({...hex.options,reframed:{heads:2,ballOpacity:75}});
 hex.petApply(rows,FILE,{reframed:{heads:1,tails:3,opacity:{4:0}}},key);
 const backup=await exportBrowserPlayerBackup({...stores([pet]),settings:createBrowserSettingsBackupStore(source)});
 assert.deepEqual((await unzip(backup.file))['Pets/'+FILE],bytes);
 await restoreBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(target),file:backup.file});
 assert.deepEqual(load(target).petSnapshot(rows),hex.petSnapshot(rows));
});

test('settings are left alone when declined, absent from the backup, or empty in this browser',async()=>{
 const zip=(await exportBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(webStorage(played))})).file,mine={'petz-port.frame-rate':'20',[NS+':max-pets']:'2'};
 // The player is asked once the archive is checked and before the game is closed; only true replaces.
 for(const answer of[false,undefined]){
  const declined=webStorage(mine),target=stores(),steps=[],kept=await restoreBrowserPlayerBackup({...target,settings:createBrowserSettingsBackupStore(declined),confirmSettings:async()=>{steps.push('ask');return answer;},beforeRestore:async()=>{steps.push('close');assert.equal(target.calls.length,0);return true;},file:zip});
  assert.deepEqual(steps,['ask','close']);assert.equal(Object.hasOwn(kept,'settings'),false);assert.equal(target.calls.length,3,'files are still restored');assert.deepEqual(Object.fromEntries(declined.map),mine);
 }
 // A backup made before the section existed: nothing to ask.
 const older=webStorage(mine),result=await restoreBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(older),confirmSettings:()=>assert.fail('no settings to confirm'),file:archive(emptyList,{})});
 assert.equal(Object.hasOwn(result,'settings'),false);assert.deepEqual(Object.fromEntries(older.map),mine);
 const none=await exportBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(webStorage({'unrelated.site-key':'x'}))});
 assert.equal(Object.hasOwn(none,'settings'),false);assert.deepEqual(Object.keys(await unzip(none.file)),['backup.json']);
 assert.throws(()=>createBrowserSettingsBackupStore(null),/requires Storage/);
});

test('a malformed settings section is rejected whole before the game closes or anything is written',async()=>{
 const mine={'petz-port.frame-rate':'20'};
 const rejects=async(manifest,members,text,options={})=>{const target=stores(),local=webStorage(mine);let asked=0;await assert.rejects(restoreBrowserPlayerBackup({...target,settings:createBrowserSettingsBackupStore(local),...options,file:archive(manifest,members),confirmSettings:async()=>{asked++;return true;},beforeRestore:async()=>{asked++;return true;}}),e=>{assert.match(e.message,text);return true;});assert.equal(asked,0);assert.deepEqual(target.calls,[]);assert.deepEqual(Object.fromEntries(local.map),mine);};
 const {bytes,row}=await settingsMember(playedEntries),member={[BROWSER_SETTINGS_BACKUP_MEMBER]:bytes};
 await restoreBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(webStorage()),file:archive({...emptyList,settings:row},member)});
 await rejects({...emptyList,settings:row},member,/need the settings store/,{settings:null});
 await rejects(emptyList,member,/files do not match its backup\.json list/);
 await rejects({...emptyList,settings:row},{},/missing or malformed entry/);
 for(const bad of[{...row,size:row.size+1},{...row,id:'f'.repeat(64)},{...row,keys:0},{...row,extra:1},{id:row.id,size:row.size},null,[]])await rejects({...emptyList,settings:bad},member,/missing or malformed entry/);
 await rejects({...emptyList,settings:{...row,keys:4}},member,/supported settings list/);
 const raw=async(text,keys)=>{const b=new TextEncoder().encode(text);return[{...emptyList,settings:{id:await sha(b),size:b.length,keys}},{[BROWSER_SETTINGS_BACKUP_MEMBER]:b}];};
 await rejects(...await raw('not json',1),/not readable/);
 await rejects(...await raw(JSON.stringify({format:'petz-browser-settings',version:2,entries:playedEntries}),5),/supported settings list/);
 await rejects(...await raw(JSON.stringify({format:'petz-browser-settings',version:1,entries:playedEntries,extra:1}),5),/supported settings list/);
 for(const entries of[[['unrelated.site-key','x']],[['petz-native.pet-heads.v1','x']],[['petz-port.frame-rate',60]],[['petz-port.frame-rate','60','x']],[['petz-port.frame-rate','60'],['petz-port.frame-rate','20']],['petz-port.frame-rate']]){const m=await settingsMember(entries);await rejects({...emptyList,settings:m.row},{[BROWSER_SETTINGS_BACKUP_MEMBER]:m.bytes},/malformed, foreign or duplicate key/);}
 for(const checkpoint of['{','{"version":2,"entries":[]}',JSON.stringify({version:1,entries:[['unrelated.site-key','x']]})]){const m=await settingsMember([[NS+':world-checkpoint.v1',checkpoint]]);await rejects({...emptyList,settings:m.row},{[BROWSER_SETTINGS_BACKUP_MEMBER]:m.bytes},/unreadable room checkpoint/);}
 for(const name of['Settings/other.json','Settings/sub/storage.json','settings/storage.json'])await rejects({...emptyList,settings:row},{[name]:bytes},/unsafe, unexpected, or duplicate ZIP path/);
});

test('a settings write that fails puts the previous keys of this browser back',async()=>{
 const mine={'petz-port.frame-rate':'20',[NS+':max-pets']:'2','unrelated.site-key':'kept'},local=webStorage(mine,{refuse:(key,value)=>key==='petz-port.room-weather'&&value===played['petz-port.room-weather']});
 const zip=(await exportBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(webStorage(played))})).file;
 await assert.rejects(restoreBrowserPlayerBackup({...stores(),settings:createBrowserSettingsBackupStore(local),file:zip}),e=>e.name==='QuotaExceededError');
 assert.deepEqual(Object.fromEntries(local.map),mine);
});

test('a restore that stops at a store keeps this browser\'s settings and the stores after it as they were; the same backup restored again completes it',async()=>{
 const {petFiles,sceneFiles,photoFiles}=await fixture(),mine={'petz-port.frame-rate':'20','unrelated.site-key':'kept'},local=webStorage(mine);
 const zip=(await exportBrowserPlayerBackup({...stores(petFiles,sceneFiles,photoFiles),settings:createBrowserSettingsBackupStore(webStorage(played))})).file;
 // Each store of this browser keeps what it is given in one step and counts what it already holds as duplicates; the
 // playscenes store has no room the first time, as a browser's quota refuses a write.
 const target=stores(),held=new Map();let full=true;
 for(const kind of ['pets','playscenes','photos'])target[kind].restoreFiles=async entries=>{
  target.calls.push([kind,entries]);if(kind==='playscenes'&&full)throw Object.assign(Error('no room'),{name:'QuotaExceededError'});
  const duplicates=entries.filter(e=>held.has(kind+'/'+e.key)).length;for(const e of entries)held.set(kind+'/'+e.key,e.id);
  return{imported:entries.length-duplicates,duplicates,kept:0,total:entries.length};};
 await assert.rejects(restoreBrowserPlayerBackup({...target,settings:createBrowserSettingsBackupStore(local),file:zip}),e=>e.name==='QuotaExceededError');
 assert.deepEqual(target.calls.map(([kind])=>kind),['pets','playscenes'],'no store after the one that stopped is written');
 assert.deepEqual([...held.keys()].map(key=>key.split('/')[0]),['pets','pets','pets'],'what was restored before it stays');
 assert.deepEqual(Object.fromEntries(local.map),mine,'the settings of this browser are as they were');
 full=false;target.calls.length=0;
 const result=await restoreBrowserPlayerBackup({...target,settings:createBrowserSettingsBackupStore(local),file:zip});
 assert.deepEqual([result.pets,result.playscenes,result.photos,result.settings],[{imported:0,duplicates:3,kept:0,total:3},{imported:1,duplicates:0,kept:0,total:1},{imported:2,duplicates:0,kept:0,total:2},{keys:5}]);
 assert.deepEqual(Object.fromEntries(local.map),{'unrelated.site-key':'kept',...Object.fromEntries(playedEntries)});
});
