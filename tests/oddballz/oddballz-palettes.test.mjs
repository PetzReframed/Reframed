// Oddballz's Palettes folder (File > Local Files...; web/oddballz/local-files-types.js, local-files-runtime.js,
// local-files-page.js, backup.js): a palette is the file Petz 5's Palettes folder takes, read by the same reader
// (web/shared/browser-palette-file.js); the ticked one is the colours the playpen is shown in from its next start
// (as Petz 5's: a change waits for a reload of the page), and nothing of the game's own palette. What a palette file must be, the colours it gives, the store's round trip, what a starting
// playpen reads, the window's Upload, tick, Rename and Delete, and a backup. Every bitmap here is made by this file.
// The store is modelled (tests/shared/local-files-origin-model.mjs); the codec is the real one, on this thread.
import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {LocalFileError} from '../../web/shared/browser-local-files-core.js';
import {readPaletteFile,paletteFileName,PaletteFileError} from '../../web/shared/browser-palette-file.js';
import {readPetPaletteFile,petPaletteName,PetPaletteError} from '../../web/petz/native-pet-palettes.js';
import {ODDBALLZ_SYSTEM_COLOURS,oddballzShownPalette} from '../../web/oddballz/art.js';
import {identifyOddballzLocalFile,checkOddballzLocalFile,checkOddballzLocalFileHead,oddballzLocalFileKinds,oddballzLocalFileRefusal,oddballzPaletteFileName} from '../../web/oddballz/local-files-types.js';
import {openOddballzLocalFilesStore,ODDBALLZ_PALETTE_PREFERENCE,oddballzTickedPalette,readOddballzLocalPalette,loadOddballzTickedPalette,addOddballzLocalPalette} from '../../web/oddballz/local-files-runtime.js';
import {bindOddballzLocalFiles} from '../../web/oddballz/local-files-page.js';
import {exportOddballzBackup,restoreOddballzBackup,oddballzBackupEmpty,oddballzBackupItems,oddballzRestoreSaid} from '../../web/oddballz/backup.js';
import {oddballzPreferenceStorage,oddballzSettingsKey,readOddballzBackupRows,replaceOddballzBackupRows} from '../../web/oddballz/storage.js';
import {openBackupArchive} from '../../web/shared/browser-file-backup.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {localFilesDocument,localFilesWindowView,localFilesIdle} from '../shared/local-files-window-dom.mjs';
import {testKeeper,sha256,localFileCode} from './oddballz-local-files-fixture.mjs';

const t=createBrowserI18n().t;
const same=(a,b)=>a.length===b.length&&a.every((value,index)=>value===b[index]);
// A palette file: an uncompressed 8-bit bitmap whose colour table is colours (256 [red, green, blue] rows) and whose
// 16 by 16 picture is a chart of the indices.
function paletteBitmap(colours,{bits=8}={}){
 const size=54+1024+256,bytes=new Uint8Array(size),view=new DataView(bytes.buffer);
 bytes.set([66,77]);view.setUint32(2,size,true);view.setUint32(10,54+1024,true);view.setUint32(14,40,true);view.setInt32(18,16,true);view.setInt32(22,16,true);
 view.setUint16(26,1,true);view.setUint16(28,bits,true);view.setUint32(34,256,true);view.setUint32(46,256,true);
 colours.forEach(([red,green,blue],index)=>bytes.set([blue,green,red,0],54+index*4));
 for(let i=0;i<256;i++)bytes[54+1024+i]=i;
 return bytes;
}
const SUNSET=Array.from({length:256},(_,i)=>[i,255-i,i*7&255]),NIGHT=Array.from({length:256},(_,i)=>[i>>1,i>>2,i]);
// The colours a palette is shown in, written a second way: its 256, then the six entries the original sets for any
// palette it reads (1010:098d): the system's four, black and white.
function shown(colours){
 const rgb=new Uint8Array(768);colours.forEach((colour,i)=>rgb.set(colour,i*3));
 for(const [i,c] of [[8,0xc0dcc0],[9,0xa6caf0],[246,0xfffbf0],[247,0xa0a0a4]])rgb.set([c>>16,c>>8&255,c&255],i*3);
 rgb.set([0,0,0],0);rgb.set([255,255,255],765);
 return rgb;
}
const opener=(origin,keeper)=>options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper,...options});
const preferences=origin=>oddballzPreferenceStorage({localStorage:origin.storage});

