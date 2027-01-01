// What Oddballz keeps between visits (docs: oddballz/page-and-storage.md "What Oddballz keeps between visits"). Two tables list every
// kept option: the preferences (the browser's local storage under "oddballz.", through web/oddballz/storage.js) and
// the rows of the game's database (IndexedDB, the original's profile rows). Each row is changed through the module
// that owns it, then read by a new object on the same storage, as a page that starts again reads it. The lists are
// closed: the keys written, the option rows storage.js reads and the modules that keep a preference must be the
// ones named here, so an option added without a row in these tables fails this file.
// Then the save of a page that is shown (app.js createOddballzShownCheckpoint): what is in play reaches storage
// without any leave event, so a browser that is killed loses a minute at most.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';
import {openOddballzStorage,oddballzPreferenceStorage,oddballzLocalPreferences,oddballzOptionsKept,keepOddballzPreference,oddballzSettingsKey,oddballzBackupRowName,ODDBALLZ_STORAGE_PREFIX,ODDBALLZ_BACKUP_REMINDER_STARTED_KEY} from '../../web/oddballz/storage.js';
import {createOddballzGameSpeed} from '../../web/oddballz/game-speed.js';
import {createOddballzNameTagsSetting} from '../../web/oddballz/name-tags.js';
import {createOddballzBackupRemindersSetting,ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY,ODDBALLZ_EXPORT_CHOICE} from '../../web/oddballz/backup-page.js';
import {createBackupReminderInterval,createBackupReminderClock} from '../../web/shared/browser-backup-reminder.js';
import {readBrowserExportChoice,writeBrowserExportChoice} from '../../web/shared/browser-game-files.js';
import {createOddballzIntroMute,createOddballzNoCreatureMute,createOddballzShownCheckpoint,bindOddballzCreatureProfiles,oddballzOptionsNotice,ODDBALLZ_HIDDEN_CHECKPOINT_MS} from '../../web/oddballz/app.js';
import {oddballzPhotoOptions} from '../../web/oddballz/photo-page.js';
import {ODDBALLZ_SOUND_CHANNELS} from '../../web/oddballz/shelf-sound.js';
import {ODDBALLZ_PALETTE_PREFERENCE,oddballzTickedPalette,ODDBALLZ_PICTURES_PREFERENCE,oddballzTickedPictures,ODDBALLZ_TEXTURES_PREFERENCE,oddballzTickedTextures} from '../../web/oddballz/local-files-runtime.js';
import {createBrowserSoundOutput,createBrowserBackgroundMute} from '../../web/shared/browser-sound-output.js';
import {BROWSER_JUKEBOX_REPEAT_KEY,jukeboxRepeatMode} from '../../web/shared/browser-music-box-jukebox.js';
import {createBrowserReportSetting,REPORTS_KEY,REPORTS_SERVER_KEY,PUBLIC_REHOME_ORIGIN} from '../../web/shared/browser-online-options.js';
import {createBrowserMenuBarSwitch,BROWSER_MENU_BAR_VISIBLE_KEY} from '../../web/shared/browser-menu-bar-gear.js';
import {createBrowserRateOverlaySetting,BROWSER_RATE_OVERLAY_KEY} from '../../web/shared/browser-rate-overlay.js';

const kept=win=>oddballzPreferenceStorage(win);
// Sound Options' levels as the playpen's output keeps them (shelf-sound.js createOddballzPlaypenWaveOutput: the key
// 'sound-output' and Oddballz's channels), on an audio context that only has gains.
const gain=()=>({gain:{value:1},connect(){},disconnect(){}});
const levels=win=>createBrowserSoundOutput({createGain:gain,destination:{}},{storage:kept(win),key:'sound-output',channels:ODDBALLZ_SOUND_CHANNELS});
const level=(name,value)=>({key:'sound-output',initial:name==='muted'?false:100,changed:value,change:win=>levels(win).setMaster({[name]:value}),read:win=>levels(win).snapshot()[name]});
const backgroundMute=win=>createBrowserBackgroundMute({view:{addEventListener(){}},doc:{addEventListener(){},visibilityState:'visible'},storage:kept(win)});
const photo=(key,initial,set,get)=>({key:'petz-port.photo-'+key,initial,changed:!initial,change:win=>oddballzPhotoOptions(win)[set](!initial),read:win=>oddballzPhotoOptions(win)[get]});
// The Picture Gallery's choices (shared/browser-picture-gallery-panel.js keeps them through the preferences
// photo-library.js hands it, each call inside a try as here; its keys are written out, as that module is not one a
// node test loads).
const gallery=(key,value)=>({key:'petz-port.gallery-'+key,initial:null,changed:value,
 change(win){try{oddballzLocalPreferences(win).set('petz-port.gallery-'+key,value);}catch{}},
 read(win){try{return oddballzLocalPreferences(win).get('petz-port.gallery-'+key);}catch{return null;}}});
