// The move of the Pop Box songs an older build kept (the row 'pop-box/imports' of oddballz.game.v1: a Map of
// '\songs\<name>' to the WAV file as a Blob) into the Local Files store (web/oddballz/local-files-runtime.js
// migrateOddballzPopBoxSongs, run in the background after a start; storage.js takePopBoxImport). Nothing a player has
// may be lost: a song is copied, read back and verified by SHA-256, and only then taken out of the old row; a song
// that is not taken stays there and keeps loading; a run that stops anywhere is finished by the next; two pages may run
// it together. Names and order do not change. The store is modelled (tests/shared/local-files-origin-model.mjs), the
// game's own database is tests/oddballz/oddballz-origin-storage-model.mjs, the codec is the real one.
import test from 'node:test';import assert from 'node:assert/strict';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {identifyOddballzLocalFile} from '../../web/oddballz/local-files-types.js';
import {openOddballzLocalFilesStore,loadOddballzLocalSongs,addOddballzLocalSong,migrateOddballzPopBoxSongs,bindOddballzLocalSongs} from '../../web/oddballz/local-files-runtime.js';
import {openOddballzStorage} from '../../web/oddballz/storage.js';
import {bindOddballzCreatureProfiles} from '../../web/oddballz/app.js';
import {bindOddballzPopBoxTunes,oddballzPopBoxList,popBoxCapacity} from '../../web/oddballz/pop-box-tunes.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {pcmWave,testKeeper,sha256,localFileCode,seedOldPopBoxSongs} from './oddballz-local-files-fixture.mjs';

const STOCK='\\songs\\JB_TUNE1.WAV',path=name=>'\\songs\\'+name;
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
const opener=(origin,keeper)=>options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options});
// A page as app.js binds it: the game's own database, the Local Files store, and the background pass kept to be run
// by the test (move) in place of the wait after a start.
async function page(origin,keeper,{stock=[STOCK]}={}){
 const scene={popBoxTunes:stock},failures=[],files=new Map();let pass=null;
 const retire=await bindOddballzCreatureProfiles(scene,{openStorage:()=>openOddballzStorage({indexedDB:origin.indexedDB}),
  localFiles:{open:opener(origin,keeper),later:work=>{pass=work;}},onFailure:(key,error)=>failures.push([key,error?.code??error?.name])});
 const world={scene,shell:{},shelfSound:{registerPopBoxTune:(name,data)=>files.set(name,data),previewPopBoxTune(){}}};
 bindOddballzPopBoxTunes(world);
 return{scene,files,failures,retire,move:()=>pass(),songs:()=>[...scene.customPopBoxWaves.keys()],list:()=>oddballzPopBoxList(world.shell.popBoxTunes).map(row=>[row.filename,row.ticked])};
}
// What the game's own database still holds of the old songs (their names), and the songs left out.
async function oldRows(origin){
 const db=await openOddballzStorage({indexedDB:origin.indexedDB});
 try{const profiles=await db.readCreatureProfiles();return{songs:profiles.popBoxFiles?[...profiles.popBoxFiles.keys()]:null,excluded:profiles.excludedPopBoxTunes??null};}finally{db.close();}
}
const storedSongs=async(origin,keeper)=>{const store=await opener(origin,keeper)({create:false});try{return await loadOddballzLocalSongs(store);}finally{store.close();}};
const rowsOf=origin=>structuredClone([...origin.local().files].sort(([a],[b])=>a<b?-1:1));

