// Oddballz's Local Files (web/oddballz/local-files-types.js, local-files-runtime.js): a player's own Pop Box songs in
// the store both games share (web/shared/browser-local-files-store-core.js), on the database oddballz.local-files.v1.
// What a new song must be and what a stored one may be, the store's round trip (identical bytes back; a package where
// it is smaller, the WAV where it is not), what a starting playpen gets, Add Song, a damaged package, the box's
// bounds, removal, and a browser with nothing stored or without IndexedDB. The move of the songs an older build kept
// is tests/oddballz/oddballz-local-files-migration.test.mjs. The durable store is modelled
// (tests/shared/local-files-origin-model.mjs); the codec is the real one, on this thread.
import test from 'node:test';import assert from 'node:assert/strict';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {browserSoundKept} from '../../web/shared/browser-picture-keep.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {identifyOddballzLocalFile,checkOddballzLocalFile,checkOddballzLocalFileHead,oddballzLocalFileKinds,oddballzLocalFileRefusal,oddballzSongPath,oddballzSongName,ODDBALLZ_LOCAL_FILE_FOLDERS,ODDBALLZ_LOCAL_FILE_KINDS} from '../../web/oddballz/local-files-types.js';
import {openOddballzLocalFilesStore,loadOddballzLocalSongs,addOddballzLocalSong,removeOddballzLocalSong,bindOddballzLocalSongs} from '../../web/oddballz/local-files-runtime.js';
import {ODDBALLZ_LOCAL_FILES_DATABASE,ODDBALLZ_STORAGE_PREFIX,openOddballzStorage,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {bindOddballzPopBoxTunes,oddballzPopBoxList,popBoxCapacity,popBoxImportBytes} from '../../web/oddballz/pop-box-tunes.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {pcmWave,testKeeper,sha256,localFileCode} from './oddballz-local-files-fixture.mjs';

const STOCK='\\songs\\JB_TUNE1.WAV';
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
const stored=async(origin,key)=>new Uint8Array(await origin.local().bytes.get(key).arrayBuffer());
const opener=(origin,keeper)=>options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options});
// A playpen's start as the page makes it (app.js bindOddballzCreatureProfiles hands the same things): the songs are
// bound, then the box's list is made from them. clock: the seconds a song added in this visit is stamped with.
async function visit(origin,{keeper,stock=[STOCK],excluded=[],old=null,later=()=>{},clock={now:100}}={}){
 const scene={popBoxTunes:stock,creatureProfiles:{excludedPopBoxTunes:excluded}},failures=[],files=new Map(),open=opener(origin,keeper);
 const bound=await bindOddballzLocalSongs(scene,{open,old,later,time:()=>clock.now++,onFailure:(key,error)=>failures.push([key,error?.code??error?.name])});
 const world={scene,shell:{},shelfSound:{registerPopBoxTune:(name,data)=>files.set(name,data),previewPopBoxTune(){}}};
 bindOddballzPopBoxTunes(world);
 return{scene,world,files,failures,bound,open,chooser:world.openPopBoxTuneSelection(),list:()=>oddballzPopBoxList(world.shell.popBoxTunes)};
}

