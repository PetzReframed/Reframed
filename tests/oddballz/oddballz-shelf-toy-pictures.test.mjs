// Oddballz's Skinz and Toyz folders (File > Local Files...; web/oddballz/local-files-types.js, local-files-runtime.js,
// local-files-page.js, backup.js, art.js): a player's picture takes the place of one of the game's filmstrips, the
// one it is named like, cut by the game's own frame table. What a picture must be, how its colours are matched, the
// store's round trip, what a starting game reads, the window's rows, Download of the game's own picture, Upload with
// its question, the tick, Delete, and a backup. Every frame table, sheet and palette here is made by this file.
// The store is modelled (tests/shared/local-files-origin-model.mjs); the codec is the real one, on this thread.
import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {readOddballzPalette,oddballzColourLookup,oddballzColourKey,readOddballzFrameTable,readOddballzSheetFilmstrip,oddballzSheetFrames,oddballzSheetSize,oddballzPlayerSheetFrames,oddballzSheetWithColours} from '../../web/oddballz/art.js';
import {identifyOddballzLocalFile,checkOddballzLocalFile,checkOddballzLocalFileHead,oddballzLocalFileKinds,oddballzPictureTarget,ODDBALLZ_PICTURE_STEMS} from '../../web/oddballz/local-files-types.js';
import {openOddballzLocalFilesStore,ODDBALLZ_PICTURES_PREFERENCE,oddballzTickedPictures,oddballzGamePictures,withOddballzPlayerPictures,putOddballzLocalPicture} from '../../web/oddballz/local-files-runtime.js';
import {bindOddballzLocalFiles,ODDBALLZ_LOCAL_FILES_REFUSALS} from '../../web/oddballz/local-files-page.js';
import {exportOddballzBackup,restoreOddballzBackup,oddballzBackupEmpty,oddballzBackupItems,oddballzRestoreSaid} from '../../web/oddballz/backup.js';
import {oddballzPreferenceStorage,oddballzSettingsKey,readOddballzBackupRows,replaceOddballzBackupRows} from '../../web/oddballz/storage.js';
import {openBackupArchive} from '../../web/shared/browser-file-backup.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {testKeeper,sha256,localFileCode} from './oddballz-local-files-fixture.mjs';