// The menu bar's switch as the page makes it (app.js bindOddballzMenubar: both games' switch, handed these preferences),
// on a bar that is only its style.
const menuBar=win=>createBrowserMenuBarSwitch({style:{}},{storage:kept(win)});

// option: the control a player changes. key: its name after "oddballz.". change(win) sets it on a page with that
// window; read(win) is what a page that starts on the same storage has.
const PREFERENCES=[
 {option:'Sound Options: Master volume',...level('volume',35)},
 {option:'Sound Options: Oddballz',...level('petsVolume',40)},
 {option:'Sound Options: Toys and effects',...level('effectsVolume',45)},
 {option:'Sound Options: Music (and the Pop Box panel\'s volume)',...level('musicVolume',50)},
 {option:'Sound Options: Mute',...level('muted',true)},
 {option:'Sound Options: Mute when the game is in the background',key:'petz-port.background-mute',initial:false,changed:true,change:win=>backgroundMute(win).set(true),read:win=>backgroundMute(win).enabled},
 {option:'Sound Options: Mute intro',key:'sound-intro-mute',initial:true,changed:false,change:win=>createOddballzIntroMute(kept(win),()=>null).set(false),read:win=>createOddballzIntroMute(kept(win),()=>null).enabled},
 {option:'Sound Options: Mute Oddballz in their eggs',key:'sound-no-creature-mute',initial:false,changed:true,change:win=>createOddballzNoCreatureMute(kept(win),()=>null).set(true),read:win=>createOddballzNoCreatureMute(kept(win),()=>null).enabled},
 {option:'General Options > Game Speed',key:'game-speed',initial:'original',changed:'double',change:win=>createOddballzGameSpeed(kept(win)).choose('double'),read:win=>createOddballzGameSpeed(kept(win)).speed},
 // The Shelf's gear (button 3: app.js bindOddballzMenuBarCommand) shows or hides the menu bar; a start shows it as kept.
 {option:'The Shelf\'s gear: the menu bar shown or hidden',key:BROWSER_MENU_BAR_VISIBLE_KEY,initial:true,changed:false,change:win=>menuBar(win).toggle(),read:win=>menuBar(win).kept},
 // Petz 5's setting (shared/browser-rate-overlay.js), handed these preferences (app.js oddballzRateOverlayOf).
 {option:'General Options: Show FPS / TPS overlay',key:BROWSER_RATE_OVERLAY_KEY,initial:false,changed:true,change:win=>createBrowserRateOverlaySetting({storage:kept(win)}).set(true),read:win=>createBrowserRateOverlaySetting({storage:kept(win)}).enabled},
 {option:'General Options: Draw name tags on Oddballz',key:'name-tags',initial:false,changed:true,change:win=>createOddballzNameTagsSetting(kept(win)).set(true),read:win=>createOddballzNameTagsSetting(kept(win)).enabled},
 {option:'General Options: Backup reminders (and the reminder\'s "Don\'t show this again")',key:'backup-reminders',initial:true,changed:false,change:win=>createOddballzBackupRemindersSetting(kept(win)).set(false),read:win=>createOddballzBackupRemindersSetting(kept(win)).enabled},
 // The reminder window keeps its time through the storage it is handed (shared/browser-backup-reminder.js; Oddballz hands it these preferences).
 {option:'Backup reminder: Remind me again in',key:ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY,initial:60,changed:120,change:win=>createBackupReminderInterval({storage:kept(win),key:ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY}).set(120),read:win=>createBackupReminderInterval({storage:kept(win),key:ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY}).minutes},
 // When the reminder's countdown last started: kept so that it carries on while the game is closed, and this browser's
 // own (backup: false: no backup carries it and no restore changes it).
 {option:'Backup reminder: the stamp of its countdown',key:ODDBALLZ_BACKUP_REMINDER_STARTED_KEY,backup:false,initial:null,changed:'1800000000000',change:win=>createBackupReminderClock({storage:kept(win),key:ODDBALLZ_BACKUP_REMINDER_STARTED_KEY,now:()=>1800000000000}).restart(),read:win=>kept(win).getItem(ODDBALLZ_BACKUP_REMINDER_STARTED_KEY)},
 // Back Up's window: the game its download is made for (backup-page.js, through the shared drop-down's storage).
 {option:'Backup: Make files for',key:ODDBALLZ_EXPORT_CHOICE.key,initial:'reframed',changed:'original',change:win=>writeBrowserExportChoice(kept(win),'original',ODDBALLZ_EXPORT_CHOICE),read:win=>readBrowserExportChoice(kept(win),ODDBALLZ_EXPORT_CHOICE)},
 {option:'Photo window: Background',...photo('background',false,'setBackground','background')},
 {option:'Photo window: Toyz',...photo('toys',true,'setToys','toys')},
 {option:'Photo window: Transparent',...photo('transparent',false,'setTransparent','transparent')},
 {option:'Photo window: Name tags',...photo('name-tags',false,'setNameTags','nameTags')},
 // The panel writes its Repeat mode to the storage it is handed (shared/browser-music-box-jukebox.js; Oddballz hands
 // it these preferences): the key and the reading are the panel's.
 {option:'Pop Box panel: Repeat',key:BROWSER_JUKEBOX_REPEAT_KEY,initial:'all',changed:'one',change:win=>keepOddballzPreference(kept(win),BROWSER_JUKEBOX_REPEAT_KEY,'one'),read:win=>jukeboxRepeatMode(kept(win).getItem(BROWSER_JUKEBOX_REPEAT_KEY))},
 {option:'Local Files: the ticked palette',key:ODDBALLZ_PALETTE_PREFERENCE,initial:null,changed:'Sunset.bmp',change:win=>keepOddballzPreference(kept(win),ODDBALLZ_PALETTE_PREFERENCE,'Sunset.bmp'),read:win=>oddballzTickedPalette(kept(win))},
 {option:'Local Files: the ticked textures',key:ODDBALLZ_TEXTURES_PREFERENCE,initial:[],changed:['HAIR10.bmp','STAR.bmp'],change:win=>keepOddballzPreference(kept(win),ODDBALLZ_TEXTURES_PREFERENCE,'HAIR10.bmp,STAR.bmp'),read:win=>oddballzTickedTextures(kept(win))},
 {option:'Local Files: the ticked Skinz and Toyz pictures',key:ODDBALLZ_PICTURES_PREFERENCE,initial:[],changed:['SHLF.bmp','BALL.bmp'],change:win=>keepOddballzPreference(kept(win),ODDBALLZ_PICTURES_PREFERENCE,'SHLF.bmp,BALL.bmp'),read:win=>oddballzTickedPictures(kept(win))},
 {option:'Picture Gallery: sort',...gallery('sort','oldest')},
 {option:'Picture Gallery: download format',...gallery('download','png')},
 {option:'Picture Gallery: details',...gallery('details','off')},
 // Online Options' Crash and bug reports: the shared setting keeps them in the storage it is handed (reports-page.js
 // hands it these preferences); the keys are the setting's. The default server here is the installed game's.
 {option:'Online Options: Allow sending reports',key:REPORTS_KEY,initial:true,changed:false,change:win=>createBrowserReportSetting({storage:kept(win)}).set(false),read:win=>createBrowserReportSetting({storage:kept(win)}).enabled},
 {option:'Online Options: Report server',key:REPORTS_SERVER_KEY,initial:PUBLIC_REHOME_ORIGIN,changed:'https://reports.example',change:win=>createBrowserReportSetting({storage:kept(win)}).setServerUrl('https://reports.example/'),read:win=>createBrowserReportSetting({storage:kept(win)}).serverUrl},
];