test('a new song is taken as Petz 5 takes one; a stored song only has to be what the box could always play',()=>{
 assert.equal(ODDBALLZ_LOCAL_FILES_DATABASE,'oddballz.local-files.v1');assert.ok(ODDBALLZ_LOCAL_FILES_DATABASE.startsWith(ODDBALLZ_STORAGE_PREFIX));
 // Songs is the store's folder; Egg Profiles keeps no file (its rows are the game's own: local-files-page.js).
 assert.deepEqual(ODDBALLZ_LOCAL_FILE_FOLDERS.map(folder=>[folder.id,folder.path,folder.accepts,folder.external===true]),[['songs','\\songs','music',false],['profiles',undefined,'profile',true],['colours',undefined,'palette',false],['coats','\\art\\textures','texture',false],['shelf',undefined,'shelf',false],['toys',undefined,'toy',false],['splash',undefined,'splash',false]]);
 assert.deepEqual(ODDBALLZ_LOCAL_FILE_KINDS,{music:{folder:'songs',extension:'.wav'},palette:{folder:'colours',extension:'.bmp'},texture:{folder:'coats',extension:'.bmp'},shelf:{folder:'shelf',extension:'.bmp'},toy:{folder:'toys',extension:'.bmp'},splash:{folder:'splash',extension:'.bmp'}});
 const quiet=pcmWave({frames:200,level:5}),dressed=pcmWave({frames:200,level:5,list:true,pad:true});
 // The file the cleaner would write comes back as it is; any other is rewritten to it, under its name with ".wav".
 const plain=identifyOddballzLocalFile('Quiet.wav',quiet);
 assert.deepEqual([plain.kind,plain.folder,plain.name,plain.converted],['music','songs','Quiet.wav',false]);assert.ok(same(plain.bytes,quiet));
 const made=identifyOddballzLocalFile('C:\\fakepath\\My Tune.WAV',dressed);
 assert.deepEqual([made.kind,made.folder,made.name,made.converted],['music','songs','My Tune.wav',true]);assert.ok(same(made.bytes,quiet));
 assert.deepEqual(made.info,{channels:1,rate:8000,bits:16,seconds:200/8000});
 // Petz 5's refusals, with its codes.
 assert.throws(()=>identifyOddballzLocalFile('slow.wav',pcmWave({rate:4000})),localFileCode('wave-rate','4000'));
 assert.throws(()=>identifyOddballzLocalFile('wide.wav',pcmWave({channels:3,frames:10})),localFileCode('wave-channels','3'));
 assert.throws(()=>identifyOddballzLocalFile('none.wav',pcmWave({frames:0})),localFileCode('wave-empty'));
 assert.throws(()=>identifyOddballzLocalFile('song.mp3',Uint8Array.of(1,2,3,4)),localFileCode('wave-compressed','MP3'));
 assert.throws(()=>identifyOddballzLocalFile('notes.wav',new TextEncoder().encode('other format')),localFileCode('unknown'));
 assert.throws(()=>identifyOddballzLocalFile('empty.wav',new Uint8Array(0)),localFileCode('empty'));
 assert.throws(()=>identifyOddballzLocalFile('text.wav','RIFF'),localFileCode('unreadable'));
 assert.throws(()=>identifyOddballzLocalFile('a?.wav',quiet),localFileCode('name','characters'));
 // A name the box's 64-byte path row cannot hold is the box's own refusal.
 assert.throws(()=>identifyOddballzLocalFile('x'.repeat(60)+'.wav',quiet),error=>!(error instanceof LocalFileError)&&/shorter filename/.test(error.message));
 // Their sentences are Petz 5's.
 const {t}=createBrowserI18n();
 assert.equal(oddballzLocalFileRefusal(new LocalFileError('wave-rate','4000'),t),t('localFiles.refused.wave-rate',{detail:'4000'}));
 assert.match(oddballzLocalFileRefusal(new LocalFileError('wave-rate','4000'),t),/4000 Hz/);
 assert.equal(oddballzLocalFileRefusal(new LocalFileError('name','characters'),t),t('localFiles.refused.name.characters'));
 assert.equal(oddballzLocalFileRefusal(new LocalFileError('a-code-of-tomorrow'),t),t('localFiles.refused.other',{detail:''}));
 // The stored rule: a file an older build kept (4,000 Hz, a chunk before fmt, a byte after the samples, capitals in
 // its ending) is a stored song as it is, though it would be refused as a new one.
 const legacy=pcmWave({rate:4000,bits:8,frames:300,level:9,list:true,pad:true});
 assert.throws(()=>identifyOddballzLocalFile('Old Tune.WAV',legacy),localFileCode('wave-rate','4000'));
 const old=checkOddballzLocalFile('songs','Old Tune.WAV',legacy);
 assert.deepEqual([old.kind,old.name,old.converted,old.info.rate,old.info.bits],['music','Old Tune.WAV',false,4000,8]);assert.equal(old.bytes,legacy);
 assert.equal(checkOddballzLocalFile(made.folder,made.name,made.bytes).kind,'music','every new song passes the stored rule');
 assert.throws(()=>checkOddballzLocalFile('songs','text.wav',new TextEncoder().encode('other format')),localFileCode('stored','kind'));
 assert.throws(()=>checkOddballzLocalFile('songs','a/b.wav',legacy),localFileCode('stored','name'));
 assert.throws(()=>checkOddballzLocalFile('songs','x'.repeat(60)+'.wav',legacy),localFileCode('stored','name'));
 assert.throws(()=>checkOddballzLocalFile('songs','Old Tune.WAV',new Uint8Array(0)),localFileCode('stored','bytes'));
 assert.throws(()=>checkOddballzLocalFile('eggs','Old Tune.WAV',legacy),localFileCode('folder','eggs'));
 assert.equal(checkOddballzLocalFileHead('songs','Old Tune.WAV',legacy.subarray(0,64),legacy.length),undefined);
 assert.throws(()=>checkOddballzLocalFileHead('songs','Old Tune.WAV',new TextEncoder().encode('other format'),12),localFileCode('stored','head'));
 // A song's name in the box's list.
 assert.equal(oddballzSongPath('a.wav'),'\\songs\\a.wav');assert.equal(oddballzSongName('\\songs\\a.wav'),'a.wav');
 for(const path of ['a.wav','\\songs\\x\\a.wav','\\Songs\\a.wav',7,null])assert.equal(oddballzSongName(path),null,String(path));
 // The songs folder has the box's bounds when the box's own tunes are counted, and none for a move.
 assert.deepEqual(oddballzLocalFileKinds({stockSongs:4}).folderLimits('songs'),{files:popBoxCapacity-4,totalBytes:popBoxImportBytes});
 assert.equal(oddballzLocalFileKinds({stockSongs:40}).folderLimits('songs').files,0);
 assert.equal(oddballzLocalFileKinds().folderLimits('songs'),null);
 const kinds=oddballzLocalFileKinds();assert.deepEqual([kinds.kept('songs'),kinds.kept('eggs'),kinds.sounded('songs'),kinds.pictured('songs'),kinds.whole('songs')],[true,false,true,false,true]);
});