const t=createBrowserI18n().t;
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
// A palette as the game's text resource: three lines that are skipped, then 256 of an index and three hex numbers.
const PALETTE=new TextEncoder().encode(['one','two','three',...Array.from({length:256},(_,i)=>String(i).padStart(3,'0')+' '+[i,255-i,i*7&255].map(value=>value.toString(16)).join(' '))].join('\r\n'));
const RGB=readOddballzPalette(PALETTE),COLOURS=oddballzColourLookup(RGB);
// A frame table (FLH, version 101): 12 bytes, then 40 for each frame, its rectangle first and its offset last.
function frameTable(frames){
 const bytes=new Uint8Array(12+40*frames.length),view=new DataView(bytes.buffer);view.setUint32(0,101,true);view.setUint16(4,frames.length,true);
 frames.forEach(([width,height,offset],i)=>{view.setInt16(12+40*i+4,width,true);view.setInt16(12+40*i+6,height,true);view.setUint32(12+40*i+36,offset,true);});
 return bytes;
}
// Three frames, two of them distinct: A is 6 by 2 (rows of 8 bytes, at 0), B is 3 by 3 (rows of 4, at 16), and the
// third shows A again. Their sheet is 8 by 5: A on top, B below it.
const FLH=frameTable([[6,2,0],[3,3,16],[6,2,0]]),TABLE=readOddballzFrameTable(FLH);
// An 8-bit bitmap: pixels in the file's order (bottom row first), colours as 256 x (red, green, blue).
function bitmap(width,height,pixels,colours,{bits=8,compression=0}={}){
 const stride=width+3&~3,size=54+1024+stride*height,bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
 bytes.set([66,77]);view.setUint32(2,size,true);view.setUint32(10,54+1024,true);view.setUint32(14,40,true);view.setInt32(18,width,true);view.setInt32(22,height,true);
 view.setUint16(26,1,true);view.setUint16(28,bits,true);view.setUint32(30,compression,true);view.setUint32(34,stride*height,true);view.setUint32(46,256,true);
 for(let i=0;i<256;i++)bytes.set([colours[i*3+2],colours[i*3+1],colours[i*3],0],54+i*4);
 bytes.set(pixels,54+1024);
 return bytes;
}
// The frames of a sheet's 40 pixels, written a second way: the file's last two rows are A's, its first three hold B's
// in their first four bytes.
const frames=pixels=>Uint8Array.from([...pixels.slice(24,40),...pixels.slice(0,4),...pixels.slice(8,12),...pixels.slice(16,20)]);
const GREY=Uint8Array.from({length:768},(_,i)=>Math.trunc(i/3));
const GAME_PIXELS=Uint8Array.from({length:40},(_,i)=>10+i),MINE_PIXELS=Uint8Array.from({length:40},(_,i)=>100+i);
// The game's sheet as the bundle has it (its colour table is not looked at) and a player's picture of the same size.
const GAME_SHEET=bitmap(8,5,GAME_PIXELS,GREY),MINE=bitmap(8,5,MINE_PIXELS,RGB);
// A served bundle with the shelf's filmstrip and one toy's.
function gameBundle(){
 const items={palette:PALETTE,'filmstrips/SHLF.flh':FLH,'filmstrips/SHLF.flm':GAME_SHEET,'filmstrips/BALL.flh':FLH,'filmstrips/BALL.flm':GAME_SHEET};
 return{manifest:{files:Object.fromEntries(Object.keys(items).map(name=>[name,{}]))},file:async name=>items[name].slice(),
  filmstrip:async name=>readOddballzSheetFilmstrip(items[name+'.flh'],items[name+'.flm'],async()=>{})};
}
const opener=(origin,keeper)=>options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options});
const preferences=origin=>oddballzPreferenceStorage({localStorage:origin.storage});
const framePixels=strip=>strip.frames.map(frame=>[...frame.pixels]);

test('a player’s picture is cut by the game’s frame table; the game’s own sheet with the game’s colours gives the game’s own frames',()=>{
 assert.deepEqual(oddballzSheetSize(TABLE),{width:8,height:5});
 assert.ok(same(oddballzSheetFrames(TABLE,GAME_SHEET),frames(GAME_PIXELS)));
 // The file a player starts from: the game's pixels, the game's colours as the colour table.
 const start=oddballzSheetWithColours(GAME_SHEET,RGB);
 assert.ok(same(start,bitmap(8,5,GAME_PIXELS,RGB)));assert.ok(same(GAME_SHEET,bitmap(8,5,GAME_PIXELS,GREY)),'the sheet given is not changed');
 assert.ok(same(oddballzPlayerSheetFrames(TABLE,start,RGB,COLOURS),frames(GAME_PIXELS)),'unchanged, it is the game\'s picture');
 assert.ok(same(oddballzPlayerSheetFrames(TABLE,MINE,RGB,COLOURS),frames(MINE_PIXELS)));
 // An index whose colour in the file is not the palette's becomes the look-up's entry for that colour, as the
 // program maps a playpen background; the others keep their index.
 const moved=RGB.slice();moved.set(RGB.subarray(90,93),300);moved.set(RGB.subarray(300,303),90); //entries 30 and 100 change places
 const expected=frames(MINE_PIXELS);expected[expected.indexOf(100)]=COLOURS.lookup[oddballzColourKey(RGB[90],RGB[91],RGB[92])];
 assert.ok(same(oddballzPlayerSheetFrames(TABLE,bitmap(8,5,MINE_PIXELS,moved),RGB,COLOURS),expected));
 assert.throws(()=>oddballzPlayerSheetFrames(TABLE,bitmap(8,6,new Uint8Array(48),RGB),RGB,COLOURS),/not 8 by 5/);
 assert.throws(()=>oddballzPlayerSheetFrames(TABLE,bitmap(8,5,MINE_PIXELS,RGB,{bits:24}),RGB,COLOURS),/8-bit bitmap with 256 colours/);
 assert.throws(()=>oddballzPlayerSheetFrames(TABLE,MINE.subarray(0,MINE.length-1),RGB,COLOURS),/cut short/);
 assert.throws(()=>oddballzSheetWithColours(MINE.subarray(0,60),RGB),/8-bit bitmap/);
});