test('a palette is the file Petz 5’s Palettes folder takes, read by the one shared reader',()=>{
 assert.equal(readPetPaletteFile,readPaletteFile);assert.equal(petPaletteName,paletteFileName);assert.equal(PetPaletteError,PaletteFileError);
 const bmp=paletteBitmap(SUNSET),found=identifyOddballzLocalFile('C:\\fakepath\\Sunset.BMP',bmp);
 assert.deepEqual([found.kind,found.folder,found.name,found.converted],['palette','colours','Sunset.bmp',false]);assert.equal(found.bytes,bmp);
 assert.ok(same(found.info.table,readPaletteFile(bmp)));assert.equal(found.info.table.length,1024);
 assert.deepEqual([...found.info.table.subarray(4,8)],[7,254,1,0],'blue, green, red, 0');
 // Petz 5's refusals, under its codes and with its sentences.
 const cut=bmp.subarray(0,900),few=bmp.slice(),deep=paletteBitmap(SUNSET,{bits:24});new DataView(few.buffer).setUint32(46,16,true);
 assert.throws(()=>identifyOddballzLocalFile('cut.bmp',cut),localFileCode('palette-size','900'));
 assert.throws(()=>identifyOddballzLocalFile('few.bmp',few),localFileCode('palette-colours','16'));
 assert.throws(()=>identifyOddballzLocalFile('deep.bmp',deep),localFileCode('palette-format'));
 assert.throws(()=>identifyOddballzLocalFile('caf\u00e9.bmp',bmp),localFileCode('palette-name'));
 assert.throws(()=>identifyOddballzLocalFile('a?.bmp',bmp),localFileCode('name','characters'));
 for(const code of ['palette-name','palette-file','palette-size','palette-format','palette-colours'])assert.equal(oddballzLocalFileRefusal(new LocalFileError(code,'9'),t),t('customBreeds.refused.'+code,{detail:'9'}),code);
 assert.match(oddballzLocalFileRefusal(new LocalFileError('palette-format'),t),/256-colour/);
 assert.equal(oddballzPaletteFileName('Dusk.bmp'),'Dusk.bmp');assert.equal(oddballzPaletteFileName('Dusk'),'Dusk.bmp');
 // A stored palette is checked as a new one, under exactly its name.
 assert.equal(checkOddballzLocalFile('colours','Sunset.bmp',bmp).kind,'palette');
 assert.throws(()=>checkOddballzLocalFile('colours','Sunset.BMP',bmp),localFileCode('stored','name'));
 assert.throws(()=>checkOddballzLocalFile('colours','Sunset.bmp',deep),localFileCode('stored','kind'));
 assert.throws(()=>checkOddballzLocalFile('songs','Sunset.bmp',bmp),localFileCode('stored','name'),'a palette is no song');
 assert.equal(checkOddballzLocalFileHead('colours','Sunset.bmp',bmp.subarray(0,64),bmp.length),undefined);
 assert.throws(()=>checkOddballzLocalFileHead('colours','Sunset.bmp',deep.subarray(0,64),deep.length),localFileCode('stored','head'));
 assert.throws(()=>checkOddballzLocalFileHead('colours','Sunset.wav',bmp.subarray(0,64),bmp.length),localFileCode('stored','name'));
 const kinds=oddballzLocalFileKinds({stockSongs:4});
 assert.deepEqual([kinds.kept('colours'),kinds.pictured('colours'),kinds.sounded('colours'),kinds.whole('colours'),kinds.folderLimits('colours')],[true,true,false,true,null]);
});