test('desktop Pop Box accepts a song when stored music already exceeds the web byte budget',async()=>{
 const origin=localFilesOrigin(),open=opener(origin,testKeeper()),audio=pcmWave({frames:10});
 const first=await addOddballzLocalSong(open,'First.wav',audio,{stockSongs:4});
 const record=origin.local().files.get(first.filename.slice(1).toLowerCase());
 record.size=popBoxImportBytes;
 await assert.rejects(addOddballzLocalSong(open,'Second.wav',audio,{stockSongs:4}),localFileCode('folder-quota','64'));
 const previous=globalThis.__REFRAMED_DESKTOP__;
 try{
  globalThis.__REFRAMED_DESKTOP__=true;
  const second=await addOddballzLocalSong(open,'Second.wav',audio,{stockSongs:4});
  assert.equal(second.filename,oddballzSongPath('Second.wav'));
 }finally{if(previous===undefined)delete globalThis.__REFRAMED_DESKTOP__;else globalThis.__REFRAMED_DESKTOP__=previous;}
});

test('a stored song comes back byte for byte: kept as its sound package where that is smaller, as its WAV where it is not',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper);
 const quiet=pcmWave({frames:4000,level:3}),tiny=pcmWave({bits:8,frames:1,level:1}),dressed=pcmWave({bits:8,frames:1,level:1,list:true,pad:true});
 assert.ok((await keeper.pack(quiet)).packed,'the fixture packs smaller');assert.ok((await keeper.pack(tiny)).reason,'the fixture does not');
 const first=await addOddballzLocalSong(open,'Quiet.wav',quiet,{stockSongs:4,time:10});
 assert.equal(first.filename,'\\songs\\Quiet.wav');assert.ok(same(first.bytes,quiet));
 const second=await addOddballzLocalSong(open,'Bell.WAV',dressed,{stockSongs:4,time:20});
 assert.equal(second.filename,'\\songs\\Bell.wav');assert.ok(same(second.bytes,tiny),'the box gets the rewritten file');
 await addOddballzLocalSong(open,'Alpha.wav',pcmWave({frames:4000,level:8}),{stockSongs:4,time:30});
 // The rows are the shared store's: a record with the WAV's content ID and size, and the kept form under the same key.
 const {files}=origin.local();
 assert.deepEqual(files.get('songs\\quiet.wav'),{key:'songs\\quiet.wav',folder:'songs',name:'Quiet.wav',id:await sha256(quiet),size:quiet.length,stat:{mtime:10,ctime:10},packed:true});
 assert.deepEqual(files.get('songs\\bell.wav'),{key:'songs\\bell.wav',folder:'songs',name:'Bell.wav',id:await sha256(tiny),size:tiny.length,stat:{mtime:20,ctime:20},plain:true});
 const package_=await stored(origin,'songs\\quiet.wav');assert.equal(browserSoundKept(package_),true);assert.ok(package_.length<quiet.length);
 assert.ok(same(await stored(origin,'songs\\bell.wav'),tiny),'never both forms: the WAV alone');
 // A later start: the same bytes, in the order the songs were added (not the order of their names).
 const store=await open({create:false}),{songs,damaged}=await loadOddballzLocalSongs(store);store.close();
 assert.deepEqual(songs.map(song=>song.filename),['\\songs\\Quiet.wav','\\songs\\Bell.wav','\\songs\\Alpha.wav']);assert.deepEqual(damaged,[]);
 assert.ok(same(songs[0].bytes,quiet));assert.ok(same(songs[1].bytes,tiny));
 // The database has Oddballz's prefix, so the game's own reset removes it.
 await resetOddballzStorage({storage:origin.storage,indexedDB:origin.indexedDB,cacheStorage:origin.cacheStorage});
 assert.equal(origin.local(),null);
 keeper.close();
});