test('a bitmap named like one of the game’s filmstrips is its picture; any other bitmap is a palette',()=>{
 assert.deepEqual(ODDBALLZ_PICTURE_STEMS,{shelf:['SHLF','FUNL'],toys:['BALL','DROP','FIRE','FOOD','JACK','MAGN','MOLE','QURK','RBUL','RGUN','VIEW','WIND']});
 assert.deepEqual(oddballzPictureTarget('C:\\fakepath\\shlf.BMP'),{folder:'shelf',kind:'shelf',stem:'SHLF',name:'SHLF.bmp'});
 assert.deepEqual(oddballzPictureTarget('Ball.bmp'),{folder:'toys',kind:'toy',stem:'BALL',name:'BALL.bmp'});
 for(const name of ['PLAY.bmp','SHLF','SHLF.png','SHLF2.bmp','my shelf.bmp',''])assert.equal(oddballzPictureTarget(name),null,name);
 const found=identifyOddballzLocalFile('C:\\fakepath\\shlf.BMP',MINE);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted,found.info],['shelf','shelf','SHLF.bmp',false,{stem:'SHLF',width:8,height:5}]);assert.equal(found.bytes,MINE);
 assert.deepEqual([identifyOddballzLocalFile('ball.bmp',MINE).kind,identifyOddballzLocalFile('ball.bmp',MINE).folder],['toy','toys']);
 assert.equal(identifyOddballzLocalFile('Sunset.bmp',MINE).kind,'palette','another name: Petz 5\'s palette rule decides');
 // The file's own faults: not 8-bit, compressed, cut short.
 const cut=MINE.subarray(0,MINE.length-1);
 for(const bad of [bitmap(8,5,MINE_PIXELS,RGB,{bits:24}),bitmap(8,5,MINE_PIXELS,RGB,{compression:1}),cut])assert.throws(()=>identifyOddballzLocalFile('SHLF.bmp',bad),localFileCode('picture-format'));
 // A stored picture: its folder's, under exactly the name it is kept under.
 assert.equal(checkOddballzLocalFile('shelf','SHLF.bmp',MINE).kind,'shelf');assert.equal(checkOddballzLocalFile('toys','BALL.bmp',MINE).kind,'toy');
 for(const [folder,name] of [['shelf','shlf.bmp'],['shelf','BALL.bmp'],['toys','SHLF.bmp'],['shelf','Sunset.bmp']])assert.throws(()=>checkOddballzLocalFile(folder,name,MINE),localFileCode('stored','name'),folder+' '+name);
 assert.throws(()=>checkOddballzLocalFile('shelf','SHLF.bmp',cut),localFileCode('stored','kind'));
 assert.equal(checkOddballzLocalFileHead('shelf','SHLF.bmp',MINE.subarray(0,64),MINE.length),undefined);
 assert.throws(()=>checkOddballzLocalFileHead('shelf','SHLF.bmp',MINE.subarray(0,64),MINE.length-1),localFileCode('stored','head'));
 assert.throws(()=>checkOddballzLocalFileHead('toys','SHLF.bmp',MINE.subarray(0,64),MINE.length),localFileCode('stored','name'));
 const kinds=oddballzLocalFileKinds({stockSongs:4});
 for(const folder of ['shelf','toys'])assert.deepEqual([kinds.kept(folder),kinds.pictured(folder),kinds.sounded(folder),kinds.whole(folder),kinds.folderLimits(folder)],[true,true,false,true,null],folder);
 for(const code of ['picture-format','picture-size','picture-name','picture-unavailable']){assert.ok(ODDBALLZ_LOCAL_FILES_REFUSALS.has(code),code);assert.notEqual(t('oddballz.localFiles.refused.'+code,{detail:'8 × 5'}),'oddballz.localFiles.refused.'+code);}
});