test('every preference of Oddballz is kept as it is changed and read by the page that starts next',()=>{
 const origin=memoryOrigin(),win={localStorage:origin.storage},denied={get localStorage(){throw Error('denied');}};
 for(const row of PREFERENCES){
  assert.deepEqual(row.read(win),row.initial,row.option+': nothing kept is the default');
  row.change(win);
  assert.deepEqual(row.read(win),row.changed,row.option+': kept for the next start');
  assert.notEqual(origin.storage.getItem(ODDBALLZ_STORAGE_PREFIX+row.key),null,row.option+': written under its own key');
  assert.equal(oddballzSettingsKey(ODDBALLZ_STORAGE_PREFIX+row.key),row.backup!==false,row.option+': a key Back Up carries, unless it is this browser\'s own');
  // A browser that denies its storage: the page goes on, and the next start has the default.
  assert.doesNotThrow(()=>row.change(denied),row.option);assert.deepEqual(row.read(denied),row.initial,row.option+': nothing is kept without storage');
 }
 // Every row is still there after all the others were written.
 for(const row of PREFERENCES)assert.deepEqual(row.read(win),row.changed,row.option);
 const keys=[...new Set(PREFERENCES.map(row=>ODDBALLZ_STORAGE_PREFIX+row.key))].sort();
 assert.deepEqual(origin.snapshot().keys.map(([key])=>key).sort(),keys,'the game writes no other key');
});

