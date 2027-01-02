// File > File Manager... in Oddballz (web/oddballz/local-files-page.js): Petz 5's own File Manager window
// (web/shared/browser-local-files-window.js) on Oddballz's folders. Songs: the list, the Pop Box's ticks, Upload,
// Download, Rename and Delete, what each leaves in the store, in the box's list and in the saved ticks, and that the
// Pop Box's panel reads the same list. Egg Profiles: adding an original INI to a chosen egg and downloading one.
// The playpen is the real tune list and the real storage over a modelled origin
// (tests/shared/local-files-origin-model.mjs); the page is a small document (tests/shared/local-files-window-dom.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {ODDBALLZ_MENU,bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {bindOddballzLocalFiles,oddballzLocalFilesRefusal,ODDBALLZ_LOCAL_FILES_REFUSALS} from '../../web/oddballz/local-files-page.js';
import {openOddballzLocalFilesStore} from '../../web/oddballz/local-files-runtime.js';
import {bindOddballzPopBoxTunes,oddballzPopBoxList} from '../../web/oddballz/pop-box-tunes.js';
import {createOddballzPopBoxJukeboxControl} from '../../web/oddballz/pop-box.js';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {pcmWave,testKeeper,seedOldPopBoxSongs} from './oddballz-local-files-fixture.mjs';

const t=createBrowserI18n().t,keeper=testKeeper();
const source=name=>fs.readFileSync(new URL('../../web/'+name,import.meta.url),'utf8');
const S1='\\songs\\JB_TUNE1.WAV',S2='\\songs\\JB_TUNE2.WAV',BELL='\\songs\\Bell.wav';
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
const wave=(name,level=3)=>new File([pcmWave({level})],name),text=(name,content)=>new File([content],name);
const WALLY='[ODDBALLZ]\r\nAge=18\r\nOddball Name=Wally\r\n';
const key=(element,name,fields={})=>element.fire('keydown',{key:name,...fields});
// A playpen as the page binds it: the storage, the player's songs, the box's list, and the window on a small page.
// local: the IndexedDB the Local Files store is opened on (null: a browser without one). old: songs an older build
// kept in the game's own row, which nothing moves here (the background move is not run).
async function playpen({local,old=null}={}){
 const origin=localFilesOrigin(),indexedDB=local===undefined?origin.indexedDB:local,errors=[];
 if(old)await seedOldPopBoxSongs(origin.indexedDB,old);
 const open=options=>openOddballzLocalFilesStore({indexedDB,keeper,...options});
 const scene={popBoxTunes:[S1,S2]},files=new Map([[S1,Uint8Array.of(1)],[S2,Uint8Array.of(2)]]);
 const release=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB:origin.indexedDB}),onFailure:(key,error)=>errors.push([key,error]),localFiles:{open,later(){}}});
 const box={field7fc7:0,field7fcb:59,holder:null,held:false,heldRight:false};
 const world={scene,shell:{},retail:true,brain:{},cat:null,jack:box,crate:{eggs:[{name:'Walret',tray:1,slot:7},{name:'Jester',tray:2,slot:4}],out:[]},
  shelfSound:{registerPopBoxTune:(name,data)=>files.set(name,data),renamePopBoxTune(name,to){files.set(to,files.get(name));files.delete(name);},forgetPopBoxTune:name=>files.delete(name),previewPopBoxTune(){}}};
 bindOddballzPopBoxTunes(world);
 const page=localFilesDocument(),area=page.add('area'),control=page.add('oddballz-local-files','button');
 page.add('oddballz-window','div',area);control.hidden=true;
 const downloads=[],panel=bindOddballzLocalFiles(page.doc,world,t,{open,win:null,download:file=>downloads.push(file),onError:reason=>errors.push(reason)});
 // The saved rows, read afresh from the game's database.
 const saved=async()=>{const storage=await openOddballzStorage({indexedDB:origin.indexedDB});try{return await storage.readCreatureProfiles();}finally{storage.close();}};
 return{origin,scene,world,box,files,errors,release,page,doc:page.doc,control,panel,downloads,saved,view:localFilesWindowView(area),
  list:()=>oddballzPopBoxList(world.shell.popBoxTunes).map(row=>[row.filename,row.ticked]),
  jukebox:()=>createOddballzPopBoxJukeboxControl(box,world).snapshot(),
  stored:()=>[...(origin.local()?.files.keys()??[])].sort()};
}
const pressable=view=>['upload','download','rename','delete'].map(name=>!view.button(t('localFiles.action.'+name)).disabled);
const answer=async(view,index)=>{view.question().buttons[index].click();await localFilesIdle(view);};
async function renameTo(f,name){f.view.button(t('localFiles.action.rename')).click();f.view.renameBox().value=name;key(f.view.renameBox(),'Enter');await localFilesIdle(f.view);}