test('a starting game reads the ticked pictures alone and gives their filmstrips where the game’s would be',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper),storage=preferences(origin),bundle=gameBundle();
 assert.deepEqual(oddballzTickedPictures(storage),[]);assert.deepEqual(oddballzTickedPictures(null),[]);
 const record=await putOddballzLocalPicture(open,identifyOddballzLocalFile('shlf.bmp',MINE),{time:10});
 assert.deepEqual(record,{key:'shelf\\shlf.bmp',folder:'shelf',name:'SHLF.bmp',id:await sha256(MINE),size:MINE.length,stat:{mtime:10,ctime:10},packed:true});
 const store=await open({create:false}),back=await store.read('shelf\\shlf.bmp');store.close();
 assert.ok(same(back.bytes,MINE),'a download is the file as it was given');
 // The ticks are one preference of the page, among the settings a backup carries; only pictures' own names count.
 storage.setItem(ODDBALLZ_PICTURES_PREFERENCE,'SHLF.bmp,nope.bmp,shlf.bmp,BALL.bmp,SHLF.bmp');
 assert.equal(origin.storage.getItem('oddballz.pictures'),'SHLF.bmp,nope.bmp,shlf.bmp,BALL.bmp,SHLF.bmp');assert.equal(oddballzSettingsKey('oddballz.pictures'),true);
 assert.deepEqual(oddballzTickedPictures(storage),['SHLF.bmp','BALL.bmp']);
 // SHLF is stored: its filmstrip is the player's, new each time. BALL is ticked but not stored: the game's own.
 const made=await withOddballzPlayerPictures(bundle,{names:oddballzTickedPictures(storage),open});
 assert.deepEqual(made.applied,['SHLF.bmp']);assert.notEqual(made.bundle,bundle);assert.equal(made.bundle.file,bundle.file);assert.equal(made.bundle.manifest,bundle.manifest);
 const mine=await made.bundle.filmstrip('filmstrips/SHLF'),again=await made.bundle.filmstrip('filmstrips/SHLF');
 assert.deepEqual(framePixels(mine),[[...frames(MINE_PIXELS).subarray(0,16)],[...frames(MINE_PIXELS).subarray(16)],[...frames(MINE_PIXELS).subarray(0,16)]]);
 assert.deepEqual(mine.frames.map(frame=>[frame.width,frame.height,frame.offset]),[[6,2,0],[3,3,16],[6,2,0]],'the frame table is the game\'s');
 assert.notEqual(again.frames[0].pixels.buffer,mine.frames[0].pixels.buffer);assert.deepEqual(framePixels(again),framePixels(mine));
 assert.deepEqual(framePixels(await made.bundle.filmstrip('filmstrips/BALL')),framePixels(await bundle.filmstrip('filmstrips/BALL')));
 // Nothing to use: the bundle is the served one itself.
 const none=await withOddballzPlayerPictures(bundle,{names:['BALL.bmp'],open});
 assert.equal(none.bundle,bundle);assert.deepEqual(none.applied,[]);
 keeper.close();
});

test('a ticked picture that cannot be used is left out, said in the console, and the game’s own is shown',async t=>{
 const warn=t.mock.method(console,'warn',()=>{});
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper),bundle=gameBundle();
 // A picture of another size than the sheet (the store's own check does not know the game's frame table).
 await putOddballzLocalPicture(open,identifyOddballzLocalFile('BALL.bmp',bitmap(4,4,new Uint8Array(16),RGB)),{time:10});
 await putOddballzLocalPicture(open,identifyOddballzLocalFile('SHLF.bmp',MINE),{time:10});
 const made=await withOddballzPlayerPictures(bundle,{names:['BALL.bmp','SHLF.bmp'],open});
 assert.deepEqual(made.applied,['SHLF.bmp']);assert.equal(warn.mock.callCount(),1);assert.match(String(warn.mock.calls[0].arguments[0]),/BALL\.bmp/);
 assert.deepEqual(framePixels(await made.bundle.filmstrip('filmstrips/BALL')),framePixels(await bundle.filmstrip('filmstrips/BALL')));
 // The codec cannot run: nothing is used, nothing is deleted.
 const deaf=options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper:{...keeper,unpack:async()=>{throw Error('no codec now');}},...options});
 const lost=await withOddballzPlayerPictures(bundle,{names:['SHLF.bmp'],open:deaf});
 assert.equal(lost.bundle,bundle);assert.equal(warn.mock.callCount(),2);assert.equal(origin.local().files.size,2);
 // A browser without IndexedDB, or without the store, has nothing stored: not worth a word.
 assert.equal((await withOddballzPlayerPictures(bundle,{names:['SHLF.bmp'],open:options=>openOddballzLocalFilesStore({indexedDB:null,keeper,...options})})).bundle,bundle);
 assert.equal((await withOddballzPlayerPictures(bundle,{names:['SHLF.bmp'],open:opener(localFilesOrigin(),keeper)})).bundle,bundle);
 assert.equal(warn.mock.callCount(),2);
 keeper.close();
});