test('the colours shown are the palette’s 256 with the six entries the original sets for any palette',()=>{
 const rgb=oddballzShownPalette(readPaletteFile(paletteBitmap(SUNSET)));
 assert.ok(same(rgb,shown(SUNSET)));
 assert.deepEqual([...rgb.subarray(3,6)],[1,254,7]);assert.deepEqual([...rgb.subarray(0,3)],[0,0,0]);assert.deepEqual([...rgb.subarray(765)],[255,255,255]);
 assert.deepEqual([...rgb.subarray(24,27)],[0xc0,0xdc,0xc0]);assert.deepEqual(Object.keys(ODDBALLZ_SYSTEM_COLOURS),['8','9','246','247']);
 assert.throws(()=>oddballzShownPalette(new Uint8Array(768)),/256-colour table/);
});

test('a stored palette comes back byte for byte, kept as its picture package; a start reads only the ticked one',async()=>{
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper),storage=preferences(origin);
 const sunset=paletteBitmap(SUNSET),night=paletteBitmap(NIGHT);
 // None ticked: no store is opened and none is made.
 assert.equal(oddballzTickedPalette(storage),null);assert.equal(oddballzTickedPalette(null),null);
 assert.equal(await loadOddballzTickedPalette({storage,open:()=>assert.fail('no store for a player who ticked none')}),null);
 assert.equal(await readOddballzLocalPalette(open,'Sunset.bmp'),null);assert.equal(origin.local(),null);
 const record=await addOddballzLocalPalette(open,'Sunset.BMP',sunset,{time:10});
 assert.deepEqual(record,{key:'colours\\sunset.bmp',folder:'colours',name:'Sunset.bmp',id:await sha256(sunset),size:sunset.length,stat:{mtime:10,ctime:10},packed:true});
 await addOddballzLocalPalette(open,'Night.bmp',night,{time:20});
 await assert.rejects(addOddballzLocalPalette(open,'SUNSET.bmp',night),localFileCode('exists'));
 await assert.rejects(addOddballzLocalPalette(open,'deep.bmp',paletteBitmap(SUNSET,{bits:24})),localFileCode('palette-format'));
 assert.deepEqual([...origin.local().files.keys()].sort(),['colours\\night.bmp','colours\\sunset.bmp']);
 const store=await open({create:false}),back=await store.read('colours\\sunset.bmp');store.close();
 assert.ok(same(back.bytes,sunset),'a download is the file as it was given');
 assert.ok(same(await readOddballzLocalPalette(open,'sunset.BMP'),shown(SUNSET)),'names compare as Windows compares them');
 // The tick is one preference of the page, among the settings a backup carries.
 storage.setItem(ODDBALLZ_PALETTE_PREFERENCE,'Night.bmp');
 assert.equal(origin.storage.getItem('oddballz.palette'),'Night.bmp');assert.equal(oddballzSettingsKey('oddballz.palette'),true);
 assert.ok(same(await loadOddballzTickedPalette({storage,open}),shown(NIGHT)));
 // A ticked palette that is gone, and an unticked one (the empty text), leave the game's colours.
 storage.setItem(ODDBALLZ_PALETTE_PREFERENCE,'Gone.bmp');assert.equal(await loadOddballzTickedPalette({storage,open}),null);
 storage.setItem(ODDBALLZ_PALETTE_PREFERENCE,'');assert.equal(oddballzTickedPalette(storage),null);
 keeper.close();
});

test('a ticked palette that cannot be read leaves the game’s colours and is said in the console',async t=>{
 const warn=t.mock.method(console,'warn',()=>{});
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper),storage=preferences(origin);
 await addOddballzLocalPalette(open,'Sunset.bmp',paletteBitmap(SUNSET),{time:10});storage.setItem(ODDBALLZ_PALETTE_PREFERENCE,'Sunset.bmp');
 const deaf=options=>openOddballzLocalFilesStore({indexedDB:origin.indexedDB,keeper:{...keeper,unpack:async()=>{throw Error('no codec now');}},...options});
 assert.equal(await loadOddballzTickedPalette({storage,open:deaf}),null);assert.equal(warn.mock.callCount(),1);
 assert.equal(oddballzTickedPalette(storage),'Sunset.bmp','the tick stays');assert.equal(origin.local().files.size,1,'nothing is deleted');
 // A browser without IndexedDB has nothing stored: not worth a word.
 assert.equal(await loadOddballzTickedPalette({storage,open:options=>openOddballzLocalFilesStore({indexedDB:null,keeper,...options})}),null);assert.equal(warn.mock.callCount(),1);
 keeper.close();
});