test('File > File Manager... is Petz 5’s own window on Oddballz’s folders, in the layer that lets the playpen run on',async()=>{
 // The row is where Petz 5's File menu has it, with its words: File Manager..., then Picture Gallery..., then Back Up...
 // and Restore..., and Exit (the installed game's only) last.
 assert.deepEqual(ODDBALLZ_MENU[0].rows,[[61601,'&File Manager...','oddballz-local-files'],[61600,'Picture &Gallery...','oddballz-photos-open'],[0,'','oddballz-backup'],[61604,'&Back Up...','oddballz-backup'],[61605,'&Restore...','oddballz-restore'],[0,'','odd-file-exit'],[109,'E&xit','odd-file-exit']]);
 assert.equal(t('menu.file.localFiles'),'File Manager...');
 const html=source('oddballz/index.html');
 assert.match(html,/<button type="button" id="oddballz-local-files" aria-haspopup="dialog" data-i18n="menu\.file\.localFiles" hidden>File Manager\.\.\.<\/button>/);
 assert.doesNotMatch(html,/egg-import|odd-file-import/,'the Import Egg Profile dialog is gone: its place is this window');
 // One window for both games: each game's module calls the shared one and builds nothing of a window itself.
 const code=name=>source(name).replace(/^\s*\/\/.*$/gm,'');
 for(const name of ['oddballz/local-files-page.js','petz/browser-local-files-panel.js']){assert.match(code(name),/createLocalFilesWindow\(/,name);assert.doesNotMatch(code(name),/createElement|classicPortPanel|innerHTML/,name);}
 // A press beside the window is the playpen's: the page's style lets it through this layer, and the playpen's input
 // counts only what is inside it as the window's.
 assert.match(source('oddballz/style.css'),/\[data-browser-options\],\[data-jukebox\]\{pointer-events:none\}/);
 assert.match(source('oddballz/style.css'),/\[data-browser-options\]>\*,\[data-jukebox\]>\*\{pointer-events:auto\}/);
 // (The Help's layer is in the list too: the Help viewer both games share, web/oddballz/help.js, is no dialog, and its
 // own style lets a press beside its windows through.)
 assert.ok(source('oddballz/app.js').includes("target?.closest?.('dialog[open], #oddballz-menubar, [data-browser-options], [data-jukebox], [data-help-viewer]')"));
 const f=await playpen(),v=f.view;
 assert.equal(f.control.hidden,false,'the command is shown once it is bound');assert.equal(v.overlay(),null);
 f.control.click();assert.equal(f.panel.isOpen,true);assert.equal(v.overlay().dataset.browserOptions,'local-files');
 f.control.click();assert.equal(f.page.doc.getElementById('area').children.filter(node=>node.dataset.browserOptions).length,1);
 await f.panel.open();
 // Copy Egg follows the shared file and folder controls. Oddballz has no export target selector.
 assert.deepEqual(v.one('[data-local-files-toolbar]').children.map(node=>[node.tagName,node.textContent]),[
  ['BUTTON','Upload...'],['BUTTON','Upload Folder...'],['BUTTON','Download'],['BUTTON','Rename'],['BUTTON','Delete'],['INPUT',''],
  ['BUTTON','New Folder'],['BUTTON','Move To'],['BUTTON','Copy Egg']
 ]);
 assert.deepEqual(v.all('select').map(node=>[node.getAttribute('aria-label'),node.hidden]),[['Move To',true]]);
 assert.deepEqual(v.all('[data-local-files-folder]').map(node=>[node.dataset.localFilesFolder,node.textContent]),[['songs','Songz'],['profiles','Egg Profiles'],['colours','Palettes'],['coats','Textures'],['shelf','Skinz'],['toys','Toyz'],['splash','Loading Screen']]);
 assert.match(v.dialog().querySelectorAll('p')[0].textContent,/Pop Box songs, your eggs/);
 assert.match(v.note(),/Your own songs for the Pop Box/);assert.match(v.note(),/What files work\?/);
 // Oddballz has no Reload game button: palettes and pictures wait for a reload of the page, the rest applies at once.
 // The footer still offers Close and Help.
 assert.equal(v.one('[data-local-files-reload]'),null);assert.ok(v.button('Close'));assert.ok(v.button('Help'));
 v.one(`[aria-label="${t('dialog.closeWindow')}"]`).click();assert.equal(f.panel.isOpen,false);
 // A page without the command or without a game window has no window.
 const bare=localFilesDocument();assert.equal(bindOddballzLocalFiles(bare.doc,f.world,t,{open:()=>{}}),null);
 f.release();
});

test('Songs lists the box’s tunes with the player’s own; Upload... adds a song as the panel’s Add Song does',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();
 assert.deepEqual(v.names(),['Base Game']);v.openBase();
 assert.deepEqual(v.names(),['JB_TUNE1.WAV','JB_TUNE2.WAV']);
 assert.deepEqual(v.cells('JB_TUNE1.WAV'),{check:'',name:'JB_TUNE1.WAV',type:'Song',size:'',status:'Game file'});
 assert.equal(v.tick('JB_TUNE1.WAV').getAttribute('aria-checked'),'true');
 // One of the box's own tunes can only be ticked.
 v.row('JB_TUNE1.WAV').click();assert.deepEqual(pressable(v),[true,false,false,false]);
 v.row('JB_TUNE1.WAV').focus();key(f.doc.activeElement,'Delete');assert.match(v.status().textContent,/one of the Pop Box's own tunes/);assert.equal(v.question(),null);
 assert.equal(f.origin.local(),null,'looking makes no database');
 v.folder('songs').click();
 const bell=pcmWave({level:3});
 v.upload([wave('Bell.wav'),new File([Uint8Array.from([73,68,51,3,0,0,0,0,0,0])],'song.mp3'),new File([Uint8Array.of(1,2,3)],'thing.bin'),wave('Bell.wav')]);await localFilesIdle(v);
 const lines=v.results();
 assert.deepEqual(lines.map(line=>[line.kind,line.name,line.code]),[['added','Bell.wav',null],['refused','song.mp3','wave-compressed'],['refused','thing.bin','unknown'],['refused','Bell.wav','song-box']]);
 assert.equal(lines[0].text,'Bell.wav → Songz: added. The Pop Box has it now, ticked.');
 assert.match(lines[1].text,/Its sound is MP3/);assert.match(lines[2].text,/Oddballz has no use for this kind of file/);assert.match(lines[3].text,/A song with this name already exists\./);
 // The song is in the store, in the box's list (ticked) with its file, and chosen in the window.
 assert.deepEqual(f.stored(),['songs\\bell.wav']);
 assert.deepEqual(f.list(),[[S1,true],[S2,true],[BELL,true]]);assert.ok(same(f.files.get(BELL),bell));
 assert.deepEqual(v.names(),['Base Game','Bell.wav']);assert.equal(v.row('Bell.wav').getAttribute('aria-selected'),'true');
 assert.deepEqual(v.cells('Bell.wav'),{check:'',name:'Bell.wav',type:'Song',size:'8 KB',status:'Yours'});
 assert.equal(v.folder('songs').textContent,'Songz (1)');assert.deepEqual(pressable(v),[true,true,true,true]);
 assert.equal(v.usage(),'Your songs: 1 file, 0.0 MB of the 64 MB the Pop Box can keep (up to 29 songs).');
 // The Pop Box's panel reads the same list.
 assert.deepEqual([f.jukebox().tracks,f.jukebox().ticked],[['JB_TUNE1','JB_TUNE2','Bell'],[true,true,true]]);
 // Download gives the stored song back, byte for byte.
 v.button(t('localFiles.action.download')).click();await localFilesIdle(v);
 assert.equal(f.downloads.length,1);assert.equal(f.downloads[0].name,'Bell.wav');assert.ok(same(f.downloads[0].bytes,bell));
 assert.equal(v.status().textContent,'Bell.wav was saved to your downloads.');
 assert.deepEqual(f.errors,[]);f.release();
});

test('a song’s check box is the Pop Box’s tick, kept as it is changed; the last ticked tune stays ticked',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();v.upload([wave('Bell.wav')]);await localFilesIdle(v);
 v.tick('Bell.wav').click();await localFilesIdle(v);
 assert.equal(v.tick('Bell.wav').getAttribute('aria-checked'),'false');assert.equal(v.row('Bell.wav').dataset.off,'true');
 assert.equal(v.status().textContent,'The Pop Box no longer plays Bell.wav by itself. The song is kept.');
 assert.deepEqual(f.list(),[[S1,true],[S2,true],[BELL,false]]);assert.deepEqual(f.jukebox().ticked,[true,true,false]);
 assert.deepEqual((await f.saved()).excludedPopBoxTunes,[BELL.toUpperCase()]);assert.deepEqual(f.stored(),['songs\\bell.wav'],'the song is kept');
 // A tune of the box itself is ticked the same way.
 v.openBase();
 v.tick('JB_TUNE1.WAV').click();await localFilesIdle(v);assert.deepEqual(f.list(),[[S1,false],[S2,true],[BELL,false]]);
 v.tick('JB_TUNE2.WAV').click();await localFilesIdle(v);
 assert.deepEqual(f.list(),[[S1,false],[S2,true],[BELL,false]]);assert.equal(v.status().textContent,'The Pop Box needs at least one ticked tune.');assert.equal(v.status().dataset.code,'kept');
 // Space ticks the chosen row.
 v.folder('songs').click();
 v.row('Bell.wav').click();v.row('Bell.wav').focus();assert.equal(key(f.doc.activeElement,' ').defaultPrevented,true);await localFilesIdle(v);
 assert.deepEqual(f.list(),[[S1,false],[S2,true],[BELL,true]]);assert.equal(v.status().textContent,'The Pop Box plays Bell.wav again.');
 assert.deepEqual((await f.saved()).excludedPopBoxTunes,[S1.toUpperCase()]);
 assert.deepEqual(f.errors,[]);f.release();
});