// The notice of a browser that keeps no option (app.js oddballzOptionsNotice; the page says it once, at its start).
test('a browser that is not saving the site\'s data is told so once at the start, with the saved-eggs notice when that was said',()=>{
 const t=key=>'<'+key+'>',page=()=>{const game={dataset:{}};return{game,doc:{getElementById:id=>id==='oddballz-window'?game:null}};};
 const origin=memoryOrigin(),kept=page();
 origin.storage.setItem('oddballz.game-speed','double');origin.storage.setItem('petz-port.fps','60');
 assert.equal(oddballzOptionsKept({localStorage:origin.storage}),true);
 assert.equal(oddballzOptionsNotice(kept.doc,t,{localStorage:origin.storage}),null);
 assert.deepEqual(origin.snapshot().keys,[['oddballz.game-speed','double'],['petz-port.fps','60']],'the question leaves no key');
 assert.deepEqual(kept.game.dataset,{});
 // Site data blocked (the access throws), and storage that is full (the write throws).
 const denied={get localStorage(){throw Object.assign(Error('denied'),{name:'SecurityError'});}};
 const full={localStorage:{...origin.storage,setItem(){throw Object.assign(Error('full'),{name:'QuotaExceededError'});}}};
 for(const win of [denied,full]){
  const told=page();
  assert.equal(oddballzOptionsKept(win),false);
  assert.equal(oddballzOptionsNotice(told.doc,t,win),'<storage.optionsNotKept>');
  assert.deepEqual(told.game.dataset,{optionsNotice:'storage.optionsNotKept'});
 }
 // IndexedDB is refused as well: both are said in the one box.
 const both=page();both.game.dataset.storageNotice='oddballz.profilesUnavailable';
 assert.equal(oddballzOptionsNotice(both.doc,t,denied),'<oddballz.profilesUnavailable> <storage.optionsNotKept>');
 // A page without a window has nothing to ask.
 assert.equal(oddballzOptionsNotice(page().doc,t,null),null);
 // The wording is in the catalogue both games read.
 const text=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'))['storage.optionsNotKept'];
 assert.equal(text,'This browser is not saving this site\'s data, so your options will not be kept.');
});