// The window on a small page, over a running playpen. stored: the palettes it had at its start ([name, colours]);
// started: the one of them it started with, which is ticked (null: the game's own colours). Nothing in the window
// may reach the playpen's picture: the scene has no way to change its colours, and the one it once had fails here.
async function playpen({stored=[],started=null}={}){
 const origin=localFilesOrigin(),keeper=testKeeper(),open=opener(origin,keeper),storage=preferences(origin),errors=[];
 for(const [name,colours] of stored)await addOddballzLocalPalette(open,name,paletteBitmap(colours),{time:10});
 if(started)storage.setItem(ODDBALLZ_PALETTE_PREFERENCE,started);
 const world={scene:{showPalette:()=>assert.fail('a palette is not applied to a running playpen')},crate:{eggs:[],out:[]}};
 const page=localFilesDocument(),area=page.add('area'),control=page.add('oddballz-local-files','button');
 page.add('oddballz-window','div',area);
 const downloads=[],panel=bindOddballzLocalFiles(page.doc,world,t,{open,storage,palette:started,win:null,download:file=>downloads.push(file),onError:reason=>errors.push(reason)});
 return{origin,keeper,open,storage,errors,downloads,panel,control,doc:page.doc,view:localFilesWindowView(area),stored:()=>[...(origin.local()?.files.keys()??[])].sort()};
}
const file=(name,bytes)=>new File([bytes],name);
const press=(view,action)=>view.button(t('localFiles.action.'+action)).click();
const ticks=(view,...names)=>names.map(name=>view.tick(name).getAttribute('aria-checked'));
const states=(view,...names)=>names.map(name=>view.cells(name).status);