test('Rename moves the song, its file in the box and its tick; a name the box has, or cannot hold, is refused',async()=>{
 const f=await playpen(),v=f.view,bell=pcmWave({level:3});
 await f.panel.open();v.upload([wave('Bell.wav')]);await localFilesIdle(v);
 v.tick('Bell.wav').click();await localFilesIdle(v);
 v.button(t('localFiles.action.rename')).click();
 assert.equal(v.renameBox().value,'Bell');assert.equal(v.renameBox().maxLength,52,'what the box’s 64-byte row holds, with ".wav"');
 v.renameBox().value='Chime';key(v.renameBox(),'Enter');await localFilesIdle(v);
 assert.equal(v.status().textContent,'Bell.wav is now Chime.wav.');
 assert.deepEqual(f.stored(),['songs\\chime.wav']);
 assert.deepEqual(f.list(),[[S1,true],[S2,true],['\\songs\\Chime.wav',false]]);
 assert.equal(f.files.has(BELL),false);assert.ok(same(f.files.get('\\songs\\Chime.wav'),bell));
 assert.deepEqual((await f.saved()).excludedPopBoxTunes,['\\SONGS\\CHIME.WAV'],'the tick went with the song');
 assert.deepEqual(f.jukebox().tracks,['JB_TUNE1','JB_TUNE2','Chime']);
 assert.equal(v.row('Chime.wav').getAttribute('aria-selected'),'true');assert.equal(v.tick('Chime.wav').getAttribute('aria-checked'),'false');
 // Refused, with nothing changed: the name of one of the box's tunes, a name with a character no file has.
 await renameTo(f,'jb_tune1');assert.equal(v.status().dataset.code,'exists');assert.equal(v.status().textContent,'You already have a file with that name in this folder.');
 await renameTo(f,'what?');assert.equal(v.status().dataset.code,'name');
 await renameTo(f,'x'.repeat(52));assert.equal(v.status().dataset.code,undefined);assert.deepEqual(f.stored(),['songs\\'+'x'.repeat(52)+'.wav']);
 await renameTo(f,'Chime');
 // Only the letters' case: the same file, the same tick.
 await renameTo(f,'CHIME');
 assert.deepEqual(f.list().at(-1),['\\songs\\CHIME.wav',false]);assert.deepEqual((await f.saved()).excludedPopBoxTunes,['\\SONGS\\CHIME.WAV']);
 assert.deepEqual(f.errors,[]);f.release();
});