test('the modules of Oddballz that keep a preference are the ones this table covers',()=>{
 const folder=fileURLToPath(new URL('../../web/oddballz/',import.meta.url));
 const keeping=readdirSync(folder).filter(name=>name.endsWith('.js')&&/keepOddballzPreference|oddballzPreferenceStorage|oddballzLocalPreferences|localStorage/.test(readFileSync(folder+name,'utf8'))).sort();
 // A module added to this list keeps something new: give it a row in PREFERENCES above and in the docs' table.
 assert.deepEqual(keeping,['app.js','backup-page.js','game-speed.js','local-files-page.js','local-files-runtime.js','name-tags.js','photo-library.js','photo-page.js','storage.js']);
});

// The option rows of the game's database ('toy/<id>': the original's profile integers and strings), each with a
// value of its own kind. 40 and 68 are rows the game reads or carries and no control of the port changes.
const OPTION_ROWS=[
 [1,[100,95,438,412],'the Shelf\'s place'],
 // A Food owner's four sliders (stage-contents.js; what a playpen does with them: oddballz-grubz-kept.test.mjs).
 [21,100,'the Grubz\' and eyes\' first slider'],[22,64,'their second slider'],[23,37,'their third slider'],[24,81,'their fourth slider'],
 [40,1,'a row carried from the original profile'],[43,1,'Play Sound Effects (retired: always on)'],
 [46,'EMERALD.BMP','General Options: the playpen background'],[47,0,'General Options: the Grub box'],[48,1,'General Options: the feeding box'],
 [50,5,'the Flavorizer\'s colour'],[58,0,'General Options: pop-up text'],[68,100,'the photo limit'],[96,0,'General Options: text tips'],
 [100,1,'Toy Options: Transformer'],[101,6,'Toy Options: Seismo-Ball'],[102,200,'Toy Options: Gravitron range'],[103,3,'Toy Options: Gravitron intensity'],
 [104,7,'Toy Options: Gravitron critical mass'],[105,1,'Toy Options: Gravitron only when held'],[106,5,'Toy Options: Atomic Ball'],
 [107,2,'Pop Box panel: Song Length'],[108,1,'Toy Options: Robo Pogo'],[129,2,'the egg tray shown'],[138,4,'the count of starts'],
 // Rows of the port's own (kept-playpen.js; what a playpen does with them: oddballz-kept-playpen.test.mjs).
 [200,0,'the light Switch'],[201,[17,300,200,0,24,480,470,60],'the toys left in the playpen'],[202,[3,4,7,11,5],'the Dropper\'s colours of the food toys'],
];
const database=origin=>openOddballzStorage({indexedDB:origin.indexedDB});

test('every option row of the database is kept by its write and read by the page that starts next',async()=>{
 const origin=memoryOrigin(),page=await database(origin);
 assert.equal((await page.readCreatureProfiles()).toyOptions.size,0);
 for(const [id,value] of OPTION_ROWS)await page.writeToyOptions(new Map([[id,value]]));
 page.close();
 const {toyOptions}=await (await database(origin)).readCreatureProfiles();
 for(const [id,value,option] of OPTION_ROWS)assert.deepEqual(toyOptions.get(id),value,option);
 assert.equal(toyOptions.size,OPTION_ROWS.length);
 for(const [id,,option] of OPTION_ROWS)assert.ok(oddballzBackupRowName('toy/'+id),option+': a row Back Up carries');
 // The rows a start reads are these and no other: a new option row needs a line in OPTION_ROWS and in the docs.
 const probe=memoryOrigin(),all=await database(probe);
 await all.writeToyOptions(new Map(Array.from({length:256},(_,id)=>[id,1])));
 const read=[...(await (await database(probe)).readCreatureProfiles()).toyOptions.keys()].sort((a,b)=>a-b);
 assert.deepEqual(read,OPTION_ROWS.map(([id])=>id));
});