test('a starting playpen lists the stored songs with their ticks, and Add Song stores a song the box plays at once',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),clock={now:100};
 const quiet=pcmWave({frames:4000,level:3}),dressed=pcmWave({frames:4000,level:3,list:true,pad:true}),tiny=pcmWave({bits:8,frames:1,level:1});
 const first=await visit(origin,{keeper,clock});
 assert.equal(origin.local(),null,'a start makes no database for a player without songs');
 assert.deepEqual([...first.scene.customPopBoxWaves],[]);assert.deepEqual(first.failures,[]);assert.deepEqual(first.bound,{unreadable:[]});
 assert.deepEqual(first.list(),[{slot:0,filename:STOCK,label:'JB_TUNE1',ticked:true}]);
 const tune=await first.chooser.addSong(new File([dressed],'My Tune.WAV'));
 assert.equal(tune,'\\songs\\My Tune.wav','the name the store keeps');
 assert.ok(same(first.files.get(tune),quiet),'the box plays the file the store keeps, at once');
 const bell=await first.chooser.addSong(new File([tiny],'Bell.wav'));
 assert.deepEqual(first.list(),[{slot:0,filename:STOCK,label:'JB_TUNE1',ticked:true},{slot:1,filename:tune,label:'My Tune',ticked:true},{slot:2,filename:bell,label:'Bell',ticked:true}]);
 assert.deepEqual([...origin.local().files.keys()].sort(),['songs\\bell.wav','songs\\my tune.wav']);
 assert.equal(origin.local().files.get('songs\\my tune.wav').packed,true);
 await assert.rejects(first.chooser.addSong(new File([quiet],'MY TUNE.wav')),/already exists/);
 // Petz 5's refusal reaches the panel as the store's code.
 await assert.rejects(first.chooser.addSong(new File([pcmWave({rate:4000})],'Slow.wav')),localFileCode('wave-rate','4000'));
 assert.equal(origin.local().files.size,2,'a refused song stores nothing');
 // The next start: the same songs in the same places, the same bytes, and the saved ticks still match by name.
 const second=await visit(origin,{keeper,clock,excluded:['\\SONGS\\MY TUNE.WAV']});
 assert.deepEqual([...second.scene.customPopBoxWaves.keys()],[tune,bell]);
 assert.deepEqual(second.list(),[{slot:0,filename:STOCK,label:'JB_TUNE1',ticked:true},{slot:1,filename:tune,label:'My Tune',ticked:false},{slot:2,filename:bell,label:'Bell',ticked:true}]);
 assert.ok(same(second.files.get(tune),quiet));assert.ok(same(second.files.get(bell),tiny));assert.deepEqual(second.failures,[]);
 keeper.close();
});