test('Delete takes the song out of the store, the box and the saved ticks; the playing song and the only ticked tune stay',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();v.upload([wave('Bell.wav'),wave('Zing.wav',4)]);await localFilesIdle(v);
 v.tick('Bell.wav').click();await localFilesIdle(v);
 // The box is playing Bell (its playing word is set and its tune is Bell's row): neither Rename nor Delete touches it.
 f.box.field7fc7=1;f.box.field7fcb=2;
 v.row('Bell.wav').click();await renameTo(f,'Other');
 assert.equal(v.status().dataset.code,'song-playing');assert.match(v.status().textContent,/The Pop Box is playing this song/);
 v.button(t('localFiles.action.delete')).click();
 assert.equal(v.question().text,'Delete Bell.wav? It is removed from this browser.');
 await answer(v,0);
 assert.equal(v.status().dataset.code,'song-playing');assert.deepEqual(f.stored(),['songs\\bell.wav','songs\\zing.wav']);assert.equal(f.list().length,4);
 // Another song can go meanwhile, and the box stays on the tune it is playing.
 f.box.field7fcb=3;
 v.row('Bell.wav').click();v.button(t('localFiles.action.delete')).click();await answer(v,1);assert.deepEqual(f.stored(),['songs\\bell.wav','songs\\zing.wav'],'Cancel deletes nothing');
 v.button(t('localFiles.action.delete')).click();await answer(v,0);
 assert.equal(v.status().textContent,'Bell.wav was deleted.');
 assert.deepEqual(f.stored(),['songs\\zing.wav']);assert.deepEqual(f.list(),[[S1,true],[S2,true],['\\songs\\Zing.wav',true]]);assert.equal(f.files.has(BELL),false);
 assert.equal(f.box.field7fcb,2,'the box’s tune is still Zing, one row up');
 assert.deepEqual((await f.saved()).excludedPopBoxTunes,[],'the deleted song’s name left the saved ticks');
 assert.deepEqual(f.jukebox().tracks,['JB_TUNE1','JB_TUNE2','Zing']);assert.deepEqual(v.names(),['Base Game','Zing.wav']);
 // The only tune the box plays cannot be deleted.
 f.box.field7fc7=0;
 v.openBase();
 v.tick('JB_TUNE1.WAV').click();await localFilesIdle(v);v.tick('JB_TUNE2.WAV').click();await localFilesIdle(v);
 v.folder('songs').click();
 v.row('Zing.wav').click();v.button(t('localFiles.action.delete')).click();await answer(v,0);
 assert.equal(v.status().dataset.code,'song-last');assert.deepEqual(f.stored(),['songs\\zing.wav']);
 // A box that has not played yet holds no row in its tune word: a delete leaves it alone.
 v.openBase();v.tick('JB_TUNE1.WAV').click();await localFilesIdle(v);f.box.field7fcb=59;
 v.folder('songs').click();
 v.row('Zing.wav').click();v.button(t('localFiles.action.delete')).click();await answer(v,0);
 assert.deepEqual(f.stored(),[]);assert.equal(f.box.field7fcb,59);assert.equal(v.folder('songs').textContent,'Songz');
 assert.deepEqual(f.errors,[]);f.release();
});