test('every old song moves: copied byte for byte under its own name, verified, then taken out; order and ticks stay',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper();
 // The first is a file the current rule for new songs refuses (4,000 Hz) and would rewrite (a chunk before fmt, a byte after).
 const legacy=pcmWave({rate:4000,bits:8,frames:300,level:9,list:true,pad:true}),quiet=pcmWave({frames:4000,level:3});
 assert.throws(()=>identifyOddballzLocalFile('Zed.wav',legacy),localFileCode('wave-rate','4000'));
 await seedOldPopBoxSongs(origin.indexedDB,new Map([[path('Zed.wav'),new Blob([legacy])],[path('Alpha.WAV'),new Blob([quiet])]]),['\\SONGS\\ZED.WAV']);
 // The start before the move: the songs are the old row's, as they always were, and no store exists yet.
 const first=await page(origin,keeper),before=[[STOCK,true],[path('Zed.wav'),false],[path('Alpha.WAV'),true]];
 assert.deepEqual(first.songs(),[path('Zed.wav'),path('Alpha.WAV')]);assert.deepEqual(first.list(),before);assert.deepEqual(first.failures,[]);
 assert.ok(same(first.files.get(path('Zed.wav')),legacy));assert.equal(origin.local(),null);
 await first.move();
 const rows=origin.local().files,zed=rows.get('songs\\zed.wav'),alpha=rows.get('songs\\alpha.wav');
 assert.equal(rows.size,2);
 assert.deepEqual([zed.name,zed.id,zed.size],['Zed.wav',await sha256(legacy),legacy.length],'as it was: not rewritten');
 assert.deepEqual([alpha.name,alpha.id,alpha.size,alpha.packed],['Alpha.WAV',await sha256(quiet),quiet.length,true],'its name with its capitals; kept as a package');
 assert.ok(zed.stat.ctime<alpha.stat.ctime,'the order they were added in');
 assert.deepEqual(await oldRows(origin),{songs:null,excluded:['\\SONGS\\ZED.WAV']},'the old row is gone, the ticks are where they were');
 assert.ok(same(first.files.get(path('Zed.wav')),legacy),'the page that moved them plays on');
 first.retire();
 // The next start: the same songs from the store, in the same places (not by name: Alpha would come first), the same
 // bytes, the same ticks; and nothing more to do.
 const second=await page(origin,keeper);
 assert.deepEqual(second.songs(),[path('Zed.wav'),path('Alpha.WAV')]);assert.deepEqual(second.list(),before);assert.deepEqual(second.failures,[]);
 assert.ok(same(second.files.get(path('Zed.wav')),legacy));assert.ok(same(second.files.get(path('Alpha.WAV')),quiet));
 const kept=rowsOf(origin);await second.move();assert.deepEqual(rowsOf(origin),kept);
 second.retire();keeper.close();
});

test('a move that stops anywhere loses nothing and is finished by the next; running it again changes nothing',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),one=pcmWave({frames:4000,level:1}),two=pcmWave({frames:4000,level:2});
 await seedOldPopBoxSongs(origin.indexedDB,new Map([[path('A.wav'),new Blob([one])],[path('B.wav'),new Blob([two])]]));
 const storage=await openOddballzStorage({indexedDB:origin.indexedDB}),files=(await storage.readCreatureProfiles()).popBoxFiles;
 const store=await opener(origin,keeper)();let takes=0;
 // The page closes after a song was copied and before the copy was read back: nothing is taken out.
 const cut=await migrateOddballzPopBoxSongs({store:{...store,read:async()=>{throw new LocalFileError('store','closed');}},files,take:async()=>{takes++;return true;},time:50});
 assert.deepEqual(cut,{moved:[],left:[{filename:path('A.wav'),code:'store'},{filename:path('B.wav'),code:'store'}]});assert.equal(takes,0);
 assert.deepEqual((await oldRows(origin)).songs,[path('A.wav'),path('B.wav')]);
 const copied=rowsOf(origin);assert.deepEqual(copied.map(([key,row])=>[key,row.stat.ctime]),[['songs\\a.wav',48],['songs\\b.wav',49]]);
 // The page closes after the copy was verified and before the old song was taken out: both places hold it.
 const closing=await migrateOddballzPopBoxSongs({store,files,take:async()=>{takes++;throw new DOMException('The page is closing.','AbortError');},time:60});
 assert.deepEqual(closing,{moved:[],left:[{filename:path('A.wav'),code:'AbortError'},{filename:path('B.wav'),code:'AbortError'}]});assert.equal(takes,2);
 assert.deepEqual(rowsOf(origin),copied,'a copy that is there is not written again');
 // A start in that state has each song once.
 const between=await page(origin,keeper);
 assert.deepEqual(between.songs(),[path('A.wav'),path('B.wav')]);assert.ok(same(between.files.get(path('A.wav')),one));assert.deepEqual(between.failures,[]);
 // Its own pass finishes the move: the copies are verified again and the old songs go.
 await between.move();
 assert.deepEqual((await oldRows(origin)).songs,null);assert.deepEqual(rowsOf(origin),copied);
 // Again, with a list read before (a page that was open all along): nothing to take, nothing changes.
 const again=await migrateOddballzPopBoxSongs({store,files,take:(name,size)=>storage.takePopBoxImport(name,size),time:70});
 assert.deepEqual(again,{moved:[path('A.wav'),path('B.wav')],left:[]});
 assert.deepEqual(rowsOf(origin),copied);assert.deepEqual((await oldRows(origin)).songs,null);
 const {songs,damaged}=await storedSongs(origin,keeper);
 assert.deepEqual(songs.map(song=>song.filename),[path('A.wav'),path('B.wav')]);assert.ok(same(songs[0].bytes,one));assert.ok(same(songs[1].bytes,two));assert.deepEqual(damaged,[]);
 between.retire();store.close();storage.close();keeper.close();
});

