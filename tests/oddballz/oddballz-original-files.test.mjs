// File > Back Up... with "Original" chosen on the Oddballz page (web/oddballz/original-files.js): the files the
// original Oddballz keeps, in its formats and folders: each egg's saved values as its INI file beside the egg's module,
// the player's songs in the songs folder, and what is left out, counted, with the window's lines. The stores are
// stand-ins holding rows in the game's own shape (storage.js readOddballzBackupRows); each INI is read back by the
// game's own reader (egg-profile-import.js). The creatures' names are a unit test's own (tests/petz/test-pets.js
// ADOPTION_NAMES).
import test from 'node:test';import assert from 'node:assert/strict';
import {exportOddballzOriginalFiles} from '../../web/oddballz/original-files.js';
import {readOddballzEggProfile} from '../../web/oddballz/egg-profile-import.js';
import {browserGameFilesLines} from '../../web/shared/browser-game-files.js';
import {crc32} from '../../web/shared/browser-file-backup.js';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {ADOPTION_NAMES} from '../petz/test-pets.js';

const enc=text=>new TextEncoder().encode(text),latin=bytes=>String.fromCharCode(...bytes);
// The crate's eggs as the bundle names them: code, name, tray and slot (from 1), the installed module. The last has
// none (a bundle made before the module was recorded).
const EGGS=Object.freeze([{code:'WA',name:'Walret',tray:1,slot:7,sourceModule:'EGGZ/WALRET/WALRET.ODD'},{code:'JE',name:'Jester',tray:2,slot:4,sourceModule:'EGGZ/JESTER/JESTER.ODD'},
 {code:'QP',name:'Quadrapus',tray:1,slot:2,sourceModule:'EGGZ/QUADRPUS/QUADRPUS.ODD'},{code:'LP',name:'Lips',tray:1,slot:3,sourceModule:'EGGZ/LIPS/LIPS.ODD'},{code:'AN',name:'Zott',tray:2,slot:5}]);
// The saved values of the first egg: eight sliders, the last visit (4 December 2026: tm_year 126) and the two flags.
const WALRET=[[6,40],[7,55],[8,61],[9,12],[10,90],[13,7],[19,50],[20,18],[55,4],[56,12],[57,126],[99,0],[137,0]];
// The rows: Walret's slot (tray 1, slot 6 from 0) with a value of a profile number the file has no field for, its
// name; Jester's name only; a value of Lips that no file holds; values of Zott, whose egg has no module; what two
// creatures learned, Walret's coat and a form's, a page of notes, two options and the ticked tunes, two egg copies.
const ROWS=Object.freeze([
 {id:'slider/1/6',values:[...WALRET,[300,5]]},{id:'egg-name/1/6',text:ADOPTION_NAMES.adopted},{id:'egg-name/2/3',text:ADOPTION_NAMES.secondAdopted},
 {id:'slider/1/2',values:[[13,500]]},{id:'slider/2/4',values:[[20,30]]},
 {id:'brain/WA',brain:{events:new Uint8Array(4)}},{id:'brain/JE',brain:{events:new Uint8Array(4)}},{id:'paint/WA',paint:'coat'},{id:'paint/WA/COW',paint:'coat'},
 {id:'egg-notes/eggz/WA',text:'a note'},{id:'toy/46',value:1},{id:'toy/1',value:[100,95,438,412]},{id:'pop-box/excluded',names:['\\songs\\JB_TUNE1.WAV']},
 {id:'toy/203',value:'HK~1@2/2,HK~2@2/3'}]);
const WAVE=enc('RIFF....WAVEfmt ');
// The Local Files store as a backup reads it, opened without making it.
function songStore(files,{read=null}={}){
 const store={closed:false,list:async()=>files.map(f=>({key:f.folder+'\\'+f.name.toLowerCase(),folder:f.folder,name:f.name})),
  backupEntry:read??(async key=>{const f=files.find(f=>f.folder+'\\'+f.name.toLowerCase()===key);return{key,folder:f.folder,name:f.name,id:'x',size:f.bytes.length,stat:{},blob:new Blob([f.bytes]),crc:crc32(f.bytes)};}),
  close(){store.closed=true;}};
 return{store,open:async({create})=>{assert.equal(create,false,'nothing is made for the asking');return store;}};
}
function stores({rows=ROWS,files=[],photos=0,settings=[],read=null}={}){
 const songs=songStore(files,{read}),album={closed:false,catalog:async()=>Array.from({length:photos},(_,i)=>({key:'oddz'+i+'.jxl'})),close(){album.closed=true;}};
 return{game:{read:async()=>({rows:[...rows],oldSongs:new Map()})},eggs:async()=>EGGS,songs,album,
  photos:{open:async({create})=>{assert.equal(create,false);return photos?album:null;}},settings:{loadEntries:()=>settings}};
}
// The members of a ZIP of stored files, by its local headers.
async function members(file){
 const data=new Uint8Array(await file.arrayBuffer()),view=new DataView(data.buffer),out=new Map();let at=0;
 while(view.getUint32(at,true)===0x04034b50){const size=view.getUint32(at+18,true),name=view.getUint16(at+26,true),extra=view.getUint16(at+28,true),from=at+30+name+extra;assert.equal(view.getUint16(at+8,true),0,'stored');out.set(new TextDecoder().decode(data.subarray(at+30,at+30+name)),data.slice(from,from+size));at=from+size;}
 return out;
}