test('Egg Profiles adds an original INI to the chosen egg after one question, and refuses what it cannot write',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();v.folder('profiles').click();
 assert.deepEqual(v.names(),['Walret','Jester']);
 assert.deepEqual(v.cells('Walret'),{check:'',name:'Walret',type:'Egg profile',size:'',status:'In the tray'});
 assert.equal(v.one('[data-local-files-header]').children.at(-1).textContent,'Where');
 assert.match(v.note(),/choose the egg here, then add the file/);
 // No egg chosen: the file has nowhere to go.
 v.upload([text('wally.ini',WALLY)]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>[line.kind,line.code]),[['refused','profile-target']]);assert.match(v.results()[0].text,/Choose the egg to update in Egg Profiles first/);assert.equal(v.question(),null);
 // An egg has Download alone; it is no file to rename or delete.
 v.row('Walret').click();assert.deepEqual(pressable(v),[true,true,false,false]);
 v.row('Walret').focus();key(f.doc.activeElement,'F2');assert.match(v.status().textContent,/An egg cannot be renamed or deleted here/);assert.equal(v.renameBox(),null);
 // One profile at a time; a file the reader refuses says why.
 v.upload([text('wally.ini',WALLY),text('second.ini',WALLY),text('bad.ini','[ODDBALLZ]\nAge=900\n'),text('huge.ini','[ODDBALLZ]\n;'+'x'.repeat(70000))]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>[line.name,line.code]),[['second.ini','profile-one'],['bad.ini','profile-invalid'],['huge.ini','profile-large']]);
 assert.match(v.results()[1].text,/This egg profile cannot be read\. Invalid egg profile value for age\./);
 let asked=v.question();assert.equal(asked.kind,'replace');
 assert.equal(asked.text,'Replace the saved values of Walret with those in wally.ini? Age = 18 Saved name: Wally.');
 assert.deepEqual(asked.buttons.map(button=>button.textContent),['Replace','Skip']);
 await answer(v,1);
 assert.equal((await f.saved()).integers.has('1/6/20'),false,'Skip writes nothing');assert.equal(v.results().at(-1).kind,'skipped');
 v.row('Walret').click();v.upload([text('wally.ini',WALLY)]);await localFilesIdle(v);await answer(v,0);
 assert.deepEqual(v.results().at(-1),{kind:'replaced',name:'wally.ini',code:null,text:'wally.ini → Egg Profiles: Walret has its values now.'});
 let saved=await f.saved();assert.equal(saved.integers.get('1/6/20'),18);assert.equal(saved.eggNames.get('1/6'),'Wally');
 assert.deepEqual(v.names(),['"Wally" the Walret','Jester']);assert.equal(v.row('"Wally" the Walret').getAttribute('aria-selected'),'true');
 // An egg or creature out of the tray: nothing is written, at the file or at the answer.
 f.world.crate.out.push({tray:2,slot:3});
 v.upload([text('wally.ini',WALLY)]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>line.code),['profile-out']);assert.match(v.results()[0].text,/Return your egg or creature to the tray before adding an egg profile/);
 assert.equal(v.cells('Jester').status,'Out in the playpen');
 f.world.crate.out.length=0;
 v.row('Jester').click();v.upload([text('march.ini','[ODDBALLZ]\nLast Day=31\nLast Month=3\n')]);await localFilesIdle(v);
 f.world.crate.out.push({tray:2,slot:3});await answer(v,0);
 assert.equal(v.results().at(-1).code,'profile-out');assert.equal((await f.saved()).integers.has('2/3/55'),false);
 f.world.crate.out.length=0;
 // The storage's own check of the visit date is said as a refusal.
 v.row('Jester').click();v.upload([text('march.ini','[ODDBALLZ]\nLast Day=31\nLast Month=3\n')]);await localFilesIdle(v);await answer(v,0);
 assert.equal((await f.saved()).integers.get('2/3/55'),31);
 v.upload([text('april.ini','[ODDBALLZ]\nLast Month=4\n')]);await localFilesIdle(v);await answer(v,0);
 assert.equal(v.results().at(-1).code,'profile-date');assert.equal((await f.saved()).integers.get('2/3/56'),3);
 assert.equal(f.origin.local(),null,'an egg profile is no stored file');
 assert.deepEqual(f.errors,[]);f.release();
});