test('a song the store does not take stays in the old row and keeps loading from it; the others move',async t=>{
 const warn=t.mock.method(console,'warn',()=>{});
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper);
 const quiet=pcmWave({frames:4000,level:3}),one=pcmWave({frames:4000,level:1}),two=pcmWave({frames:4000,level:2}),loose=pcmWave({frames:4000,level:4}),text=new TextEncoder().encode('not a sound the box reads');
 // Odd: not a WAVE file. loose.wav: a name outside the box's folder. Twin: the store already has another song of that name.
 await seedOldPopBoxSongs(origin.indexedDB,new Map([[path('Odd.wav'),new Blob([text])],['loose.wav',new Blob([loose])],[path('Good.wav'),new Blob([quiet])],[path('Twin.wav'),new Blob([one])]]));
 await addOddballzLocalSong(open,'Twin.wav',two,{time:5});
 const first=await page(origin,keeper);
 assert.deepEqual(first.songs(),[path('Twin.wav'),path('Odd.wav'),'loose.wav',path('Good.wav')]);assert.deepEqual(first.failures,[]);
 assert.ok(same(first.files.get(path('Odd.wav')),text),'given to the box as it always was');assert.ok(same(first.files.get(path('Twin.wav')),two));
 await first.move();
 assert.equal(warn.mock.callCount(),1);
 const said=String(warn.mock.calls[0].arguments[0]);
 assert.match(said,/keeps 3 Pop Box song\(s\)/);assert.match(said,/Odd\.wav \(stored\)/);assert.match(said,/loose\.wav \(stored\)/);assert.match(said,/Twin\.wav \(exists\)/);
 assert.deepEqual((await oldRows(origin)).songs,[path('Odd.wav'),'loose.wav',path('Twin.wav')],'only the song that moved left the old row');
 const rows=origin.local().files;
 assert.deepEqual([...rows.keys()].sort(),['songs\\good.wav','songs\\twin.wav']);assert.equal(rows.get('songs\\twin.wav').id,await sha256(two),'the store\'s own song is untouched');
 first.retire();
 // The next start reads both places: nothing is missing and nothing is said.
 const second=await page(origin,keeper);
 assert.deepEqual(second.songs(),[path('Twin.wav'),path('Good.wav'),path('Odd.wav'),'loose.wav']);assert.deepEqual(second.failures,[]);
 assert.ok(same(second.files.get(path('Good.wav')),quiet));assert.ok(same(second.files.get(path('Odd.wav')),text));assert.ok(same(second.files.get('loose.wav'),loose));
 second.retire();
 // An old file the browser can no longer read is left where it is, too.
 const store=await open();let takes=0;
 const gone=await migrateOddballzPopBoxSongs({store,files:new Map([[path('Lost.wav'),{size:9,arrayBuffer:async()=>{throw new DOMException('Offline backing file','NotReadableError');}}]]),take:async()=>{takes++;return true;},time:80});
 assert.deepEqual(gone,{moved:[],left:[{filename:path('Lost.wav'),code:'NotReadableError'}]});assert.equal(takes,0);assert.equal(origin.local().files.size,2);
 store.close();keeper.close();
});

test('two pages may move the songs at once: each song is stored once and taken out once',async t=>{
 const warn=t.mock.method(console,'warn',()=>{});
 const origin=localFilesOrigin(),keeper=testKeeper(),one=pcmWave({frames:4000,level:1}),two=pcmWave({frames:4000,level:2}),tiny=pcmWave({bits:8,frames:1,level:1});
 await seedOldPopBoxSongs(origin.indexedDB,new Map([[path('A.wav'),new Blob([one])],[path('B.wav'),new Blob([two])],[path('C.wav'),new Blob([tiny])]]));
 const here=await page(origin,keeper),there=await page(origin,keeper);
 assert.deepEqual(here.songs(),there.songs());
 await Promise.all([here.move(),there.move()]);
 assert.equal(warn.mock.callCount(),0,'neither page was left with a song');
 assert.deepEqual((await oldRows(origin)).songs,null);
 assert.deepEqual([...origin.local().files.keys()].sort(),['songs\\a.wav','songs\\b.wav','songs\\c.wav']);
 const {songs,damaged}=await storedSongs(origin,keeper);
 assert.deepEqual(songs.map(song=>song.filename),[path('A.wav'),path('B.wav'),path('C.wav')]);assert.deepEqual(damaged,[]);
 assert.ok(same(songs[0].bytes,one));assert.ok(same(songs[1].bytes,two));assert.ok(same(songs[2].bytes,tiny));
 // Both pages still add songs, and see each other's through the store.
 assert.equal(await here.scene.addPopBoxSong(path('D.wav'),new File([pcmWave({frames:10,level:6})],'D.wav'),1).then(kept=>kept.filename),path('D.wav'));
 await assert.rejects(there.scene.addPopBoxSong(path('d.WAV'),new File([pcmWave({frames:10,level:7})],'d.WAV'),1),/already exists/);
 here.retire();there.retire();keeper.close();
});