// The window on a small page, over a playpen that has the game's colours and the game's pictures of gameBundle.
// applied: the player's pictures the running game started with, which are stored and ticked.
async function playpen({applied=[]}={}){
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper),storage=preferences(origin),errors=[];
 for(const name of applied)await putOddballzLocalPicture(open,identifyOddballzLocalFile(name,MINE),{time:10});
 if(applied.length)storage.setItem(ODDBALLZ_PICTURES_PREFERENCE,applied.join(','));
 const world={scene:{rgb:RGB,colours:COLOURS},crate:{eggs:[],out:[]}};
 const page=localFilesDocument(),area=page.add('area'),control=page.add('oddballz-local-files','button');
 page.add('oddballz-window','div',area);
 const downloads=[],panel=bindOddballzLocalFiles(page.doc,world,t,{open,storage,win:null,pictures:{...oddballzGamePictures(gameBundle()),applied},download:file=>downloads.push(file),onError:reason=>errors.push(reason)});
 return{origin,keeper,open,storage,errors,downloads,panel,control,view:localFilesWindowView(area),stored:()=>[...(origin.local()?.files.keys()??[])].sort()};
}
const file=(name,bytes)=>new File([bytes],name);
const press=(view,action)=>view.button(t('localFiles.action.'+action)).click();