test('files for the original Oddballz: each egg with saved values as its INI beside its egg, the songs in the songs folder, and the rest counted as left out',async()=>{
 const given=stores({files:[{folder:'songs',name:'Check Song.wav',bytes:WAVE},{folder:'colours',name:'Sunset.bmp',bytes:enc('BM')},{folder:'shelf',name:'SHLF.bmp',bytes:enc('BM')},{folder:'toys',name:'BALL.bmp',bytes:enc('BM')}],
  photos:3,settings:[['oddballz.game-speed','double']]});
 const result=await exportOddballzOriginalFiles(given);
 assert.match(result.file.name,/^oddballz-original-files-\d{8}T\d{6}\.\d{3}Z\.zip$/);assert.equal(result.file.type,'application/zip');
 const found=await members(result.file);
 assert.deepEqual([...found.keys()],['EGGZ/WALRET/WALRET.INI','EGGZ/JESTER/JESTER.INI','songs/Check Song.wav'],'no backup.json: it is no backup');
 // Each file is the original's text (section ODDBALLZ, CR LF), and the game's own reader takes it back to the values and
 // the name the egg has, every field of the file and nothing else.
 const walret=found.get('EGGZ/WALRET/WALRET.INI'),jester=found.get('EGGZ/JESTER/JESTER.INI');
 assert.ok(latin(walret).startsWith('[ODDBALLZ]\r\n')&&latin(walret).endsWith('\r\n'));
 assert.deepEqual(readOddballzEggProfile(walret),{values:WALRET,name:ADOPTION_NAMES.adopted});
 assert.deepEqual(readOddballzEggProfile(jester),{values:[],name:ADOPTION_NAMES.secondAdopted});
 assert.deepEqual(Buffer.from(found.get('songs/Check Song.wav')),Buffer.from(WAVE));
 assert.deepEqual([result.target,result.eggs,result.songs,result.lost],['original',2,1,[]]);
 assert.deepEqual(result.leftOut,[{code:'eggs',count:2},{code:'copies',count:2},{code:'palettes',count:1},{code:'pictures',count:2},
  {code:'learned',count:2},{code:'coats',count:1},{code:'notes',count:1},{code:'options',count:1},{code:'photos',count:3},{code:'settings',count:1}]);
 assert.deepEqual([given.songs.store.closed,given.album.closed],[true,true],'every store opened is closed');
 // The window's lines, in the game's words: every line a whole sentence, none a bare key.
 const {t}=createBrowserI18n(),lines=browserGameFilesLines(result,t,'oddballz.exportTarget.');
 assert.equal(lines.length,result.leftOut.length);
 for(const line of lines)assert.doesNotMatch(line,/exportTarget\.|\{|undefined/,line);
 assert.deepEqual(lines.slice(0,5),['2 eggs whose saved values the original\'s egg file cannot hold.','2 copies of eggs: only this game makes copies of eggs.',
  '1 palette: the original Oddballz reads no palette file.','2 pictures for the Shelf and the toys: only this game takes such pictures.',
  'What 2 Oddballz have learned: this game keeps it in a form of its own.']);
 assert.equal(lines.at(-2),'3 photos: the original keeps its photos as 8-bit BMP pictures, which this game does not make. File > Picture Gallery... downloads them.');
});

test('files for the original Oddballz: a browser with nothing gives no file and no line, a row of another shape gives nothing, and a song that cannot be read stops it',async()=>{
 const nothing=stores({rows:[]});nothing.songs.open=async()=>{throw Object.assign(Error('absent'),{code:'store',detail:'absent'});};
 const none=await exportOddballzOriginalFiles(nothing);
 assert.deepEqual([none.file,none.leftOut,none.eggs,none.songs],[null,[],0,0]);
 // Rows of a shape this build cannot read: a slot whose values are no list, a name that is no text, copies that are no
 // text. None of them makes a file or a count, and nothing fails.
 const odd=await exportOddballzOriginalFiles(stores({rows:[{id:'slider/1/6',values:'?'},{id:'egg-name/2/3',text:7},{id:'toy/203',value:3}]}));
 assert.deepEqual([odd.file,odd.leftOut],[null,[]]);
 // A song that cannot be read: in the page's words, its name as it is, braces too.
 const broken=stores({rows:[],files:[{folder:'songs',name:'Tune {name}.wav',bytes:WAVE}],read:async()=>{throw Error('IndexedDB closed');}});
 await assert.rejects(exportOddballzOriginalFiles(broken),{message:'A local file could not be read: Tune {name}.wav. Nothing was changed.'});
 assert.equal(broken.songs.store.closed,true,'the store is closed after a failure too');
 await assert.rejects(exportOddballzOriginalFiles({...stores({rows:[],files:[{folder:'songs',name:'Tune.wav',bytes:WAVE}],read:async()=>{throw Error('closed');}}),i18n:createBrowserI18n({messages:{'exportTarget.localFileUnreadable':'Unread: {name}'}})}),{message:'Unread: Tune.wav'});
 // The words of the window for these files.
 const {t}=createBrowserI18n();
 assert.deepEqual([t('oddballz.exportTarget.ready',{items:t('oddballz.exportTarget.eggs',{count:1})}),t('oddballz.exportTarget.left.options')],
  ['Your files for the original Oddballz are ready: 1 egg file.','Your options, the playpen as you left it and the Pop Box\'s ticked tunes: they belong with the original\'s own settings, which a download does not replace.']);
});