test('Palettes in the window: a palette added is ticked for the next start, as Petz 5’s; one palette is used at a time',async()=>{
 const f=await playpen(),v=f.view,sunset=paletteBitmap(SUNSET);
 await f.panel.open();
 assert.equal(v.folder('colours').textContent,'Palettes');v.folder('colours').click();
 assert.match(v.note(),/Colour palettes for the playpen/);assert.match(v.note(),/Changes take effect when you reload the page\./);assert.match(v.note(),/A 256-colour BMP/);assert.deepEqual(v.names(),[]);
 v.upload([file('Sunset.BMP',sunset),file('deep.bmp',paletteBitmap(SUNSET,{bits:24})),file('thing.bin',Uint8Array.of(1,2,3))]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>[line.kind,line.name,line.code]),[['added','Sunset.bmp',null],['refused','deep.bmp','palette-format'],['refused','thing.bin','unknown']]);
 assert.equal(v.results()[0].text,'Sunset.bmp → Palettes: added. The playpen is shown in its colours the next time the game starts: reload the page.');
 assert.match(v.results()[1].text,/256-colour \(8-bit\) Windows bitmap/);assert.match(v.results()[2].text,/palettes \(256-colour BMP\)/);
 assert.deepEqual(f.stored(),['colours\\sunset.bmp']);
 assert.equal(f.origin.storage.getItem('oddballz.palette'),'Sunset.bmp');
 assert.deepEqual(v.names(),['Sunset.bmp']);assert.equal(v.row('Sunset.bmp').getAttribute('aria-selected'),'true');
 assert.equal(v.tick('Sunset.bmp').getAttribute('aria-checked'),'true');assert.equal(v.folder('colours').textContent,'Palettes (1)');
 const cells=v.cells('Sunset.bmp');assert.deepEqual([cells.name,cells.type,cells.status],['Sunset.bmp','Palette','Yours (after reload)']);
 // A second palette takes the tick; ticking the first gives it back; unticking it leaves the game's own colours,
 // which the running playpen has: no row waits then.
 v.upload([file('Night.bmp',paletteBitmap(NIGHT))]);await localFilesIdle(v);
 assert.equal(f.origin.storage.getItem('oddballz.palette'),'Night.bmp');
 assert.deepEqual(ticks(v,'Night.bmp','Sunset.bmp'),['true','false']);assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours (after reload)','Yours']);
 v.tick('Sunset.bmp').click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'The playpen is shown in the colours of Sunset.bmp the next time the game starts. Reload the page to see it.');
 assert.deepEqual(ticks(v,'Night.bmp','Sunset.bmp'),['false','true']);assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours','Yours (after reload)']);
 v.tick('Sunset.bmp').click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'The game\'s own colours are back the next time the game starts. Sunset.bmp is kept.');
 assert.equal(f.origin.storage.getItem('oddballz.palette'),'');assert.deepEqual(f.stored(),['colours\\night.bmp','colours\\sunset.bmp']);
 assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours','Yours']);
 // A name the folder has is refused, and changes nothing.
 v.upload([file('SUNSET.bmp',paletteBitmap(NIGHT))]);await localFilesIdle(v);
 assert.deepEqual(v.results().map(line=>line.code),['exists']);assert.equal(f.origin.storage.getItem('oddballz.palette'),'');
 // Download gives the stored file back.
 v.row('Sunset.bmp').click();press(v,'download');await localFilesIdle(v);
 assert.equal(f.downloads.length,1);assert.equal(f.downloads[0].name,'Sunset.bmp');assert.ok(same(f.downloads[0].bytes,sunset));
 // The next start reads the palette that is ticked then.
 v.tick('Night.bmp').click();await localFilesIdle(v);
 assert.ok(same(await loadOddballzTickedPalette({storage:f.storage,open:f.open}),shown(NIGHT)));
 assert.deepEqual(f.errors,[]);f.keeper.close();
});

test('a palette’s row says “after reload” while its tick is not the running game’s',async()=>{
 const f=await playpen({stored:[['Sunset.bmp',SUNSET],['Night.bmp',NIGHT]],started:'Night.bmp'}),v=f.view;
 await f.panel.open();v.folder('colours').click();
 assert.deepEqual(ticks(v,'Night.bmp','Sunset.bmp'),['true','false']);assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours','Yours'],'the running game started with Night.bmp');
 v.tick('Sunset.bmp').click();await localFilesIdle(v);
 assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours (after reload)','Yours (after reload)'],'one leaves at the reload, the other comes');
 v.tick('Night.bmp').click();await localFilesIdle(v);
 assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours','Yours']);
 v.tick('Night.bmp').click();await localFilesIdle(v);
 assert.deepEqual(states(v,'Night.bmp','Sunset.bmp'),['Yours (after reload)','Yours'],'unticked: the running game still has it');
 assert.deepEqual(f.errors,[]);f.keeper.close();
});