test('Skinz and Toyz in the window: the game’s pictures by name, Download of one, and a picture added in its place',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();
 assert.deepEqual([v.folder('shelf').textContent,v.folder('toys').textContent],['Skinz','Toyz']);
 v.folder('toys').click();v.openBase();assert.deepEqual(v.names(),['BALL.bmp'],'the toys this game has');assert.match(v.note(),/pictures the toys are drawn from/);
 v.folder('shelf').click();assert.match(v.note(),/pictures the Toy Shelf is drawn from/);assert.match(v.note(),/256-colour BMP named like the game's picture/);
 v.openBase();assert.deepEqual(v.names(),['SHLF.bmp']);
 let cells=v.cells('SHLF.bmp');assert.deepEqual([cells.name,cells.type,cells.status],['SHLF.bmp','Shelf picture','Game file']);
 assert.ok(v.tick('SHLF.bmp').getAttribute('aria-checked')==null,'the game\'s own picture has no box');
 // Download on the game's row: its sheet with the game's colours, the file to paint over.
 v.row('SHLF.bmp').click();press(v,'download');await localFilesIdle(v);
 assert.equal(f.downloads.length,1);assert.equal(f.downloads[0].name,'SHLF.bmp');assert.ok(same(f.downloads[0].bytes,bitmap(8,5,GAME_PIXELS,RGB)));
 // The game's own picture is not deleted or renamed.
 press(v,'delete');assert.equal(v.question(),null);press(v,'rename');assert.equal(v.renameBox(),null);
 // Added here: a bitmap under another name is no palette; one of another size is refused with the size needed.
 v.folder('shelf').click();
 v.upload([file('my shelf.bmp',MINE),file('SHLF.bmp',bitmap(8,6,new Uint8Array(48),RGB)),file('thing.bin',Uint8Array.of(1,2,3)),file('shlf.BMP',MINE)]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>[line.kind,line.name,line.code]),[['refused','my shelf.bmp','picture-name'],['refused','SHLF.bmp','picture-size'],['refused','thing.bin','unknown']]);
 assert.match(v.results()[1].text,/must be 8 × 5 pixels/);assert.match(v.results()[2].text,/pictures for the Toy Shelf and the toys/);
 assert.deepEqual(f.stored(),[],'nothing is stored before the answer');
 assert.equal(v.question().kind,'replace');assert.match(v.question().text,/Same name as one of the game's own files: SHLF\.bmp/);
 v.question().buttons[0].click();await localFilesIdle(v);
 assert.deepEqual([v.results().at(-1).kind,v.results().at(-1).text],['added','SHLF.bmp → Skinz: added. It is used the next time the game starts: reload the page.']);
 assert.deepEqual(f.stored(),['shelf\\shlf.bmp']);assert.equal(f.origin.storage.getItem('oddballz.pictures'),'SHLF.bmp');
 assert.equal(v.folder('shelf').textContent,'Skinz (1)');assert.equal(v.row('SHLF.bmp').getAttribute('aria-selected'),'true');
 cells=v.cells('SHLF.bmp');assert.deepEqual([cells.type,cells.status],['Shelf picture','Yours (replaces the game\'s) (after reload)']);
 assert.equal(v.tick('SHLF.bmp').getAttribute('aria-checked'),'true');
 // Unticked: the file is kept, and the running game, which started without it, already has the game's own.
 v.tick('SHLF.bmp').click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'The game\'s own picture is back the next time the game starts. SHLF.bmp is kept.');
 assert.equal(f.origin.storage.getItem('oddballz.pictures'),'');assert.equal(v.tick('SHLF.bmp').getAttribute('aria-checked'),'false');assert.deepEqual(f.stored(),['shelf\\shlf.bmp']);
 v.tick('SHLF.bmp').click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'SHLF.bmp is used the next time the game starts. Reload the page to see it.');assert.equal(f.origin.storage.getItem('oddballz.pictures'),'SHLF.bmp');
 // Download of the player's picture gives the file back; there is no rename.
 v.row('SHLF.bmp').click();press(v,'download');await localFilesIdle(v);
 assert.equal(f.downloads.length,2);assert.ok(same(f.downloads[1].bytes,MINE));
 press(v,'rename');assert.equal(v.renameBox(),null);
 // Added again: it takes the place of the player's earlier one, after the window's other question.
 const other=bitmap(8,5,GAME_PIXELS,RGB);
 v.upload([file('SHLF.bmp',other)]);await localFilesIdle(v);
 assert.match(v.question().text,/You already have a file with this name: SHLF\.bmp/);
 v.question().buttons[1].click();await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>line.kind),['skipped']);
 v.upload([file('SHLF.bmp',other)]);await localFilesIdle(v);v.question().buttons[0].click();await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>line.kind),['replaced']);
 const store=await f.open({create:false}),kept=await store.read('shelf\\shlf.bmp');store.close();assert.ok(same(kept.bytes,other));
 // A toy's picture given while Skinz is shown goes to Toyz.
 v.upload([file('ball.bmp',MINE)]);await localFilesIdle(v);v.question().buttons[0].click();await localFilesIdle(v);
 assert.deepEqual(f.stored(),['shelf\\shlf.bmp','toys\\ball.bmp']);assert.equal(f.origin.storage.getItem('oddballz.pictures'),'SHLF.bmp,BALL.bmp');
 assert.deepEqual(v.names(),['BALL.bmp']);assert.equal(v.cells('BALL.bmp').type,'Toy picture');
 // Delete: the game's own is back from the next start, with Petz 5's sentences for a file that replaced one.
 press(v,'delete');assert.equal(v.question().text,'Delete BALL.bmp? The game\'s own BALL.bmp comes back when you reload the game.');
 v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'BALL.bmp was deleted. The game\'s own file comes back when you reload the game.');
 assert.deepEqual(f.stored(),['shelf\\shlf.bmp']);assert.equal(f.origin.storage.getItem('oddballz.pictures'),'SHLF.bmp');
 v.openBase();assert.equal(v.cells('BALL.bmp').status,'Game file');
 assert.deepEqual(f.errors,[]);f.keeper.close();
});