test('Download writes an egg’s saved values as the original’s INI, which the reader takes back',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();v.folder('profiles').click();
 // Nothing saved yet: there is no file to give.
 v.row('Jester').click();v.button(t('localFiles.action.download')).click();await localFilesIdle(v);
 assert.equal(v.status().dataset.code,'profile-empty');assert.equal(v.status().textContent,'This egg has no saved values yet.');assert.deepEqual(f.downloads,[]);
 v.row('Walret').click();v.upload([text('wally.ini','[oddballz]\n Fear = 7\nAge=18\nOddball Name = " Wally "\nLast Year=126\nFirst Time=1\n')]);await localFilesIdle(v);await answer(v,0);
 v.row('" Wally " the Walret').focus();key(f.doc.activeElement,'Enter');await localFilesIdle(v);
 assert.equal(f.downloads.length,1);assert.equal(f.downloads[0].name,'Walret.ini');
 assert.equal(new TextDecoder('windows-1252').decode(f.downloads[0].bytes),'[ODDBALLZ]\r\nFear=7\r\nAge=18\r\nOddball Name=" Wally "\r\nLast Year=126\r\nFirst Time=1\r\n');
 assert.deepEqual(readOddballzEggProfile(f.downloads[0].bytes),{values:[[13,7],[20,18],[57,126],[99,1]],name:' Wally '});
 assert.equal(v.status().textContent,'Walret.ini was saved to your downloads.');
 // While an egg is out its values are in play: no file is given.
 f.world.crate.out.push({tray:1,slot:6});
 v.button(t('localFiles.action.download')).click();await localFilesIdle(v);
 assert.equal(v.status().dataset.code,'profile-out-download');assert.equal(f.downloads.length,1);
 assert.deepEqual(f.errors,[]);f.release();
});