test('the songs a player already has are moved whatever the current bounds say, and a page that was left moves nothing',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),stock=Array.from({length:popBoxCapacity},(_,i)=>'\\songs\\STOCK'+i+'.WAV');
 const songs=[1,2,3].map(level=>pcmWave({bits:8,frames:level,level}));
 await seedOldPopBoxSongs(origin.indexedDB,new Map(songs.map((bytes,i)=>[path('Old'+i+'.wav'),new Blob([bytes])])));
 // A page that is left before its pass runs: the old row is as it was and no store was made.
 const left=await page(origin,keeper,{stock});left.retire();await left.move();
 assert.equal(origin.local(),null);assert.deepEqual((await oldRows(origin)).songs,[0,1,2].map(i=>path('Old'+i+'.wav')));
 // The box of this bundle is full with its own tunes: the three songs are still the player's, and they move.
 const full=await page(origin,keeper,{stock});
 assert.equal(full.list().length,popBoxCapacity+3);
 await full.move();
 assert.deepEqual((await oldRows(origin)).songs,null);assert.equal(origin.local().files.size,3);
 // A new one is still refused: by the box's list first, and by the store's own bound for one who gets past that.
 await assert.rejects(full.scene.addPopBoxSong(path('New.wav'),new File([songs[0]],'New.wav'),stock.length),/list is full/);
 const next=await page(origin,keeper,{stock});
 assert.deepEqual(next.songs(),[0,1,2].map(i=>path('Old'+i+'.wav')));for(const [i,bytes]of songs.entries())assert.ok(same(next.files.get(path('Old'+i+'.wav')),bytes));
 full.retire();next.retire();keeper.close();
});

test('the old row gives up a song only as the file it holds; its last song takes the row with it',async()=>{
 const origin=localFilesOrigin();
 const none=await openOddballzStorage({indexedDB:origin.indexedDB});
 assert.equal(await none.takePopBoxImport(path('A.wav'),5),false,'no row at all');none.close();
 await seedOldPopBoxSongs(origin.indexedDB,new Map([[path('A.wav'),new Blob([new Uint8Array(5)])],[path('B.wav'),new Blob([new Uint8Array(7)])]]),['\\SONGS\\A.WAV']);
 const storage=await openOddballzStorage({indexedDB:origin.indexedDB});
 assert.equal(await storage.takePopBoxImport(path('A.wav'),6),false,'another size is another file');
 assert.equal(await storage.takePopBoxImport(path('C.wav'),5),false);assert.equal(await storage.takePopBoxImport(path('a.wav'),5),false,'by its exact name');
 assert.deepEqual((await oldRows(origin)).songs,[path('A.wav'),path('B.wav')]);
 assert.equal(await storage.takePopBoxImport(path('A.wav'),5),true);assert.deepEqual((await oldRows(origin)).songs,[path('B.wav')]);
 assert.equal(await storage.takePopBoxImport(path('A.wav'),5),false,'once');
 assert.equal(await storage.takePopBoxImport(path('B.wav'),7),true);
 assert.deepEqual(origin.snapshot().databases[0][1][0][1].map(row=>row.id),['pop-box/excluded'],'the row went with its last song; the ticks stay');
 assert.equal(typeof storage.addPopBoxSong,'undefined','nothing adds to the old row any more');
 storage.close();
});

test('the runtime moves nothing without a way to take a song out of the old row',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),quiet=pcmWave({frames:4000,level:3}),scene={popBoxTunes:[STOCK]};let pass=null;
 const bound=await bindOddballzLocalSongs(scene,{open:opener(origin,keeper),old:{files:new Map([[path('Kept.wav'),new Blob([quiet])]])},later:work=>{pass=work;}});
 assert.deepEqual(bound,{unreadable:[]});assert.ok(same(scene.customPopBoxWaves.get(path('Kept.wav')),quiet));
 await pass();assert.equal(origin.local(),null);
 keeper.close();
});