test('a damaged or misplaced package is said once and left out for the visit: never deleted, never another song\'s sound',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper);
 const one=pcmWave({frames:4000,level:1}),two=pcmWave({frames:4000,level:2}),tiny=pcmWave({bits:8,frames:1,level:1});
 await addOddballzLocalSong(open,'One.wav',one,{time:1});await addOddballzLocalSong(open,'Two.wav',two,{time:2});await addOddballzLocalSong(open,'Bell.wav',tiny,{time:3});
 const data=origin.local(),a='songs\\one.wav',b='songs\\two.wav',first=data.bytes.get(a),second=data.bytes.get(b);
 assert.equal(data.files.get(a).packed&&data.files.get(b).packed,true);
 // Each record holds the other's package: whole packages of real songs, and neither is this record's song.
 data.bytes.set(a,second);data.bytes.set(b,first);
 const swapped=await visit(origin,{keeper,excluded:['\\SONGS\\ONE.WAV']});
 assert.deepEqual(swapped.failures,[['oddballz.popBoxFilesUnavailable','stored']]);
 assert.deepEqual([...swapped.scene.customPopBoxWaves.keys()],['\\songs\\Bell.wav']);assert.deepEqual([...swapped.files.keys()],['\\songs\\Bell.wav']);
 assert.deepEqual(swapped.bound.unreadable,['\\SONGS\\ONE.WAV','\\SONGS\\TWO.WAV']);
 assert.deepEqual(swapped.list().map(row=>row.filename),[STOCK,'\\songs\\Bell.wav']);
 assert.equal(origin.local().files.size,3,'nothing was deleted');
 // A package cut short is damage too.
 data.bytes.set(a,new Blob([new Uint8Array(await first.arrayBuffer()).subarray(0,first.size-9)]));data.bytes.set(b,second);
 const cut=await visit(origin,{keeper});
 assert.equal(cut.failures.length,1);assert.equal(cut.failures[0][0],'oddballz.popBoxFilesUnavailable');
 assert.deepEqual([...cut.scene.customPopBoxWaves.keys()],['\\songs\\Two.wav','\\songs\\Bell.wav']);assert.ok(same(cut.files.get('\\songs\\Two.wav'),two));
 // A codec that cannot run gives no packed song and says so; the plain one still plays. Nothing is deleted.
 data.bytes.set(a,first);
 const deaf=await visit(origin,{keeper:{...keeper,unpack:async()=>{throw Error('no codec now');}}});
 assert.deepEqual(deaf.failures,[['oddballz.popBoxFilesUnavailable','store']]);assert.deepEqual([...deaf.scene.customPopBoxWaves.keys()],['\\songs\\Bell.wav']);
 assert.equal(origin.local().files.size,3);
 // Put right, every song is back.
 const whole=await visit(origin,{keeper});
 assert.deepEqual(whole.failures,[]);assert.deepEqual([...whole.scene.customPopBoxWaves.keys()],['\\songs\\One.wav','\\songs\\Two.wav','\\songs\\Bell.wav']);
 assert.ok(same(whole.files.get('\\songs\\One.wav'),one));assert.ok(same(whole.files.get('\\songs\\Two.wav'),two));
 keeper.close();
});