test('a browser without the store still has the window: the box’s tunes, the eggs, and a song kept by an older build',async()=>{
 const none=await playpen({local:null}),v=none.view;
 await none.panel.open();
 v.openBase();
 assert.deepEqual(v.names(),['JB_TUNE1.WAV','JB_TUNE2.WAV']);assert.equal(v.status().textContent,'');
 v.folder('songs').click();
 v.upload([wave('Bell.wav')]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>[line.code,line.text]),[['song-box','Bell.wav: not added. Saving songs is unavailable in this browser.']]);
 v.folder('profiles').click();assert.deepEqual(v.names(),['Walret','Jester']);
 none.release();
 // A song still in the game's own row (its move has not run): listed, ticked like any tune, and otherwise left alone.
 const old=await playpen({old:new Map([['\\songs\\Old.wav',new Blob([pcmWave({level:9})])]])}),w=old.view;
 await old.panel.open();
 assert.deepEqual(w.names(),['Base Game','Old.wav']);assert.equal(w.cells('Old.wav').status,'Yours (not moved yet)');
 w.row('Old.wav').click();assert.deepEqual(pressable(w),[true,false,false,false]);
 w.row('Old.wav').focus();key(old.doc.activeElement,'Enter');assert.match(w.status().textContent,/has not been moved into File Manager yet/);
 w.tick('Old.wav').click();await localFilesIdle(w);assert.deepEqual(old.list().at(-1),['\\songs\\Old.wav',false]);
 assert.equal(old.origin.local(),null);old.release();
});

test('every refusal of the window has a sentence, Oddballz’s own or Petz 5’s',()=>{
 for(const code of ODDBALLZ_LOCAL_FILES_REFUSALS)assert.ok(oddballzLocalFilesRefusal(new LocalFileError(code,'why'),t).length>10,code);
 assert.equal(oddballzLocalFilesRefusal(new LocalFileError('song-box','The Pop Box song list is full.'),t),'The Pop Box song list is full.');
 assert.equal(oddballzLocalFilesRefusal(new LocalFileError('store-quota'),t),t('localFiles.refused.store-quota',{detail:''}));
 assert.equal(oddballzLocalFilesRefusal(new LocalFileError('never-heard-of'),t),t('localFiles.refused.other',{detail:''}));
 assert.equal(oddballzLocalFilesRefusal(Error('plain'),t),'plain');
});

test('the Songz folder keeps a playable tune and restores only tunes it switched off',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();
 v.tick('Base Game').click();await localFilesIdle(v);
 assert.equal(f.list().filter(([,on])=>on).length,1);
 v.tick('Base Game').click();await localFilesIdle(v);
 assert.deepEqual(f.list(),[[S1,true],[S2,true]]);
 v.upload([wave('Bell.wav')]);await localFilesIdle(v);
 v.openBase();v.tick('JB_TUNE1.WAV').click();await localFilesIdle(v);
 v.folder('songs').click();v.tick('Base Game').click();await localFilesIdle(v);
 assert.deepEqual(f.list(),[[S1,false],[S2,false],[BELL,true]]);
 v.tick('Base Game').click();await localFilesIdle(v);
 assert.deepEqual(f.list(),[[S1,false],[S2,true],[BELL,true]]);
 f.panel.close();f.release();
});