test('a row says “after reload” while its state is not the running game’s',async()=>{
 const f=await playpen({applied:['SHLF.bmp']}),v=f.view;
 await f.panel.open();v.folder('shelf').click();
 assert.equal(v.cells('SHLF.bmp').status,'Yours (replaces the game\'s)','the running game started with it');
 v.tick('SHLF.bmp').click();await localFilesIdle(v);
 assert.equal(v.cells('SHLF.bmp').status,'Yours (replaces the game\'s) (after reload)');
 v.row('SHLF.bmp').click();press(v,'delete');v.question().buttons[0].click();await localFilesIdle(v);
 v.openBase();assert.equal(v.cells('SHLF.bmp').status,'Game file (after reload)','the running game still shows the deleted picture');
 assert.deepEqual(f.errors,[]);f.keeper.close();
});

test('a bitmap named like a picture is a picture in every folder: given in Palettes it is not stored as a palette',async()=>{
 const f=await playpen(),v=f.view;
 await f.panel.open();v.folder('colours').click();
 v.upload([file('shlf.bmp',bitmap(4,4,new Uint8Array(16),RGB))]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>[line.kind,line.name,line.code]),[['refused','shlf.bmp','picture-size']]);assert.deepEqual(f.stored(),[]);
 assert.deepEqual(f.errors,[]);f.keeper.close();
});

test('a backup carries the pictures as their files and the ticks with the preferences; a restore adds them',async()=>{
 const keeper=testKeeper(),from=localFilesOrigin(),to=localFilesOrigin(),i18n={t,list:names=>names.join(', ')};
 const stores=origin=>({game:{read:()=>readOddballzBackupRows({indexedDB:origin.indexedDB}),replace:rows=>replaceOddballzBackupRows(rows,{indexedDB:origin.indexedDB})},songs:{open:opener(origin,keeper)}});
 // Without a picture a backup has no list of them, as before there were any.
 const none=await exportOddballzBackup(stores(from));
 assert.equal(none.pictures,0);assert.equal(oddballzBackupEmpty(none),true);
 assert.deepEqual(Object.keys((await openBackupArchive(none.file,'backup.json',/^[^\x00]+$/)).manifest),['format','version','songs','photos']);
 await putOddballzLocalPicture(opener(from,keeper),identifyOddballzLocalFile('SHLF.bmp',MINE),{time:10});
 await putOddballzLocalPicture(opener(from,keeper),identifyOddballzLocalFile('BALL.bmp',MINE),{time:20});
 const made=await exportOddballzBackup(stores(from));
 assert.equal(made.pictures,2);assert.equal(oddballzBackupEmpty(made),false);assert.equal(oddballzBackupItems(made,i18n),'2 pictures');
 const {manifest,members}=await openBackupArchive(made.file,'backup.json',/^[^\x00]+$/),id=await sha256(MINE);
 assert.deepEqual([...manifest.pictures].sort((a,b)=>a.path<b.path?-1:1),[{id,path:'skinz\\SHLF.bmp',size:MINE.length,ctime:10,mtime:10},{id,path:'toyz\\BALL.bmp',size:MINE.length,ctime:20,mtime:20}]);
 assert.deepEqual([...members.keys()].sort(),['Oddballz/Skinz/SHLF.bmp','Oddballz/Toyz/BALL.bmp']);assert.ok(same(await members.get('Oddballz/Skinz/SHLF.bmp').read(),MINE));
 const result=await restoreOddballzBackup({file:made.file,...stores(to)});
 assert.deepEqual(result.pictures,{imported:2,duplicates:0,kept:0,total:2});assert.match(oddballzRestoreSaid(result,i18n),/2 pictures/);
 assert.equal(to.local().files.get('shelf\\shlf.bmp').packed,true);assert.equal(to.local().files.get('toys\\ball.bmp').packed,true);
 const made2=await withOddballzPlayerPictures(gameBundle(),{names:['SHLF.bmp','BALL.bmp'],open:opener(to,keeper)});
 assert.deepEqual(made2.applied,['SHLF.bmp','BALL.bmp']);
 // Again: the stored pictures are kept and counted as the same files.
 assert.deepEqual((await restoreOddballzBackup({file:made.file,...stores(to)})).pictures,{imported:0,duplicates:2,kept:0,total:2});
 keeper.close();
});