test('the box\'s bounds hold across two pages inside the store\'s write, and a stored song can be removed',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),stock=Array.from({length:popBoxCapacity-1},(_,i)=>'\\songs\\STOCK'+i+'.WAV');
 const tiny=pcmWave({bits:8,frames:1,level:1}),other=pcmWave({bits:8,frames:2,level:2});
 const here=await visit(origin,{keeper,stock}),there=await visit(origin,{keeper,stock});
 assert.equal(await here.chooser.addSong(new File([tiny],'Bell.wav')),'\\songs\\Bell.wav');
 // The other page's list still has room and has no Bell: the store decides, in the transaction that would write.
 await assert.rejects(there.chooser.addSong(new File([other],'Other.wav')),error=>!(error instanceof LocalFileError)&&/list is full/.test(error.message));
 await assert.rejects(there.chooser.addSong(new File([other],'BELL.wav')),error=>!(error instanceof LocalFileError)&&/already exists/.test(error.message));
 assert.deepEqual([...origin.local().files.keys()],['songs\\bell.wav']);assert.equal(there.list().length,stock.length);
 // Removal (the old row had none).
 assert.equal(await removeOddballzLocalSong(here.open,'\\songs\\Bell.wav'),true);
 assert.equal(origin.local().files.size,0);assert.equal(origin.local().bytes.size,0);
 await assert.rejects(removeOddballzLocalSong(here.open,'\\songs\\Bell.wav'),localFileCode('missing'));
 await assert.rejects(removeOddballzLocalSong(here.open,'Bell.wav'),localFileCode('missing'));
 assert.equal(await there.chooser.addSong(new File([other],'Other.wav')),'\\songs\\Other.wav','the place is free again');
 const next=await visit(origin,{keeper,stock});
 assert.deepEqual([...next.scene.customPopBoxWaves.keys()],['\\songs\\Other.wav']);
 keeper.close();
});

test('a browser with nothing stored gets no database, and one without IndexedDB plays the box\'s own tunes',async t=>{
 const warn=t.mock.method(console,'warn',()=>{});
 const keeper=testKeeper(),quiet=pcmWave({frames:4000,level:3});
 // Nothing stored: neither the start nor the background pass after it makes a database.
 const origin=localFilesOrigin();let pass=null;
 const empty=await visit(origin,{keeper,later:work=>{pass=work;}});
 assert.equal(typeof pass,'function');await pass();
 assert.equal(origin.local(),null);assert.deepEqual(empty.failures,[]);assert.deepEqual(empty.list().map(row=>row.filename),[STOCK]);
 assert.deepEqual(origin.snapshot().databases,[],'and none of any other name');
 // No IndexedDB: the box's own tunes, no word of it, and Add Song says why it cannot keep one.
 let late=null;
 const bare=await visit({indexedDB:null},{keeper,later:work=>{late=work;}});
 assert.deepEqual([...bare.scene.customPopBoxWaves],[]);assert.deepEqual(bare.failures,[]);assert.deepEqual(bare.list().map(row=>row.filename),[STOCK]);
 await assert.rejects(bare.chooser.addSong(new File([quiet],'New.wav')),/unavailable in this browser/);
 assert.deepEqual(bare.list().map(row=>row.filename),[STOCK]);await late();
 // The page's own binding without a window: the same, through app.js.
 const plain=localFilesOrigin(),scene={popBoxTunes:[STOCK]};
 const retire=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB:plain.indexedDB}),onFailure:assert.fail});
 assert.deepEqual([...scene.customPopBoxWaves],[]);
 await assert.rejects(scene.addPopBoxSong('\\songs\\New.wav',new File([quiet],'New.wav'),1),/unavailable in this browser/);
 retire();assert.equal(plain.local(),null);
 assert.equal(warn.mock.callCount(),0,'none of this is worth a warning');
 keeper.close();
});

test('the page binds the store on its own IndexedDB: a song added in one visit is the next visit\'s, and a retired page keeps none',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),quiet=pcmWave({frames:4000,level:3});
 const localFiles={open:opener(origin,keeper),later(){}};
 const bind=scene=>bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB:origin.indexedDB}),localFiles,onFailure:assert.fail});
 const first={popBoxTunes:[STOCK]},retire=await bind(first);
 const kept=await first.addPopBoxSong('\\songs\\Quiet.wav',new File([quiet],'Quiet.wav'),1);
 assert.equal(kept.filename,'\\songs\\Quiet.wav');assert.ok(same(kept.bytes,quiet));
 retire();
 await assert.rejects(first.addPopBoxSong('\\songs\\Late.wav',new File([quiet],'Late.wav'),1),/unavailable in this browser/);
 const second={popBoxTunes:[STOCK]},close=await bind(second);
 assert.deepEqual([...second.customPopBoxWaves.keys()],['\\songs\\Quiet.wav']);assert.ok(same(second.customPopBoxWaves.get('\\songs\\Quiet.wav'),quiet));
 close();keeper.close();
});