test('the Pop Box ticks, an egg\'s name and notes, its values, what it learned and its coat are kept and read by the page that starts next',async()=>{
 const origin=memoryOrigin(),page=await database(origin);
 await page.readCreatureProfiles();
 const brain={events:Uint8Array.of(1,2,3),responses:Uint8Array.of(4,5),groups:Uint8Array.of(6)},coat='7\r\n\r\n';
 await page.writePopBoxSelection(['\\SONGS\\BOING.WAV']);
 await page.writeEggInfo({tray:1,slot:6,name:'Pip',notesKey:'egg/WA',notes:'Likes Grubz.'});
 await page.writeCreatureProfile({tray:1,slot:6,values:[[6,44],[20,7],[55,22],[56,11],[57,126]],code:'WA',brain,paintStem:'WA',paint:coat});
 page.close();
 const profiles=await (await database(origin)).readCreatureProfiles();
 assert.deepEqual(profiles.excludedPopBoxTunes,['\\SONGS\\BOING.WAV'],'the tunes left unticked');
 assert.deepEqual([profiles.eggNames.get('1/6'),profiles.eggNotes.get('egg/WA')],['Pip','Likes Grubz.']);
 assert.deepEqual([6,20,55,56,57].map(id=>profiles.integers.get('1/6/'+id)),[44,7,22,11,126],'the sliders, the age and the date of the last visit');
 assert.deepEqual(profiles.learned.get('WA'),brain);assert.equal(profiles.paint.get('WA'),coat);
 const [[,[[,rows]]]]=origin.snapshot().databases;
 assert.deepEqual(rows.map(row=>row.id).sort(),['brain/WA','egg-name/1/6','egg-notes/egg/WA','paint/WA','pop-box/excluded','slider/1/6']);
 assert.ok(rows.every(row=>oddballzBackupRowName(row.id)),'rows Back Up carries');
});

test('a shown page is asked for its save once a minute of shown time, never at every turn',()=>{
 assert.equal(ODDBALLZ_HIDDEN_CHECKPOINT_MS,60000);
 let saves=0;const turn=createOddballzShownCheckpoint(()=>{saves++;});
 // Frame times start anywhere: the minute is counted from the first turn.
 for(const time of [5000,5016,35000,64999])turn(time);
 assert.equal(saves,0);
 turn(65000);assert.equal(saves,1);
 for(const time of [65016,100000,124999])turn(time);assert.equal(saves,1);
 turn(125000);turn(125016);assert.equal(saves,2);
 let short=0;const quick=createOddballzShownCheckpoint(()=>{short++;},100);
 for(const time of [0,50,100,150,200])quick(time);assert.equal(short,2);
});

test('what is in play on a shown page reaches storage without any leave event and is there after the browser is killed',async()=>{
 const origin=memoryOrigin(),win=new EventTarget(),doc=Object.assign(new EventTarget(),{visibilityState:'visible'}),scene={},writes=[];
 let age=1,tray=0,shelf=[922,418,1260,735];
 const release=await bindOddballzCreatureProfiles(scene,{win,doc,openStorage:options=>openOddballzStorage({...options,indexedDB:origin.indexedDB}),
  onFailure:(key,error)=>assert.fail(key+': '+error),
  // The playpen's checkpoint (app.js mountOddballzPlaypen): the creature that is out, the tray shown, the Shelf's place.
  checkpoint(options){
   assert.deepEqual(options,{continuing:true},'the game goes on');
   writes.push(scene.writeCreatureProfile({tray:1,slot:6,values:[[20,age]]}),scene.writeToyOptions(new Map([[0x81,tray]])),scene.writeToyOptions(new Map([[1,shelf]])));
  }});
 await scene.writeCreatureProfile({tray:1,slot:6,values:[[20,age]]});
 const turn=createOddballzShownCheckpoint(()=>release.checkpointNow());
 turn(0);turn(30000);assert.equal(writes.length,0);
 // The creature grew, the tray was turned and the Shelf was moved; a minute of play has passed.
 age=7;tray=2;shelf=[100,95,438,412];
 turn(60000);assert.equal(writes.length,3);
 assert.deepEqual(await Promise.all(writes),[undefined,true,true]);
 // No pagehide and no visibilitychange: the page is gone. The next one reads what the checkpoint wrote.
 const {integers,toyOptions}=await (await openOddballzStorage({indexedDB:origin.indexedDB})).readCreatureProfiles();
 assert.deepEqual([integers.get('1/6/20'),toyOptions.get(0x81),toyOptions.get(1)],[7,2,[100,95,438,412]]);
});