test('Rename keeps the tick with the palette; Delete of the ticked palette gives the game’s colours back at the reload',async()=>{
 const f=await playpen({stored:[['Sunset.bmp',SUNSET],['Night.bmp',NIGHT]],started:'Night.bmp'}),v=f.view;
 await f.panel.open();v.folder('colours').click();
 v.row('Night.bmp').click();press(v,'rename');assert.equal(v.renameBox().value,'Night');
 v.renameBox().value='Dusk';v.renameBox().fire('keydown',{key:'Enter'});await localFilesIdle(v);
 assert.equal(v.status().textContent,'Night.bmp is now Dusk.bmp.');assert.deepEqual(f.stored(),['colours\\dusk.bmp','colours\\sunset.bmp']);
 assert.equal(f.origin.storage.getItem('oddballz.palette'),'Dusk.bmp');assert.equal(v.tick('Dusk.bmp').getAttribute('aria-checked'),'true');
 assert.equal(v.cells('Dusk.bmp').status,'Yours','it is still the palette the running game has');
 // The other palette's rename leaves the tick where it is.
 v.row('Sunset.bmp').click();press(v,'rename');v.renameBox().value='Dawn';v.renameBox().fire('keydown',{key:'Enter'});await localFilesIdle(v);
 assert.equal(f.origin.storage.getItem('oddballz.palette'),'Dusk.bmp');assert.deepEqual(v.names(),['Dawn.bmp','Dusk.bmp']);
 // An unticked palette goes with the plain sentence; the ticked one the game has goes with the reload's.
 v.row('Dawn.bmp').click();press(v,'delete');v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'Dawn.bmp was deleted.');assert.equal(f.origin.storage.getItem('oddballz.palette'),'Dusk.bmp');
 v.row('Dusk.bmp').click();press(v,'delete');v.question().buttons[0].click();await localFilesIdle(v);
 assert.equal(v.status().textContent,'Dusk.bmp was deleted. The game\'s own colours come back when you reload the page.');
 assert.deepEqual(f.stored(),[]);assert.equal(f.origin.storage.getItem('oddballz.palette'),'');
 assert.equal(await loadOddballzTickedPalette({storage:f.storage,open:()=>assert.fail('none is ticked')}),null);
 // Another file under the deleted name is not the palette the running game has.
 v.upload([file('Dusk.bmp',paletteBitmap(SUNSET))]);await localFilesIdle(v);
 assert.equal(v.cells('Dusk.bmp').status,'Yours (after reload)');assert.equal(f.origin.storage.getItem('oddballz.palette'),'Dusk.bmp');
 assert.deepEqual(f.errors,[]);f.keeper.close();
});

test('a backup carries the palettes as their files and the tick with the preferences; a restore adds them',async()=>{
 const keeper=testKeeper(),from=localFilesOrigin(),to=localFilesOrigin(),sunset=paletteBitmap(SUNSET),i18n={t,list:names=>names.join(', ')};
 const stores=origin=>({game:{read:()=>readOddballzBackupRows({indexedDB:origin.indexedDB}),replace:rows=>replaceOddballzBackupRows(rows,{indexedDB:origin.indexedDB})},songs:{open:opener(origin,keeper)}});
 // Without a palette a backup has no list of them, as before there were any.
 const none=await exportOddballzBackup(stores(from));
 assert.equal(none.palettes,0);assert.equal(oddballzBackupEmpty(none),true);
 assert.deepEqual(Object.keys((await openBackupArchive(none.file,'backup.json',/^[^\x00]+$/)).manifest),['format','version','songs','photos']);
 await addOddballzLocalPalette(opener(from,keeper),'Sunset.bmp',sunset,{time:10});
 const made=await exportOddballzBackup(stores(from));
 assert.equal(made.palettes,1);assert.equal(oddballzBackupEmpty(made),false);assert.equal(oddballzBackupItems(made,i18n),'1 palette');
 const {manifest,members}=await openBackupArchive(made.file,'backup.json',/^[^\x00]+$/);
 assert.deepEqual(manifest.palettes,[{id:await sha256(sunset),path:'palettes\\Sunset.bmp',size:sunset.length,ctime:10,mtime:10}]);
 assert.deepEqual([...members.keys()],['Oddballz/Palettes/Sunset.bmp']);assert.ok(same(await members.get('Oddballz/Palettes/Sunset.bmp').read(),sunset));
 const result=await restoreOddballzBackup({file:made.file,...stores(to)});
 assert.deepEqual(result.palettes,{imported:1,duplicates:0,kept:0,total:1});assert.match(oddballzRestoreSaid(result,i18n),/1 palette/);
 assert.equal(to.local().files.get('colours\\sunset.bmp').packed,true);
 assert.ok(same(await readOddballzLocalPalette(opener(to,keeper),'Sunset.bmp'),shown(SUNSET)));
 // Again: the stored palette is kept and counted as the same file.
 assert.deepEqual((await restoreOddballzBackup({file:made.file,...stores(to)})).palettes,{imported:0,duplicates:1,kept:0,total:1});
 keeper.close();
});
